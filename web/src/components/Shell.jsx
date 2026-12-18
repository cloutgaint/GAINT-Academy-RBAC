import { attachNativeLinks } from "../native-links.js";
import {cancelNativeSync, retryNativeFailed} from "../native-sync.js";
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { observeTables } from "../responsive-tables.js";
import {
  Menu,
  X,
  ArrowLeft,
  Home,
  LayoutGrid,
  LogOut,
  Search,
  Moon,
  ChevronDown,
  Sun,
  BookOpen, Users, CalendarDays, ClipboardList, GraduationCap, Bell, FileText, MessageCircle, Link2, Video, Images, Newspaper, Mail, Gift, Bus, Wallet, ShieldCheck, Library, Building2, Settings, UserRound, Clock, HeartPulse,
} from "lucide-react";
import { api } from "../api";
import Dashboard from "./Dashboard";
import RoleModule from "./RoleModule";
import AccessControl, { PermissionMatrix } from "./AccessControl";
import { backgroundTracking } from "../background-tracking.js";
import { session } from "../session.js";
import {
  stopPush,
  configurePush,
  consumePushNavigation,
} from "../push-registration.js";
import {
  clearOfflineScope,
  emitStatus,
  offlineStatus,
  resolveOfflineConflicts,
  syncOffline,
} from "../offline.js";
import { getLanguage, setLanguage, t } from "../i18n.js";

const IdentityDocuments = lazy(() => import("./IdentityDocuments"));
const Transport = lazy(() => import("./Transport"));
const Communication = lazy(() => import("./Communication"));
const ComplianceWorkspace = lazy(() => import("./ComplianceWorkspace"));
const HRWorkspace = lazy(() => import("./HRWorkspace"));
const AcademicWorkflows = lazy(() => import("./AcademicWorkflows"));
const AcademicResults = lazy(() => import("./AcademicResults"));
const LiveSafetyMap = lazy(() => import("./LiveSafetyMap"));
const Audit = lazy(() => import("./Audit"));
const StudentSafety = lazy(() => import("./StudentSafety"));
const NativeTools = lazy(() => import("./NativeTools"));
const InstitutionSettings = lazy(() => import("./InstitutionSettings"));
const AccountAdmin = lazy(() => import("./AccountAdmin"));
const Academic = lazy(() => import("./Academic"));
const AcademicItems = lazy(() => import("./AcademicItems"));
const Notices = lazy(() => import("./Notices"));
const Finance = lazy(() => import("./Finance"));
const FinanceLedger = lazy(() => import("./FinanceLedger"));
const Operations = lazy(() => import("./Operations"));
const RoleWorkflows = lazy(() => import("./RoleWorkflows"));
const StudentDirectory = lazy(() => import("./StudentDirectory"));
const CommunityWorkspace = lazy(() => import("./CommunityWorkspace"));
const COMMUNITY_PAGES = [
  "K-Links",
  "Webinars",
  "Campus Tube",
  "Photo Gallery",
  "Feedback Surveys",
  "Extra Curricular",
  "Discussion Forum",
  "Question Banks",
  "Campus News",
  "E-Circulars",
  "Mailing Groups",
  "Birthday Greetings",
];
const ParentTracking = lazy(() => import("./ParentTracking"));

const UNIVERSITY_NAV_LABELS = {
  "Institution Admin": {
    "Staff": "Faculty & Staff",
    "Admissions": "Admissions & Enrollment",
    "Academics": "Schools, Programs & Curriculum",
    "Exams & Results": "Assessment & Academic Records",
    "Communication": "University Communication",
    "Learning / LMS": "Digital Learning",
    "Events": "Research & Events",
    "Grievance": "Student Support",
    "Fees & Payments": "Student Finance",
    "Transport": "Campus Services",
    "Hostel": "Residence / Hostel",
    "Inventory & Assets": "University Assets",
    "Health": "Health & Wellness",
    "Reports": "Institutional Reports",
    "Users & Roles": "Identity & Roles"
  },
  "Teacher": {
    "My Classes": "My Courses",
    "My Students": "Advisees",
    "Timetable": "Courses",
    "Homework": "Coursework",
    "Assignments": "Assessments",
    "Exams": "Examinations",
    "Results": "Academic Records",
    "Teacher Notes": "Faculty Notes",
    "Communication": "University Communication",
    "Events": "Research & Events"
  },
  "Student": {
    "My Profile": "My Program",
    "Homework": "Coursework",
    "Assignments": "Assessments",
    "Exams": "Examinations",
    "Results": "Academic Records",
    "Fees": "Student Finance",
    "Transport": "Campus Services",
    "Events": "Research & Events",
    "Grievance": "Student Support",
    "My Safety": "Campus Safety"
  },
  "Parent / Guardian": {
    "My Children": "Student Overview",
    "Homework": "Coursework",
    "Results": "Academic Records",
    "Fees": "Student Finance",
    "Transport": "Campus Services",
    "Live Location": "Campus Services / Location",
    "Events": "Research & Events",
    "Grievance": "Student Support"
  },
  "Accounts": {
    "Fees": "Student Finance",
    "Payments": "Student Payments",
    "Receipts": "Receipts & Statements",
    "Concessions": "Scholarships & Financial Aid",
    "Reconciliation": "Finance Reconciliation",
    "Finance Reports": "Financial Analytics"
  },
  "HR": {
    "Staff": "Faculty & Staff Directory",
    "Documents": "Faculty & Staff Records",
    "Recruitment": "Talent Acquisition",
    "Performance": "Faculty & Staff Performance",
    "HR Reports": "Workforce Analytics"
  },
  "Campus Admin": {
    "Staff": "Faculty & Staff",
    "Campus Attendance": "Campus Presence",
    "Transport": "Campus Services",
    "Live Safety Map": "Campus Safety Operations",
    "Assets": "Facilities & Assets",
    "Events": "Research & Events",
    "Grievance": "Student Support",
    "Reports": "Institutional Reports"
  },
  "Auditor": {
    "Compliance": "Governance & Compliance",
    "Exception Reports": "Risk & Exceptions",
    "Evidence": "Audit Evidence",
    "Export Reports": "Audit Reports"
  }
};

function navigationIcon(item) {
  const exact = {"Dashboard":Home,"K-Links":Link2,"Webinars":Video,"Campus Tube":Video,"Photo Gallery":Images,"Feedback Surveys":ClipboardList,"Extra Curricular":CalendarDays,"Discussion Forum":MessageCircle,"Question Banks":BookOpen,"Campus News":Newspaper,"E-Circulars":FileText,"Mailing Groups":Mail,"Birthday Greetings":Gift};
  if (exact[item]) return exact[item];
  const rules = [[/attendance|timetable|schedule|leave/i,Clock],[/exam|result|grade/i,GraduationCap],[/library/i,Library],[/transport|bus/i,Bus],[/finance|fee|payment|account/i,Wallet],[/safety|audit|compliance|permission/i,ShieldCheck],[/health/i,HeartPulse],[/notification|notice/i,Bell],[/communication|message/i,MessageCircle],[/student|parent|staff|teacher|user/i,Users],[/class|academic|homework|assignment|learning/i,BookOpen],[/event|meeting/i,CalendarDays],[/document|report|note/i,FileText],[/hostel|campus|institution/i,Building2],[/setting/i,Settings]];
  return rules.find(([pattern]) => pattern.test(item))?.[1] || LayoutGrid;
}
const BRAND_VARS = {
  primary_color: "--brand-primary",
  on_primary: "--brand-on-primary",
  accent_color: "--brand-accent",
  on_accent: "--brand-on-accent",
};
function applyBranding(b) {
  const root = document.documentElement;
  Object.entries(BRAND_VARS).forEach(([k, v]) => {
    if (b?.[k]) root.style.setProperty(v, b[k]);
    else root.style.removeProperty(v);
  });
}

export default function Shell({ user, onLogout, onUserChange, onDeleteAccount }) {
  const [menu, setMenu] = useState(["Dashboard"]);
  const [active, setActive] = useState("Dashboard");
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
  const [query, setQuery] = useState("");
  const [institution, setInstitution] = useState(null);
  const institutionType = String(
    user.institution?.institution_type || institution?.kind || "",
  ).toLowerCase();

  const universityWeb = institutionType === "university" && !globalThis.Capacitor?.isNativePlatform?.();
  const schoolWeb = institutionType === "school" && !globalThis.Capacitor?.isNativePlatform?.();
  const collegeWeb = institutionType === "college" && !globalThis.Capacitor?.isNativePlatform?.();
  const [universityDark,setUniversityDark]=useState(()=>{try{return localStorage.getItem("gaint.university.web.theme")==="dark"}catch{return false}});
  useEffect(()=>{if(universityWeb){try{localStorage.setItem("gaint.university.web.theme",universityDark?"dark":"light")}catch{}}},[universityWeb,universityDark]);
  const [schoolDark,setSchoolDark]=useState(()=>{try{return globalThis.localStorage?.getItem("gaint.school.web.theme")==="dark"}catch{return false}});
  useEffect(()=>{if(schoolWeb){try{globalThis.localStorage?.setItem("gaint.school.web.theme",schoolDark?"dark":"light")}catch{}}},[schoolWeb,schoolDark]);
  const [collegeDark, setCollegeDark] = useState(() => {
    try { return globalThis.localStorage?.getItem("gaint.college.web.theme") === "dark"; }
    catch { return false; }
  });
  useEffect(() => {
    if (!collegeWeb) return;
    try { globalThis.localStorage?.setItem("gaint.college.web.theme", collegeDark ? "dark" : "light"); }
    catch { /* Storage may be unavailable. */ }
  }, [collegeWeb, collegeDark]);
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    api
      .get("/api/v1/institutions", { signal: controller.signal })
      .then((r) => {
        if (live) setInstitution(r.data[0]);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      live = false;
    };
  }, [user.id, user.tenant_id]);
  const [revision, setRevision] = useState(0);
  const [network, setNetwork] = useState({
    online: navigator.onLine,
    pending: 0,
    conflicts: 0,
    lastSuccessfulSync: null,
    nativeFailed: 0,
  });
  const [language, setLanguageState] = useState(getLanguage());
  const menuLabel = item => t(universityWeb ? (UNIVERSITY_NAV_LABELS[user.role]?.[item] || item) : item);
  const collegeFilteredMenu = useMemo(() => {
    if (!collegeWeb) return null;
    const term = query.trim().toLowerCase();
    return term ? menu.filter(item => [item,t(item),menuLabel(item)].some(label => label.toLowerCase().includes(term))) : menu;
  }, [collegeWeb, menu, query, language, revision]);
  useEffect(() => {
    let active = true;
    const status = (event) => {
      if (active) setNetwork(event.detail);
    };
    const refresh = () => {
      setLanguageState(getLanguage());
      setRevision((v) => v + 1);
    };
    const connectivity = () => emitStatus();
    window.addEventListener("gaint:offline-status", status);
    window.addEventListener("gaint:language", refresh);
    window.addEventListener("online", connectivity);
    window.addEventListener("offline", connectivity);
    offlineStatus()
      .then((value) => {
        if (active) setNetwork(value);
      })
      .catch(() => {});
    return () => {
      active = false;
      window.removeEventListener("gaint:offline-status", status);
      window.removeEventListener("gaint:language", refresh);
      window.removeEventListener("online", connectivity);
      window.removeEventListener("offline", connectivity);
    };
  }, []);

  const contentRef = useRef(null);
  const mobileNavObserver = useRef(null);
  useEffect(() => () => mobileNavObserver.current?.disconnect(), []);
  useEffect(() => observeTables(contentRef.current), []);
  useEffect(() => {
    if (!mobileMenu) return;
    const close = (e) => {
      if (e.key === "Escape") setMobileMenu(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [mobileMenu]);
  const [branding, setBranding] = useState(null);
  const [scopes, setScopes] = useState([]);
  const [scopeError, setScopeError] = useState("");
  const [switching, setSwitching] = useState(false);
  const switchLock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    api
      .get("/api/v1/institutions/current/branding", {
        signal: controller.signal,
      })
      .then((r) => {
        if (live) {
          setBranding(r.data);
          applyBranding(r.data);
        }
      })
      .catch(() => {});
    return () => {
      controller.abort();
      live = false;
      applyBranding(null);
    };
  }, [user.tenant_id]);
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    api
      .get("/api/v1/session/scopes", { signal: controller.signal })
      .then((r) => {
        if (live) setScopes(r.data.scopes || []);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      live = false;
    };
  }, [user.id, user.tenant_id, user.campus_id]);
  // A remembered institution/campus may differ from the login response; trust the token.
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    const expected = session.getToken();
    api
      .get("/api/v1/auth/me", { signal: controller.signal })
      .then((r) => {
        const m = r.data;
        if (
          live &&
          session.getToken() === expected &&
          onUserChange &&
          (m.tenant_id !== user.tenant_id ||
            m.campus_id !== user.campus_id ||
            m.role !== user.role)
        )
          onUserChange(m);
      })
      .catch(() => {});
    return () => {
      live = false;
      controller.abort();
    };
  }, []);
  async function switchScope(tenant_id, campus_id) {
    if (switchLock.current) return;
    switchLock.current = true;
    setSwitching(true);
    setScopeError("");
    const expected = session.getToken();
    let transitionStarted = false;
    try {
      if (!navigator.onLine)
        throw new Error("Connect to the internet before switching institution");
      const queued = await offlineStatus();
      if (
        (queued.pending || queued.conflicts) &&
        !window.confirm(
          "Unsynchronized records will be removed when switching institution. Continue?",
        )
      )
        return;
      if (session.getToken() !== expected) throw new Error("Session changed");
      transitionStarted = true;
      await backgroundTracking.stop();
      await stopPush();
      const { data } = await api.post("/api/v1/session/switch", {
        tenant_id: Number(tenant_id),
        ...(campus_id ? { campus_id: Number(campus_id) } : {}),
      });
      if (session.getToken() !== expected)
        throw new Error("Session changed during switch");
      if (
        !data.user ||
        data.user.id !== user.id ||
        Number(data.user.tenant_id) !== Number(tenant_id) ||
        (campus_id && Number(data.user.campus_id) !== Number(campus_id))
      )
        throw new Error("Invalid institution scope response");
      await clearOfflineScope();
      await cancelNativeSync();
      if (session.getToken() !== expected)
        throw new Error("Session changed during cleanup");
      const refresh = session.getRefreshToken?.();
      if (refresh && session.setTokens)
        await session.setTokens(data.access_token, refresh);
      else await session.setToken(data.access_token);
      configurePush(data.user);
      onUserChange?.(data.user);
    } catch (e) {
      if (transitionStarted && session.getToken() === expected) {
        try {
          await session.clearToken(expected);
        } catch {
          window.dispatchEvent(new Event("gaint:session-storage-error"));
        }
        configurePush(null);
        await clearOfflineScope().catch(() => {});
        window.dispatchEvent(new Event("gaint:session-expired"));
      }
      setScopeError(
        typeof e?.response?.data?.detail === "string"
          ? e.response.data.detail
          : e?.message || "Unable to switch institution",
      );
    } finally {
      switchLock.current = false;
      setSwitching(false);
    }
  }
  const scopeKey = (s) => `${s.tenant_id}:${s.campus_id}`;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    api
      .get("/api/v1/navigation", { signal: controller.signal })
      .then((response) => {
        if (cancelled) return;
        const authorizedItems = response.data.items || ["Dashboard"];
        // Presentation-only exclusions; API authorization remains authoritative.
        const commonExclusions = [
          "Notifications", "Identity & Documents", "K-Links", "Webinars",
          "Campus Tube", "Photo Gallery", "Feedback Surveys", "Extra Curricular",
          "Discussion Forum", "Question Banks", "Campus News", "E-Circulars",
        ];
        const staffExtras = ["Mailing Groups", "Birthday Greetings"];
        const schoolOrCollege = schoolWeb || collegeWeb;
        const roleExclusions = new Map([
          ["Institution Admin", ["Payroll", ...staffExtras, ...(!schoolOrCollege ? ["Timetable"] : [])]],
          ["Teacher", [...staffExtras, ...(schoolOrCollege ? ["Learning Materials", "Parent-Teacher Meetings"] : [])]],
          ["Student", schoolOrCollege ? ["Learning Materials", "Online Exams"] : []],
          ["Parent / Guardian", schoolOrCollege ? ["Parent-Teacher Meetings"] : []],
          ["Accounts", []],
          ["HR", ["Payroll"]],
          ["Campus Admin", ["Hostel", "Health", "Online Exams", "Learning Materials"]],
          ["Auditor", []],
        ]);
        const exclusions = (schoolOrCollege || universityWeb) && roleExclusions.has(user.role)
          ? new Set([...commonExclusions, ...roleExclusions.get(user.role)])
          : null;
        const items = exclusions
          ? authorizedItems.filter(item => !exclusions.has(item))
          : authorizedItems;
        setMenu(items);
        setActive((current) =>
          items.includes(current) ? current : "Dashboard",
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
      controller.abort();
      cancelled = true;
    };
  }, [user.id, user.tenant_id, user.campus_id, user.role, revision, schoolWeb, collegeWeb, universityWeb]);

  let content;

  if (
    active === "Students" ||
    (user.role === "Parent / Guardian" && active === "My Children") ||
    (user.role === "Teacher" && active === "My Students")
  ) {
    content = (
      <StudentDirectory
        user={user}
        title={active}
        onManageAccounts={
          menu.includes("Users & Roles")
            ? () => setActive("Users & Roles")
            : undefined
        }
      />
    );
  } else if (active === "Staff" && user.role === "Campus Admin") {
    content = <StudentDirectory user={user} title={active} staff />;
  } else if (COMMUNITY_PAGES.includes(active)) {
    content = <CommunityWorkspace user={user} title={active} />;
  } else if (
    active === "Institution Settings" &&
    user.role === "Institution Admin"
  ) {
    content = (
      <InstitutionSettings
        institution={institution}
        onChange={setInstitution}
        onBrandingChange={(b) => {
          setBranding(b);
          applyBranding(b);
        }}
        onSwitch={(t) => switchScope(t)}
      />
    );
  } else if (
    (user.role === "HR" &&
      [
        "Staff",
        "Attendance",
        "Leave",
        "Documents",
        "Recruitment",
        "Performance",
        "HR Reports",
        "Payroll",
      ].includes(active)) ||
    (user.role === "Institution Admin" && ["Staff", "Payroll"].includes(active))
  ) {
    content = (
      <>
        <HRWorkspace key={active + user.tenant_id} user={user} title={active} />
        {active === "Leave" && (
          <Operations key="staff-leave" user={user} title={active} />
        )}
      </>
    );
  } else if (active === "Campus Attendance" && user.role === "Campus Admin") {
    content = (
      <Academic collegeWeb={collegeWeb || universityWeb || schoolWeb}
        key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${active}`}
        user={user}
        title={active}
      />
    );
  } else if (
    user.role === "Auditor" &&
    ["Compliance", "Exception Reports", "Evidence", "Export Reports"].includes(
      active,
    )
  ) {
    content = (
      <>
        <ComplianceWorkspace key={active} user={user} title={active} />
        {active === "Compliance" && <PermissionMatrix readOnly />}
      </>
    );
  } else if (active === "Admissions" && user.role === "Institution Admin") {
    content = <AcademicWorkflows key={active} user={user} mode="admissions" />;
  } else if (
    active === "Timetable" &&
    ["Institution Admin", "Teacher", "Student"].includes(user.role)
  ) {
    content = <AcademicWorkflows key={active} user={user} mode="timetable" />;
  } else if (active === "Courses" && user.role === "Student") {
    content = <AcademicWorkflows key={active} user={user} mode="masters" />;
  } else if (active === "Leave Request" && user.role === "Parent / Guardian") {
    content = <AcademicWorkflows key={active} user={user} mode="leave" />;
  } else if (
    active === "Results" &&
    ["Teacher", "Student", "Parent / Guardian"].includes(user.role)
  ) {
    content = <AcademicResults collegeWeb={collegeWeb || universityWeb || schoolWeb} />;
  } else if (["Communication", "Messages", "Notifications"].includes(active)) {
    content = (
      <>
        <Communication
          key={active + user.tenant_id + user.campus_id}
          user={user}
        />
        {[
          "Institution Admin",
          "Teacher",
          "Student",
          "Parent / Guardian",
        ].includes(user.role) && (
          <RoleWorkflows collegeWeb={collegeWeb || universityWeb || schoolWeb}
            key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${active}`}
            title={active}
            user={user}
          />
        )}
      </>
    );
  } else if (active === "Dashboard") {
    content = (
      <Dashboard universityWeb={universityWeb}
        collegeWeb={collegeWeb}
        user={user}
        onNavigate={(page) => {
          if (menu.includes(page)) {
            setActive(page);
            if (schoolWeb||collegeWeb||universityWeb) { setQuery(""); setMobileMenu(false); }
          }
        }}
      />
    );
  } else if (
    (active === "Library" &&
      ["Institution Admin", "Student"].includes(user.role)) ||
    (active === "Leave" && ["Teacher", "HR"].includes(user.role))
  ) {
    content = <Operations key={active} user={user} title={active} />;
  } else if (
    ["Fees", "Fees & Payments", "Payments", "Receipts"].includes(active) &&
    ["Institution Admin", "Accounts", "Student", "Parent / Guardian"].includes(
      user.role,
    )
  ) {
    content = (
      <>
        <Finance key={active} user={user} title={active} />
        {["Institution Admin", "Accounts"].includes(user.role) && (
          <FinanceLedger key={active + "ledger"} user={user} title={active} />
        )}
      </>
    );
  } else if (
    user.role === "Accounts" &&
    ["Concessions", "Refunds", "Reconciliation", "Finance Reports"].includes(
      active,
    )
  ) {
    content = <FinanceLedger key={active} user={user} title={active} />;
  } else if (
    [
      "Timetable",
      "Homework",
      "Assignments",
      "Exams",
      "Exams & Results",
    ].includes(active) &&
    ["Institution Admin", "Teacher", "Student", "Parent / Guardian"].includes(
      user.role,
    )
  ) {
    content = (
      <>
        <AcademicItems collegeWeb={collegeWeb || universityWeb || schoolWeb} key={active} user={user} title={active} />
        {["Exams", "Exams & Results"].includes(active) &&
          ["Teacher", "Institution Admin"].includes(user.role) && (
            <RoleWorkflows collegeWeb={collegeWeb || universityWeb || schoolWeb}
              key={active + "-online"}
              title="Online Exams"
              user={user}
            />
          )}
      </>
    );
  } else if (
    (active === "Attendance" &&
      ["Institution Admin", "Teacher", "Student", "Parent / Guardian"].includes(
        user.role,
      )) ||
    (user.role === "Institution Admin" && active === "Academics") ||
    (user.role === "Teacher" && ["My Classes", "My Students"].includes(active))
  ) {
    content = (
      <>
        <Academic collegeWeb={collegeWeb || universityWeb || schoolWeb} key={active} user={user} title={active} />
        {user.role === "Institution Admin" && active === "Academics" && (
          <>
            <AcademicWorkflows user={user} mode="masters" />
            <AcademicWorkflows user={user} mode="leave" />
          </>
        )}
      </>
    );
  } else if (user.role === "Institution Admin" && active === "Users & Roles") {
    content = (
      <>
        <AccountAdmin user={user} collegeWeb={collegeWeb || universityWeb || schoolWeb} />
        <AccessControl />
      </>
    );
  } else if (user.role === "Parent / Guardian" && active === "Live Location") {
    content = <ParentTracking collegeWeb={collegeWeb} />;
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
  } else if (user.role === "Student" && active === "My Safety") {
    content = <StudentSafety />;
  } else if (
    (user.role === "Auditor" && active === "Audit Trail") ||
    (user.role === "Institution Admin" && active === "Audit")
  ) {
    content = (
      <>
        <Audit />
        {user.role === "Institution Admin" && (
          <ComplianceWorkspace user={user} title="Audit" />
        )}
      </>
    );
  } else if (
    user.role === "Campus Admin" &&
    [
      "Inventory",
      "Assets",
      "Visitors",
      "Events",
      "Grievance",
      "Hostel",
      "Health",
      "Online Exams",
      "Learning Materials",
      "Reports",
    ].includes(active)
  ) {
    content = (
      <RoleWorkflows collegeWeb={collegeWeb || universityWeb || schoolWeb}
        key={active}
        title={
          ["Inventory", "Assets"].includes(active)
            ? "Inventory & Assets"
            : active
        }
        user={user}
      />
    );
  } else if (
    [
      "My Profile",
      "Online Exams",
      "Learning Materials",
      "Learning / LMS",
      "Teacher Notes",
      "Communication",
      "Messages",
      "Parent-Teacher Meetings",
      "Notifications",
      "Events",
      "Grievance",
      "Transport",
      "Hostel",
      "Inventory & Assets",
      "Visitors",
      "Health",
      "Reports",
    ].includes(active) &&
    ["Institution Admin", "Teacher", "Student", "Parent / Guardian"].includes(
      user.role,
    )
  ) {
    content = <RoleWorkflows collegeWeb={collegeWeb || universityWeb || schoolWeb} key={active} title={active} user={user} />;
  } else {
    content = <RoleModule universityWeb={universityWeb} key={active} title={active} user={user} collegeWeb={collegeWeb} />;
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
    <div
      className={`shell${institutionType ? ` institution-${institutionType}` : ""}${schoolWeb ? ` school-web${schoolDark ? " school-dark" : ""}` : ""}${collegeWeb ? ` college-web${collegeDark ? " college-dark" : ""}` : ""}${universityWeb ? ` university-web${universityDark ? " university-dark" : ""}` : ""}`}
    >
      {schoolWeb && <style>{`

.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.college-studentsafety,.live-safety-map-workspace,.college-hrworkspace,.college-reportcards-detail,.settings-section,.audit-workspace){gap:14px;min-width:0}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.college-hrworkspace,.college-reportcards-detail,.settings-section,.audit-workspace) .record-form{padding:14px;background:var(--s-bg);border:1px solid var(--s-border);border-radius:10px}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.settings-section) .record-form>button:not([type=button]){background:#2563eb;color:#fff;border:1px solid #2563eb;border-radius:9px;min-height:44px}
.school-web :is(.finance-ledger-workspace,.college-hrworkspace) .bg-slate-100{padding:14px;background:var(--s-soft);color:var(--s-text);border-radius:10px}
.school-web .tracking-grid .child-card{background:var(--s-surface);color:var(--s-text);border:1px solid var(--s-border);padding:12px}
.school-web .tracking-grid .child-card:is(.active,[aria-pressed=true]){border-color:var(--s-accent);background:var(--s-soft)}
.school-web .tracking-grid .child-card:hover{border-color:var(--s-accent)}
.school-web .settings-section .row-form{padding:10px 0;border-bottom:1px solid var(--s-border)}
.school-web .settings-section .perm-table th{background:var(--s-soft);color:var(--s-text)}
.school-web .settings-section .brand-preview{max-width:100%;overflow-wrap:anywhere}
.school-web :is(.audit-workspace,.college-reportcards-detail) :is(pre,code){white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.college-studentsafety,.settings-section,.audit-workspace) .table-scroll>p{padding:16px;text-align:center;color:var(--s-muted)}
@media(max-width:600px){.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.settings-section,.audit-workspace) .record-form{padding:10px}.school-web .settings-section .row-form>*{max-width:100%}.school-web .tracking-grid .child-card{padding:10px}}


.school-web :is(.college-communication,.college-communityworkspace,.college-notices){padding:20px;gap:14px}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices)>h1{margin:0;font-size:22px;font-weight:650}
.school-web :is(.college-communication,.college-communityworkspace)>p[role=status]:empty{display:none}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) .record-form{padding:14px;background:var(--s-bg);border:1px solid var(--s-border);border-radius:10px}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) .record-form>h2{grid-column:1/-1;margin:0}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) .record-form>button:not([type=button]){background:#2563eb;color:#fff;border:1px solid #2563eb;min-height:44px;border-radius:9px}
.school-web .college-communication article{display:grid;gap:8px;margin:0;border-inline-start:3px solid var(--s-accent)}
.school-web .college-communication article p{margin:0}
.school-web .college-communication article button{justify-self:start;min-height:40px}
.school-web .college-communication label.flex{align-items:center;gap:8px;min-height:36px}
.school-web .college-communityworkspace article.panel{padding:14px;margin:0;background:var(--s-surface)}
.school-web .college-communityworkspace article.panel p{margin-block:8px}
.school-web .content .page-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.school-web .content .page-actions button{min-height:40px;border-radius:9px}
.school-web .content .inline-form{display:flex;flex-wrap:wrap;align-items:end;gap:10px;min-width:0}
.school-web .content .inline-form>*{min-width:0;max-width:100%}
.school-web .content .record-form-heading{grid-column:1/-1;display:flex;align-items:center;gap:8px}
.school-web .content button.primary{background:#2563eb;color:#fff;border-color:#2563eb}
.school-web .content button.primary:hover:not(:disabled){background:#1d4ed8}
@media(max-width:600px){.school-web :is(.college-communication,.college-communityworkspace,.college-notices){padding:12px;gap:12px}.school-web .content .inline-form>*{flex-basis:100%}.school-web .content .page-actions button{min-height:44px}}


.school-web :is(.academic-group-workspace,.college-academic-items,.college-results){padding:20px;gap:16px}
.school-web :is(.academic-group-workspace,.college-academic-items,.college-results)>h1{margin:0;font-size:22px;font-weight:650}
.school-web :is(.college-academic-items,.college-results)>label,.school-web .academic-group-picker{display:grid;gap:6px;width:100%;max-width:440px;font-weight:500}
.school-web :is(.college-academic-items,.college-results,.academic-group-workspace) .academic-group-picker,.school-web :is(.college-academic-items,.college-results)>label{min-width:0}
.school-web :is(.college-academic-items,.college-results)>label select,.school-web .academic-group-picker :is(select,input){width:100%;min-height:44px;border-radius:9px}
.school-web :is(.academic-group-workspace,.college-academic-items,.college-results) .record-form{padding:14px;background:var(--s-bg);border:1px solid var(--s-border);border-radius:10px}
.school-web :is(.academic-group-workspace,.college-academic-items,.college-results) .record-form>button:not([type=button]),.school-web :is(.academic-group-workspace,.college-academic-items,.college-results) .record-form button[type=submit]{background:#2563eb;color:#fff;border:1px solid #2563eb;min-height:44px;border-radius:9px}
.school-web :is(.academic-group-workspace,.college-academic-items,.college-results) .table-scroll>p{padding:20px 12px;text-align:center;color:var(--s-muted);margin:0}
.school-web .college-results-hint{display:block;padding:14px;border:1px dashed var(--s-border);border-radius:10px;background:var(--s-bg);color:var(--s-muted);margin:0}
.school-web .academic-ticket-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.school-web .academic-ticket-actions>div{flex-basis:100%;min-width:0;overflow-x:auto}
.school-web .academic-ticket-actions>button{min-height:44px;border-radius:9px}
.school-web .academic-group-workspace .plain-list li{background:var(--s-surface);color:var(--s-text)}
.school-web .college-attendance-workspace .attendance-state{min-width:64px;text-align:center}
@media(max-width:600px){.school-web :is(.academic-group-workspace,.college-academic-items,.college-results){padding:12px;gap:12px}.school-web :is(.academic-group-workspace,.college-academic-items,.college-results)>h1{font-size:20px}.school-web .academic-ticket-actions>button{flex:1 1 140px}}


.school-web .content .panel>h1{font-size:22px;font-weight:650;line-height:1.35;margin:0 0 14px;color:var(--s-text)}
.school-web .content .table-scroll table{width:100%;border-collapse:collapse}
.school-web .content .table-scroll th{background:var(--s-soft);color:var(--s-text);font-weight:600;text-align:start}
.school-web .content .table-scroll tbody tr:hover{background:var(--s-soft)}
.school-web .content :is(.record-pagination,.college-table-pagination){justify-content:flex-end;gap:8px}
.school-web .content :is(.record-pagination,.college-table-pagination) :is(button,select){background:var(--s-surface);color:var(--s-text);border:1px solid var(--s-border)}
.school-web .content :is(.record-form,.form-grid,.row-form) :is(input:not([type=checkbox]):not([type=radio]),select,textarea):focus{border-color:var(--s-accent);outline:2px solid var(--s-accent);outline-offset:1px}
.school-web .content :is(.record-form,.form-grid,.row-form) label{font-weight:500;font-size:14px;line-height:1.4}
.school-web .content :is(.record-toolbar,.form-actions) button{min-height:40px;border-radius:9px}
.school-web .content .record-search{min-width:0;max-width:100%}
.school-web .content .record-search input{min-width:0;width:100%}
.school-web .content :is(.record-empty,.empty-cell){padding:24px 12px;text-align:center;color:var(--s-muted)}
@media(max-width:600px){.school-web .content .panel>h1{font-size:20px}.school-web .content .record-search{flex:1 1 100%}.school-web .content :is(.record-pagination,.college-table-pagination){justify-content:flex-start}.school-web .content :is(.record-pagination,.college-table-pagination,.form-actions) button{min-height:44px}}


.school-web :is(.college-hrworkspace,.college-reportcards-detail,.settings-section,.audit-workspace,.college-complianceworkspace-detail,.college-workflow){display:grid;gap:12px;min-width:0;max-width:100%;box-sizing:border-box}
.school-web :is(.college-hrworkspace,.college-reportcards-detail,.settings-section,.audit-workspace,.college-complianceworkspace-detail,.college-workflow) :is(h2,h3){font-size:18px;line-height:1.4;margin:0 0 8px;overflow-wrap:anywhere;color:var(--s-text)}
.school-web .college-hrworkspace .grid-cols-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px}
.school-web .college-hrworkspace .bg-slate-100{background:var(--s-soft);color:var(--s-text);border:1px solid var(--s-border);border-radius:10px;overflow-wrap:anywhere}
.school-web .settings-section :is(.tree-wrap,.checklist,.plain-list){min-width:0;max-width:100%;overflow-wrap:anywhere}
.school-web .settings-section .tree-wrap{overflow:auto;overscroll-behavior-inline:contain}
.school-web .settings-section .perm-table{min-width:640px}
.school-web .settings-section .chip{display:inline-block;padding:4px 8px;border-radius:8px;background:var(--s-soft);color:var(--s-text)}
.school-web .settings-section .chip-granted{background:#dcfce7;color:#166534}
.school-web .settings-section .chip-denied{background:#fee2e2;color:#991b1b}
.school-web :is(.record-form,.form-grid){display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px;align-items:end;min-width:0}
.school-web :is(.record-form,.form-grid)>label{display:flex;flex-direction:column;gap:6px;min-width:0}
.school-web :is(.record-form,.form-grid)>label:has(input:is([type=checkbox],[type=radio])){flex-direction:row;align-items:center}
.school-web :is(.record-form,.form-grid)>:is(fieldset,section,p,[role=alert],.form-actions){grid-column:1/-1;min-width:0}
.school-web :is(.record-form,.form-grid,.row-form) :is(input:not([type=checkbox]):not([type=radio]),select,textarea){min-height:44px;max-width:100%;min-width:0;box-sizing:border-box;border-radius:9px}
.school-web :is(.record-form,.form-grid) textarea{min-height:96px;resize:vertical}
.school-web input[type=file]{max-width:100%;overflow:hidden}
.school-web input:is([type=checkbox],[type=radio]){accent-color:var(--s-accent)}
.school-web :is(.record-toolbar,.directory-search,.form-actions,.row-form){display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}
.school-web :is(.record-pagination,.directory-pagination,.college-table-pagination){display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;color:var(--s-text)}
.school-web :is(.record-pagination,.directory-pagination,.college-table-pagination) :is(button,select){min-height:40px;border-radius:8px}
.school-web .content .table-scroll{max-width:100%;min-width:0;overflow-x:auto;border:1px solid var(--s-border);border-radius:10px}
.school-web .content .table-scroll :is(th,td){padding:10px;line-height:1.4;border-color:var(--s-border)}
.school-web .content .table-scroll th{text-transform:none}
.school-web :is(.record-empty,.empty-cell,.readonly-note){color:var(--s-muted);overflow-wrap:anywhere}
.school-web .empty-cell{text-align:center;padding:20px 12px}
.school-web .college-confirm-dialog{box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:calc(100dvh - 32px);overflow:auto;border:1px solid var(--s-border);border-radius:14px;padding:20px;background:var(--s-surface);color:var(--s-text)}
.school-web .college-confirm-dialog::backdrop{background:#0f172a88}
.school-web .college-confirm-dialog :is(h2,p){overflow-wrap:anywhere;color:var(--s-text)}
.school-web .college-confirm-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.school-web .college-confirm-actions button{min-height:44px;border-radius:8px}
.school-web .table-action.danger{color:#b91c1c}
.school-web.school-dark .table-action.danger{color:#fca5a5}
.school-web button:disabled{opacity:.55;cursor:not-allowed}
.school-web .content [role=alert]{overflow-wrap:anywhere}
@media(max-width:600px){.school-web :is(.record-form,.form-grid){grid-template-columns:minmax(0,1fr)}.school-web :is(.record-form,.form-grid,.row-form) :is(input:not([type=checkbox]):not([type=radio]),select,textarea){font-size:16px}.school-web :is(.record-pagination,.directory-pagination,.college-table-pagination){justify-content:flex-start}.school-web .content .table-scroll button{min-height:44px}.school-web .college-hrworkspace .grid-cols-2{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.school-web *{scroll-behavior:auto!important;animation-duration:.01ms!important;transition-duration:.01ms!important}}


.school-web :is(.college-communication,.college-communityworkspace,.college-notices){display:grid;gap:12px;min-width:0;max-width:100%;box-sizing:border-box}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) :is(h2,h3){font-size:18px;line-height:1.4;margin:0 0 8px;color:var(--s-text);overflow-wrap:anywhere}
.school-web .college-communication article{padding:12px;background:var(--s-surface);color:var(--s-text);border:1px solid var(--s-border);border-radius:12px;min-width:0;overflow-wrap:anywhere}
.school-web .college-communication article small{color:var(--s-muted)}
.school-web .college-communication :is(.border,.rounded-xl){border-color:var(--s-border);min-width:0}
.school-web :is(.college-communication,.college-communityworkspace) .whitespace-pre-wrap{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}
.school-web .college-communication .flex.gap-2{flex-wrap:wrap;align-items:center}
.school-web .college-communityworkspace .panel{box-shadow:none;border:1px solid var(--s-border);margin-block:4px}
.school-web .college-notices .record-form{min-width:0;max-width:100%;margin-bottom:8px}
.school-web .college-notices :is(p,li){overflow-wrap:anywhere;line-height:1.5}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) :is(.actions,.form-actions){display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) :is(.actions,.form-actions) button{min-height:44px;border-radius:9px;white-space:normal;overflow-wrap:anywhere}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) :is(textarea,input,select){min-width:0;max-width:100%;box-sizing:border-box}
.school-web :is(.college-communication,.college-communityworkspace,.college-notices) textarea{resize:vertical}
@media(max-width:600px){.school-web :is(.college-communication,.college-communityworkspace,.college-notices) :is(h2,h3){font-size:16px}.school-web .college-communication article{padding:10px}.school-web :is(.college-communication,.college-communityworkspace,.college-notices) .form-actions button{flex:1 1 120px}}


.school-web :is(.college-studentsafety,.live-safety-map-workspace){display:grid;gap:12px;min-width:0;max-width:100%;box-sizing:border-box}
.school-web :is(.college-studentsafety,.live-safety-map-workspace)>h2{font-size:18px;line-height:1.4;margin:0 0 8px;color:var(--s-text);overflow-wrap:anywhere}
.school-web .tracking-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:12px;min-width:0;align-items:start}
.school-web .tracking-grid>.panel{min-width:0;max-width:100%}
.school-web .tracking-grid .child-card{width:100%;min-width:0;text-align:start;overflow-wrap:anywhere;border-radius:10px;min-height:44px}
.school-web .tracking-status-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:8px;min-width:0;overflow-wrap:anywhere}
.school-web :is(.live-safety-map-workspace,.tracking-grid) :is(.map-placeholder,.google-map-wrapper){min-width:0;max-width:100%;border-radius:12px;overflow:hidden;border:1px solid var(--s-border)}
.school-web :is(.college-studentsafety,.tracking-grid) .readonly-note{color:var(--s-muted);line-height:1.5;overflow-wrap:anywhere;padding:10px;border:1px solid var(--s-border);border-radius:9px}
.school-web :is(.college-studentsafety,.live-safety-map-workspace,.tracking-grid) :is(.actions,.form-actions){display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.school-web :is(.college-studentsafety,.live-safety-map-workspace,.tracking-grid) :is(.actions,.form-actions) button{min-height:44px;white-space:normal;overflow-wrap:anywhere}
.school-web :is(.college-studentsafety,.live-safety-map-workspace,.tracking-grid) [role="alert"]{overflow-wrap:anywhere;line-height:1.5}
@media(max-width:767px){.school-web .tracking-grid{grid-template-columns:minmax(0,1fr)}.school-web :is(.college-studentsafety,.live-safety-map-workspace)>h2{font-size:16px}}


.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace){display:grid;gap:12px;min-width:0;max-width:100%;box-sizing:border-box}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) :is(h2,h3){margin:0 0 8px;font-size:18px;line-height:1.4;color:var(--s-text);overflow-wrap:anywhere}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) :is(.actions,.form-actions){display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) :is(.actions,.form-actions) button{min-height:44px;border-radius:9px;white-space:normal;overflow-wrap:anywhere}
.school-web .finance-ledger-workspace .grid-cols-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px}
.school-web .finance-ledger-workspace .bg-slate-100{background:var(--s-soft);color:var(--s-text);border:1px solid var(--s-border);border-radius:10px;overflow-wrap:anywhere}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) .table-scroll{max-width:100%;min-width:0;overflow-x:auto;border:1px solid var(--s-border);border-radius:10px;overscroll-behavior-inline:contain}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) :is(th,td){padding:10px 12px;vertical-align:middle;line-height:1.4}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) th{font-weight:600;text-transform:none}
.school-web .transport-workspace .bus-tracking{min-width:0;max-width:100%;overflow-wrap:anywhere;border:1px solid var(--s-border);border-radius:12px;padding:12px;background:var(--s-surface)}
.school-web .transport-workspace .bus-tracking :is(iframe,img){max-width:100%;border-radius:8px}
.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) :is(input,select,textarea){min-width:0;max-width:100%;box-sizing:border-box}
@media(max-width:600px){.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) :is(h2,h3){font-size:16px}.school-web .finance-ledger-workspace .grid-cols-2{grid-template-columns:minmax(0,1fr)}.school-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace) .form-actions button{flex:1 1 120px}}


.school-web :is(.academic-group-workspace,.academic-workspace,.college-academic-items,.college-results){display:grid;gap:12px;min-width:0}
.school-web :is(.academic-group-workspace,.academic-workspace,.college-academic-items,.college-results)>h3{margin:6px 0 0;padding:10px 0 4px;border-top:1px solid var(--s-border);font-size:18px;color:var(--s-text)}
.school-web .academic-group-picker{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.school-web .academic-group-picker select{min-height:44px;max-width:100%;min-width:0}
.school-web .academic-group-hint{color:var(--s-muted);font-size:13px;overflow-wrap:anywhere}
.school-web .academic-group-workspace .plain-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px;padding:0;list-style:none}
.school-web .academic-group-workspace .plain-list li{padding:12px;border:1px solid var(--s-border);border-radius:10px;overflow-wrap:anywhere}
.school-web .attendance-state{display:inline-block;padding:4px 8px;border-radius:7px;background:var(--s-soft);color:var(--s-text);font-weight:600}
.school-web .attendance-state[data-state="Present"]{background:#dcfce7;color:#166534}
.school-web .attendance-state[data-state="Absent"]{background:#fee2e2;color:#991b1b}
.school-web .attendance-state[data-state="Late"]{background:#fef3c7;color:#92400e}
.school-web .college-table-pagination{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;padding:10px 0;color:var(--s-text)}
.school-web .college-table-pagination :is(button,select){min-height:40px;border:1px solid var(--s-border);border-radius:8px;background:var(--s-surface);color:var(--s-text)}
.school-web .college-table-pagination button:disabled{opacity:.5;cursor:not-allowed}
.school-web .academic-workspace .table-scroll,.school-web .academic-group-workspace .table-scroll,.school-web .college-results .table-scroll,.school-web .college-academic-items .table-scroll{max-width:100%;overflow-x:auto;border:1px solid var(--s-border);border-radius:10px}
.school-web .weekly-calendar-scroll{max-width:100%;overflow-x:auto}
.school-web .weekly-calendar-day{min-width:0;border:1px solid var(--s-border);border-radius:10px;padding:8px;background:var(--s-surface)}
.school-web .weekly-period{overflow-wrap:anywhere;border-radius:8px}
@media(max-width:600px){.school-web .academic-group-picker{align-items:stretch;flex-direction:column}.school-web .academic-group-picker select{width:100%}.school-web .college-table-pagination{justify-content:flex-start}.school-web :is(.academic-workspace,.college-results,.college-academic-items)>h3{font-size:16px}}

.school-web{--s-bg:#f4f7fc;--s-surface:#fff;--s-text:#172b46;--s-muted:#52647a;--s-border:#e2e8f0;--s-accent:#2563eb;--s-soft:#eff6ff;background:var(--s-bg);color:var(--s-text);font-family:Poppins,"Noto Sans Telugu",system-ui,sans-serif}
.school-web.school-dark{color-scheme:dark;--s-bg:#0f172a;--s-surface:#1e293b;--s-text:#f1f5f9;--s-muted:#b6c5d8;--s-border:#334155;--s-accent:#93c5fd;--s-soft:#233653}
.school-web :is(input:not([type=checkbox]):not([type=radio]),select,textarea){background:var(--s-surface);color:var(--s-text);border-color:var(--s-border)}
.school-web :is(th,td){color:var(--s-text);border-color:var(--s-border)}
.school-web th{background:var(--s-soft)}
.school-web .school-theme-toggle{display:grid;place-items:center;width:40px;height:40px;min-width:40px;padding:0;border:1px solid var(--s-border);border-radius:9px;background:var(--s-surface);color:var(--s-text)}
.school-web .school-profile-menu{position:relative;min-width:0}
.school-web .school-profile-menu summary{display:flex;align-items:center;gap:8px;min-height:40px;list-style:none;cursor:pointer;padding:4px 8px;border-radius:9px}
.school-web .school-profile-menu summary::-webkit-details-marker{display:none}
.school-web .school-profile-menu[open] summary>svg:last-child{transform:rotate(180deg)}
.school-web .school-profile-menu summary:hover{background:var(--s-soft)}
.school-web .school-profile-label{display:grid;min-width:0}
.school-web .school-profile-label b{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.school-web .school-profile-menu small{color:var(--s-muted)}
.school-web .school-profile-popover{position:absolute;right:0;top:calc(100% + 8px);z-index:100;width:min(250px,80vw);box-sizing:border-box;display:grid;gap:6px;padding:12px;background:var(--s-surface);color:var(--s-text);border:1px solid var(--s-border);border-radius:12px;box-shadow:0 8px 24px #0003;overflow-wrap:anywhere}
.school-web .school-profile-menu:not([open]) .school-profile-popover{display:none}
.school-web .school-profile-popover button{display:flex;align-items:center;gap:8px;min-height:44px;padding:8px;border:0;border-radius:8px;background:transparent;color:var(--s-text);text-align:left}
.school-web .school-profile-popover button:hover{background:var(--s-soft)}
.school-web .school-profile-menu summary:focus-visible{outline:2px solid var(--s-accent)}
@media(max-width:600px){.school-web .school-profile-label{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}.school-web .school-profile-menu{margin-inline-start:auto}}
.school-web .main,.school-web .content{background:var(--s-bg);color:var(--s-text);min-width:0}
.school-web :is(.sidebar,.topbar,.panel,.kpi,.mobile-tabbar){background:var(--s-surface);color:var(--s-text);border-color:var(--s-border)}
.school-web :is(.panel,.kpi){border:1px solid var(--s-border);border-radius:14px;min-width:0}
.school-web .sidebar{display:flex;flex-direction:column;min-width:0}
.school-web .sidebar .institution,.school-web .nav-search{background:var(--s-soft);color:var(--s-text);border:1px solid var(--s-border);border-radius:10px}
.school-web .sidebar .menu{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:3px;padding:8px}
.school-web .menu button{display:flex;align-items:center;gap:10px;min-height:44px;width:100%;padding:9px 12px;border-radius:9px;color:var(--s-text);text-align:left;white-space:normal;overflow-wrap:anywhere;text-transform:none;flex-shrink:0}
.school-web .menu button svg{flex-shrink:0}
.school-web .menu button.active,.school-web .menu button:hover{background:var(--s-soft);color:var(--s-accent);box-shadow:inset 3px 0 var(--s-accent)}
.school-web .nav-search{display:flex;align-items:center;gap:8px;padding:0 10px;min-height:42px}
.school-web .sidebar .nav-search{display:flex;align-items:center;gap:8px;min-height:42px;padding:0 10px}
.school-web .sidebar .nav-search input{flex:1;min-width:0;width:100%;background:transparent!important;border:0!important;box-shadow:none!important;outline:none;padding:8px 0;color:var(--s-text)}
.school-web .sidebar .nav-search:focus-within{outline:2px solid var(--s-accent);outline-offset:1px}
.school-web .sidebar .nav-search svg{flex-shrink:0}
.school-web .sidebar .nav-search input::placeholder{color:var(--s-muted);opacity:1}
.school-web .school-profile-menu summary>svg{flex-shrink:0}
.school-web .school-profile-popover button:focus-visible{outline:2px solid var(--s-accent);outline-offset:1px}
.school-web .school-profile-popover button{overflow-wrap:anywhere}
.school-web .school-sidebar-footer button:focus-visible{outline:2px solid var(--s-accent);outline-offset:1px}
@media(max-width:600px){.school-web .school-profile-menu summary{padding:4px;gap:4px}.school-web .school-profile-popover{max-width:calc(100vw - 24px)}}
.school-web .nav-search:focus-within{outline:2px solid var(--s-accent)}
.school-web .school-sidebar-footer{flex:0 0 auto;margin-top:auto;padding:12px;border-top:1px solid var(--s-border)}
.school-web .school-sidebar-footer button{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--s-border);border-radius:9px;background:transparent;color:var(--s-text);font-weight:600}
.school-web .school-sidebar-footer button:hover{background:var(--s-soft);color:var(--s-accent)}
.school-web .topuser{gap:10px;align-items:center;flex-wrap:wrap;min-width:0}
.school-web .topuser select{min-height:40px;border:1px solid var(--s-border);border-radius:9px;background:var(--s-surface);color:var(--s-text)}
.school-web .topuser .avatar{background:var(--s-soft);color:var(--s-accent);flex-shrink:0}
.school-web .workspace-profile{min-width:0;overflow-wrap:anywhere}
.school-web :is(button,select,input,a):focus-visible{outline:2px solid var(--s-accent);outline-offset:2px}
@media(max-width:767px){.school-web .topuser{gap:8px}.school-web .school-sidebar-footer{padding-bottom:max(12px,env(safe-area-inset-bottom))}.school-web .content .panel{padding:12px}}

/* School layout normalization: final cascade after module rules. */
.school-web .content{min-width:0;max-width:100%;box-sizing:border-box}
.school-web .content :is(.panel,.record-form,.form-grid,.inline-form,.page-title,.page-actions,.table-scroll){min-width:0;max-width:100%;box-sizing:border-box}
.school-web .content .page-title{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.school-web .content .page-title h1{margin:0;line-height:1.35;overflow-wrap:anywhere}
.school-web .content .panel>h1{margin:0 0 12px;line-height:1.35}
.school-web .content :is(.record-form,.form-grid){grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));align-items:end;gap:12px}
.school-web .content :is(.record-form,.form-grid)>:is(h1,h2,h3,h4,.inline-form,.form-actions,fieldset,section,p,[role=alert],[role=status]){grid-column:1/-1;min-width:0}
.school-web .content :is(.record-form,.form-grid)>:is(h2,h3,h4){margin:0}
.school-web .content :is(.record-form,.form-grid,.inline-form) label{min-width:0;line-height:1.4}
.school-web .content :is(.record-form,.form-grid,.inline-form) label>:is(input:not([type=checkbox]):not([type=radio]),select,textarea){width:100%;box-sizing:border-box;min-width:0;max-width:100%}
.school-web .content :is(.record-form,.form-grid,.inline-form,.form-actions,.page-actions) button{min-height:44px;max-width:100%;white-space:normal;overflow-wrap:break-word}
.school-web .content :is(.form-actions,.page-actions,.record-toolbar){display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.school-web .content .inline-form{display:flex;align-items:end;flex-wrap:wrap;gap:12px}
.school-web .content .inline-form>label{flex:1 1 200px}
.school-web .content .table-scroll{overflow-x:auto;overscroll-behavior-inline:contain}
.school-web .content .table-scroll :is(th,td){vertical-align:middle;text-align:start;line-height:1.45}
.school-web .content .table-scroll td{overflow-wrap:anywhere}
.school-web .content .table-scroll td button{margin:2px;white-space:normal}
.school-web .content .table-scroll .empty-cell{text-align:center}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination){display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination) label{display:flex;flex-direction:row;align-items:center;gap:6px}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination) :is(button,select){min-height:40px;width:auto;max-width:100%}
.school-web .content .academic-group-picker{display:grid;align-items:start;gap:6px}
.school-web .topuser{align-items:center;gap:8px}
@media(max-width:600px){
.school-web .content :is(.record-form,.form-grid){grid-template-columns:minmax(0,1fr)}
.school-web .content .page-title{align-items:flex-start}
.school-web .content .page-title .page-actions{width:100%}
.school-web .content .inline-form>label{flex-basis:100%}
.school-web .content :is(.form-actions,.page-actions)>button{flex:1 1 120px}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination){justify-content:flex-start}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination) button{min-height:44px}
}

.school-web .topbar,.school-web .topuser,.school-web .workspace-profile{min-width:0;max-width:100%;box-sizing:border-box}
.school-web .topuser>select{max-width:100%;min-width:0}
.school-web .topuser>button{flex-shrink:0}
.school-web .sidebar .menu button{min-width:0;white-space:normal;overflow-wrap:break-word;word-break:normal;text-align:start}
.school-web .sidebar .menu button svg{flex-shrink:0}
.school-web .content :is(.tracking-grid,.tracking-status-grid,.google-map-wrapper,.weekly-calendar-scroll,.tree-wrap){min-width:0;max-width:100%;box-sizing:border-box}
.school-web .content :is(.weekly-calendar-scroll,.tree-wrap){overflow-x:auto}
.school-web .content :is(.record-form,.form-grid) input[type=file]{width:100%;max-width:100%;min-width:0}
.school-web .content :is(.record-form,.form-grid) fieldset{max-width:100%;box-sizing:border-box}
.school-web .content :is(.record-form,.form-grid) legend{max-width:100%;white-space:normal;overflow-wrap:anywhere}
@media(max-width:600px){
.school-web .topuser{gap:6px}
.school-web .topuser>select{max-width:112px}
.school-web .content :is(.tracking-grid,.tracking-status-grid){grid-template-columns:minmax(0,1fr)}
.school-web .content .record-toolbar>*{min-width:0;max-width:100%}
.school-web .content .record-toolbar .record-search{flex:1 1 100%}
.school-web .content .table-scroll{max-width:100%}
}

/* School feedback and contrast normalization */
.school-web .content :is(.error,.success-message,.readonly-note){box-sizing:border-box;padding:12px;border-radius:9px;line-height:1.5;overflow-wrap:anywhere}
.school-web .content .error{background:#fef2f2;color:#991b1b;border:1px solid #fecaca}
.school-web .content .success-message{background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}
.school-web .content .readonly-note{background:var(--s-soft);color:var(--s-text);border:1px solid var(--s-border)}
.school-web.school-dark .content .error{background:#450a0a;color:#fecaca;border-color:#991b1b}
.school-web.school-dark .content .success-message{background:#052e16;color:#bbf7d0;border-color:#166534}
.school-web.school-dark .content :is(.text-slate-500,.text-slate-600,.text-gray-500,.text-gray-600){color:var(--s-muted)}
.school-web.school-dark .content :is(.text-slate-700,.text-slate-800,.text-slate-900,.text-gray-700,.text-gray-800,.text-gray-900){color:var(--s-text)}
.school-web.school-dark .content :is(.bg-white,.bg-slate-50,.bg-slate-100,.bg-gray-50,.bg-gray-100){background:var(--s-surface);color:var(--s-text)}
.school-web.school-dark .content :is(.border-slate-200,.border-gray-200){border-color:var(--s-border)}
.school-web .content :is(input:not([type=checkbox]):not([type=radio]),textarea,select){color:var(--s-text);background-color:var(--s-surface);border-color:var(--s-border)}
.school-web .content :is(input,textarea)::placeholder{color:var(--s-muted);opacity:1}
.school-web .content :is(input,textarea,select)[aria-invalid=true]{border-color:#dc2626}
.school-web .content :is(input,textarea,select)[aria-invalid=true]:focus{outline-color:#dc2626}
.school-web .content .record-empty{display:grid;justify-items:center;gap:8px}
.school-web .content .record-empty svg{color:var(--s-muted)}
.school-web .content :is(.record-status,.attendance-state){display:inline-flex;align-items:center;justify-content:center;line-height:1.4;white-space:normal;border-radius:7px;padding:4px 8px;font-size:12px;font-weight:600}
.school-web .content .record-status[data-tone=good]{background:#dcfce7;color:#166534}
.school-web .content .record-status[data-tone=warn]{background:#fef3c7;color:#92400e}
.school-web .content .record-status[data-tone=bad]{background:#fee2e2;color:#991b1b}
.school-web .content .record-status[data-tone=neutral]{background:var(--s-soft);color:var(--s-text)}
.school-web :is(.college-confirm-dialog,.college-delete-dialog){box-sizing:border-box;max-width:calc(100vw - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:var(--s-surface);color:var(--s-text);border:1px solid var(--s-border);border-radius:12px;padding:20px}
.school-web :is(.college-confirm-dialog,.college-delete-dialog)::backdrop{background:#0f172a99}
.school-web :is(.college-confirm-actions,.college-delete-dialog-actions){display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px}
.school-web :is(.college-confirm-actions,.college-delete-dialog-actions) button{min-height:44px}
.school-web :is(.college-confirm-actions,.college-delete-dialog-actions) button.danger{background:#b91c1c;color:#fff;border-color:#b91c1c}
@media(max-width:600px){.school-web :is(.college-confirm-actions,.college-delete-dialog-actions) button{flex:1 1 120px}.school-web :is(.college-confirm-dialog,.college-delete-dialog){padding:16px}}

/* Compact workspace rhythm, preserving accessible control sizes. */
.school-web .content{padding:clamp(12px,1.5vw,20px)}
.school-web .content .panel{padding:16px;margin-block:0 12px}
.school-web .content .panel:last-child{margin-bottom:0}
.school-web .content .panel .panel{padding:12px;margin-block:0}
.school-web .content .panel>h1{font-size:22px;line-height:1.3;margin:0 0 12px}
.school-web .content .panel>h2{font-size:18px;line-height:1.4;margin:0 0 10px}
.school-web .content .panel>h3{font-size:16px;line-height:1.4;margin:8px 0 4px}
.school-web .content :is(.record-form,.form-grid){gap:10px;margin-block:0 10px}
.school-web .content :is(.record-form,.form-grid):last-child{margin-bottom:0}
.school-web .content :is(.record-form,.form-grid)>label{gap:5px}
.school-web .content :is(.record-form,.form-grid) textarea{min-height:80px}
.school-web .content .table-scroll :is(th,td){padding:8px 10px;font-size:14px}
.school-web .content .table-scroll th{font-weight:600}
.school-web .content .table-scroll td .table-action{min-height:36px}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination){padding-block:8px;gap:8px}
.school-web .content :is(.record-empty,.empty-cell){padding:18px 12px}
.school-web .content .page-title{margin-block:0 12px}
.school-web .content .page-title h1{font-size:24px}
@media(max-width:600px){
.school-web .content{padding:10px}
.school-web .content .panel{padding:12px;margin-bottom:10px}
.school-web .content .panel>h1,.school-web .content .page-title h1{font-size:20px}
.school-web .content .table-scroll :is(th,td){padding:8px}
.school-web .content .table-scroll td .table-action{min-height:44px}
}

.school-web .content :is(.academic-roster-pagination,.academic-record-pagination,.college-academic-items .college-table-pagination){justify-content:flex-end;gap:8px!important;padding:10px!important;border-top:1px solid var(--s-border)}
.school-web .content :is(.academic-roster-pagination,.academic-record-pagination,.college-academic-items .college-table-pagination)>span:first-child{margin-inline-end:auto;color:var(--s-muted)}
.school-web .content :is(.academic-roster-pagination,.academic-record-pagination) label{display:flex;flex-direction:row;align-items:center;gap:6px}
.school-web .content :is(.academic-roster-pagination,.academic-record-pagination) :is(select,button){width:auto;min-height:40px;border-radius:8px}
.school-web .academic-allocation-form{display:flex;align-items:end;flex-wrap:wrap;gap:10px;padding:12px;background:var(--s-bg);border:1px solid var(--s-border);border-radius:10px}
.school-web .academic-allocation-form label{display:grid;gap:6px;flex:1 1 220px;min-width:0}
.school-web .academic-allocation-form :is(select,button){min-height:44px}
.school-web .content :is(.college-academic-items,.college-results)>label{display:grid;gap:6px;width:min(100%,440px)}
.school-web .content :is(.college-academic-items,.college-results)>label select{width:100%;min-height:44px}
.school-web .college-results table :is(th,td):nth-child(5){text-align:end;font-variant-numeric:tabular-nums}
.school-web .college-academic-items .academic-ticket-actions>div{flex-basis:100%;min-width:0;overflow:auto}
.school-web .college-academic-items #academy-hall-ticket{padding:12px;border:1px solid var(--s-border);border-radius:10px}
.school-web .content :is(.college-academic-items,.college-results,.academic-group-workspace) .table-scroll>p{margin:0;padding:16px;text-align:center;color:var(--s-muted)}
@media(max-width:600px){.school-web .content :is(.academic-roster-pagination,.academic-record-pagination,.college-academic-items .college-table-pagination){justify-content:flex-start}.school-web .content :is(.academic-roster-pagination,.academic-record-pagination)>span:first-child{flex-basis:100%}.school-web .academic-allocation-form button{width:100%}}

.school-web .academic-assessment{margin-top:8px;min-width:0}
.school-web .academic-assessment-body{display:grid;gap:10px;padding:10px;margin-top:8px;background:var(--s-bg);border:1px solid var(--s-border);border-radius:9px;min-width:0}
.school-web .academic-assessment-body>p:empty{display:none}
.school-web .academic-assessment-form{display:grid;gap:8px;min-width:0}
.school-web .academic-assessment-form label{display:grid;gap:5px;min-width:0}
.school-web .academic-assessment-form :is(input,select,textarea){width:100%;min-width:0;box-sizing:border-box;min-height:44px}
.school-web .academic-assessment-form textarea{min-height:80px}
.school-web .academic-assessment-form button{justify-self:start;min-height:44px}
.school-web .academic-assessment-response{padding:10px;background:var(--s-surface);border:1px solid var(--s-border);border-radius:8px;overflow-wrap:anywhere}
.school-web .academic-assessment-response p{margin:6px 0;white-space:pre-wrap}
.school-web .college-reportcards-detail>label{display:grid;gap:6px;width:min(100%,440px)}
.school-web .college-reportcards-detail>label select{width:100%;min-height:44px}
.school-web .college-reportcards-detail #academy-report-card{padding:14px;border:1px solid var(--s-border);border-radius:10px;min-width:0;overflow-wrap:anywhere}
.school-web #academy-report-card :is(h2,h3){margin:0 0 8px}
.school-web #academy-report-card p{margin:8px 0}
.school-web #academy-report-card table :is(th,td):nth-child(4){text-align:end;font-variant-numeric:tabular-nums}
.school-web .college-reportcards-detail>button,.school-web .college-communication>button{justify-self:start;min-height:44px}
.school-web .college-communication .record-form>label:has(textarea),.school-web .college-communityworkspace .record-form>label:has(textarea){grid-column:1/-1}
.school-web .college-communication .record-form fieldset{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:12px;border:1px solid var(--s-border);border-radius:9px}
.school-web .college-communication .record-form fieldset label{display:flex;align-items:center;gap:6px}
.school-web .college-communication select[multiple]{min-height:110px}
.school-web .college-communityworkspace section[aria-label] form:not(.record-form){display:grid;gap:8px;min-width:0}
.school-web .college-communityworkspace section[aria-label] form label{display:grid;gap:6px}
.school-web .college-communityworkspace section[aria-label] form textarea{width:100%;box-sizing:border-box;min-height:80px}
@media(max-width:600px){.school-web .academic-assessment-form button,.school-web .college-reportcards-detail>button{width:100%}}

.school-web .content :is(.finance-workspace,.transport-workspace) form{display:flex;flex-wrap:wrap;align-items:end;gap:10px;min-width:0}
.school-web .content :is(.finance-workspace,.transport-workspace) form>label{display:grid;gap:6px;flex:1 1 200px;min-width:0}
.school-web .content :is(.finance-workspace,.transport-workspace) form>label :is(input:not([type=checkbox]):not([type=radio]),select,textarea){width:100%;box-sizing:border-box;min-height:44px}
.school-web .content :is(.finance-workspace,.transport-workspace) form>button{min-height:44px}
.school-web .finance-workspace table :is(th,td):nth-child(3){text-align:end;font-variant-numeric:tabular-nums}
.school-web .content :is(.finance-ledger-workspace,.college-hrworkspace) .grid-cols-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px}
.school-web .content :is(.finance-ledger-workspace,.college-hrworkspace) .bg-slate-100{min-width:0;overflow-wrap:anywhere}
.school-web .content :is(.finance-ledger-workspace,.college-hrworkspace) .bg-slate-100 p{margin:0 0 6px;color:var(--s-muted)}
.school-web .content :is(.finance-ledger-workspace,.college-hrworkspace) .bg-slate-100 strong{font-size:20px;font-variant-numeric:tabular-nums}
.school-web .college-operations .actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.school-web .college-operations .actions button{min-height:44px;white-space:normal}
.school-web .tracking-grid .panel-title{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.school-web .tracking-grid .panel-title :is(h2,h3){margin:0}
.school-web .tracking-grid .child-card{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;text-align:start}
.school-web .tracking-grid .child-card .avatar{flex-shrink:0}
.school-web .tracking-grid .child-card>*{min-width:0;overflow-wrap:anywhere}
.school-web .settings-section .perm-table .chip{display:inline-flex;align-items:center;margin:2px;white-space:normal;overflow-wrap:anywhere}
.school-web .settings-section .row-form{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.school-web .settings-section .row-form button{min-height:40px}
@media(max-width:600px){.school-web .content :is(.finance-workspace,.transport-workspace) form>label{flex-basis:100%}.school-web .content :is(.finance-workspace,.transport-workspace) form>button{width:100%}.school-web .college-operations .actions button{flex:1 1 140px}}

.school-web .institution>small{color:var(--s-muted)}

/* School UI audit: field sizing, multi-column forms, content-width actions and dark-mode surfaces.
   Last in the School cascade so it settles conflicts from shared cross-edition rules. */
/* Muted helper text: AA contrast on the School page background (slate-500 measured 4.43:1). */
.school-web .content :is(.text-slate-500,.text-gray-500){color:var(--s-muted)}
/* Grid panels: no child may force a track wider than the panel (tablet overflow). */
.school-web .content .panel>*{min-width:0}
/* Actions placed straight inside a grid or block container keep their content width instead of filling the row. */
.school-web .content :is(.panel,section,fieldset,.record-form,.form-grid,.actions)>button:not([class*=w-full]):not([class*=justify-self]){justify-self:start;align-self:start;width:auto;max-width:100%}
.school-web .content :is(.record-form,.form-grid)>button:not([class*=w-full]):not([class*=justify-self]){align-self:end}
/* Single-line fields: sized to their content, never a full 1100px row on wide screens. */
.school-web .content :is(input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=color]),select:not([multiple])){max-width:min(100%,640px)}
.school-web .content :is(.record-search,.directory-search,.nav-search) input{max-width:min(100%,480px)}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination,.academic-roster-pagination,.academic-record-pagination) select{max-width:120px}
.school-web .content textarea{max-width:min(100%,960px)}
/* Consistent control metrics across workspaces. */
.school-web .content :is(input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=color]),select:not([multiple])){min-height:44px;border-radius:9px;padding-inline:12px;box-sizing:border-box}
/* Compose and community editors: related short fields side by side; long text keeps the full row. */
.school-web .content .college-communication .record-form{grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.school-web .content :is(.college-communication,.college-communityworkspace) .record-form>label:has(textarea,select[multiple]){grid-column:1/-1}
.school-web .content :is(.college-communication,.college-communityworkspace) .record-form>label:not(:has(textarea,select[multiple])){grid-column:auto}
/* Unstyled buttons: themed surface in light and dark (theme.css made them hard white). Same specificity as that rule,
   so module-specific button styles (e.g. directory search) still win. */
:where(.school-web) .content button:not([class]){background:var(--s-surface);color:var(--s-text);border:1px solid var(--s-border);border-radius:9px;min-height:40px}
:where(.school-web) .content button:not([class]):hover:not(:disabled){background:var(--s-soft);border-color:var(--s-accent)}
/* Dark-mode legibility for shared status lists, captions and pills. */
.school-web .workspace-heading small,.school-web .content .page-title p{color:var(--s-muted)}
.school-web.school-dark .content .checklist li{background:var(--s-soft);color:var(--s-text)}
.school-web.school-dark .content .checklist li.done{background:#052e16;color:#bbf7d0}
.school-web.school-dark .content .chip{background:var(--s-soft);color:var(--s-text)}
.school-web.school-dark .content .chip-granted{background:#052e16;color:#bbf7d0}
.school-web.school-dark .content .chip-denied{background:#450a0a;color:#fecaca}
.school-web.school-dark .content .module-status{background:var(--s-soft);color:var(--s-text)}
.school-web.school-dark .content .module-status.active{background:#052e16;color:#bbf7d0}
/* Dark mode: secondary actions, live-tracking cards and placeholders use School surfaces instead of light fills. */
.school-web.school-dark .content button.secondary{background:var(--s-surface);color:var(--s-text);border-color:var(--s-border)}
.school-web.school-dark .content button.secondary:hover:not(:disabled){background:var(--s-soft)}
.school-web.school-dark .content .child-card{background:var(--s-surface);color:var(--s-text)}
.school-web.school-dark .content .child-card :is(b,strong){color:var(--s-text)}
.school-web.school-dark .content .child-card small{color:var(--s-muted)}
.school-web.school-dark .content .tracking-status-grid>div{background:var(--s-soft);color:var(--s-text);border-color:var(--s-border)}
.school-web.school-dark .content .tracking-status-grid small{color:var(--s-muted)}
.school-web.school-dark .content .tracking-status-grid :is(strong,b){color:var(--s-text)}
.school-web.school-dark .content .map-placeholder{background:var(--s-soft);color:var(--s-text)}
.school-web.school-dark .content .map-placeholder small{color:var(--s-muted)}
/* Bare tables (no .table-scroll wrapper) scroll inside their panel instead of pushing past it on tablets. */
@media(max-width:1024px){.school-web .content .panel>table{display:block;max-width:100%;overflow-x:auto}}
.school-web .content input[type=file]{max-width:min(100%,480px)}
@media(max-width:600px){
.school-web .content :is(input:not([type=checkbox]):not([type=radio]):not([type=file]),select:not([multiple]),textarea){max-width:100%}
.school-web .content :is(.panel,section,fieldset,.actions)>button:not([class*=w-full]){max-width:100%}
}
/* Phones: the sidebar is the Modules sheet, shown only while it is open (School's flex display had kept it always visible). */
@media(max-width:720px){
.school-web .sidebar:not(.mobile-menu-open){display:none}
/* Language stays reachable on phones (shared mobile CSS hides it; School has no other language control). */
.school-web .topuser .language-choice{display:flex;align-items:center;min-width:0;margin:0}
.school-web .topuser .language-choice select{min-width:0;width:88px;min-height:40px;padding-inline:6px}
.school-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination) button{white-space:nowrap}
}
/* Narrow phones: the top bar names the current page; the product name stays for screen readers (brand shows in the sidebar). */
@media(max-width:420px){
.school-web .workspace-heading b{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.school-web .workspace-heading small{font-size:15px;font-weight:700;line-height:1.3;color:var(--s-text)}
}

/* Premium School navigation: keep the existing RBAC menu and mobile drawer behavior. */
.school-web{--s-bg:#f0f7ff;--s-soft:#eaf3ff}
.school-web.school-dark{--s-bg:#0f172a;--s-soft:#233653}
.school-web .sidebar{border-inline-end:1px solid var(--s-border)}
.school-web .sidebar .institution{border-radius:14px;background:var(--s-surface);border-color:var(--s-border)}
.school-web .sidebar .nav-search{border-radius:12px;background:var(--s-bg)}
.school-web .sidebar .menu{gap:5px;padding-inline:10px}
.school-web .sidebar .menu button{border-radius:12px;font-size:14px;font-weight:500;transition:background-color .15s,color .15s}
.school-web .sidebar .menu button:hover:not(.active){box-shadow:none;background:var(--s-soft)}
.school-web .sidebar .menu button.active{background:var(--s-soft);color:var(--s-accent);font-weight:700;box-shadow:inset 3px 0 var(--s-accent)}
.school-web .sidebar .menu button.active svg{stroke-width:2.4}
.school-web .school-sidebar-footer button{border-radius:12px}
.school-web .topbar{border-bottom:1px solid var(--s-border);box-shadow:0 2px 12px rgb(30 64 175 / .04)}
.school-web .workspace-heading small{font-size:clamp(15px,1.4vw,19px);font-weight:700;letter-spacing:-.02em}
.school-web .school-profile-menu summary{border-radius:12px;padding:5px 8px}
.school-web .school-profile-menu summary:hover{background:var(--s-soft)}
.school-web .mobile-tabbar button[aria-current=page]{background:var(--s-soft);color:var(--s-accent)}

/* School module workspaces: consistent record surfaces, actions and readable tables. */
.school-web .content :is(.academic-group-workspace,.college-academic-items,.college-results,.college-attendance-workspace,.finance-workspace,.finance-ledger-workspace,.transport-workspace,.college-communication,.college-communityworkspace,.college-notices,.college-hrworkspace,.audit-workspace) {
  border-radius:16px;gap:16px;
}
.school-web .content .page-title{padding-block:4px 12px;border-bottom:1px solid var(--s-border);margin-bottom:16px}
.school-web .content .page-title h1{font-size:clamp(22px,2.3vw,30px);font-weight:700;letter-spacing:-.025em}
.school-web .content :is(.record-form,.form-grid){border-radius:14px;gap:16px}
.school-web .content .record-form{background:var(--s-bg);border:1px solid var(--s-border);padding:clamp(12px,2vw,20px)}
.school-web .content .record-form-heading{font-size:17px;font-weight:650;color:var(--s-text)}
.school-web .content .record-toolbar{border:1px solid var(--s-border);border-radius:14px;padding:12px 14px;background:var(--s-surface)}
.school-web .content .record-toolbar h2{font-size:17px;font-weight:650;margin:0}
.school-web .content .record-toolbar small{color:var(--s-muted)}
.school-web .content .record-search{border-radius:10px;background:var(--s-bg)}
.school-web .content .table-scroll{border:1px solid var(--s-border);border-radius:12px;background:var(--s-surface)}
.school-web .content .table-scroll th{font-size:12px;letter-spacing:.01em;text-transform:none;padding-block:12px}
.school-web .content .table-scroll td{font-size:13px;border-bottom:1px solid var(--s-border)}
.school-web .content .table-scroll tbody tr:last-child td{border-bottom:0}
.school-web .content .record-pagination{padding-block:10px}
.school-web .content .record-pagination button{border-radius:9px;min-height:40px}
.school-web .content .record-pagination button:hover:not(:disabled){background:var(--s-soft);color:var(--s-accent)}
@media(max-width:640px){
 .school-web .content .page-title{padding-bottom:8px;margin-bottom:12px}
 .school-web .content .record-toolbar{padding:10px}
 .school-web .content .record-form{gap:12px}
 .school-web .content .record-pagination button{min-height:44px}
}
`}</style>}
      {universityWeb && <style>{`
.university-web{--u-bg:#f4f7fb;--u-text:#172b46;--u-accent:#087f83;--u-border:#dce5ee;background:var(--u-bg);color:var(--u-text);font-family:Inter,"Noto Sans Telugu",system-ui,sans-serif}
.university-web{--u-surface:#fff;--u-muted:#52657b;--u-soft:#e6f5f4}
.university-web.university-dark{color-scheme:dark;--u-bg:#101b2b;--u-surface:#1b2b40;--u-text:#eef4fc;--u-muted:#b5c5d8;--u-border:#354b64;--u-soft:#23464e;--u-accent:#5eead4}
.university-web :is(.main,.content){background:var(--u-bg);color:var(--u-text)}
.university-web .sidebar{background:#142b46;color:#f1f5f9;border-color:#233e59;min-width:0}
.university-web .sidebar :is(.side-brand,.institution){color:#f1f5f9;overflow-wrap:anywhere}
.university-web .menu button{color:#e2e8f0;border-radius:8px;min-height:44px;text-align:start;white-space:normal;overflow-wrap:anywhere}
.university-web .menu button:hover{background:#233e59;color:white}
.university-web .menu button[aria-current=page]{background:#087f83;color:white}
.university-web .topbar{background:var(--u-surface);color:var(--u-text);border-bottom:1px solid var(--u-border);gap:12px}
.university-web .workspace-heading small{color:var(--u-muted)}
.university-web .topbar .text-btn{color:var(--u-accent)}
.university-web .content,.university-web .workspace-heading,.university-web .topuser{min-width:0}
.university-web .panel{background:var(--u-surface);border:1px solid var(--u-border);border-radius:12px;min-width:0}
.university-web .panel :is(h1,h2,h3){color:var(--u-text);line-height:1.35;overflow-wrap:anywhere}
.university-web :focus-visible{outline:2px solid #0d9488;outline-offset:2px}
.university-web .table-scroll{max-width:100%;overflow-x:auto;border:1px solid var(--u-border);border-radius:9px}
.university-web .nav-search{display:flex;align-items:center;gap:8px;background:#233e59;border:1px solid #52657b;border-radius:8px;padding:8px;color:#fff}
.university-web .college-search-clear{display:grid;place-items:center;flex:0 0 32px;min-height:32px;color:white;background:transparent;border:0;border-radius:6px}
.university-web :is(.college-search-count,.menu-empty){color:#e2e8f0;padding:6px 12px;font-size:13px}
.university-web .nav-search input{background:transparent;color:#fff;min-width:0;border:0;width:100%}
.university-web .nav-search input::placeholder{color:#cbd5e1}
.university-web .menu button svg{flex-shrink:0}
.university-web .topuser{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.university-web .university-theme-toggle{display:grid;place-items:center;min-width:44px;min-height:44px;border:1px solid var(--u-border);border-radius:9px;background:var(--u-surface);color:var(--u-text)}
.university-web .content{padding:clamp(12px,2vw,24px)}
.university-web .panel{padding:clamp(12px,2vw,20px);color:var(--u-text)}
.university-web .panel :is(input,select,textarea){box-sizing:border-box;max-width:100%;min-width:0;background:var(--u-surface);color:var(--u-text);border-color:var(--u-border);border-radius:8px}
.university-web .panel :is(input,select,button){min-height:40px}
.university-web .panel :is(label,legend){color:var(--u-text);overflow-wrap:anywhere}
.university-web .panel .record-form{display:grid;gap:12px;min-width:0}
.university-web .panel :is(.inline-form,.actions,.form-actions,.directory-pagination,.record-pagination){display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.university-web .panel .form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}
.university-web .panel .form-actions{grid-column:1/-1}
.university-web .panel table{width:100%;border-collapse:collapse;color:var(--u-text)}
.university-web .panel th{background:var(--u-soft);color:var(--u-text);text-align:start}
.university-web .panel :is(th,td){padding:10px 12px;border-bottom:1px solid var(--u-border);overflow-wrap:anywhere}
.university-web .panel .primary{background:#087f83;color:white;border-color:#087f83}
.university-web .panel :is(.readonly-note,.empty-cell){color:var(--u-muted);overflow-wrap:anywhere}
.university-web .panel :is(img,iframe,video){max-width:100%}
.university-web .panel :is(fieldset,section){min-width:0}
.university-web .panel [role=status]:empty{display:none}
.university-web .panel .error{background:#fef2f2;color:#991b1b;border-radius:8px;padding:10px}
.university-web .school-dashboard-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:14px}
.university-web .school-dashboard-kpi{background:var(--u-surface);color:var(--u-text);border:1px solid var(--u-border);border-top:3px solid var(--u-accent);border-radius:12px;padding:18px}
.university-web .school-dashboard-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}
.university-web .school-dashboard-actions button{white-space:normal;min-height:44px}
.university-web :is(.academic-group-workspace,.academic-workspace,.college-academic-items,.college-results){display:grid;gap:16px;min-width:0}
.university-web :is(.academic-group-workspace,.academic-workspace,.college-academic-items,.college-results)>h3{margin:8px 0 0;padding:12px 0 6px;border-top:1px solid var(--u-border);font-size:18px}
.university-web .academic-group-picker{display:grid;gap:6px;width:min(100%,440px)}
.university-web .academic-group-picker select{width:100%}
.university-web .academic-group-hint{display:block;padding:12px;border:1px dashed var(--u-border);border-radius:8px;color:var(--u-muted)}
.university-web .academic-group-workspace .plain-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px;padding:0;list-style:none}
.university-web .academic-group-workspace .plain-list li{padding:12px;border:1px solid var(--u-border);border-radius:8px;overflow-wrap:anywhere}
.university-web .academic-workspace .record-form{grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));align-items:end;padding:12px;background:var(--u-bg);border:1px solid var(--u-border);border-radius:10px}
.university-web .academic-workspace .record-form label{display:grid;gap:6px}
.university-web .academic-ticket-actions{display:flex;flex-wrap:wrap;gap:8px}
.university-web .attendance-state{display:inline-block;padding:4px 8px;border-radius:6px;background:var(--u-soft);color:var(--u-text);font-weight:600}
.university-web .attendance-state[data-state="Present"]{background:#dcfce7;color:#166534}
.university-web .attendance-state[data-state="Absent"]{background:#fee2e2;color:#991b1b}
.university-web .attendance-state[data-state="Late"]{background:#fef3c7;color:#92400e}
.university-web .college-results .table-scroll{min-width:0}
.university-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.audit-workspace,.college-complianceworkspace-detail,.settings-section,.college-workflow,.college-communication,.college-studentsafety,.live-safety-map-workspace){display:grid;gap:14px;min-width:0}
.university-web :is(.finance-ledger-workspace,.college-workflow) .grid-cols-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px}
.university-web .finance-ledger-workspace .bg-slate-100{background:var(--u-bg);color:var(--u-text);border:1px solid var(--u-border);overflow-wrap:anywhere}
.university-web :is(.transport-workspace .bus-tracking,.live-safety-map-workspace .map-placeholder,.tracking-grid .google-map-wrapper){min-width:0;max-width:100%;overflow:hidden;border-radius:10px}
.university-web .tracking-grid .child-card{width:100%;text-align:start;overflow-wrap:anywhere}
.university-web .tracking-status-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:10px}
.university-web .college-communication article{background:var(--u-surface);color:var(--u-text);border:1px solid var(--u-border);border-radius:10px;padding:14px;overflow-wrap:anywhere}
.university-web .college-communication article small{color:var(--u-muted)}
.university-web .settings-section .checklist{display:grid;gap:8px;padding-inline-start:24px}
.university-web .settings-section .tree-wrap{max-width:100%;overflow:auto}
.university-web .settings-section .success-message{background:#dcfce7;color:#166534;border-radius:8px;padding:10px}
.university-web .directory-search{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
.university-web .directory-workspace{display:grid;gap:14px;min-width:0}
.university-web .panel :is(.text-gray-500,.text-slate-500,.text-gray-600,.text-slate-600){color:var(--u-muted)}
.university-web .college-confirm-dialog{box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;background:var(--u-surface);color:var(--u-text);border:1px solid var(--u-border);border-radius:12px;padding:20px}
.university-web .college-confirm-dialog::backdrop{background:#0f172a99}
.university-web .college-confirm-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:10px}
.university-web .college-confirm-actions button{min-height:44px}
.university-web .college-confirm-actions .danger{background:#b91c1c;color:white}
.university-web .college-table-pagination{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 0}
.university-web .college-table-pagination button{min-height:44px}
.university-web .college-module-loading{display:flex;align-items:center;justify-content:center;min-height:140px;color:var(--u-muted)}
.university-web .empty-cell{text-align:center;padding:20px;color:var(--u-muted)}
.university-web .workspace-heading :is(h1,h2,p),.university-web .workspace-profile{overflow-wrap:anywhere;min-width:0}
.university-web .menu button.active{background:#087f83;color:white}
.university-web .record-toolbar,.university-web .record-pagination{flex-wrap:wrap}
.university-web .record-search input{min-width:0;width:100%}
.university-web .panel :is(button,a):focus-visible{outline:2px solid var(--u-accent);outline-offset:2px}
.university-web .panel :is(input,select,textarea)[aria-invalid=true]{border-color:#dc2626}
.university-web .panel :is(pre,code){white-space:pre-wrap;overflow-wrap:anywhere}
.university-web :is(.page-title,.page-actions,.workspace-heading,.workspace-profile){min-width:0;overflow-wrap:anywhere}
.university-web .page-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.university-web .panel :is(input,textarea)::placeholder{color:var(--u-muted);opacity:1}
.university-web.university-dark :is(.kpi,.record-form,.record-toolbar,.record-pagination,.mobile-tabbar){background:var(--u-surface);color:var(--u-text);border-color:var(--u-border)}
.university-web.university-dark .panel :is(.text-black,.text-gray-900,.text-slate-900,.text-gray-800,.text-slate-800){color:var(--u-text)}
.university-web.university-dark .panel :is(.bg-gray-50,.bg-gray-100,.bg-slate-50){background:var(--u-bg);color:var(--u-text)}
.university-web .panel :is(button,select,input,textarea):disabled{opacity:.65;cursor:not-allowed}
.university-web .panel :is(.row-form,.form-actions,.inline-form){max-width:100%;min-width:0;flex-wrap:wrap}
.university-web .panel :is(input[type=file],textarea){max-width:100%;box-sizing:border-box}
.university-web .panel :is(.table-scroll,.tree-wrap){overscroll-behavior-inline:contain}
.university-web .panel :is(.record-empty,.readonly-note){color:var(--u-muted);overflow-wrap:anywhere}
@media(max-width:767px){.university-web .topbar{display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;height:auto;padding:8px 12px}.university-web .topuser{grid-column:1/-1;justify-content:flex-start}.university-web .workspace-profile{flex:1;min-width:0}.university-web .page-actions{width:100%}.university-web .college-search-clear{min-height:44px;flex-basis:44px}.university-web .panel .form-grid{grid-template-columns:minmax(0,1fr)}}
.university-web .tracking-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:14px}
.university-web.university-dark .panel :is(.bg-slate-100,.bg-white){background:var(--u-surface);color:var(--u-text)}
@media(max-width:767px){.university-web .tracking-grid{grid-template-columns:minmax(0,1fr)}.university-web .panel :is(button,input,select){min-height:44px}.university-web .panel input{font-size:16px}.university-web .page-title{flex-wrap:wrap}.university-web .content{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}}
@media(prefers-reduced-motion:reduce){.university-web button{transition:none;animation:none}}
@media(max-width:767px){.university-web .topbar,.university-web .topuser{flex-wrap:wrap}.university-web .panel{max-width:100%}.university-web .mobile-tabbar button[aria-current=page]{color:#087f83}}
      
/* University institutional workspace refinement */
.university-web{font-family:Inter,"Noto Sans Telugu","Noto Sans Devanagari",system-ui,sans-serif;--u-muted:#465b73}
.university-web.university-dark{--u-muted:#b5c5d8}
.university-web .content{max-width:100%;min-width:0;padding:clamp(12px,1.6vw,24px)}
.university-web .content .panel{padding:16px;border-radius:12px;box-shadow:0 2px 8px rgb(15 23 42 / 4%)}
.university-web .content h1{font-size:clamp(20px,2vw,26px);line-height:1.3;letter-spacing:-.025em}
.university-web .content h2{font-size:18px;line-height:1.4}
.university-web .content h3{font-size:16px;line-height:1.4}
.university-web .content .page-title{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px}
.university-web .sidebar .institution>small{color:#cbd5e1}
.university-web .menu button{gap:10px;word-break:normal;overflow-wrap:break-word;line-height:1.45}
.university-web .nav-search input{background:transparent!important;color:#fff;border:0!important;box-shadow:none!important}
.university-web .nav-search:focus-within{outline:2px solid #5eead4;outline-offset:2px}
.university-web .topbar,.university-web .topuser,.university-web .workspace-heading{max-width:100%;min-width:0}
.university-web .topuser>button{flex-shrink:0}
.university-web .language-choice select{max-width:100%;min-height:40px;background:var(--u-surface);color:var(--u-text);border-color:var(--u-border)}
.university-web .content .primary{background:#087579;color:#fff;border-radius:9px;min-height:40px}
.university-web .content .primary:hover:not(:disabled){background:#065f63;color:#fff}
.university-web .university-dashboard .cards{align-items:stretch;gap:12px}
.university-web .university-dashboard .college-metric{min-width:0;height:100%;font-variant-numeric:tabular-nums}
.university-web .university-dashboard .college-metric small,.university-web .university-dashboard .college-action-grid button span{word-break:normal;overflow-wrap:break-word;min-width:0}
.university-web .university-dashboard .college-action-grid button{min-height:54px;border-radius:10px}
.university-web .university-dashboard .college-action-grid button svg{flex-shrink:0}
@media(max-width:600px){.university-web .content{padding:10px}.university-web .content .panel{padding:12px}.university-web .topuser{gap:8px}.university-web .language-choice select{max-width:112px}.university-web .university-dashboard .college-action-grid{grid-template-columns:1fr}.university-web .content .primary{min-height:44px}}
@media(max-width:400px){.university-web .university-dashboard .cards{grid-template-columns:1fr}}

/* University academic and operational workspace refinement */
.university-web :is(.academic-group-workspace,.college-academic-items,.college-results,.academic-workspace,.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.college-communication,.college-communityworkspace,.college-notices,.college-studentsafety,.college-hrworkspace,.audit-workspace,.settings-section,.college-reportcards-detail){min-width:0;max-width:100%}
.university-web :is(.academic-group-workspace,.college-academic-items,.college-results,.academic-workspace,.college-reportcards-detail)>label{display:grid;gap:6px;max-width:440px}
.university-web :is(.academic-group-workspace,.college-academic-items,.college-results,.academic-workspace,.college-reportcards-detail)>label select{width:100%;min-height:44px}
.university-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination,.directory-pagination){display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;padding:10px;border-top:1px solid var(--u-border)}
.university-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination) label{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.university-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination) :is(button,select){width:auto;min-height:40px}
.university-web .academic-allocation-form{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;padding:12px;border:1px solid var(--u-border);border-radius:10px}
.university-web .academic-allocation-form label{flex:1 1 220px;min-width:0}
.university-web .weekly-calendar-scroll{max-width:100%;overflow-x:auto}
.university-web .academic-assessment{display:grid;gap:8px;min-width:0}
.university-web .academic-assessment-body{display:grid;gap:10px;padding:12px;background:var(--u-bg);border:1px solid var(--u-border);border-radius:10px}
.university-web .academic-assessment-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px;align-items:end}
.university-web .academic-assessment-form label{display:grid;gap:6px;min-width:0}
.university-web .academic-assessment-form label:has(textarea){grid-column:1/-1}
.university-web .academic-assessment-form textarea{min-height:100px;resize:vertical;width:100%}
.university-web .academic-assessment-form>button,.university-web .college-reportcards-detail>button:last-child{background:#087579;color:white;border-radius:9px;min-height:44px}
.university-web .academic-assessment-response,.university-web #academy-report-card{padding:14px;border:1px solid var(--u-border);border-radius:10px;background:var(--u-surface);overflow-wrap:break-word;min-width:0}
.university-web #academy-report-card :is(th,td):nth-child(4){text-align:end;font-variant-numeric:tabular-nums}
.university-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form){display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;align-items:end}
.university-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form)>:is(h2,h3,.form-actions,.error,.success-message,fieldset){grid-column:1/-1}
.university-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form)>label{display:grid;gap:6px;min-width:0}
.university-web :is(.finance-workspace,.college-operations,.transport-workspace) .inline-form{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px}
.university-web :is(.finance-workspace,.college-operations,.transport-workspace) .inline-form>label{flex:1 1 200px;min-width:0}
.university-web :is(.college-communication,.college-communityworkspace,.college-notices) textarea{min-height:100px;resize:vertical;width:100%}
.university-web :is(.college-communication,.college-communityworkspace) article{overflow-wrap:break-word;border-color:var(--u-border)}
.university-web :is(.college-hrworkspace,.finance-ledger-workspace) .grid-cols-2{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
.university-web .tracking-status-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}
.university-web .tracking-grid .child-card{min-width:0;overflow-wrap:break-word;border-color:var(--u-border)}
.university-web .tracking-grid .child-card.active{border-color:var(--u-accent);background:var(--u-soft)}
.university-web :is(.tracking-grid,.google-map-wrapper,.tree-wrap){min-width:0;max-width:100%}
.university-web .settings-section .tree-wrap{overflow:auto}
.university-web :is(.audit-workspace,.college-complianceworkspace-detail) pre{max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere}
.university-web .content :is(.error,.success-message,.readonly-note){padding:10px 12px;border-radius:9px;overflow-wrap:break-word}
.university-web .content :is(input,select,textarea,fieldset){min-width:0;max-width:100%;box-sizing:border-box}
.university-web .content input[type=file]{width:100%}
.university-web .content .record-empty{text-align:center;padding:20px 12px;color:var(--u-muted)}
@media(max-width:600px){.university-web .content :is(.form-grid,.record-form,.academic-assessment-form,.tracking-grid,.tracking-status-grid){grid-template-columns:minmax(0,1fr)}.university-web :is(.academic-allocation-form,.academic-assessment-form,.inline-form)>button,.university-web .college-reportcards-detail>button{width:100%;min-height:44px}.university-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination,.directory-pagination){justify-content:flex-start}.university-web .content .form-actions{flex-wrap:wrap}.university-web .content .form-actions button{flex:1 1 120px;min-height:44px}}
@media(prefers-reduced-motion:reduce){.university-web .content :is(button,a,input,select,textarea){transition:none;animation:none}}

/* University contrast, directory and multilingual controls */
.university-web .content :is(.text-slate-500,.text-slate-600,.text-gray-500,.text-gray-600){color:var(--u-muted)}
.university-web.university-dark .content :is(.text-slate-700,.text-slate-800,.text-slate-900,.text-gray-700,.text-gray-800,.text-gray-900){color:var(--u-text)}
.university-web.university-dark .content :is(.bg-white,.bg-gray-50,.bg-slate-50,.bg-slate-100){background:var(--u-surface);color:var(--u-text)}
.university-web.university-dark .content :is(.border-slate-200,.border-gray-200){border-color:var(--u-border)}
.university-web .content :is(input,textarea)::placeholder{color:var(--u-muted);opacity:1}
.university-web .content .record-status[data-tone=good]{background:#dcfce7;color:#166534}
.university-web .content .record-status[data-tone=warn]{background:#fef3c7;color:#92400e}
.university-web .content .record-status[data-tone=bad]{background:#fee2e2;color:#991b1b}
.university-web .content .record-status[data-tone=neutral]{background:var(--u-soft);color:var(--u-text)}
.university-web .content :is(.college-confirm-dialog,.college-delete-dialog){max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow:auto;background:var(--u-surface);color:var(--u-text);border:1px solid var(--u-border);border-radius:12px}
.university-web .content :is(.college-confirm-dialog,.college-delete-dialog)::backdrop{background:rgb(15 23 42 / 55%)}
.university-web .directory-search{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px}
.university-web .directory-search label{flex:1 1 220px;min-width:0}
.university-web .directory-search input{width:100%;min-height:44px}
.university-web .directory-search button{background:#087579;color:white;border-radius:9px;min-height:44px}
.university-web .directory-workspace .table-scroll{border:1px solid var(--u-border);border-radius:10px}
.university-web .directory-workspace td{vertical-align:middle}
.university-web .content :is(label,legend,button){line-height:1.5;word-break:normal}
.university-web .menu button span,.university-web .school-dashboard-actions button{white-space:normal;overflow-wrap:break-word;min-width:0}
.university-web .language-choice select{font-family:inherit}
.university-web .content :is(.record-pagination,.academic-record-pagination,.academic-roster-pagination,.directory-pagination) button{white-space:normal;overflow-wrap:break-word}
@media(max-width:600px){.university-web .directory-search button{width:100%}.university-web .content :is(.directory-pagination,.record-pagination,.academic-record-pagination,.academic-roster-pagination) button{min-height:44px}.university-web .content .page-title>*{min-width:0;max-width:100%}.university-web .school-dashboard-actions{grid-template-columns:minmax(0,1fr)}}

/* University institutional navigation: navy, blue and restrained gold accents. */
.university-web{--u-bg:#f4f6fa;--u-accent:#2563eb;--u-soft:#eaf0fa}
.university-web.university-dark{--u-bg:#111827;--u-accent:#93c5fd;--u-soft:#23334b}
.university-web .sidebar{background:#142d52;color:#f8fafc;border-inline-end:1px solid #28466d}
.university-web .sidebar .institution{background:#203b60;border:1px solid #395477;border-radius:12px;color:#fff}
.university-web .sidebar .nav-search{border-radius:10px;background:#203b60;color:#fff;border:1px solid #395477}
.university-web .sidebar .nav-search input{color:#fff}
.university-web .sidebar .nav-search input::placeholder{color:#cbd5e1}
.university-web .sidebar .menu{gap:5px;padding-inline:10px}
.university-web .sidebar .menu button{border-radius:9px;color:#e2e8f0;font-weight:500;transition:background-color .15s,color .15s}
.university-web .sidebar .menu button:hover{background:#28466d;color:#fff}
.university-web .sidebar .menu button.active{background:#28466d;color:#fff;font-weight:700;box-shadow:inset 3px 0 #e2bd53}
.university-web .sidebar .menu button.active svg{color:#f3d47b;stroke-width:2.4}
.university-web .sidebar :is(button,input,summary):focus-visible{outline:2px solid #f3d47b;outline-offset:2px}
.university-web .topbar{box-shadow:0 2px 12px rgb(20 45 82 / .06)}
.university-web .workspace-heading small{font-size:clamp(14px,1.4vw,18px);font-weight:700;letter-spacing:-.02em}
.university-web .college-profile-menu summary{border-radius:10px;padding:5px 8px}
.university-web .college-profile-menu summary:hover{background:var(--u-soft)}
.university-web .mobile-tabbar button[aria-current=page]{background:var(--u-soft);color:var(--u-accent)}
@media(prefers-reduced-motion:reduce){.university-web .sidebar .menu button{transition:none}}
`}</style>}
      {collegeWeb && <style>{`
.college-web{--c-bg:#f7f7fc;--c-surface:#fff;--c-text:#0f172a;--c-muted:#64748b;--c-border:#e2e8f0;--c-accent:#6c5ce7;--c-soft:#efedff;background:var(--c-bg);color:var(--c-text);font-family:Inter,"Noto Sans Telugu",system-ui,sans-serif}
.college-web.college-dark{color-scheme:dark;--c-bg:#0f0f1a;--c-surface:#1c1c2e;--c-text:#f5f5ff;--c-muted:#a5a5bd;--c-border:#303047;--c-accent:#8b7cf6;--c-soft:#30284f}
.college-web .settings-section{display:grid;gap:14px;min-width:0}.college-web .settings-section .form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;align-items:end}.college-web .settings-section .form-actions{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}.college-web .settings-section .row-form{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px;border-bottom:1px solid var(--c-border)}.college-web .settings-section .tree-wrap{overflow:auto;max-width:100%}.college-web .settings-section .perm-table{min-width:640px}.college-web .settings-section .chip{display:inline-block;margin:2px;padding:4px 8px;border-radius:8px;background:var(--c-soft);color:var(--c-text)}.college-web .settings-section .chip-granted{background:#dcfce7;color:#166534}.college-web .settings-section .chip-denied{background:#fee2e2;color:#991b1b}.college-web .settings-section .brand-preview{max-width:100%;overflow-wrap:anywhere}@media(max-width:600px){.college-web .settings-section .form-grid{grid-template-columns:1fr}.college-web .settings-section .form-actions button{flex:1}}
.college-web .sidebar,.college-web .topbar,.college-web .panel,.college-web .kpi{background:var(--c-surface);color:var(--c-text);border-color:var(--c-border)}
.college-web .content,.college-web .main{background:var(--c-bg);color:var(--c-text);min-width:0}
.college-web .sidebar .institution,.college-web .nav-search{background:var(--c-soft);color:var(--c-text);border-color:var(--c-border)}
.college-web .sidebar small,.college-web .workspace-heading small,.college-web .kpi small{color:var(--c-muted)}
.college-web .menu button{color:var(--c-text);border-radius:9px;min-height:44px;text-align:left}
.college-web .menu button.active,.college-web .menu button:hover{background:var(--c-soft);color:var(--c-text);box-shadow:inset 3px 0 var(--c-accent)}
.college-web .mini-mark,.college-web .primary{background:#6c5ce7;color:white}
.college-web .panel,.college-web .kpi{border-radius:16px;border:1px solid var(--c-border)}
.college-web .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:16px}
.college-web input:not([type=checkbox]):not([type=radio]),.college-web select,.college-web textarea{background:var(--c-surface);color:var(--c-text);border-color:var(--c-border)}
.college-web th,.college-web td{color:var(--c-text);border-color:var(--c-border)}.college-web th{background:var(--c-bg)}
.college-web .college-theme-toggle{border:1px solid var(--c-border);background:var(--c-surface);color:var(--c-text);border-radius:9px;padding:10px;min-height:44px}
.college-web .college-theme-toggle{display:inline-flex;align-items:center;justify-content:center;gap:6px}
.college-web .mobile-tabbar{background:var(--c-surface);border-color:var(--c-border)}
.college-web .mobile-tabbar button{color:var(--c-text)}
.college-web .mobile-tabbar button[aria-current=page]{background:var(--c-soft);color:var(--c-accent)}
@media(max-width:767px){
.college-web .topbar{display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;padding:8px 12px;align-items:center;height:auto;min-height:0}
.college-web .workspace-heading{min-width:0;display:flex;flex-direction:column;gap:2px}
.college-web .workspace-heading b,.college-web .workspace-heading small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;word-break:normal}
.college-web .topuser{grid-column:1/-1;display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:8px;width:100%;min-width:0}
.college-web .topuser .avatar{order:-2;flex:0 0 32px;width:32px;height:32px;background:var(--c-soft);color:var(--c-text)}
.college-web .workspace-profile{order:-1;flex:1 1 100px;min-width:0}
.college-web .workspace-profile b,.college-web .workspace-profile small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.college-web .college-theme-toggle{width:44px;height:44px;padding:0;flex-shrink:0}
.college-web .college-theme-toggle span{display:none}
.college-web .topuser .network-status{position:static;min-height:32px;white-space:normal;max-width:100%;margin:0}
.college-web .college-dashboard .college-action-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.college-web .college-dashboard .college-action-grid button{min-height:64px;padding:8px;gap:6px;font-size:12px;line-height:1.35}
.college-web .college-dashboard .college-action-grid button>svg:last-child{display:none}
.college-web .college-dashboard .college-action-grid .college-metric-icon{width:28px;height:28px}
.college-web .college-dashboard .college-action-grid .college-metric-icon svg{width:16px;height:16px}
.college-web .college-dashboard .panel{padding:12px;min-width:0}
.college-web .content{min-width:0}
}
.college-web .topbar{gap:12px}
.college-web .topuser{align-items:center;gap:10px}
.college-web .topuser .text-btn{font-size:13px;white-space:normal}
.college-web .workspace-profile{min-width:0}
.college-web .nav-search{display:flex;align-items:center;padding:8px;gap:8px}
.college-web .topuser{gap:12px;align-items:center}
.college-web .topuser .college-theme-toggle{width:40px;height:40px;min-width:40px;padding:0;display:grid;place-items:center}
.college-web .topuser .language-choice select{height:40px;border:1px solid var(--c-border);border-radius:9px;background:var(--c-surface);color:var(--c-text);padding:0 8px}
.college-web .college-profile-menu{position:relative;min-width:0;color:var(--c-text)}
.college-web .college-profile-menu summary{display:flex;align-items:center;gap:10px;min-height:40px;cursor:pointer;list-style:none;padding:4px 8px;border-radius:10px}
.college-web .college-profile-menu summary::-webkit-details-marker{display:none}
.college-web .college-profile-menu summary:focus-visible{outline:2px solid var(--c-accent)}
.college-web .college-profile-label,.college-web .college-profile-identity{display:grid;gap:2px;min-width:0}
.college-web .college-profile-label b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px}
.college-web .college-profile-label small,.college-web .college-profile-identity small{font-size:12px;color:var(--c-muted)}
.college-web .college-profile-popover{position:absolute;right:0;top:calc(100% + 8px);width:min(250px,80vw);padding:8px;z-index:100;background:var(--c-surface);border:1px solid var(--c-border);border-radius:12px;box-shadow:0 8px 24px #0002}
.college-web .college-profile-identity{padding:10px;border-bottom:1px solid var(--c-border)}
.college-web .college-profile-popover button{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;text-align:left;background:transparent;border:0;border-radius:8px;color:var(--c-text);padding:10px;font-size:13px}
.college-web .college-profile-popover button:hover{background:var(--c-soft)}
@media(max-width:600px){.college-web .college-profile-label{display:none}.college-web .topuser{gap:8px}.college-web .college-profile-menu summary{padding:4px}}
.college-web .sidebar .nav-search{box-sizing:border-box;min-height:42px;padding:0 10px;gap:8px;border:1px solid var(--c-border);border-radius:10px;align-items:center}
.college-web .sidebar .nav-search>svg{flex:0 0 16px;color:var(--c-muted)}
.college-web .sidebar .nav-search input{appearance:none;box-sizing:border-box;flex:1 1 0;min-width:0;width:100%;height:40px;padding:0!important;margin:0;border:0!important;border-radius:0;outline:none!important;box-shadow:none!important;background:transparent!important;color:var(--c-text);font-size:14px;line-height:normal}
.college-web .sidebar .nav-search input::placeholder{color:var(--c-muted);opacity:1}
.college-web .sidebar .nav-search:focus-within{border-color:var(--c-accent);outline:1px solid var(--c-accent);outline-offset:0}
.college-web .sidebar .nav-search .college-search-clear{flex:0 0 24px;min-height:28px;width:24px}

@media(min-width:768px){.college-web .topuser{display:flex;flex-wrap:wrap;justify-content:flex-end}.college-web .workspace-heading{flex-shrink:0}}
.college-web .college-module-content{min-width:0;display:flex;flex-direction:column;gap:16px}
.college-web .college-module-content>.panel{min-width:0;padding:clamp(14px,2vw,24px);margin:0}
.college-web .college-module-content .panel h1{font-size:clamp(22px,2.4vw,28px);line-height:1.25;letter-spacing:-.025em}
.college-web .college-module-content .panel h2{font-size:20px;line-height:1.35}
.college-web .college-module-content .panel h3{font-size:17px;line-height:1.4}
.college-web .college-module-content .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px;align-items:end;min-width:0}
.college-web .college-module-content .record-form>label{display:flex;flex-direction:column;gap:6px;min-width:0}
.college-web .college-module-content .record-form>label:has(input[type=checkbox]),.college-web .college-module-content .record-form>label:has(input[type=radio]){flex-direction:row;align-items:center}
.college-web .college-module-content .record-form>fieldset,.college-web .college-module-content .record-form>section,.college-web .college-module-content .record-form>p{grid-column:1/-1;min-width:0}
.college-web .college-module-content .record-form input:not([type=radio]):not([type=checkbox]),.college-web .college-module-content .record-form select,.college-web .college-module-content .record-form textarea{min-width:0;width:100%;max-width:100%;min-height:44px;border-radius:9px}
.college-web .college-module-content .record-form button{min-height:44px;border-radius:9px;white-space:normal}
.college-web .college-module-content .table-scroll{max-width:100%;overflow:auto;border:1px solid var(--c-border);border-radius:12px}
.college-web .college-module-content .table-scroll th,.college-web .college-module-content .table-scroll td{padding:10px 12px;vertical-align:top;overflow-wrap:anywhere}
.college-web .college-module-content .table-scroll td button{margin:3px;white-space:normal}
.college-web .college-module-content .table-scroll table{width:100%;border-collapse:separate;border-spacing:0;font-size:14px}
.college-web .college-module-content .table-scroll th{text-align:start;font-weight:650;font-size:13px;line-height:1.4}
.college-web .college-module-content .table-scroll td{vertical-align:middle;line-height:1.45}
.college-web .college-module-content .table-scroll tbody tr:hover td{background:var(--c-soft)}
.college-web .college-module-content .table-scroll td button{min-height:36px;border-radius:8px;line-height:1.35}
.college-web .college-module-content :is(.college-table-pagination,.record-pagination,.directory-pagination){display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 0;color:var(--c-text);font-size:13px}
.college-web .college-module-content :is(.college-table-pagination,.record-pagination,.directory-pagination) :is(button,select){min-height:40px;border-radius:8px}
.college-web .college-module-content :is(.record-toolbar,.directory-search){gap:10px;flex-wrap:wrap}
@media(max-width:600px){.college-web .college-module-content .table-scroll td button,.college-web .college-module-content :is(.college-table-pagination,.record-pagination,.directory-pagination) :is(button,select){min-height:44px}.college-web .college-module-content :is(.college-table-pagination,.record-pagination,.directory-pagination){justify-content:flex-start;gap:8px}}
.college-web .college-module-content .table-scroll>p{padding:12px;margin:0;color:var(--c-muted)}
.college-web .college-module-content .panel [role=alert]{overflow-wrap:anywhere}
.college-web .college-module-content :is(.record-form,.form-grid,.row-form) label{font-size:14px;line-height:1.4;min-width:0}
.college-web .college-module-content :is(.record-form,.form-grid,.row-form) :is(input:not([type=checkbox]):not([type=radio]),select,textarea){box-sizing:border-box;min-height:44px;border-radius:9px;font-size:14px}
.college-web .college-module-content :is(.record-form,.form-grid,.row-form) textarea{min-height:96px;resize:vertical}
.college-web .college-module-content :is(input,select,textarea)[aria-invalid=true]{border-color:#b91c1c;outline-color:#b91c1c}
.college-web.college-dark .college-module-content :is(input,select,textarea)[aria-invalid=true]{border-color:#fca5a5;outline-color:#fca5a5}
.college-web .college-module-content :is(.record-form,.form-grid)>[role=alert]{grid-column:1/-1;min-width:0}
.college-web .college-module-content :is(.record-form,.form-grid) :is(input[type=checkbox],input[type=radio]){accent-color:var(--c-accent);flex-shrink:0}
.college-web .college-module-content .form-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
@media(max-width:600px){.college-web .college-module-content :is(.record-form,.form-grid,.row-form) :is(input:not([type=checkbox]):not([type=radio]),select,textarea){font-size:16px}.college-web .college-module-content .form-actions button{min-height:44px}}
@media(max-width:600px){.college-web .college-module-content{gap:12px}.college-web .college-module-content .record-form{grid-template-columns:minmax(0,1fr)}.college-web .college-module-content .panel{min-width:0}.college-web .college-module-content .table-scroll th,.college-web .college-module-content .table-scroll td{padding:8px 10px}}
.college-web .sidebar{min-width:0;display:flex;flex-direction:column}
.college-web .sidebar .menu{flex:1 1 auto;min-height:0;overflow-y:auto}
.college-web .college-sidebar-footer{flex:0 0 auto;margin-top:auto;padding:12px;border-top:1px solid var(--c-border);background:var(--c-surface)}
.college-web .college-sidebar-logout{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--c-border);border-radius:9px;background:transparent;color:var(--c-text);font-size:14px;font-weight:600;text-align:left;cursor:pointer}
.college-web .college-sidebar-logout:hover{background:var(--c-soft);border-color:var(--c-accent)}
.college-web .college-sidebar-logout:focus-visible,.college-web .college-profile-popover button:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}
.college-web .college-profile-menu summary:hover{background:var(--c-soft)}
.college-web .college-profile-menu summary>svg{flex-shrink:0}
.college-web .college-profile-menu[open] summary>svg{transform:rotate(180deg)}
.college-web .college-profile-identity b{overflow-wrap:anywhere}
.college-web .topuser .language-choice select:focus-visible,.college-web .college-theme-toggle:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}
@media(max-width:767px){.college-web .college-sidebar-footer{padding-bottom:max(12px,env(safe-area-inset-bottom))}.college-web .topuser .college-profile-menu{margin-inline-start:auto}}

.college-web .side-brand{display:flex;align-items:center;gap:10px}
.college-web .side-brand>div:last-child,.college-web .institution{min-width:0;overflow-wrap:anywhere}
.college-web .scope-switch{display:grid;gap:6px;min-width:0}
.college-web .scope-switch select{width:100%;min-width:0}
.college-web .college-search-clear{display:grid;place-items:center;flex:0 0 32px;min-height:32px;padding:0;background:transparent;color:var(--c-text);border:0;border-radius:6px}.college-web .college-search-count{font-size:12px;color:var(--c-muted);padding:4px 12px;margin:0}.college-web .panel :is(input,select,textarea){max-width:100%;min-width:0}.college-web .panel :is(h1,h2,h3,td,label){overflow-wrap:anywhere}.college-web .panel :is(button,a):focus-visible,.college-web .nav-search:focus-within{outline:2px solid var(--c-accent);outline-offset:2px}.college-web.college-dark .panel legend{color:var(--c-text)}.college-web.college-dark .panel :is(input,textarea)::placeholder{opacity:1;color:var(--c-muted)}@media(max-width:768px){.college-web .college-module-content .panel{min-width:0;max-width:100%}.college-web .college-module-content .table-scroll{overscroll-behavior-inline:contain}.college-web .college-search-clear{min-height:44px;flex-basis:44px}} .college-web .nav-search svg{flex-shrink:0;color:var(--c-muted)}
.college-web .menu{min-height:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--c-border) transparent}
.college-web .menu{display:flex;flex-direction:column;gap:3px;padding:8px;align-items:stretch}
.college-web .menu button{width:100%;white-space:normal;overflow-wrap:anywhere;padding:9px 12px;display:flex;align-items:center;gap:10px;flex-shrink:0;font-size:14px;line-height:1.4}
.college-web .menu button.active{font-weight:600}
.college-web .menu button svg{flex-shrink:0}
.college-web .menu .college-menu-label{padding:8px 12px 4px;color:var(--c-muted);font-size:12px;font-weight:600;margin:0}
.college-web .menu button[aria-current=page]::after{content:"";width:6px;height:6px;border-radius:50%;background:var(--c-accent);margin-inline-start:auto;flex-shrink:0}
.college-web .menu-empty{padding:12px;color:var(--c-muted);font-size:13px}
.college-web .topuser select{max-width:100%;min-height:40px;border-radius:9px}
.college-web .topuser .language-choice{display:flex;align-items:center;flex:0 0 auto;margin:0}
.college-web .topuser .avatar{flex-shrink:0;background:var(--c-soft);color:var(--c-text)}
.college-web .topuser .text-btn{min-height:40px;border-radius:9px;color:var(--c-text)}
.college-web .topuser .college-logout{display:inline-flex;align-items:center;justify-content:center;gap:6px}
.college-web .college-sync-time{font-size:11px;color:var(--c-muted);max-width:160px;overflow-wrap:anywhere}
@media(max-width:767px){.college-web .topuser .college-sync-time{flex-basis:100%;max-width:none}.college-web .topuser .text-btn,.college-web .topuser select{min-height:44px}}
.college-web .panel,.college-web .record-form,.college-web .table-scroll{max-width:100%;box-sizing:border-box}
.college-web .panel :is(fieldset,section,.plain-list,.row-form){min-width:0;max-width:100%;box-sizing:border-box}
.college-web .panel :is(pre,code){overflow-wrap:anywhere}
.college-web .panel pre{white-space:pre-wrap}
.college-web .panel .table-scroll{overflow-x:auto}
.college-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.audit-workspace,.college-complianceworkspace-detail,.settings-section) :is(h1,h2,h3){margin-block:0 8px;line-height:1.35}
.college-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.audit-workspace,.college-complianceworkspace-detail,.settings-section) :is(.actions,.form-actions){display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.college-web .finance-ledger-workspace .grid-cols-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px}
.college-web .finance-ledger-workspace .bg-slate-100{background:var(--c-bg);color:var(--c-text);border:1px solid var(--c-border);overflow-wrap:anywhere}
.college-web .transport-workspace .bus-tracking{min-width:0;max-width:100%;overflow-wrap:anywhere}
.college-web .settings-section .checklist{display:grid;gap:8px;padding-inline-start:24px}
.college-web .settings-section .checklist li{line-height:1.5;overflow-wrap:anywhere}
.college-web .settings-section .success-message{padding:10px 12px;border:1px solid #86efac;background:#f0fdf4;color:#166534;border-radius:9px}
.college-web.college-dark .settings-section .success-message{background:#143524;color:#bbf7d0;border-color:#166534}
@media(max-width:600px){.college-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.audit-workspace,.college-complianceworkspace-detail,.settings-section) :is(.actions,.form-actions) button{min-height:44px}}
.college-web .college-confirm-dialog{box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;border:1px solid var(--c-border);border-radius:16px;padding:24px;background:var(--c-surface);color:var(--c-text);box-shadow:0 16px 48px #0003}
.college-web .college-confirm-dialog::backdrop{background:#0f172a88}
.college-web .college-confirm-dialog h2{font-size:18px;margin:0 0 20px;overflow-wrap:anywhere;color:var(--c-text)}
.college-web .college-confirm-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px}
.college-web .college-confirm-actions button{min-height:44px;padding:8px 16px;border-radius:9px}
.college-web .college-confirm-actions .danger{background:#b91c1c;color:white;border:1px solid #b91c1c}
.college-web .college-module-loading{display:flex;align-items:center;justify-content:center;gap:12px;min-height:140px;color:var(--c-muted)}
.college-web .college-spinner{display:inline-block;width:22px;height:22px;border:3px solid var(--c-border);border-top-color:var(--c-accent);border-radius:50%;animation:college-spin .8s linear infinite}
@keyframes college-spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.college-web .college-spinner{animation:none}}
.college-web .college-module-content .empty-cell{text-align:center;color:var(--c-muted);padding:24px 12px}
.college-web .college-module-content .error{border:1px solid #fecaca;background:#fef2f2;color:#991b1b;border-radius:9px;padding:10px 12px;overflow-wrap:anywhere}
.college-web.college-dark .college-module-content .error{background:#451a24;border-color:#9f3545;color:#fecaca}
.college-web .college-module-content .readonly-note{border-radius:9px;padding:12px;color:var(--c-muted);overflow-wrap:anywhere}
.college-web .college-module-content .panel>p[role=status]:empty{display:none}
.college-web .college-module-content .panel :is(h1,h2,h3){letter-spacing:-.015em;line-height:1.3}
.college-web .college-module-content .panel :is(button,select,input,textarea){max-width:100%;box-sizing:border-box}
.college-web .college-module-content .panel button:disabled{cursor:not-allowed;opacity:.65}
.college-web .college-action-grid button{min-width:0;overflow-wrap:anywhere}
.college-web .panel input[type=file]{max-width:100%}
@media(max-width:600px){.college-web .panel .row-form{flex-wrap:wrap}.college-web .panel .form-actions{flex-wrap:wrap}.college-web .panel .form-actions button{max-width:100%;white-space:normal}}
.college-web .panel img{max-width:100%;height:auto}
.college-web .panel button:disabled{opacity:.6;cursor:not-allowed}
.college-web.college-dark .panel :is(h1,h2,h3,h4,label,legend){color:var(--c-text)}
.college-web.college-dark .panel input::placeholder,.college-web.college-dark .nav-search input::placeholder{color:var(--c-muted)}
.college-web.college-dark .panel fieldset{border-color:var(--c-border)}
.college-web .mobile-tabbar button{min-height:48px}
@media(max-width:767px){.college-web .topbar{gap:8px}.college-web .topuser{gap:6px}.college-web .workspace-profile{flex:1 1 90px}.college-web .topuser .language-choice{max-width:100%}.college-web .mobile-tabbar{padding-bottom:env(safe-area-inset-bottom,0px)}.college-web .content{padding-bottom:calc(72px + env(safe-area-inset-bottom,0px))}}
@media(prefers-reduced-motion:reduce){.college-web *,.college-web *::before,.college-web *::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
.college-web :focus-visible{outline:3px solid var(--c-accent);outline-offset:2px}
.college-web .content,.college-web .college-module-content,.college-web .topuser,.college-web .workspace-heading{min-width:0}
.college-web .workspace-heading :is(h1,h2,p),.college-web .page-title :is(h1,p),.college-web .menu button{overflow-wrap:anywhere;word-break:normal;line-height:1.45}
.college-web .menu button svg,.college-web .topuser button svg{flex-shrink:0}
.college-web .panel :is(img,video,iframe){max-width:100%}
.college-web .panel :is(input,textarea)::placeholder{color:var(--c-muted);opacity:1}
.college-web .panel :is(button,select){text-transform:none}
.college-web .table-scroll:focus-visible{outline-offset:-3px}
.college-web .content{line-height:1.5}
.college-web .content .page-title{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;min-width:0;margin-bottom:12px}
.college-web .content .page-title h1{font-size:clamp(20px,2vw,26px);line-height:1.3;margin:0;overflow-wrap:anywhere}
.college-web .content .panel :is(h2,h3){line-height:1.35;overflow-wrap:anywhere;text-transform:none}
.college-web .content .panel :is(button,label,th){text-transform:none;letter-spacing:normal}
.college-web .content .panel :is(.actions,.form-actions,.page-actions){gap:8px;flex-wrap:wrap;min-width:0}
.college-web .content .panel :is(button,a):focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}
.college-web .content .panel :is(button,input,select,textarea):disabled{cursor:not-allowed}
.college-web.college-dark .content :is(.text-black,.text-gray-900,.text-slate-900,.text-gray-800,.text-slate-800){color:var(--c-text)}
.college-web.college-dark .content :is(.text-gray-500,.text-slate-500,.text-gray-600,.text-slate-600){color:var(--c-muted)}
.college-web.college-dark .content :is(.bg-white,.bg-gray-50,.bg-gray-100,.bg-slate-50,.bg-slate-100){background:var(--c-surface)}
.college-web.college-dark .content :is(.border-gray-200,.border-slate-200){border-color:var(--c-border)}
.college-web .content :is(.panel,.kpi) :is(pre,code){white-space:pre-wrap;overflow-wrap:anywhere}
@media(max-width:600px){.college-web .content .panel{padding:12px}.college-web .content .page-title{gap:6px;margin-bottom:10px}.college-web .content .panel :is(.actions,.form-actions){align-items:stretch}.college-web .content .panel :is(.actions,.form-actions)>button{min-height:44px}}
@media(prefers-reduced-motion:reduce){.college-web .college-profile-menu summary>svg,.college-web .college-sidebar-logout{transition:none}}

.college-web :is(.college-hrworkspace,.college-communication,.college-communityworkspace,.college-reportcards-detail,.settings-section,.live-safety-map-workspace,.college-studentsafety,.audit-workspace){min-width:0;max-width:100%;box-sizing:border-box}
.college-web :is(.college-hrworkspace,.college-communication,.college-communityworkspace,.college-reportcards-detail,.settings-section,.live-safety-map-workspace,.college-studentsafety,.audit-workspace)>h2{font-size:19px;line-height:1.35;margin:0 0 12px;overflow-wrap:anywhere}
.college-web .college-hrworkspace .bg-slate-100{background:var(--c-soft);color:var(--c-text);border:1px solid var(--c-border);border-radius:10px;min-width:0;overflow-wrap:anywhere}
.college-web .college-communication :is(.border,.rounded-xl){border-color:var(--c-border);min-width:0}
.college-web :is(.college-communication,.college-communityworkspace) .whitespace-pre-wrap{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}
.college-web .college-communication .flex.gap-2{flex-wrap:wrap;align-items:center}
.college-web .college-communityworkspace .panel{box-shadow:none;border:1px solid var(--c-border);margin-block:8px}
.college-web .settings-section :is(.checklist,.tree-wrap,.plain-list){min-width:0;max-width:100%;overflow-wrap:anywhere}
.college-web .settings-section .tree-wrap{overflow:auto;overscroll-behavior-inline:contain}
.college-web .settings-section .color-field{min-width:0;max-width:100%}
.college-web .settings-section .perm-table :is(th,td){vertical-align:middle}
.college-web .settings-section .table-action{min-height:36px;border-radius:8px}
.college-web .settings-section .table-action.danger{color:#b91c1c}
.college-web.college-dark .settings-section .table-action.danger{color:#fca5a5}
.college-web :is(.live-safety-map-workspace,.tracking-grid) :is(.map-placeholder,.google-map-wrapper){min-width:0;max-width:100%;border-radius:12px;overflow:hidden}
.college-web .tracking-grid>.panel{min-width:0}
.college-web .tracking-status-grid{min-width:0;overflow-wrap:anywhere}
.college-web :is(.college-studentsafety,.tracking-grid) .readonly-note{color:var(--c-muted);line-height:1.5;overflow-wrap:anywhere}
@media(max-width:600px){.college-web .college-hrworkspace .grid.grid-cols-2{grid-template-columns:minmax(0,1fr)}.college-web .tracking-grid{grid-template-columns:minmax(0,1fr)}.college-web .settings-section .table-action{min-height:44px}.college-web :is(.college-hrworkspace,.college-communication,.college-communityworkspace,.college-reportcards-detail,.settings-section,.live-safety-map-workspace,.college-studentsafety,.audit-workspace)>h2{font-size:17px}}

.college-web :is(.academic-workspace,.college-operations,.finance-workspace,.transport-workspace,.college-notices){min-width:0;max-width:100%;box-sizing:border-box}
.college-web :is(.academic-workspace,.college-operations,.finance-workspace,.transport-workspace,.college-notices)>h2{font-size:19px;line-height:1.35;margin:0 0 12px;overflow-wrap:anywhere}
.college-web .academic-group-picker{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.college-web .academic-group-picker select{min-height:44px;max-width:100%;min-width:0}
.college-web .academic-group-hint{font-size:13px;line-height:1.5;color:var(--c-muted);overflow-wrap:anywhere}
.college-web .attendance-state{white-space:normal;line-height:1.4;text-align:center}
.college-web .weekly-calendar-scroll{max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain}
.college-web .weekly-calendar-day{min-width:0;border:1px solid var(--c-border);border-radius:10px;padding:8px;background:var(--c-surface)}
.college-web .weekly-period{min-width:0;overflow-wrap:anywhere;border-radius:8px;line-height:1.45}
.college-web .college-operations .actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.college-web .college-operations .actions button{min-height:40px;border-radius:8px}
.college-web .transport-workspace .bus-tracking{min-width:0;max-width:100%;overflow-wrap:anywhere}
.college-web .college-notices .record-form{min-width:0;max-width:100%;margin-bottom:12px}
.college-web .college-notices :is(p,li){overflow-wrap:anywhere;line-height:1.5}
.college-web .college-confirm-dialog{max-height:calc(100dvh - 32px);overflow:auto;box-sizing:border-box}
.college-web .college-confirm-dialog :is(h2,p){overflow-wrap:anywhere}
.college-web .college-confirm-actions button:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}
@media(max-width:600px){.college-web .academic-group-picker{align-items:stretch;flex-direction:column}.college-web .academic-group-picker select{width:100%}.college-web :is(.academic-workspace,.college-operations,.finance-workspace,.transport-workspace,.college-notices)>h2{font-size:17px}.college-web .college-confirm-actions button{flex:1 1 110px}}

.college-web .college-module-content :is(.form-grid,.row-form,.record-form) :is(input:not([type=checkbox]):not([type=radio]),select,textarea):focus{border-color:var(--c-accent);outline:2px solid var(--c-accent);outline-offset:1px}
.college-web .college-module-content :is(input,textarea)::placeholder{color:var(--c-muted);opacity:1}
.college-web .college-module-content :is(input,select,textarea)[aria-invalid=true]{border-color:#dc2626}
.college-web .college-module-content :is(.form-grid,.row-form,.record-form) input[type=file]{max-width:100%;padding:8px;overflow:hidden}
.college-web .college-module-content .table-scroll th{background:var(--c-soft);color:var(--c-text);border-bottom:1px solid var(--c-border)}
.college-web .college-module-content .table-scroll td{border-bottom:1px solid var(--c-border)}
.college-web .college-module-content .table-scroll tbody tr:last-child td{border-bottom:0}
.college-web .college-module-content :is(.record-pagination,.college-table-pagination,.directory-pagination) button:disabled{opacity:.55;cursor:not-allowed}
.college-web .college-module-content :is(.record-pagination,.college-table-pagination,.directory-pagination) button:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}
.college-web .college-module-content :is(.record-toolbar,.page-actions,.form-actions){min-width:0;flex-wrap:wrap;gap:8px}
.college-web .college-module-content .record-search{min-width:0;max-width:100%}
.college-web .college-module-content .record-search input{min-width:0;width:100%;background:transparent;color:var(--c-text)}
.college-web .college-module-content :is(.error,.success-message,[role=alert]){overflow-wrap:anywhere;max-width:100%;box-sizing:border-box}
@media(max-width:600px){.college-web .college-module-content :is(.form-grid,.record-form){grid-template-columns:minmax(0,1fr)}.college-web .college-module-content .record-search{flex:1 1 100%}.college-web .college-module-content :is(.record-pagination,.college-table-pagination,.directory-pagination){justify-content:flex-start}.college-web .college-module-content .table-scroll td button{min-height:44px}}

.college-web.college-dark .panel :is(.text-slate-500,.text-gray-500,.text-slate-600,.text-gray-600){color:var(--c-muted)}
@media(min-width:768px) and (max-width:1100px){.college-web .topbar{flex-wrap:wrap}.college-web .workspace-heading{flex:1 1 180px}.college-web .topuser{flex:1 1 320px;min-width:0}}
@media(max-width:767px){.college-web .page-title{flex-wrap:wrap;gap:10px}.college-web .page-title>div{min-width:0;max-width:100%}.college-web .panel :is(.actions,.form-actions,.page-actions){flex-wrap:wrap;max-width:100%}.college-web .topuser button{white-space:normal;overflow-wrap:anywhere}}
@media(prefers-reduced-motion:reduce){.college-web .menu button,.college-web .panel button,.college-web .topuser button{transition:none;animation:none}}

/* College workspace refinement: compact surfaces and consistent accessible controls. */
.college-web{--c-accent:#5946d2;--c-muted:#526178;--c-teal:#087f83;--c-border:#dce2ee}
.college-web.college-dark{--c-accent:#b5a9ff;--c-muted:#b8bfd4;--c-teal:#5eead4;--c-border:#38394f}
.college-web .content{padding:clamp(12px,1.6vw,24px);max-width:100%;min-width:0}
@media(max-width:720px){.college-web .content{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}}
.college-web .content .panel{padding:16px;border-radius:12px;box-shadow:0 2px 8px rgb(15 23 42 / 4%);min-width:0}
.college-web .content .page-title{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px}
.college-web .content h1{font-size:clamp(20px,2vw,26px);line-height:1.25;letter-spacing:-.025em;overflow-wrap:break-word}
.college-web .content h2{font-size:18px;line-height:1.4;letter-spacing:-.015em}
.college-web .content h3{font-size:16px;line-height:1.4}
.college-web .content .primary{background:#5946d2;color:#fff;border-radius:9px;min-height:40px}
.college-web .content .primary:hover:not(:disabled){background:#4836b9;color:#fff}
.college-web :is(button,input,select,textarea,summary,a):focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}
.college-web .institution>small{color:var(--c-muted)}
.college-web .content .table-scroll{max-width:100%;overflow-x:auto}
.college-web .content .table-scroll th{background:var(--c-soft);color:var(--c-text);font-weight:600}
.college-web .content .table-scroll :is(th,td){padding:10px 12px;vertical-align:middle}
.college-web .content .table-scroll tbody tr:hover{background:var(--c-soft)}
.college-web .content input::placeholder,.college-web .content textarea::placeholder{color:var(--c-muted);opacity:1}
@media(max-width:600px){.college-web .content{padding:10px 10px calc(96px + env(safe-area-inset-bottom,0px))}.college-web .content .panel{padding:12px}.college-web .content .primary{min-height:44px}.college-web .content .table-scroll :is(th,td){padding:8px 10px}}

.college-web .sidebar .menu{min-height:0;overflow-y:auto;overscroll-behavior:contain}
.college-web .menu button{display:flex;align-items:center;gap:10px;min-width:0;white-space:normal;overflow-wrap:break-word;line-height:1.4}
.college-web .menu button svg{flex-shrink:0}
.college-web .topbar,.college-web .topuser,.college-web .workspace-heading{min-width:0;max-width:100%}
.college-web .topuser .language-choice select{max-width:100%;min-height:44px}
.college-web .topuser .college-theme-toggle{width:44px;height:44px;min-width:44px}
.college-web .college-profile-menu summary{min-height:44px}
.college-web .nav-search input{min-width:0;width:100%}
.college-web .college-search-clear{flex-shrink:0;min-width:32px;min-height:32px}
.college-web .college-dashboard .cards{align-items:stretch;gap:12px}
.college-web .college-dashboard .college-metric{height:100%;min-height:128px}
.college-web .college-dashboard .college-metric strong{font-variant-numeric:tabular-nums}
.college-web .college-dashboard .college-metric small,.college-web .college-dashboard .college-action-grid button span{word-break:normal;overflow-wrap:break-word}
.college-web .college-dashboard .college-action-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));align-items:stretch;gap:10px}
.college-web .college-dashboard .college-action-grid button{min-height:58px;background:var(--c-surface);height:100%;font-size:14px}
.college-web .college-dashboard .college-action-grid button:hover{background:var(--c-soft)}
@media(max-width:600px){.college-web .topuser .language-choice select{max-width:112px}.college-web .college-dashboard .college-action-grid{grid-template-columns:1fr}.college-web .college-dashboard .college-action-grid button{min-height:48px}.college-web .college-dashboard .college-metric{min-height:116px}}
@media(max-width:380px){.college-web .college-dashboard .cards{grid-template-columns:1fr}}

/* College navigation, dashboard and academic workspace refinement */
.college-web .topbar,.college-web .topuser,.college-web .workspace-heading{min-width:0;max-width:100%}
.college-web .menu button{gap:10px;white-space:normal;overflow-wrap:break-word;word-break:normal}
.college-web .menu button svg,.college-web .topuser>button{flex-shrink:0}
.college-web .college-search-clear{min-width:32px;min-height:32px;display:grid;place-items:center}
.college-web .college-profile-popover{max-width:calc(100vw - 24px);overflow-wrap:break-word}
.college-web .college-dashboard .cards{align-items:stretch;gap:12px}
.college-web .college-dashboard .college-metric{height:100%;border-radius:12px}
.college-web .college-dashboard .college-metric small,.college-web .college-dashboard .college-action-grid button span{word-break:normal;overflow-wrap:break-word;min-width:0}
.college-web .college-dashboard .college-metric strong{font-variant-numeric:tabular-nums}
.college-web .college-dashboard .college-action-grid button{border-radius:10px;min-height:56px}
.college-web :is(.academic-group-workspace,.college-academic-items,.college-results,.academic-workspace){min-width:0;max-width:100%;display:grid;gap:12px}
.college-web :is(.academic-group-workspace,.college-academic-items,.college-results,.academic-workspace)>label{display:grid;gap:6px;max-width:440px}
.college-web :is(.academic-group-workspace,.college-academic-items,.college-results,.academic-workspace)>label select{width:100%;min-height:44px}
.college-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination){display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;padding:10px!important;border-top:1px solid var(--c-border)}
.college-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination) label{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.college-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination) :is(button,select){width:auto;min-height:40px}
.college-web .academic-allocation-form{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;padding:12px;border:1px solid var(--c-border);border-radius:10px}
.college-web .academic-allocation-form label{flex:1 1 220px;min-width:0}
.college-web .weekly-calendar-scroll{max-width:100%;overflow-x:auto}
.college-web .college-records .record-form{gap:10px;min-width:0}
.college-web .college-records .record-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.college-web .college-records .record-search{min-width:0;max-width:100%}
.college-web .academic-assessment-body{display:grid;gap:10px;padding:12px;border:1px solid var(--c-border);border-radius:10px}
.college-web .academic-assessment-form{display:grid;gap:10px;min-width:0}
.college-web .academic-assessment-form label{display:grid;gap:6px;min-width:0}
.college-web .academic-assessment-response{padding:12px;border:1px solid var(--c-border);border-radius:10px;overflow-wrap:break-word}
.college-web .college-reportcards-detail{min-width:0;max-width:100%}
@media(max-width:600px){.college-web .college-profile-label{display:block;position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}.college-web .college-dashboard .college-action-grid{grid-template-columns:1fr}.college-web .academic-allocation-form>button{width:100%}.college-web :is(.academic-roster-pagination,.academic-record-pagination,.record-pagination){justify-content:flex-start}.college-web .college-records .record-search{width:100%}}
@media(max-width:400px){.college-web .college-dashboard .cards{grid-template-columns:1fr}}

/* Operational workspaces: consistent responsive controls and readable surfaces. */
.college-web :is(.finance-workspace,.finance-ledger-workspace,.college-operations,.transport-workspace,.college-communication,.college-communityworkspace,.college-notices,.college-studentsafety,.college-hrworkspace,.audit-workspace,.college-complianceworkspace-detail,.settings-section){min-width:0;max-width:100%}
.college-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form){display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;align-items:end}
.college-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form)>:is(h2,h3,.form-actions,.error,.success-message,fieldset){grid-column:1/-1}
.college-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form)>label{display:grid;gap:6px;min-width:0}
.college-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form)>label>:is(input:not([type=checkbox]):not([type=radio]),select,textarea){width:100%;min-width:0;min-height:40px}
.college-web :is(.finance-workspace,.transport-workspace,.college-operations) .inline-form{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px}
.college-web :is(.finance-workspace,.transport-workspace,.college-operations) .inline-form>label{flex:1 1 200px;min-width:0}
.college-web :is(.college-communication,.college-communityworkspace,.college-notices) textarea{min-height:100px;resize:vertical;max-width:100%}
.college-web :is(.college-communication,.college-communityworkspace) fieldset{min-width:0;max-width:100%;border-color:var(--c-border)}
.college-web :is(.college-communication,.college-communityworkspace) article{overflow-wrap:break-word;border-color:var(--c-border)}
.college-web :is(.college-hrworkspace,.finance-ledger-workspace) .grid-cols-2{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
.college-web :is(.college-hrworkspace,.finance-ledger-workspace,.college-communication,.college-communityworkspace,.college-studentsafety,.audit-workspace) :is(.text-slate-500,.text-slate-600,.text-gray-500,.text-gray-600){color:var(--c-muted)}
.college-web.college-dark :is(.college-hrworkspace,.finance-ledger-workspace,.college-communication,.college-communityworkspace,.college-studentsafety,.audit-workspace) :is(.bg-white,.bg-gray-50,.bg-slate-50,.bg-slate-100){background:var(--c-surface);color:var(--c-text)}
.college-web .tracking-status-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}
.college-web .tracking-grid .child-card{min-width:0;overflow-wrap:break-word;border-color:var(--c-border)}
.college-web .tracking-grid .child-card.active{border-color:var(--c-accent);background:var(--c-soft)}
.college-web :is(.audit-workspace,.college-complianceworkspace-detail) pre{max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere}
.college-web .settings-section .row-form{align-items:flex-end}
.college-web .settings-section .tree-wrap{max-width:100%;overflow:auto}
.college-web .content :is(.error,.success-message,.readonly-note){padding:10px 12px;border-radius:9px;overflow-wrap:break-word}
@media(max-width:600px){.college-web :is(.finance-workspace,.college-operations,.transport-workspace,.college-notices,.college-hrworkspace,.settings-section) :is(.form-grid,.record-form){grid-template-columns:minmax(0,1fr)}.college-web :is(.finance-workspace,.transport-workspace,.college-operations) .inline-form>button{width:100%}.college-web .tracking-status-grid{grid-template-columns:minmax(0,1fr)}.college-web :is(.college-communication,.college-communityworkspace,.college-notices) .form-actions button{flex:1 1 120px;min-height:44px}}

.college-web .content :is(.form-grid,.record-form) label{min-width:0;overflow-wrap:break-word}
.college-web .content :is(input,select,textarea){max-width:100%;box-sizing:border-box}
.college-web .content input[type=file]{width:100%;min-width:0}
.college-web .content fieldset{min-width:0;max-width:100%}
.college-web .content legend{max-width:100%;white-space:normal}
.college-web .content :is(.record-pagination,.academic-record-pagination,.academic-roster-pagination) button:disabled{opacity:.6;cursor:not-allowed}
.college-web .content .record-empty{padding:20px 12px;text-align:center;color:var(--c-muted)}
.college-web .content .record-status[data-tone=good]{background:#dcfce7;color:#166534}
.college-web .content .record-status[data-tone=warn]{background:#fef3c7;color:#92400e}
.college-web .content .record-status[data-tone=bad]{background:#fee2e2;color:#991b1b}
.college-web .content .record-status[data-tone=neutral]{background:var(--c-soft);color:var(--c-text)}
.college-web.college-dark .content :is(.text-slate-700,.text-slate-800,.text-slate-900,.text-gray-700,.text-gray-800,.text-gray-900){color:var(--c-text)}
.college-web.college-dark .content :is(.border-slate-200,.border-gray-200){border-color:var(--c-border)}
.college-web .content :is(.college-confirm-dialog,.college-delete-dialog){max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow:auto;background:var(--c-surface);color:var(--c-text);border:1px solid var(--c-border);border-radius:12px}
.college-web .content :is(.college-confirm-dialog,.college-delete-dialog)::backdrop{background:rgb(15 23 42 / 55%)}
@media(max-width:600px){.college-web .content :is(.form-grid,.record-form){grid-template-columns:minmax(0,1fr)}.college-web .content :is(.table-action,.record-pagination button,.academic-record-pagination button,.academic-roster-pagination button){min-height:44px}.college-web .content .page-title>*{min-width:0;max-width:100%}.college-web .content .form-actions{flex-wrap:wrap}.college-web .content .form-actions button{flex:1 1 120px}.college-web .content .tracking-grid{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.college-web .content :is(button,a,input,select,textarea){transition:none;animation:none}}

.college-web .academic-assessment{min-width:0;max-width:100%;display:grid;gap:8px}
.college-web .academic-assessment>button{justify-self:start;min-height:40px;border:1px solid var(--c-border);border-radius:9px;color:var(--c-text);background:var(--c-soft)}
.college-web .academic-assessment-body{background:var(--c-bg)}
.college-web .academic-assessment-body>p[role=status]:empty{display:none}
.college-web .academic-assessment-form{grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));align-items:end}
.college-web .academic-assessment-form label:has(textarea){grid-column:1/-1}
.college-web .academic-assessment-form textarea{min-height:100px;resize:vertical;width:100%}
.college-web .academic-assessment-form :is(input,select){width:100%;min-height:44px}
.college-web .academic-assessment-form>button{justify-self:start;background:#5946d2;color:white;min-height:44px;border-radius:9px;padding:8px 16px}
.college-web .academic-assessment-response{background:var(--c-surface);white-space:pre-wrap}
.college-web .academic-assessment-response p{margin:6px 0;overflow-wrap:anywhere}
.college-web .college-reportcards-detail>label{display:grid;gap:6px;max-width:440px}
.college-web .college-reportcards-detail>label select{width:100%}
.college-web #academy-report-card{min-width:0;padding:16px;border:1px solid var(--c-border);border-radius:12px;background:var(--c-surface);overflow-wrap:break-word}
.college-web #academy-report-card :is(th,td):nth-child(4){text-align:end;font-variant-numeric:tabular-nums}
.college-web #academy-report-card>p{line-height:1.5}
.college-web .college-reportcards-detail>button{min-height:44px;border-radius:9px;padding:8px 16px}
.college-web .college-reportcards-detail>button:last-child{background:#5946d2;color:white}
@media(max-width:600px){.college-web .academic-assessment-form{grid-template-columns:1fr}.college-web .academic-assessment-form>button,.college-web .college-reportcards-detail>button{width:100%}.college-web #academy-report-card{padding:10px}}

/* Multilingual College layouts: retain readable words and flexible controls. */
.college-web{font-family:Inter,"Noto Sans Telugu","Noto Sans Devanagari",system-ui,sans-serif}
.college-web .menu button,.college-web .college-action-grid button{line-height:1.5;height:auto;white-space:normal}
.college-web .menu button span,.college-web .college-action-grid button span{min-width:0;word-break:normal;overflow-wrap:break-word}
.college-web .language-choice{flex-shrink:0;min-width:0}
.college-web .language-choice select{font-family:inherit;max-width:100%}
.college-web .content :is(label,legend,button){line-height:1.5}
.college-web .content :is(.record-pagination,.academic-record-pagination,.academic-roster-pagination,.directory-pagination) button{white-space:normal;overflow-wrap:break-word}
.college-web .college-dashboard .college-section-heading{flex-wrap:wrap;gap:6px}
.college-web .college-dashboard .college-metric button{white-space:normal;overflow-wrap:break-word}
@media(max-width:600px){.college-web .topuser{flex-wrap:wrap;gap:8px}.college-web .language-choice select{max-width:120px}.college-web .college-dashboard .college-action-grid button{font-size:14px;min-height:48px}}

/* College web: narrow viewport and accessible overflow safeguards. */
.college-web .content :is(.work-grid,.form-grid){grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
.college-web .content :is(.work-grid,.form-grid,.row-form,.inline-form)>*{min-width:0;max-width:100%}
.college-web .content :is(.panel-title,.page-actions,.attendance-actions){flex-wrap:wrap}
.college-web .content :is(.panel-title,.page-title) > *{min-width:0;overflow-wrap:anywhere}
.college-web .content :is(.table-scroll,.weekly-calendar-scroll,.tree-wrap){overscroll-behavior-inline:contain}
.college-web .content :is(input,select,textarea,button,a,summary):focus-visible{scroll-margin-block:96px}
.college-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination){max-width:100%;flex-wrap:wrap}
.college-web .content :is(.record-pagination,.directory-pagination,.college-table-pagination)>*{min-width:0;max-width:100%}
@media(max-width:600px){
  .college-web .content :is(.work-grid,.form-grid){grid-template-columns:minmax(0,1fr)}
  .college-web .content .row-form label{min-width:0;width:100%}
  .college-web .content :is(.page-actions,.form-actions) button{white-space:normal;overflow-wrap:anywhere}
  .college-web .content :is(input:not([type=checkbox]):not([type=radio]):not([type=color]),select,textarea){font-size:16px}
}
@media(prefers-reduced-motion:reduce){
  .college-web :is(.sidebar,.mobile-tabbar,.college-profile-popover,.college-spinner){animation:none;transition:none}
}
@media(forced-colors:active){
  .college-web :focus-visible{outline:2px solid Highlight;outline-offset:2px}
}

/* College web: theme-safe mobile table cards and tracking details. */
.college-web .tracking-grid .child-card{background:var(--c-surface);color:var(--c-text)}
.college-web .tracking-grid .child-card:is(:hover,.child-card-active){background:var(--c-soft);border-color:var(--c-accent)}
.college-web .tracking-grid .child-card b,.college-web .tracking-status-grid strong{color:var(--c-text)}
.college-web .tracking-grid .child-card small,.college-web .tracking-status-grid small{color:var(--c-muted)}
.college-web .tracking-status-grid>div{background:var(--c-surface);border-color:var(--c-border)}
.college-web .content .empty-cell{color:var(--c-muted)}
@media(max-width:560px){
  .college-web .content table[data-cards] tr{background:var(--c-surface);border-color:var(--c-border)}
  .college-web .content table[data-cards] :is(td,tbody th){color:var(--c-text);border-color:var(--c-border)}
  .college-web .content table[data-cards] :is(td,tbody th)::before{color:var(--c-muted);overflow-wrap:anywhere}
  .college-web .content table[data-cards] :is(td,tbody th)>*{min-width:0;max-width:100%}
}
@media(max-width:767px){
  .college-web .mobile-tabbar button{min-width:0;white-space:normal;overflow-wrap:anywhere;line-height:1.3}
  .college-web .mobile-tabbar button svg{flex-shrink:0}
  .college-web .workspace-heading{overflow-wrap:anywhere}
  .college-web .college-profile-popover{max-height:calc(100dvh - 100px);overflow-y:auto}
}

/* College web: shared academic, operations and finance component polish. */
.college-web .content :is(.session-row,.quick-tile-grid button,.attendance-actions button,.setup-summary>div,.structure-flow span,.grade-box,.module-kpis article,.student-kpi,.finance-kpis article){background:var(--c-surface);color:var(--c-text);border:1px solid var(--c-border);border-radius:12px;min-width:0}
.college-web .content :is(.session-row,.quick-tile-grid button,.attendance-actions button):hover:not(:disabled){background:var(--c-soft);border-color:var(--c-accent)}
.college-web .content .session-row.selected{outline:2px solid var(--c-accent);outline-offset:-2px;background:var(--c-soft)}
.college-web .content :is(.module-kpis,.student-kpis,.finance-kpis,.setup-summary,.grade-box) :is(strong,b){color:var(--c-text)}
.college-web .content :is(.module-kpis,.student-kpis,.finance-kpis,.setup-summary,.grade-box,.timeline-row) small,.college-web .content :is(.session-row span,.work-meta,.student-kpi span,.transcript-note){color:var(--c-muted)}
.college-web .content :is(.timeline-row,.row-form){border-color:var(--c-border)}
.college-web .content .timeline-row>span{color:var(--c-accent)}
.college-web .content .setup-form label{color:var(--c-text)}
.college-web .content :is(.setup-form input,.setup-form select,.work-grid textarea){background:var(--c-surface);color:var(--c-text);border-color:var(--c-border);min-width:0;max-width:100%}
.college-web .content .readonly-note{background:var(--c-soft);color:var(--c-text);border-color:var(--c-border)}
.college-web .content :is(.module-kpis,.student-kpis,.finance-kpis){gap:12px}
.college-web .content :is(.module-kpis article,.student-kpi,.finance-kpis article){padding:14px;overflow-wrap:anywhere}
.college-web .content :is(.module-kpis strong,.student-kpi strong,.finance-kpis strong){font-variant-numeric:tabular-nums}
.college-web .content .quick-tile-grid button{gap:8px;align-items:center;text-align:start;white-space:normal;overflow-wrap:anywhere}
.college-web .content .quick-tile-grid button svg{flex-shrink:0}
.college-web .content :is(.setup-grid,.student-grid,.transcript-head,.timeline-row,.work-meta){min-width:0}
.college-web .content .transcript-head{flex-wrap:wrap;gap:12px}
.college-web .content .timeline-row>*{min-width:0;overflow-wrap:anywhere}
.college-web .content .attendance-actions button{min-height:32px;padding:6px 10px}
.college-web .content .attendance-actions button[aria-pressed=true]{outline:2px solid var(--c-accent);outline-offset:-2px}
@media(max-width:720px){
  .college-web .content :is(.setup-grid,.student-grid,.quick-tile-grid){grid-template-columns:minmax(0,1fr)}
  .college-web .content :is(.module-kpis,.student-kpis,.finance-kpis){grid-template-columns:repeat(2,minmax(0,1fr))}
  .college-web .content :is(.attendance-actions button,.session-row,.quick-tile-grid button){min-height:44px}
  .college-web .content .timeline-row{grid-template-columns:minmax(0,80px) minmax(0,1fr)}
  .college-web .content .timeline-row small{grid-column:2;text-align:start}
}
@media(max-width:380px){.college-web .content :is(.module-kpis,.student-kpis,.finance-kpis){grid-template-columns:minmax(0,1fr)}}
@media print{.college-web .content .transcript{background:#fff;color:#111}.college-web .content .transcript :is(h1,h2,h3,p,small,th,td){color:#111}}

/* College web: communication and administration workspace consistency. */
.college-web .content :is(.college-communication,.college-communityworkspace,.college-notices,.college-accountadmin,.audit-workspace,.college-hrworkspace,.college-complianceworkspace-detail){display:grid;gap:12px;min-width:0;max-width:100%;align-content:start}
.college-web .content :is(.college-communication,.college-communityworkspace,.college-notices,.college-accountadmin,.audit-workspace,.college-hrworkspace,.college-complianceworkspace-detail)>:is(h1,h2,h3,p){margin-block:0;overflow-wrap:anywhere}
.college-web .content :is(.college-communication,.college-communityworkspace,.college-notices,.college-accountadmin,.audit-workspace,.college-hrworkspace,.college-complianceworkspace-detail)>h1{font-size:clamp(20px,2vw,24px);line-height:1.35}
.college-web .content :is(.college-communication,.college-communityworkspace,.college-notices,.college-accountadmin,.college-hrworkspace,.college-complianceworkspace-detail) .record-form{padding:14px;background:var(--c-bg);border:1px solid var(--c-border);border-radius:12px;margin:0;min-width:0}
.college-web .content :is(.college-communication,.college-communityworkspace) :is(article,.rounded-xl.border,.border.rounded-xl){background:var(--c-surface);color:var(--c-text);border-color:var(--c-border);border-radius:12px;min-width:0;overflow-wrap:anywhere}
.college-web .content :is(.college-communication,.college-communityworkspace) .whitespace-pre-wrap{overflow-wrap:anywhere;line-height:1.55}
.college-web .content .college-communication .flex.gap-2{flex-wrap:wrap;align-items:center}
.college-web .content .college-communityworkspace .panel{margin:0;box-shadow:none}
.college-web .content :is(.college-accountadmin,.college-hrworkspace,.college-complianceworkspace-detail) .record-form :is(input,select,textarea){min-width:0;max-width:100%}
.college-web .content :is(.college-accountadmin,.college-hrworkspace,.college-complianceworkspace-detail,.audit-workspace) .table-scroll{margin:0;border-radius:10px;min-width:0}
.college-web .content .college-hrworkspace .bg-slate-100{background:var(--c-soft);color:var(--c-text);border:1px solid var(--c-border);overflow-wrap:anywhere}
.college-web .content :is(.audit-workspace,.college-complianceworkspace-detail) :is(pre,code){overflow-wrap:anywhere;white-space:pre-wrap}
.college-web .content :is(.college-confirm-actions,.college-delete-dialog-actions){display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.college-web .content :is(.college-confirm-actions,.college-delete-dialog-actions) button{min-height:44px;white-space:normal}
.college-web .content :is(.college-confirm-dialog,.college-delete-dialog){width:min(440px,calc(100% - 24px));padding:20px;overflow-wrap:anywhere}
.college-web .content :is(.college-communication,.college-communityworkspace,.college-notices,.college-accountadmin,.audit-workspace,.college-hrworkspace,.college-complianceworkspace-detail) [role=status]:empty{display:none}
@media(max-width:600px){
 .college-web .content :is(.college-communication,.college-communityworkspace,.college-notices,.college-accountadmin,.college-hrworkspace,.college-complianceworkspace-detail) .record-form{padding:10px}
 .college-web .content :is(.college-confirm-actions,.college-delete-dialog-actions) button{flex:1 1 120px}
 .college-web .content .college-hrworkspace .grid-cols-2{grid-template-columns:minmax(0,1fr)}
}

/* College web: directory, ledger, transport and loading-state refinements. */
.college-web .content :is(.directory-workspace,.finance-ledger-workspace,.transport-workspace,.college-operations,.live-safety-map-workspace){min-width:0;max-width:100%;overflow-wrap:anywhere}
.college-web .content .directory-search{display:flex;align-items:center;gap:8px;max-width:100%;min-width:0}
.college-web .content .directory-search input{flex:1;min-width:0;width:100%;background:var(--c-surface);color:var(--c-text);border-color:var(--c-border)}
.college-web .content .directory-search svg{flex-shrink:0;color:var(--c-muted)}
.college-web .content :is(.school-directory-empty,.directory-legacy-empty){padding:20px 12px;text-align:center;color:var(--c-muted)}
.college-web .content .directory-page-info{color:var(--c-muted);font-variant-numeric:tabular-nums}
.college-web .content .directory-pagination{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-block:10px}
.college-web .content .finance-ledger-workspace .bg-slate-100{background:var(--c-soft);color:var(--c-text);border:1px solid var(--c-border);min-width:0}
.college-web .content .bus-tracking{min-width:0;max-width:100%}
.college-web .content .live-safety-map-workspace .map-placeholder{background:var(--c-soft);color:var(--c-text);border-color:var(--c-border)}
.college-web .content .college-operations .actions{gap:8px}
.college-web .content .college-module-loading{min-height:clamp(140px,24vh,220px);padding:16px;text-align:center;background:var(--c-surface);border:1px solid var(--c-border);border-radius:12px}
.college-web .content .college-spinner{flex:0 0 22px}
@media(max-width:600px){
 .college-web .content .finance-ledger-workspace .grid-cols-2{grid-template-columns:minmax(0,1fr)}
 .college-web .content .directory-pagination{justify-content:flex-start}
 .college-web .content .directory-page-info{flex-basis:100%}
 .college-web .content .directory-pagination :is(button,select){min-height:44px}
}

/* Premium College navigation — violet and teal, without changing the role menu. */
.college-web{--c-bg:#f7f5ff;--c-accent:#5946d2;--c-soft:#efedff;--c-teal:#007f78}
.college-web.college-dark{--c-bg:#141426;--c-accent:#c4b5fd;--c-soft:#292541;--c-teal:#5eead4}
.college-web .sidebar{border-inline-end:1px solid var(--c-border)}
.college-web .sidebar .institution{border-radius:16px;border:1px solid var(--c-border);background:var(--c-soft)}
.college-web .sidebar .nav-search{border-radius:12px;background:var(--c-bg)}
.college-web .sidebar .menu{gap:5px;padding-inline:10px}
.college-web .sidebar .menu button{border-radius:12px;font-weight:500;transition:background-color .15s,color .15s}
.college-web .sidebar .menu button.active{background:var(--c-soft);color:var(--c-accent);font-weight:700}
.college-web .sidebar .menu button.active svg{stroke-width:2.4}
.college-web .college-menu-label{letter-spacing:.02em;text-transform:none;font-weight:600;color:var(--c-muted)}
.college-web .topbar{border-bottom:1px solid var(--c-border);box-shadow:0 2px 14px rgb(76 29 149 / .05)}
.college-web .workspace-heading small{font-size:clamp(14px,1.4vw,18px);font-weight:700;letter-spacing:-.02em}
.college-web .college-profile-menu summary{border-radius:12px;padding:5px 8px}
.college-web .college-profile-menu summary:hover{background:var(--c-soft)}
.college-web .college-sidebar-logout{border-radius:12px}
.college-web .mobile-tabbar button[aria-current=page]{background:var(--c-soft);color:var(--c-accent)}
@media(prefers-reduced-motion:reduce){.college-web .sidebar .menu button{transition:none}}
`}</style>}
      <aside
        id="academy-navigation"
        className={`sidebar ${mobileMenu ? "mobile-menu-open" : ""}`}
      >
        <div className="side-brand">
          {branding?.logo_data_url ? (
            <img className="brand-logo" src={branding.logo_data_url} alt="" />
          ) : (
            <div className="mini-mark" aria-hidden="true">
              {(branding?.display_name || "G")[0].toUpperCase()}
            </div>
          )}
          <div>
            <b>{branding?.configured ? branding.display_name : "GAINT"}</b>
            <small>
              {branding?.configured ? branding.tagline || "ACADEMY" : "ACADEMY"}
            </small>
          </div>
        </div>

        <div className="institution">
          <b>{institution?.name || "GAINT Academy"}</b>
          <small>
            {t(institution?.kind || "Institution")}{" "}
            {institution?.academic_year || ""}
          </small>
          {scopes.length > 1 && (
            <label className="scope-switch">
              <span>{t("Institution / campus")}</span>
              <select
                disabled={switching}
                value={`${user.tenant_id}:${user.campus_id}`}
                onChange={(e) => {
                  const [t, c] = e.target.value.split(":");
                  switchScope(t, c);
                }}
              >
                {scopes.map((s) => (
                  <option key={scopeKey(s)} value={scopeKey(s)}>
                    {s.institution} — {s.campus} ({t(s.role)})
                    {s.status !== "Active" ? " · onboarding" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {scopeError && (
            <small role="alert" className="scope-error">
              {scopeError}
            </small>
          )}
        </div>

        {menuError && (
          <div className="sidebar-error" role="alert">
            {menuError}
            <button onClick={() => setRevision((v) => v + 1)}>
              {t("Retry")}
            </button>
          </div>
        )}
        <div className="nav-search">
          <Search size={16} />
          <input
            aria-label={t("Filter modules")}
            placeholder={t("search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={e=>{if(!(schoolWeb||collegeWeb||universityWeb))return;if(e.key==="Escape"){if(query){e.stopPropagation();setQuery("")}return}if(e.key==="Enter"&&query.trim()){const match=menu.find(item=>[item,t(item),menuLabel(item)].some(label=>label.toLowerCase().includes(query.trim().toLowerCase())));if(match){e.preventDefault();setActive(match);setQuery("");setMobileMenu(false)}}}}
          />
          {(schoolWeb||collegeWeb||universityWeb)&&query&&<button type="button" className="college-search-clear" aria-label={t("Clear search")} onClick={()=>setQuery("")}><X size={16}/></button>}
        </div>

        <nav className="menu min-w-0 [scrollbar-width:thin]" aria-label={t("Role navigation")}>
          {collegeWeb && !query.trim() && <p className="college-menu-label">{t("modules")}</p>}
          {(schoolWeb||collegeWeb||universityWeb)&&query.trim()&&<p className="college-search-count" role="status">{(collegeFilteredMenu ?? menu.filter(item=>[item,t(item),menuLabel(item)].some(label=>label.toLowerCase().includes(query.trim().toLowerCase())))).length} {t("matching modules")}</p>}
          {(schoolWeb||collegeWeb||universityWeb) && query.trim() && (collegeWeb ? collegeFilteredMenu.length === 0 : !menu.some(item => [item,t(item),menuLabel(item)].some(label => label.toLowerCase().includes(((schoolWeb||collegeWeb||universityWeb)?query.trim():query).toLowerCase())))) && <p className="menu-empty" role="status">{t("No matching modules")}</p>}
          {(collegeFilteredMenu ?? menu
            .filter((item) =>
              [item, t(item), menuLabel(item)].some((label) =>
                label.toLowerCase().includes(((schoolWeb||collegeWeb||universityWeb)?query.trim():query).toLowerCase()),
              ),
            ))
            .map((item) => (
              <button
                key={item}
                type="button"
                className={`${active === item ? "active " : ""}!flex items-center! justify-start! gap-2.5! text-left! min-w-0`}
                aria-current={active === item ? "page" : undefined}
                onClick={() => {
                  setActive(item);
                  if(schoolWeb||collegeWeb||universityWeb)setQuery("");
                  setMobileMenu(false);
                }}
              >
                {React.createElement(navigationIcon(item), { size: 17, className: "shrink-0", "aria-hidden": true })}
                <span className="min-w-0 wrap-break-word">{menuLabel(item)}</span>
              </button>
            ))}
        </nav>
        {schoolWeb && <div className="school-sidebar-footer"><button type="button" onClick={onLogout}><LogOut size={18} aria-hidden="true"/>{t("logout")}</button></div>}
        {collegeWeb && <div className="college-sidebar-footer"><button type="button" className="college-sidebar-logout" onClick={onLogout}><LogOut size={18} aria-hidden="true"/><span>{t("logout")}</span></button></div>}
      </aside>

      <div className="main min-w-0">
        <header className="topbar">
          <button
            type="button"
            className="mobile-nav-toggle"
            aria-label={t(mobileMenu ? "Close navigation" : "Open navigation")}
            aria-expanded={mobileMenu}
            aria-controls="academy-navigation"
            onClick={() => setMobileMenu((v) => !v)}
          >
            {mobileMenu ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="workspace-heading min-w-0">
            <div className="flex min-w-0 items-center gap-2"><span className="hidden shrink-0 rounded-lg bg-current/5 p-2 sm:inline-flex">{React.createElement(navigationIcon(active), {size:18,"aria-hidden":true})}</span><div className="min-w-0"><b className="block truncate">GAINT Academy</b><small className="block truncate">{menuLabel(active)}</small></div></div>
          </div>
          <div className="topuser flex min-w-0 items-center gap-2 sm:gap-2.5">
            {universityWeb && <button type="button" className="university-theme-toggle" aria-pressed={universityDark} aria-label={t(universityDark?"Light mode":"Dark mode")} onClick={()=>setUniversityDark(v=>!v)}>{universityDark?<Sun size={18}/>:<Moon size={18}/>}</button>}
            {schoolWeb && <button type="button" className="school-theme-toggle" aria-pressed={schoolDark} aria-label={t(schoolDark?"Light mode":"Dark mode")} title={t(schoolDark?"Light mode":"Dark mode")} onClick={()=>setSchoolDark(v=>!v)}>{schoolDark?<Sun size={18}/>:<Moon size={18}/>}</button>}
            {collegeWeb && <button type="button" className="college-theme-toggle" aria-pressed={collegeDark} aria-label={t(collegeDark ? "Light mode" : "Dark mode")} title={t(collegeDark ? "Light mode" : "Dark mode")} onClick={()=>setCollegeDark(v=>!v)}>{collegeDark ? <Sun size={18}/> : <Moon size={18}/>}</button>}
            {(!(schoolWeb||collegeWeb||universityWeb) || !network.online || network.pending || network.conflicts || network.nativeFailed) ? <button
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
            </button> : null}
            {network.nativeFailed > 0 && (
              <button type="button" className="text-btn"
                title="Retry failed background attendance after signing in"
                onClick={() => retryNativeFailed().then(() => emitStatus()).catch(() => window.alert("Reconnect and authenticate before retrying background attendance."))}>
                Retry background sync
              </button>
            )}
            {network.lastSuccessfulSync && (
              <small className={collegeWeb ? "college-sync-time" : undefined} title={"Last successful background sync: "+new Date(network.lastSuccessfulSync).toLocaleString()}>
                Synced {new Date(network.lastSuccessfulSync).toLocaleString()}
              </small>
            )}
            <label className="language-choice shrink-0">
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
            {schoolWeb ? <details className="school-profile-menu" onKeyDown={e=>{if(e.key==="Escape"){e.currentTarget.open=false;e.currentTarget.querySelector("summary")?.focus()}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}><summary className="flex min-w-0 items-center gap-2"><span className="avatar shrink-0">{initials}</span><span className="school-profile-label min-w-0"><b>{user.name}</b><small>{t(user.role)}</small></span><ChevronDown size={16} aria-hidden="true"/></summary><div className="school-profile-popover"><b>{user.name}</b><small>{t(user.role)}</small>{onDeleteAccount && <button type="button" onClick={e=>{e.currentTarget.closest("details").open=false;onDeleteAccount()}}>Request account deletion</button>}<button type="button" onClick={onLogout}><LogOut size={17} aria-hidden="true"/>{t("logout")}</button></div></details> : (collegeWeb || universityWeb) ? <details className="college-profile-menu relative! min-w-0! shrink-0! group" onKeyDown={e=>{if(e.key==="Escape"){e.currentTarget.open=false;e.currentTarget.querySelector("summary")?.focus()}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}>
              <summary className="flex! min-w-0! items-center! gap-2! min-h-11! cursor-pointer! list-none! rounded-lg! px-2! [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-blue-500"><span className="avatar flex! size-9! shrink-0! items-center! justify-center! rounded-full!">{initials}</span><span className="college-profile-label hidden! sm:flex! min-w-0! max-w-36! flex-col! text-left! leading-tight! [&>b]:truncate! [&>small]:truncate!"><b>{user.name}</b><small>{t(user.role)}</small></span><ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true"/></summary>
              <div className="college-profile-popover absolute! right-0! top-full! mt-2! z-[100]! w-64! max-w-[calc(100vw-24px)]! rounded-xl! border! border-slate-200! bg-white! p-2! text-slate-900! shadow-xl! dark:border-slate-700! dark:bg-slate-900! dark:text-slate-100! [&>button]:flex! [&>button]:w-full! [&>button]:min-h-11! [&>button]:items-center! [&>button]:gap-2! [&>button]:rounded-lg! [&>button]:px-3! [&>button]:py-2! [&>button]:text-left! [&>button]:text-sm! [&>button]:hover:bg-slate-100! dark:[&>button]:hover:bg-slate-800!"><div className="college-profile-identity flex! flex-col! gap-1! border-b! border-current/10! px-3! py-2! mb-1! [&>small]:text-xs!"><b>{user.name}</b><small>{t(user.role)}</small></div>{onDeleteAccount && <button type="button" onClick={e=>{e.currentTarget.closest("details").open=false;onDeleteAccount()}}>Request account deletion</button>}<button type="button" onClick={onLogout}><LogOut size={17} aria-hidden="true"/>{t("logout")}</button></div>
            </details> : <><div className="avatar">{initials}</div>
            <div className="workspace-profile">
              <b>{user.name}</b>
              <small>{t(user.role)}</small>
            </div>
            {onDeleteAccount && <button type="button" className="text-btn" onClick={onDeleteAccount}>Request account deletion</button>}
            <button type="button" className={`text-btn${collegeWeb ? " college-logout" : ""}`} onClick={onLogout} aria-label={t("logout")}>
              {collegeWeb && <LogOut size={17} aria-hidden="true"/>}{t("logout")}
            </button></>}
          </div>
        </header>

        <main
          className={`content${collegeWeb && active !== "Dashboard" ? " college-module-content" : ""}`}
          ref={contentRef}
          id="main-content"
          tabIndex={-1}
          aria-label={menuLabel(active)}
        >
          {active !== "Dashboard" && (
            <button
              type="button"
              className="mobile-back"
              onClick={() => {
                setActive("Dashboard");
                setMobileMenu(false);
              }}
            >
              <ArrowLeft size={18} /> {t("Dashboard")}
            </button>
          )}
          <Suspense
            fallback={
              <div className={`center${collegeWeb || universityWeb ? " college-module-loading" : ""}`} role="status" aria-busy="true">
                {collegeWeb && <span className="college-spinner" aria-hidden="true"/>}{t("Loading module...")}
              </div>
            }
          >
            <React.Fragment key={`${user.tenant_id}:${user.campus_id}:${user.id}:${user.role}:${active}`}>{content}</React.Fragment>
          </Suspense>
          {active === "Dashboard" && <Notices user={user} />}
          {active === "Dashboard" && <NativeTools />}
        </main>
        <style>{`
          @media(max-width:720px){
            .shell:is(.school-web,.college-web,.university-web) #main-content{
              padding-bottom:calc(max(88px, var(--mobile-nav-height, 88px)) + 24px) !important;
              scroll-padding-bottom:calc(max(88px, var(--mobile-nav-height, 88px)) + 24px);
            }
            .shell:is(.school-web,.college-web,.university-web) .mobile-tabbar{
              padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));
              gap:6px;box-shadow:0 -4px 16px rgb(15 23 42 / .08);
            }
            .shell:is(.school-web,.college-web,.university-web) .mobile-tabbar button{
              flex:1 1 0;min-width:0;min-height:48px;padding:5px 4px;line-height:1.3;
            }
          }
        `}</style>
        <nav ref={(node) => {
          mobileNavObserver.current?.disconnect();
          mobileNavObserver.current = null;
          if (!node) return;
          const shell = node.closest(".shell");
          const measure = () => shell?.style.setProperty("--mobile-nav-height", Math.ceil(node.getBoundingClientRect().height) + "px");
          measure();
          if (typeof ResizeObserver !== "undefined") {
            mobileNavObserver.current = new ResizeObserver(measure);
            mobileNavObserver.current.observe(node);
          }
        }} className="mobile-tabbar" aria-label={t("Mobile shortcuts")}>
          <button
            aria-current={active === "Dashboard" ? "page" : undefined}
            onClick={() => {
              setActive("Dashboard");
              setMobileMenu(false);
            }}
          >
            <Home size={20} />
            {t("home")}
          </button>
          <button
            aria-expanded={mobileMenu}
            aria-controls="academy-navigation"
            onClick={() => setMobileMenu((v) => !v)}
          >
            <LayoutGrid size={20} />
            {t("modules")}
          </button>
          <button onClick={onLogout}>
            <LogOut size={20} />
            {t("logout")}
          </button>
        </nav>
      </div>
    </div>
  );
}
