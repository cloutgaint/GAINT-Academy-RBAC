import { LoadingSpinner } from "./LoadingSpinner";
import {
  universityModuleClasses,
  universityPalette,
  universityWorkspacePalette,
} from "../universityTheme.js";
import schoolShellCss from "../school-shell.css?raw";
import universityShellCss from "../university-shell.css?raw";
import collegeShellCss from "../college-shell.css?raw";
import mobileShellCss from "../mobile-shell.css?raw";
import { attachNativeLinks } from "../native-links.js";
import { cancelNativeSync, retryNativeFailed } from "../native-sync.js";
import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  BookOpen,
  Users,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Bell,
  FileText,
  MessageCircle,
  Link2,
  Video,
  Images,
  Newspaper,
  Mail,
  Gift,
  Bus,
  Wallet,
  ShieldCheck,
  Library,
  Building2,
  Settings,
  UserRound,
  Clock,
  HeartPulse,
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
const AuditorDashboard = lazy(() => import("./AuditorDashboard"));
const AuditorCompliance = lazy(() => import("./AuditorCompliance"));
const AuditorExceptions = lazy(() => import("./AuditorExceptions"));
const AuditorEvidence = lazy(() => import("./AuditorEvidence"));
const AuditorExportReports = lazy(() => import("./AuditorExportReports"));
const AUDITOR_PAGES = {
  Compliance: AuditorCompliance,
  "Exception Reports": AuditorExceptions,
  Evidence: AuditorEvidence,
  "Export Reports": AuditorExportReports,
};
const StudentSafety = lazy(() => import("./StudentSafety"));
const NativeTools = lazy(() => import("./NativeTools"));
const InstitutionSettings = lazy(() => import("./InstitutionSettings"));
const AccountAdmin = lazy(() => import("./AccountAdmin"));
const AccountSecurity = lazy(() => import("./AccountSecurity"));
const DocumentPolicy = lazy(() => import("./DocumentPolicy"));
const ACCOUNT_SECURITY = "Sign-in security";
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
    Staff: "Faculty & Staff",
    Admissions: "Admissions & Enrollment",
    Academics: "Schools, Programs & Curriculum",
    "Exams & Results": "Assessment & Academic Records",
    Communication: "University Communication",
    "Learning / LMS": "Digital Learning",
    Events: "Research & Events",
    Grievance: "Student Support",
    "Fees & Payments": "Student Finance",
    Transport: "Campus Services",
    Hostel: "Residence / Hostel",
    "Inventory & Assets": "University Assets",
    Health: "Health & Wellness",
    Reports: "Institutional Reports",
    "Users & Roles": "Identity & Roles",
  },
  Teacher: {
    "My Classes": "My Courses",
    "My Students": "Advisees",
    Timetable: "Courses",
    Homework: "Coursework",
    Assignments: "Assessments",
    Exams: "Examinations",
    Results: "Academic Records",
    "Teacher Notes": "Faculty Notes",
    Communication: "University Communication",
    Events: "Research & Events",
  },
  Student: {
    "My Profile": "My Program",
    Homework: "Coursework",
    Assignments: "Assessments",
    Exams: "Examinations",
    Results: "Academic Records",
    Fees: "Student Finance",
    Transport: "Campus Services",
    Events: "Research & Events",
    Grievance: "Student Support",
    "My Safety": "Campus Safety",
  },
  "Parent / Guardian": {
    "My Children": "Student Overview",
    Homework: "Coursework",
    Results: "Academic Records",
    Fees: "Student Finance",
    Transport: "Campus Services",
    "Live Location": "Campus Services / Location",
    Events: "Research & Events",
    Grievance: "Student Support",
  },
  Accounts: {
    Fees: "Student Finance",
    Payments: "Student Payments",
    Receipts: "Receipts & Statements",
    Concessions: "Scholarships & Financial Aid",
    Reconciliation: "Finance Reconciliation",
    "Finance Reports": "Financial Analytics",
  },
  HR: {
    Staff: "Faculty & Staff Directory",
    Documents: "Faculty & Staff Records",
    Recruitment: "Talent Acquisition",
    Performance: "Faculty & Staff Performance",
    "HR Reports": "Workforce Analytics",
  },
  "Campus Admin": {
    Staff: "Faculty & Staff",
    "Campus Attendance": "Campus Presence",
    Transport: "Campus Services",
    "Live Safety Map": "Campus Safety Operations",
    Assets: "Facilities & Assets",
    Events: "Research & Events",
    Grievance: "Student Support",
    Reports: "Institutional Reports",
  },
  Auditor: {
    Compliance: "Governance & Compliance",
    "Exception Reports": "Risk & Exceptions",
    Evidence: "Audit Evidence",
    "Export Reports": "Audit Reports",
  },
};

function navigationIcon(item) {
  const exact = {
    Dashboard: Home,
    "K-Links": Link2,
    Webinars: Video,
    "Campus Tube": Video,
    "Photo Gallery": Images,
    "Feedback Surveys": ClipboardList,
    "Extra Curricular": CalendarDays,
    "Discussion Forum": MessageCircle,
    "Question Banks": BookOpen,
    "Campus News": Newspaper,
    "E-Circulars": FileText,
    "Mailing Groups": Mail,
    "Birthday Greetings": Gift,
  };
  if (exact[item]) return exact[item];
  const rules = [
    [/attendance|timetable|schedule|leave/i, Clock],
    [/exam|result|grade/i, GraduationCap],
    [/library/i, Library],
    [/transport|bus/i, Bus],
    [/finance|fee|payment|account/i, Wallet],
    [/safety|audit|compliance|permission/i, ShieldCheck],
    [/health/i, HeartPulse],
    [/notification|notice/i, Bell],
    [/communication|message/i, MessageCircle],
    [/student|parent|staff|teacher|user/i, Users],
    [/class|academic|homework|assignment|learning/i, BookOpen],
    [/event|meeting/i, CalendarDays],
    [/document|report|note/i, FileText],
    [/hostel|campus|institution/i, Building2],
    [/setting/i, Settings],
  ];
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

export default function Shell({
  user,
  onLogout,
  onUserChange,
  onDeleteAccount,
}) {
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
        const candidates =
          route === "exams"
            ? ["Exams", "Exams & Results", "Online Exams"]
            : route === "documents"
              ? ["Identity & Documents"]
              : ["Notifications", "Messages", "Communication"];
        const target = candidates.find((item) => menu.includes(item));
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

  const universityWeb =
    institutionType === "university" &&
    !globalThis.Capacitor?.isNativePlatform?.();
  const schoolWeb =
    institutionType === "school" && !globalThis.Capacitor?.isNativePlatform?.();
  const collegeWeb =
    institutionType === "college" &&
    !globalThis.Capacitor?.isNativePlatform?.();
  const [universityDark, setUniversityDark] = useState(() => {
    try {
      return localStorage.getItem("gaint.university.web.theme") === "dark";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (universityWeb) {
      try {
        localStorage.setItem(
          "gaint.university.web.theme",
          universityDark ? "dark" : "light",
        );
      } catch {}
    }
  }, [universityWeb, universityDark]);
  const [schoolDark, setSchoolDark] = useState(() => {
    try {
      return (
        globalThis.localStorage?.getItem("gaint.school.web.theme") === "dark"
      );
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (schoolWeb) {
      try {
        globalThis.localStorage?.setItem(
          "gaint.school.web.theme",
          schoolDark ? "dark" : "light",
        );
      } catch {}
    }
  }, [schoolWeb, schoolDark]);
  const [collegeDark, setCollegeDark] = useState(() => {
    try {
      return (
        globalThis.localStorage?.getItem("gaint.college.web.theme") === "dark"
      );
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!collegeWeb) return;
    try {
      globalThis.localStorage?.setItem(
        "gaint.college.web.theme",
        collegeDark ? "dark" : "light",
      );
    } catch {
      /* Storage may be unavailable. */
    }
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
  const menuLabel = (item) =>
    t(universityWeb ? UNIVERSITY_NAV_LABELS[user.role]?.[item] || item : item);
  const collegeFilteredMenu = useMemo(() => {
    if (!collegeWeb) return null;
    const term = query.trim().toLowerCase();
    return term
      ? menu.filter((item) =>
          [item, t(item), menuLabel(item)].some((label) =>
            label.toLowerCase().includes(term),
          ),
        )
      : menu;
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
          "Notifications",
          "Identity & Documents",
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
        ];
        const staffExtras = ["Mailing Groups", "Birthday Greetings"];
        const schoolOrCollege = schoolWeb || collegeWeb;
        const roleExclusions = new Map([
          [
            "Institution Admin",
            [
              "Payroll",
              ...staffExtras,
              ...(!schoolOrCollege ? ["Timetable"] : []),
            ],
          ],
          [
            "Teacher",
            [
              ...staffExtras,
              ...(schoolOrCollege
                ? ["Learning Materials", "Parent-Teacher Meetings"]
                : []),
            ],
          ],
          [
            "Student",
            schoolOrCollege ? ["Learning Materials", "Online Exams"] : [],
          ],
          [
            "Parent / Guardian",
            schoolOrCollege ? ["Parent-Teacher Meetings"] : [],
          ],
          ["Accounts", []],
          ["HR", ["Payroll"]],
          [
            "Campus Admin",
            ["Hostel", "Health", "Online Exams", "Learning Materials"],
          ],
          ["Auditor", []],
        ]);
        const exclusions =
          (schoolOrCollege || universityWeb) && roleExclusions.has(user.role)
            ? new Set([...commonExclusions, ...roleExclusions.get(user.role)])
            : null;
        const items = exclusions
          ? authorizedItems.filter((item) => !exclusions.has(item))
          : authorizedItems;
        setMenu(items);
        setActive((current) =>
          items.includes(current) || current === ACCOUNT_SECURITY
            ? current
            : "Dashboard",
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
  }, [
    user.id,
    user.tenant_id,
    user.campus_id,
    user.role,
    revision,
    schoolWeb,
    collegeWeb,
    universityWeb,
  ]);

  let content;
  const edition =
    { school: "School", college: "College", university: "University" }[
      institutionType
    ] || "";
  const auditScope = `${user.tenant_id}:${user.campus_id ?? ""}:${user.id}`;

  if (active === ACCOUNT_SECURITY) {
    content = <AccountSecurity user={user} />;
  } else if (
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
      <>
        <InstitutionSettings
          institution={institution}
          onChange={setInstitution}
          onBrandingChange={(b) => {
            setBranding(b);
            applyBranding(b);
          }}
          onSwitch={(t) => switchScope(t)}
        />
        <DocumentPolicy key={auditScope} />
      </>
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
      <Academic
        collegeWeb={collegeWeb || universityWeb || schoolWeb}
        key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${active}`}
        user={user}
        title={active}
      />
    );
  } else if (user.role === "Auditor" && AUDITOR_PAGES[active]) {
    // Dedicated read-only auditor workspaces; keyed by institution scope so a switch never shows stale data.
    const AuditorPage = AUDITOR_PAGES[active];
    content = (
      <>
        <AuditorPage
          key={`${auditScope}:${active}`}
          edition={edition}
          scopeKey={auditScope}
        />
        {active === "Compliance" && (
          <section
            aria-label={t("Permission policy review")}
            className="mt-4 min-w-0"
          >
            <PermissionMatrix key={auditScope} readOnly />
          </section>
        )}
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
    content = (
      <AcademicResults collegeWeb={collegeWeb || universityWeb || schoolWeb} />
    );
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
          <RoleWorkflows
            collegeWeb={collegeWeb || universityWeb || schoolWeb}
            key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${active}`}
            title={active}
            user={user}
          />
        )}
      </>
    );
  } else if (active === "Dashboard") {
    content = (
      <>
        <Dashboard
          universityWeb={universityWeb}
          collegeWeb={collegeWeb}
          user={user}
          onNavigate={(page) => {
            if (menu.includes(page)) {
              setActive(page);
              if (schoolWeb || collegeWeb || universityWeb) {
                setQuery("");
                setMobileMenu(false);
              }
            }
          }}
        />
        {user.role === "Auditor" && (
          <AuditorDashboard
            key={auditScope}
            scopeKey={auditScope}
            pages={menu}
            onNavigate={(page) => {
              if (menu.includes(page)) {
                setActive(page);
                setQuery("");
                setMobileMenu(false);
              }
            }}
          />
        )}
      </>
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
        <AcademicItems
          collegeWeb={collegeWeb || universityWeb || schoolWeb}
          key={active}
          user={user}
          title={active}
        />
        {["Exams", "Exams & Results"].includes(active) &&
          ["Teacher", "Institution Admin"].includes(user.role) && (
            <RoleWorkflows
              collegeWeb={collegeWeb || universityWeb || schoolWeb}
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
        <Academic
          collegeWeb={collegeWeb || universityWeb || schoolWeb}
          key={active}
          user={user}
          title={active}
        />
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
        <AccountAdmin
          user={user}
          collegeWeb={collegeWeb || universityWeb || schoolWeb}
        />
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
        <Audit
          key={auditScope}
          edition={edition}
          role={user.role}
          scopeKey={auditScope}
        />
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
      <RoleWorkflows
        collegeWeb={collegeWeb || universityWeb || schoolWeb}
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
    content = (
      <RoleWorkflows
        collegeWeb={collegeWeb || universityWeb || schoolWeb}
        key={active}
        title={active}
        user={user}
      />
    );
  } else {
    content = (
      <RoleModule
        universityWeb={universityWeb}
        key={active}
        title={active}
        user={user}
        collegeWeb={collegeWeb}
      />
    );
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
      className={`shell${institutionType ? ` institution-${institutionType}` : ""}${schoolWeb ? ` school-web${schoolDark ? " school-dark" : ""}` : ""}${collegeWeb ? ` college-web${collegeDark ? " college-dark" : ""}` : ""} ${institutionType === "university" ? universityPalette : ""} ${universityWeb ? `university-web ${universityDark ? "university-dark" : ""} ${universityWorkspacePalette}` : ""}`}
    >
      {schoolWeb && <style>{schoolShellCss}</style>}
      {universityWeb && <style>{universityShellCss}</style>}
      {collegeWeb && <style>{collegeShellCss}</style>}
      <aside
        id="academy-navigation"
        className={`sidebar ${mobileMenu ? "mobile-menu-open" : ""} university:bg-(--u-sidebar-bg)! university:border-e-(--u-sidebar-border)! university:text-(--u-sidebar-text)! university:[&_:is(button,input,summary):focus-visible]:outline-(--u-focus)!`}
      >
        <div className="side-brand">
          {branding?.logo_data_url ? (
            <img className="brand-logo" src={branding.logo_data_url} alt="" />
          ) : (
            <div className="mini-mark university:bg-linear-to-br! university:from-(--u-primary) university:to-(--u-primary-hover) university:text-white!" aria-hidden="true">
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

        <div className="institution university:bg-(--u-sidebar-surface)! university:border-(--u-sidebar-border)! university:text-(--u-sidebar-text)! university:[&_small]:text-(--u-sidebar-muted)!">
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
        <div className="nav-search university:bg-(--u-surface)! university:border-(--u-sidebar-border)! university:text-(--u-sidebar-text)! university:focus-within:outline-(--u-focus)!">
          <Search size={16} />
          <input
            className="university:text-(--u-sidebar-text)! university:placeholder:text-(--u-sidebar-muted)!"
            aria-label={t("Filter modules")}
            placeholder={t("search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (!(schoolWeb || collegeWeb || universityWeb)) return;
              if (e.key === "Escape") {
                if (query) {
                  e.stopPropagation();
                  setQuery("");
                }
                return;
              }
              if (e.key === "Enter" && query.trim()) {
                const match = menu.find((item) =>
                  [item, t(item), menuLabel(item)].some((label) =>
                    label.toLowerCase().includes(query.trim().toLowerCase()),
                  ),
                );
                if (match) {
                  e.preventDefault();
                  setActive(match);
                  setQuery("");
                  setMobileMenu(false);
                }
              }
            }}
          />
          {(schoolWeb || collegeWeb || universityWeb) && query && (
            <button
              type="button"
              className="college-search-clear university:text-(--u-sidebar-text)!"
              aria-label={t("Clear search")}
              onClick={() => setQuery("")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <nav
          className="menu min-w-0 scrollbar-thin"
          aria-label={t("Role navigation")}
        >
          {collegeWeb && !query.trim() && (
            <p className="college-menu-label">{t("modules")}</p>
          )}
          {(schoolWeb || collegeWeb || universityWeb) && query.trim() && (
            <p className="college-search-count" role="status">
              {
                (
                  collegeFilteredMenu ??
                  menu.filter((item) =>
                    [item, t(item), menuLabel(item)].some((label) =>
                      label.toLowerCase().includes(query.trim().toLowerCase()),
                    ),
                  )
                ).length
              }{" "}
              {t("matching modules")}
            </p>
          )}
          {(schoolWeb || collegeWeb || universityWeb) &&
            query.trim() &&
            (collegeWeb
              ? collegeFilteredMenu.length === 0
              : !menu.some((item) =>
                  [item, t(item), menuLabel(item)].some((label) =>
                    label
                      .toLowerCase()
                      .includes(
                        (schoolWeb || collegeWeb || universityWeb
                          ? query.trim()
                          : query
                        ).toLowerCase(),
                      ),
                  ),
                )) && (
              <p className="menu-empty" role="status">
                {t("No matching modules")}
              </p>
            )}
          {(
            collegeFilteredMenu ??
            menu.filter((item) =>
              [item, t(item), menuLabel(item)].some((label) =>
                label
                  .toLowerCase()
                  .includes(
                    (schoolWeb || collegeWeb || universityWeb
                      ? query.trim()
                      : query
                    ).toLowerCase(),
                  ),
              ),
            )
          ).map((item) => (
            <button
              key={item}
              type="button"
              className={`${active === item ? "active " : ""}flex! items-center! justify-start! gap-2.5! text-left! min-w-0 university:text-(--u-sidebar-text)! university:hover:bg-(--u-sidebar-active)! university:aria-[current=page]:bg-(--u-sidebar-active)! university:aria-[current=page]:text-(--u-accent)! university:aria-[current=page]:shadow-[inset_3px_0_var(--u-focus)]!`}
              aria-current={active === item ? "page" : undefined}
              onClick={() => {
                setActive(item);
                if (schoolWeb || collegeWeb || universityWeb) setQuery("");
                setMobileMenu(false);
              }}
            >
              {React.createElement(navigationIcon(item), {
                size: 17,
                className: "shrink-0",
                "aria-hidden": true,
              })}
              <span className="min-w-0 wrap-break-word">{menuLabel(item)}</span>
            </button>
          ))}
        </nav>
        {schoolWeb && (
          <div className="school-sidebar-footer">
            <button type="button" onClick={onLogout}>
              <LogOut size={18} aria-hidden="true" />
              {t("logout")}
            </button>
          </div>
        )}
        {collegeWeb && (
          <div className="college-sidebar-footer">
            <button
              type="button"
              className="college-sidebar-logout"
              onClick={onLogout}
            >
              <LogOut size={18} aria-hidden="true" />
              <span>{t("logout")}</span>
            </button>
          </div>
        )}
      </aside>

      <div className="main min-w-0 university:bg-(--u-bg)! university:text-(--u-text)!">
        <header className="topbar university:border-b-(--u-border)! university:bg-(--u-surface)! university:text-(--u-text)! university:shadow-[0_2px_12px_rgb(23_37_46_/_0.06)]!">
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
          <div className="workspace-heading min-w-0 wrap-anywhere">
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden shrink-0 rounded-lg bg-current/5 p-2 sm:inline-flex">
                {React.createElement(navigationIcon(active), {
                  size: 18,
                  "aria-hidden": true,
                })}
              </span>
              <div className="min-w-0">
                <b className="block truncate">GAINT Academy</b>
                <small className="block truncate university:text-(--u-muted)!">{menuLabel(active)}</small>
              </div>
            </div>
          </div>
          <div className="topuser flex min-w-0 items-center gap-2 sm:gap-2.5">
            {universityWeb && (
              <button
                type="button"
                className="university-theme-toggle border-(--u-border)! bg-(--u-surface)! text-(--u-text)!"
                aria-pressed={universityDark}
                aria-label={t(universityDark ? "Light mode" : "Dark mode")}
                onClick={() => setUniversityDark((v) => !v)}
              >
                {universityDark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            )}
            {schoolWeb && (
              <button
                type="button"
                className="school-theme-toggle"
                aria-pressed={schoolDark}
                aria-label={t(schoolDark ? "Light mode" : "Dark mode")}
                title={t(schoolDark ? "Light mode" : "Dark mode")}
                onClick={() => setSchoolDark((v) => !v)}
              >
                {schoolDark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            )}
            {collegeWeb && (
              <button
                type="button"
                className="college-theme-toggle"
                aria-pressed={collegeDark}
                aria-label={t(collegeDark ? "Light mode" : "Dark mode")}
                title={t(collegeDark ? "Light mode" : "Dark mode")}
                onClick={() => setCollegeDark((v) => !v)}
              >
                {collegeDark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            )}
            {!(schoolWeb || collegeWeb || universityWeb) ||
            !network.online ||
            network.pending ||
            network.conflicts ||
            network.nativeFailed ? (
              <button
                type="button"
                className={`network-status ${network.online ? "online" : "offline"}`}
                onClick={() =>
                  network.conflicts
                    ? window.alert(t("Review conflicts in the relevant module"))
                    : network.online && syncOffline((config) => api(config))
                }
                title={
                  t("Synchronization status") +
                  (network.lastSuccessfulSync
                    ? " · Last successful synchronization: " +
                      new Date(network.lastSuccessfulSync).toLocaleString()
                    : "")
                }
              >
                {network.online ? t("online") : t("offline")}
                {network.pending ? ` · ${network.pending} ${t("pending")}` : ""}
                {network.conflicts
                  ? ` · ${network.conflicts} ${t("conflicts")}`
                  : ""}
                {network.nativeFailed
                  ? ` · ${network.nativeFailed} require attention`
                  : ""}
              </button>
            ) : null}
            {network.nativeFailed > 0 && (
              <button
                type="button"
                className="text-btn"
                title="Retry failed background attendance after signing in"
                onClick={() =>
                  retryNativeFailed()
                    .then(() => emitStatus())
                    .catch(() =>
                      window.alert(
                        "Reconnect and authenticate before retrying background attendance.",
                      ),
                    )
                }
              >
                Retry background sync
              </button>
            )}
            {network.lastSuccessfulSync && (
              <small
                className={collegeWeb ? "college-sync-time" : undefined}
                title={
                  "Last successful background sync: " +
                  new Date(network.lastSuccessfulSync).toLocaleString()
                }
              >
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
            {schoolWeb ? (
              <details
                className="school-profile-menu"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.currentTarget.open = false;
                    e.currentTarget.querySelector("summary")?.focus();
                  }
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget))
                    e.currentTarget.open = false;
                }}
              >
                <summary className="flex min-w-0 items-center gap-2">
                  <span className="avatar shrink-0">{initials}</span>
                  <span className="school-profile-label min-w-0">
                    <b>{user.name}</b>
                    <small>{t(user.role)}</small>
                  </span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className="school-profile-popover max-w-[calc(100vw-24px)]! max-h-[calc(100dvh-100px)]! overflow-y-auto! wrap-anywhere!">
                  <b>{user.name}</b>
                  <small>{t(user.role)}</small>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.closest("details").open = false;
                      setActive(ACCOUNT_SECURITY);
                      setMobileMenu(false);
                    }}
                  >
                    <ShieldCheck size={17} aria-hidden="true" />
                    {t(ACCOUNT_SECURITY)}
                  </button>
                  {onDeleteAccount && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.closest("details").open = false;
                        onDeleteAccount();
                      }}
                    >
                      Request account deletion
                    </button>
                  )}
                  <button type="button" onClick={onLogout}>
                    <LogOut size={17} aria-hidden="true" />
                    {t("logout")}
                  </button>
                </div>
              </details>
            ) : collegeWeb || universityWeb ? (
              <details
                className="college-profile-menu relative! min-w-0! shrink-0! group"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.currentTarget.open = false;
                    e.currentTarget.querySelector("summary")?.focus();
                  }
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget))
                    e.currentTarget.open = false;
                }}
              >
                <summary className="flex! min-w-0! items-center! gap-2! min-h-11! cursor-pointer! list-none! rounded-lg! px-2! [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-blue-500">
                  <span className="avatar flex! size-9! shrink-0! items-center! justify-center! rounded-full! university:bg-(--u-primary)! university:text-(--u-action-text)!">
                    {initials}
                  </span>
                  <span className="college-profile-label hidden! sm:flex! min-w-0! max-w-36! flex-col! text-left! leading-tight! [&>b]:truncate! [&>small]:truncate!">
                    <b>{user.name}</b>
                    <small>{t(user.role)}</small>
                  </span>
                  <ChevronDown
                    size={16}
                    className="shrink-0 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="college-profile-popover absolute! right-0! top-full! mt-2! z-100! w-64! max-w-[calc(100vw-24px)]! max-h-[calc(100dvh-100px)]! overflow-y-auto! wrap-anywhere! rounded-xl! border! border-slate-200! bg-white! p-2! text-slate-900! shadow-xl! dark:border-slate-700! dark:bg-slate-900! dark:text-slate-100! [&>button]:flex! [&>button]:w-full! [&>button]:min-h-11! [&>button]:items-center! [&>button]:gap-2! [&>button]:rounded-lg! [&>button]:px-3! [&>button]:py-2! [&>button]:text-left! [&>button]:text-sm! [&>button]:hover:bg-slate-100! dark:[&>button]:hover:bg-slate-800!">
                  <div className="college-profile-identity flex! flex-col! gap-1! border-b! border-current/10! px-3! py-2! mb-1! [&>small]:text-xs!">
                    <b>{user.name}</b>
                    <small>{t(user.role)}</small>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.closest("details").open = false;
                      setActive(ACCOUNT_SECURITY);
                      setMobileMenu(false);
                    }}
                  >
                    <ShieldCheck size={17} aria-hidden="true" />
                    {t(ACCOUNT_SECURITY)}
                  </button>
                  {onDeleteAccount && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.closest("details").open = false;
                        onDeleteAccount();
                      }}
                    >
                      Request account deletion
                    </button>
                  )}
                  <button type="button" onClick={onLogout}>
                    <LogOut size={17} aria-hidden="true" />
                    {t("logout")}
                  </button>
                </div>
              </details>
            ) : (
              <>
                <div className="avatar">{initials}</div>
                <div className="workspace-profile">
                  <b>{user.name}</b>
                  <small>{t(user.role)}</small>
                </div>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => setActive(ACCOUNT_SECURITY)}
                >
                  {t(ACCOUNT_SECURITY)}
                </button>
                {onDeleteAccount && (
                  <button
                    type="button"
                    className="text-btn"
                    onClick={onDeleteAccount}
                  >
                    Request account deletion
                  </button>
                )}
                <button
                  type="button"
                  className={`text-btn${collegeWeb ? " college-logout" : ""}`}
                  onClick={onLogout}
                  aria-label={t("logout")}
                >
                  {collegeWeb && <LogOut size={17} aria-hidden="true" />}
                  {t("logout")}
                </button>
              </>
            )}
          </div>
        </header>

        <main
          className={`content${collegeWeb && active !== "Dashboard" ? " college-module-content" : ""} ${universityWeb ? universityModuleClasses : ""} ${universityWeb && !universityDark ? "bg-linear-135! from-(--u-bg) to-(--u-surface)" : ""}`}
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
              <div
                className={`center${collegeWeb || universityWeb ? " college-module-loading" : ""}`}
                role="status"
                aria-busy="true"
              >
                <LoadingSpinner large />
                {t("Loading module...")}
              </div>
            }
          >
            <React.Fragment
              key={`${user.tenant_id}:${user.campus_id}:${user.id}:${user.role}:${active}`}
            >
              {content}
            </React.Fragment>
          </Suspense>
          {active === "Dashboard" && <Notices user={user} />}
          {active === "Dashboard" && <NativeTools />}
        </main>
        <style>{mobileShellCss}</style>
        <nav
          ref={(node) => {
            mobileNavObserver.current?.disconnect();
            mobileNavObserver.current = null;
            if (!node) return;
            const shell = node.closest(".shell");
            const measure = () =>
              shell?.style.setProperty(
                "--mobile-nav-height",
                Math.ceil(node.getBoundingClientRect().height) + "px",
              );
            measure();
            if (typeof ResizeObserver !== "undefined") {
              mobileNavObserver.current = new ResizeObserver(measure);
              mobileNavObserver.current.observe(node);
            }
          }}
          className="mobile-tabbar"
          aria-label={t("Mobile shortcuts")}
        >
          <button
            className="university:aria-[current=page]:bg-(--u-soft)! university:aria-[current=page]:text-(--u-accent)!"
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
