import AcademicWorkflows from "./AcademicWorkflows";
import AcademicResults from "./AcademicResults";
import React, { useEffect, useState } from "react";
import { Menu, X, ArrowLeft, Home, LayoutGrid, LogOut, Search } from "lucide-react";
import { api } from "../api";
import Dashboard from "./Dashboard";
import RoleModule from "./RoleModule";
import ParentTracking from "./ParentTracking";
import LiveSafetyMap from "./LiveSafetyMap";
import Audit from "./Audit";
import StudentSafety from "./StudentSafety";
import NativeTools from "./NativeTools";
import InstitutionSettings from "./InstitutionSettings";
import AccountAdmin from "./AccountAdmin";
import Academic from "./Academic";
import AcademicItems from "./AcademicItems";
import Notices from "./Notices";
import Finance from "./Finance";
import Operations from "./Operations";

export default function Shell({ user, onLogout }) {
  const [menu, setMenu] = useState(["Dashboard"]);
  const [active, setActive] = useState("Dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [menuError, setMenuError] = useState("");
  const [query,setQuery]=useState("");
  const [institution,setInstitution]=useState(null);
  useEffect(()=>{let live=true;api.get("/api/v1/institutions").then(r=>{if(live)setInstitution(r.data[0])}).catch(()=>{});return()=>{live=false}},[user.id,user.tenant_id]);
  const [revision,setRevision]=useState(0);

  useEffect(() => {
    let cancelled = false;

    api.get("/api/v1/navigation")
      .then((response) => {
        if (cancelled) return;
        const items = response.data.items || ["Dashboard"];
        setMenu(items);
        setActive((current) =>
          items.includes(current) ? current : "Dashboard"
        );
        setMenuError("");
      })
      .catch((error) => {
        if (cancelled) return;
        setMenuError(error?.response?.data?.detail || "Unable to load navigation.");
      });

    return () => {
      cancelled = true;
    };
  }, [user.role,revision]);

  let content;

  if (active==="Admissions"&&user.role==="Institution Admin") { content=<AcademicWorkflows key={active} user={user} mode="admissions"/>; } else if (active==="Timetable"&&["Institution Admin","Teacher","Student"].includes(user.role)) { content=<AcademicWorkflows key={active} user={user} mode="timetable"/>; } else if (active==="Courses"&&user.role==="Student") { content=<AcademicWorkflows key={active} user={user} mode="masters"/>; } else if (active==="Leave Request"&&user.role==="Parent / Guardian") { content=<AcademicWorkflows key={active} user={user} mode="leave"/>; } else if (active === "Results" && ["Teacher","Student","Parent / Guardian"].includes(user.role)) { content = <AcademicResults />; } else if (active === "Dashboard") {
    content = <Dashboard user={user} onNavigate={page=>{if(menu.includes(page))setActive(page)}} />;
  } else if ((active==="Library"&&["Institution Admin","Student"].includes(user.role))||(active==="Leave"&&["Teacher","HR"].includes(user.role))) {
    content=<Operations key={active} user={user} title={active}/>;
  } else if (["Fees","Fees & Payments","Payments","Receipts"].includes(active) && ["Institution Admin","Accounts","Student","Parent / Guardian"].includes(user.role)) {
    content=<Finance key={active} user={user} title={active}/>;
  } else if (["Timetable","Homework","Assignments","Exams","Exams & Results"].includes(active) && ["Institution Admin","Teacher","Student","Parent / Guardian"].includes(user.role)) {
    content=<AcademicItems key={active} user={user} title={active}/>;
  } else if ((active==="Attendance" && ["Institution Admin","Teacher","Student","Parent / Guardian"].includes(user.role)) || (user.role==="Institution Admin" && active==="Academics") || (user.role==="Teacher" && ["My Classes","My Students"].includes(active))) {
    content=<><Academic key={active} user={user} title={active}/>{user.role==="Institution Admin"&&active==="Academics"&&<><AcademicWorkflows user={user} mode="masters"/><AcademicWorkflows user={user} mode="leave"/></>}</>;
  } else if (user.role === "Institution Admin" && active === "Users & Roles") {
    content = <AccountAdmin user={user}/>;
  } else if (user.role === "Parent / Guardian" && active === "Live Location") {
    content = <ParentTracking />;
  } else if (user.role === "Campus Admin" && active === "Live Safety Map") {
    content = <LiveSafetyMap />;
  } else if (user.role === "Student" && active === "My Safety") {
    content = <StudentSafety />;
  } else if (
    (user.role === "Auditor" && active === "Audit Trail") ||
    (user.role === "Institution Admin" && active === "Audit")
  ) {
    content = <Audit />;
  } else {
    content = <RoleModule key={active} title={active} user={user} />;
  }

  const initials = user.name
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "GA";

  return (
    <div className="shell">
      <aside id="academy-navigation" className={`sidebar ${mobileMenu ? "mobile-menu-open" : ""}`}>
        <div className="side-brand">
          <div className="mini-mark">G</div>
          <div>
            <b>GAINT</b>
            <small>ACADEMY</small>
          </div>
        </div>

        <div className="institution">
          <b>{institution?.name||"GAINT Academy"}</b>
          <small>{institution?.kind||"Institution"} {institution?.academic_year||""}</small>
        </div>

        {menuError && <div className="sidebar-error" role="alert">{menuError}<button onClick={()=>setRevision(v=>v+1)}>Retry</button></div>}
        <label className="nav-search"><Search size={16}/><input aria-label="Filter modules" placeholder="Find a module" value={query} onChange={e=>setQuery(e.target.value)}/></label>

        <nav className="menu" aria-label="Role navigation">
          {menu.filter(item=>item.toLowerCase().includes(query.toLowerCase())).map((item) => (
            <button
              key={item}
              type="button"
              className={active === item ? "active" : ""}
              aria-current={active === item ? "page" : undefined}
              onClick={() => { setActive(item); setMobileMenu(false); }}
            >
              {item}
            </button>
          ))}
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <button type="button" className="mobile-nav-toggle" aria-label={mobileMenu ? "Close navigation" : "Open navigation"} aria-expanded={mobileMenu} aria-controls="academy-navigation" onClick={() => setMobileMenu(v => !v)}>{mobileMenu ? <X size={22}/> : <Menu size={22}/>}</button>
          <div className="workspace-heading"><b>GAINT Academy</b><small>{active}</small></div>
          <div className="topuser">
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

        <main className="content">{active !== "Dashboard" && <button type="button" className="mobile-back" onClick={() => { setActive("Dashboard"); setMobileMenu(false); }}><ArrowLeft size={18}/> Dashboard</button>}{content}{active === "Dashboard" && user.role==="Institution Admin" && <InstitutionSettings institution={institution} onChange={setInstitution}/>}{active === "Dashboard" && <Notices user={user}/>}{active === "Dashboard" && <NativeTools />}</main>
        <nav className="mobile-tabbar" aria-label="Mobile shortcuts"><button aria-current={active==="Dashboard"?"page":undefined} onClick={()=>{setActive("Dashboard");setMobileMenu(false)}}><Home size={20}/>Home</button><button aria-expanded={mobileMenu} onClick={()=>setMobileMenu(v=>!v)}><LayoutGrid size={20}/>Modules</button><button onClick={onLogout}><LogOut size={20}/>Logout</button></nav>
      </div>
    </div>
  );
}
