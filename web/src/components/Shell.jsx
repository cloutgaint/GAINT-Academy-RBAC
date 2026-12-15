import { attachNativeLinks } from "../native-links.js";
import {cancelNativeSync, retryNativeFailed} from "../native-sync.js";
import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { observeTables } from "../responsive-tables.js";
import { session } from "../session.js";
import { consumePushNavigation } from "../push-registration.js";
import { emitStatus, offlineStatus, syncOffline } from "../offline.js";
import { getLanguage, setLanguage, t } from "../i18n.js";
import { getInstitutionUI, resolveInstitutionType, displayMenuLabel } from "../institutionUI.js";
import {
  Menu,
  X,
  ArrowLeft,
  Home,
  LayoutGrid,
  LogOut,
  Search,
  Moon,
  Sun,
  Bell,
} from "lucide-react";
import { api } from "../api";
import Dashboard from "./Dashboard";
import RoleModule from "./RoleModule";
import ParentTracking from "./ParentTracking";
import LiveSafetyMap from "./LiveSafetyMap";
import Audit from "./Audit";
import StudentSafety from "./StudentSafety";
import IdentityDocuments from "./IdentityDocuments";
import Transport from "./Transport";
import StudentLeave from "./StudentLeave";

export default function Shell({ user, onLogout }) {
  const [menu, setMenu] = useState(["Dashboard"]);
  const [active, setActive] = useState("Dashboard");
  const [network, setNetwork] = useState({
    online: navigator.onLine,
    pending: 0,
    conflicts: 0,
    lastSuccessfulSync: null,
    nativeFailed: 0,
  });
  const [language, setLanguageState] = useState(getLanguage());
  const ui = getInstitutionUI(user);
  const college = resolveInstitutionType(user) === "COLLEGE" && !globalThis.Capacitor?.isNativePlatform?.();
  const [dark, setDark] = useState(() => globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = item => { if (menu.includes(item)) { setActive(item); setMobileMenu(false); setQuery(""); } };
  const notification = menu.find(item => ["Notifications", "Messages", "Communication"].includes(item));

  useEffect(() => {
    let mounted = true;
    const updateNetwork = (event) => {
      if (mounted) setNetwork(event.detail);
    };
    const updateLanguage = () => {
      if (mounted) setLanguageState(getLanguage());
    };
    const updateConnectivity = () => emitStatus().catch(() => {});

    window.addEventListener("gaint:offline-status", updateNetwork);
    window.addEventListener("gaint:language", updateLanguage);
    window.addEventListener("online", updateConnectivity);
    window.addEventListener("offline", updateConnectivity);
    offlineStatus()
      .then((status) => {
        if (mounted) setNetwork(status);
      })
      .catch(() => {});

    return () => {
      mounted = false;
      window.removeEventListener("gaint:offline-status", updateNetwork);
      window.removeEventListener("gaint:language", updateLanguage);
      window.removeEventListener("online", updateConnectivity);
      window.removeEventListener("offline", updateConnectivity);
    };
  }, []);

  useEffect(() => {
    const open = () => {
      const target = ["Notifications", "Messages", "Communication"].find(
        (item) => menu.includes(item),
      );
      if (target && consumePushNavigation()) {
        setActive(target);
        setMobileMenu(false);
      }
    };
    const detach = attachNativeLinks({
      plugin:
        globalThis.Capacitor?.getPlatform?.() === "ios"
          ? globalThis.Capacitor?.Plugins?.App
          : globalThis.Capacitor?.Plugins?.AcademyLinks,
      authorized: () => !!session.getToken(),
      open: (route) => {
        const candidates = route === "exams" ? ["Exams", "Exams & Results", "Online Exams"] : route === "documents" ? ["Identity & Documents"] : ["Notifications", "Messages", "Communication"];
        const target = candidates.find(
          (item) => menu.includes(item),
        );
        if (target) {
          setActive(target);
          setMobileMenu(false);
        }
      },
    });
    window.addEventListener("gaint:notification-open", open);
    open();
    return () => {
      detach();
      window.removeEventListener("gaint:notification-open", open);
    };
  }, [menu]);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [menuError, setMenuError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    api.get("/api/v1/navigation")
      .then((response) => {
        if (cancelled) return;
        let items = response.data.items || ["Dashboard"];
        if (user.role === "Institution Admin") {
          if (!items.includes("Institution Setup")) items = [...items, "Institution Setup"];
          if (!items.includes("Academic Structure")) items = [...items, "Academic Structure"];
          if (!items.includes("Enrollment & Assignments")) items = [...items, "Enrollment & Assignments"];
          if (!items.includes("Grading Scheme")) items = [...items, "Grading Scheme"];
          if (!items.includes("Parent ↔ Student Links")) items = [...items, "Parent ↔ Student Links"];
        }
        setMenu(items);
        setActive((current) =>
          items.includes(current) ? current : "Dashboard"
        );
        setMenuError("");
      })
      .catch((error) => {
        if (cancelled) return;
        setMenuError(
          error?.response?.data?.detail || "Unable to load navigation.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [user.role]);

  let content;

  if (active === "Dashboard") {
    content = <Dashboard user={user} onNavigate={college ? navigate : undefined} />;
  } else if (user.role === "Parent / Guardian" && active === "Live Location") {
    content = <ParentTracking />;
  } else if (active === "Identity & Documents") {
    content = (
      <IdentityDocuments
        key={user.id + ":" + user.tenant_id + ":" + user.campus_id}
        user={user}
      />
    );
  } else if (active === "Transport") {
    content = (
      <Transport key={user.tenant_id + ":" + user.campus_id} user={user} />
    );
  } else if (user.role === "Campus Admin" && active === "Live Safety Map") {
    content = <LiveSafetyMap />;
  } else if (user.role === "Student" && active === "Leave Request") {
    content = <StudentLeave ui={ui} />;
  } else if (user.role === "Student" && active === "My Safety") {
    content = <StudentSafety />;
  } else if (
    (user.role === "Auditor" && active === "Audit Trail") ||
    (user.role === "Institution Admin" && active === "Audit")
  ) {
    content = <Audit />;
  } else {
    content = <RoleModule title={active} user={user} />;
  }

  const initials = user.name
    ? user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()
    : "GA";

  return (
    <div className={college ? `shell college-web ${dark ? "college-dark" : ""} ${collapsed ? "college-collapsed" : ""}` : "shell"}>
      {college && <style>{`
        .college-web { --c-bg:#f7f7fc; --c-surface:#fff; --c-side:#fff; --c-text:#0f172a; --c-muted:#64748b; --c-border:#e2e8f0; --c-accent:#6c5ce7; --c-soft:#efedff; --brand-primary:#6c5ce7; --focus-ring:#6c5ce7; background:var(--c-bg);color:var(--c-text);font:15px/1.5 Inter,"Noto Sans Telugu",system-ui,sans-serif;grid-template-columns:256px minmax(0,1fr);min-height:100dvh; }
        .college-web.college-dark { color-scheme:dark;--c-bg:#0f0f1a;--c-side:#151525;--c-surface:#1c1c2e;--c-text:#f5f5ff;--c-muted:#a5a5bd;--c-border:#303047;--c-accent:#8b7cf6;--c-soft:#30284f;--focus-ring:#8b7cf6; }
        .college-web .sidebar {background:var(--c-side);color:var(--c-text);border-right:1px solid var(--c-border);padding:20px 14px;height:100dvh}
        .college-web .institution {background:var(--c-soft);border:1px solid var(--c-border);overflow-wrap:anywhere}
        .college-web .institution small,.college-web .side-brand small {color:var(--c-muted)}
        .college-web .mini-mark,.college-web .avatar {background:#6c5ce7;color:white;flex-shrink:0}
        .college-web .menu button {color:var(--c-text);font-weight:550;display:flex;align-items:center;gap:10px;min-height:44px}
        .college-web .menu button:hover {background:var(--c-soft)}
        .college-web .menu button.active {background:var(--c-soft);color:var(--c-text);box-shadow:inset 3px 0 var(--c-accent);border-radius:9px;font-weight:700}
        .college-web .topbar {background:var(--c-surface);color:var(--c-text);border-color:var(--c-border);height:auto;min-height:72px;padding:12px 24px;gap:12px;flex-wrap:wrap}
        .college-web .topuser {flex-wrap:wrap;min-width:0}
        .college-web .college-tools {display:flex;align-items:center;gap:8px;flex:1;min-width:0}
        .college-web .college-search {display:flex;align-items:center;gap:8px;min-width:0;flex:1;background:var(--c-bg);border:1px solid var(--c-border);border-radius:10px;padding:8px 12px}
        .college-web .college-search input {min-width:0;width:100%;background:transparent;color:var(--c-text);border:0}
        .college-web .college-icon {display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;flex-shrink:0;border:1px solid var(--c-border);border-radius:10px;background:var(--c-surface);color:var(--c-text)}
        .college-web .content {color:var(--c-text);padding:24px;min-width:0}
        .college-web .college-breadcrumb {display:flex;gap:8px;align-items:center;color:var(--c-muted);font-size:13px;margin-bottom:16px;flex-wrap:wrap}
        .college-web .page-title h1 {font-size:28px;letter-spacing:-.035em;font-weight:750}
        .college-web .panel,.college-web .kpi,.college-web .child-card {background:var(--c-surface);color:var(--c-text);border:1px solid var(--c-border);border-radius:16px;box-shadow:0 4px 16px #00000008;min-width:0}
        .college-web .cards {grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:16px}
        .college-web .kpi {padding:20px;overflow-wrap:anywhere}
        .college-web .kpi strong {font-size:30px;color:var(--c-text)}
        .college-web .kpi small,.college-web .kpi span,.college-web .page-title p,.college-web .child-card small,.college-web .empty-cell {color:var(--c-muted)}
        .college-web .school-dashboard-header {background:linear-gradient(120deg,#5140c5,#2456ad);color:#fff;padding:24px;border-radius:16px}
        .college-web .school-dashboard-header p {color:#fff}
        .college-web .school-dashboard-shortcuts {margin-top:20px}
        .college-web .school-dashboard-actions {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px}
        .college-web .actions button,.college-web .school-dashboard-kpi button {background:var(--c-soft);color:var(--c-text);border:1px solid var(--c-border);border-radius:10px;padding:12px;min-height:44px}
        .college-web .primary,.college-web .purple {background:#6c5ce7;color:#fff;border-radius:9px}
        .college-web .secondary,.college-web .content button:not([class]) {background:var(--c-surface);color:var(--c-text);border-color:var(--c-border);border-radius:9px}
        .college-web .text-btn {color:var(--c-accent)}
        .college-web :where(input,select,textarea):not([type=checkbox]):not([type=radio]):not([type=color]) {color:var(--c-text);background:var(--c-surface);border-color:var(--c-border)}
        .college-web .content .panel :where(input:not([type=checkbox]):not([type=radio]):not([type=color]),select,textarea) {background:var(--c-surface);color:var(--c-text);border-color:var(--c-border);border-radius:9px}
        .college-web th,.college-web td {border-color:var(--c-border);color:var(--c-text)}
        .college-web th {background:var(--c-bg);color:var(--c-muted)}
        .college-web .table-scroll {max-width:100%;overflow-x:auto}
        .college-web .child-card b {color:var(--c-text)}
        .college-web .child-card-active {background:var(--c-soft);border-color:var(--c-accent)}
        .college-web .content table[data-cards] tr {background:var(--c-surface);border-color:var(--c-border)}
        .college-web .content table[data-cards] td::before {color:var(--c-muted)}
        .college-web .content :where(button,a,input,select,textarea):focus-visible {outline:3px solid var(--focus-ring);outline-offset:2px}
        .college-web .college-search-results {position:absolute;top:100%;left:12px;right:12px;max-height:45vh;overflow:auto;background:var(--c-surface);border:1px solid var(--c-border);border-radius:12px;padding:8px;box-shadow:0 12px 32px #0002;z-index:32}
        .college-web .college-search-results button {display:block;width:100%;text-align:left;padding:12px;border-radius:8px;color:var(--c-text)}
        .college-web .college-search-results button:hover {background:var(--c-soft)}
        @media(min-width:901px){.college-web.college-collapsed{grid-template-columns:76px minmax(0,1fr)}.college-collapsed .sidebar .institution,.college-collapsed .side-brand>div:last-child,.college-collapsed .menu button span{display:none}.college-collapsed .menu button{justify-content:center}}
        @media(max-width:900px){.college-web{display:flex;flex-direction:column}.college-web .main{display:contents}.college-web .sidebar{display:none;order:-1;height:auto;max-height:55dvh;position:sticky;top:0;z-index:21}.college-web .sidebar.mobile-menu-open{display:block}.college-web .topbar{order:-2;padding:10px 12px;position:relative}.college-web .college-tools{flex-basis:100%}.college-web .topuser{flex:1;justify-content:flex-start}.college-web .topuser .text-btn,.college-web .language-choice{display:block}.college-web .network-status{position:static;transform:none;max-width:100%}.college-web .content{padding:16px}.college-web .page-title h1{font-size:26px}.college-web .school-dashboard-header{padding:18px}}
        @media(max-width:480px){.college-web .cards,.college-web .dashboard-grid,.college-web .tracking-grid{grid-template-columns:minmax(0,1fr)}.college-web .page-title{flex-wrap:wrap}.college-web .topuser{font-size:12px}.college-web .content{padding:12px}}
      `}</style>}
      <aside className={college && mobileMenu ? "sidebar mobile-menu-open" : "sidebar"}>
        <div className="side-brand">
          <div className="mini-mark">G</div>
          <div>
            <b>GAINT</b>
            <small>ACADEMY</small>
          </div>
        </div>

        <div className="institution">
          <b>{college ? (user.institution?.name || t("College Edition")) : "GAINT Demo University"}</b>
          <small>{college ? t("College workspace") : "Academic Year 2026-27"}</small>
        </div>

        {menuError && <div className="sidebar-error">{menuError}</div>}

        <div className="menu">
          {menu.map((item) => (
            <button
              key={item}
              type="button"
              className={active === item ? "active" : ""}
              onClick={() => college ? navigate(item) : setActive(item)}
              aria-current={college && active === item ? "page" : undefined}
              aria-label={college ? t(displayMenuLabel(item, ui)) : undefined}
              title={college ? t(displayMenuLabel(item, ui)) : undefined}
            >
              {college ? <>{item === "Dashboard" ? <Home size={19}/> : <LayoutGrid size={19}/>}<span>{t(displayMenuLabel(item, ui))}</span></> : item}
            </button>
          ))}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          {college ? <div className="college-tools">
            <button className="college-icon" type="button" aria-label={t("Toggle navigation")} onClick={() => { if (window.matchMedia("(max-width:900px)").matches) setMobileMenu(v=>!v); else setCollapsed(v=>!v); }}><Menu size={20}/></button>
            <label className="college-search"><Search size={18}/><input aria-label={t("Search modules")} placeholder={t("Search modules")} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")setQuery("");}}/></label>
            {notification && <button className="college-icon" type="button" aria-label={t(notification)} onClick={()=>navigate(notification)}><Bell size={20}/></button>}
            <button className="college-icon" type="button" aria-label={t("Dark mode")} aria-pressed={dark} onClick={()=>setDark(v=>!v)}>{dark?<Sun size={20}/>:<Moon size={20}/>}</button>
            {query.trim() && <div className="college-search-results">{menu.filter(item=>t(displayMenuLabel(item,ui)).toLowerCase().includes(query.trim().toLowerCase())).map(item=><button key={item} onClick={()=>navigate(item)}>{t(displayMenuLabel(item,ui))}</button>)}{!menu.some(item=>t(displayMenuLabel(item,ui)).toLowerCase().includes(query.trim().toLowerCase())) && <p>{t("No matching modules")}</p>}</div>}
          </div> : <input placeholder="Search students, classes, reports..." />}
          <div className="topuser">
            <button
              type="button"
              className={`network-status ${network.online ? "online" : "offline"}`}
              onClick={() =>
                network.conflicts
                  ? window.alert(t("Review conflicts in the relevant module"))
                  : network.online && syncOffline((config) => api(config))
              }
              title={t("Synchronization status") + (network.lastSuccessfulSync ? " · Last successful synchronization: " + new Date(network.lastSuccessfulSync).toLocaleString() : "")}
            >
              {network.online ? t("online") : t("offline")}
              {network.pending ? ` · ${network.pending} ${t("pending")}` : ""}
              {network.conflicts
                ? ` · ${network.conflicts} ${t("conflicts")}`
                : ""}
              {network.nativeFailed ? ` · ${network.nativeFailed} require attention` : ""}
            </button>
            {network.nativeFailed > 0 && (
              <button type="button" className="text-btn"
                title="Retry failed background attendance after signing in"
                onClick={() => retryNativeFailed().then(() => emitStatus()).catch(() => window.alert("Reconnect and authenticate before retrying background attendance."))}>
                Retry background sync
              </button>
            )}
            {network.lastSuccessfulSync && (
              <small title={"Last successful background sync: "+new Date(network.lastSuccessfulSync).toLocaleString()}>
                Synced {new Date(network.lastSuccessfulSync).toLocaleString()}
              </small>
            )}
            <label className="language-choice">
              <span className="sr-only">{t("language")}</span>
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setLanguageState(e.target.value);
                }}
                aria-label={t("language")}
              >
                <option value="en">English</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
            <div className="avatar">{initials}</div>
            <div>
              <b>{user.name}</b>
              <small>{user.role}</small>
            </div>
            <button type="button" className="text-btn" onClick={onLogout}>
              Logout
            </button>
          </div>
        </header>

        <main className="content">{college && <nav className="college-breadcrumb" aria-label={t("Breadcrumb")}><button onClick={()=>navigate("Dashboard")}>{t("Dashboard")}</button>{active !== "Dashboard" && <span>/ {t(displayMenuLabel(active,ui))}</span>}</nav>}{content}</main>
      </div>
    </div>
  );
}
