import { attachNativeLinks } from "../native-links.js";
import {cancelNativeSync, retryNativeFailed} from "../native-sync.js";
import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { observeTables } from "../responsive-tables.js";
import { session } from "../session.js";
import { consumePushNavigation } from "../push-registration.js";
import { emitStatus, offlineStatus, syncOffline } from "../offline.js";
import { getLanguage, setLanguage, t } from "../i18n.js";
import { getInstitutionUI } from "../institutionUI.js";
import {
  Menu,
  X,
  ArrowLeft,
  Home,
  LayoutGrid,
  LogOut,
  Search,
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
    content = <Dashboard user={user} />;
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
    <div className="shell">
      <aside className="sidebar">
        <div className="side-brand">
          <div className="mini-mark">G</div>
          <div>
            <b>GAINT</b>
            <small>ACADEMY</small>
          </div>
        </div>

        <div className="institution">
          <b>GAINT Demo University</b>
          <small>Academic Year 2026-27</small>
        </div>

        {menuError && <div className="sidebar-error">{menuError}</div>}

        <div className="menu">
          {menu.map((item) => (
            <button
              key={item}
              type="button"
              className={active === item ? "active" : ""}
              onClick={() => setActive(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <input placeholder="Search students, classes, reports..." />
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

        <main className="content">{content}</main>
      </div>
    </div>
  );
}
