import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, BarChart3, BellRing, BookOpen, BriefcaseBusiness, Building2,
  CalendarDays, CheckCircle2, ChevronRight, CircleDollarSign, ClipboardCheck,
  Clock3, FileCheck2, GraduationCap, HeartHandshake, Library, MapPinned,
  RefreshCw, ShieldCheck, Sparkles, TrendingUp, UserRoundCheck, Users, WalletCards,
} from "lucide-react";
import { api } from "../api";
import { resolveInstitutionType } from "../institutionUI.js";
import { t } from "../i18n.js";

const ROLE_LAYOUT = {
  "Institution Admin": "executive", Teacher: "faculty", Student: "student",
  "Parent / Guardian": "guardian", Accounts: "finance", HR: "people",
  "Campus Admin": "operations", Auditor: "assurance",
};

const ROLE_PRIORITY = {
  "Institution Admin": /student|teacher|academic|fee|attendance|admission|approval|safety/i,
  Teacher: /class|student|attendance|assignment|homework|exam|result/i,
  Student: /attendance|class|course|homework|assignment|exam|result|fee|library|safety/i,
  "Parent / Guardian": /child|attendance|result|fee|message|location|transport|safety/i,
  Accounts: /fee|payment|receipt|refund|reconciliation|finance/i,
  HR: /staff|attendance|leave|payroll|recruitment|performance/i,
  "Campus Admin": /student|staff|attendance|transport|safety|visitor|asset/i,
  Auditor: /audit|compliance|exception|evidence|report/i,
};

const ROLE_HERO = {
  "Institution Admin": {
    icon: Building2,
    title: { School: "School command center", College: "College operations center", University: "University executive overview" },
    subtitle: "Academics, people, finance and operations—one decision-ready view.",
  },
  Teacher: {
    icon: BookOpen,
    title: { School: "Teaching studio", College: "Faculty command desk", University: "Faculty & research workspace" },
    subtitle: "Stay ahead of classes, attendance, assessments and student progress.",
  },
  Student: {
    icon: GraduationCap,
    title: { School: "My learning journey", College: "My semester cockpit", University: "My academic command center" },
    subtitle: "Everything important today, from classes and work to fees and safety.",
  },
  "Parent / Guardian": {
    icon: HeartHandshake,
    title: { School: "Family connection", College: "Student support overview", University: "Guardian insight center" },
    subtitle: "Follow progress, attendance, payments, communication and student wellbeing.",
  },
  Accounts: {
    icon: CircleDollarSign,
    title: { School: "School finance desk", College: "College finance control", University: "University finance intelligence" },
    subtitle: "Collections, balances, receipts and reconciliation at a glance.",
  },
  HR: {
    icon: BriefcaseBusiness,
    title: { School: "People & culture", College: "Faculty and staff operations", University: "University workforce intelligence" },
    subtitle: "A focused view of workforce, attendance, leave, payroll and hiring.",
  },
  "Campus Admin": {
    icon: MapPinned,
    title: { School: "School operations", College: "Campus operations hub", University: "Campus services command" },
    subtitle: "Keep people, facilities, transport and safety operations moving.",
  },
  Auditor: {
    icon: ShieldCheck,
    title: { School: "Assurance & compliance", College: "Audit oversight", University: "Governance, risk & assurance" },
    subtitle: "Read-only evidence, exceptions and control health in one trusted view.",
  },
};

const ICON_RULES = [
  [/attendance|present|presence/i, UserRoundCheck],
  [/fee|payment|collection|balance|payroll|finance|refund/i, WalletCards],
  [/student|child|people|staff|teacher|faculty|user/i, Users],
  [/class|course|subject|learning|homework|assignment/i, BookOpen],
  [/exam|result|grade|cgpa|credit|academic/i, GraduationCap],
  [/library|book/i, Library],
  [/safety|location|transport|visitor|campus/i, ShieldCheck],
  [/audit|compliance|evidence|exception|control/i, FileCheck2],
  [/leave|approval|pending|action/i, ClipboardCheck],
  [/schedule|session|time|timetable/i, CalendarDays],
  [/performance|report|analytics|trend/i, BarChart3],
  [/notification|message|communication/i, BellRing],
];

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(Number(value || 0));

function iconFor(label = "") {
  return ICON_RULES.find(([pattern]) => pattern.test(label))?.[1] || TrendingUp;
}

function safeDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

const asArray = (value) => Array.isArray(value) ? value : [];
const asObject = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};

function useRoleDetails(user, refresh, enabled) {
  const [state, setState] = useState({ status: "idle", data: null });
  useEffect(() => {
    const controller = new AbortController();
    if (!enabled) {
      setState({ status: "ready", data: null });
      return () => controller.abort();
    }
    const config = { signal: controller.signal };
    let requests = [];
    switch (user.role) {
      case "Student": requests = ["/api/v1/class-sessions", "/api/v1/my-attendance", "/api/v1/academic-work", "/api/v1/fee-ledger"]; break;
      case "Parent / Guardian": requests = ["/api/v1/parents/dashboard"]; break;
      case "Teacher": requests = ["/api/v1/teacher-roster", "/api/v1/class-sessions", "/api/v1/academic-work"]; break;
      case "Institution Admin": requests = ["/api/v1/admin/dashboard"]; break;
      case "Campus Admin": requests = ["/api/v1/campus/dashboard"]; break;
      case "Accounts": requests = ["/api/v1/finance/summary", "/api/v1/finance/payments"]; break;
      default: requests = [];
    }
    if (!requests.length) {
      setState({ status: "ready", data: null });
      return () => controller.abort();
    }
    setState({ status: "loading", data: null });
    Promise.allSettled(requests.map((url) => api.get(url, config))).then((results) => {
      if (controller.signal.aborted) return;
      const values = results.map((result) => result.status === "fulfilled" ? result.value.data : null);
      setState({ status: values.some(Boolean) ? "ready" : "unavailable", data: values });
    });
    return () => controller.abort();
  }, [enabled, user.id, user.role, user.tenant_id, user.campus_id, refresh]);
  return state;
}

function deriveRoleContent(user, dashboard, details, canonicalOnly = false) {
  const allowed = new Set(dashboard.quick_actions || []);
  const link = (page) => allowed.has(page) ? page : undefined;
  const priority = ROLE_PRIORITY[user.role] || /./;
  const fallbackCards = (dashboard.cards || []).map((card) => ({ ...card, page: link(card.page || card.label) }));
  const prioritized = [...fallbackCards].sort((a, b) => Number(priority.test(b.label)) - Number(priority.test(a.label)));
  const output = canonicalOnly ? {
    cards: fallbackCards,
    title: "Live priorities",
    rows: prioritized.slice(0, 4).map((card) => ({ eyebrow: card.hint || "Live data", title: card.label, meta: String(card.value ?? "—"), page: card.page })),
    secondaryTitle: "At a glance",
    secondary: prioritized.slice(0, 3).map((card) => ({ label: card.label, value: card.value })),
  } : { cards: fallbackCards, title: "Live priorities", rows: [], secondaryTitle: "At a glance", secondary: [] };
  if (!details) return output;

  if (user.role === "Student") {
    const sessions = asArray(details[0]);
    const attendance = asObject(details[1]);
    const work = asArray(details[2]);
    const fees = asArray(details[3]);
    const now = new Date();
    const upcoming = sessions.filter((row) => new Date(row.starts_at) >= now).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const pending = work.filter((row) => ["HOMEWORK", "ASSIGNMENT"].includes(row.work_type) && !["SUBMITTED", "GRADED"].includes(row.submission?.status)).length;
    const balance = fees.reduce((sum, row) => sum + Number(row.balance || 0), 0);
    output.cards = [
      { label: "Attendance", value: attendance?.percentage == null ? "—" : `${attendance.percentage}%`, hint: "Current attendance", page: link("Attendance") },
      { label: "Pending work", value: pending, hint: "Homework and assignments", page: link("Assignments") || link("Homework") },
      { label: "Upcoming classes", value: upcoming.length, hint: "Scheduled ahead", page: link("Timetable") },
      { label: "Fee balance", value: money(balance), hint: "Outstanding fees", page: link("Fees") },
    ];
    output.title = "Today & upcoming";
    output.rows = upcoming.slice(0, 4).map((row) => ({ eyebrow: safeDate(row.starts_at), title: row.title || row.unit_name, meta: row.room || "Room not assigned", page: link("Timetable") }));
    output.secondaryTitle = "Academic pulse";
    output.secondary = [
      { label: "Attended", value: attendance?.attended ?? 0 }, { label: "Absent", value: attendance?.absent ?? 0 },
      { label: "Published work", value: work.length },
    ];
  } else if (user.role === "Parent / Guardian") {
    const parent = details[0] || {};
    const children = parent.children || [];
    const percentages = children.map((child) => Number(child.attendance_percentage)).filter(Number.isFinite);
    output.cards = [
      { label: "Linked children", value: parent.linked_children ?? children.length, hint: "Authorized student profiles", page: link("My Children") },
      { label: "Average attendance", value: percentages.length ? `${Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length)}%` : "—", hint: "Across linked children", page: link("Attendance") },
      { label: "Total fee balance", value: money(parent.total_fee_balance), hint: "Outstanding student fees", page: link("Fees") },
      { label: "Safety access", value: allowed.has("Live Location") ? "Live" : "—", hint: "Location and transport", page: link("Live Location") || link("Transport") },
    ];
    output.title = "Children overview";
    output.rows = children.slice(0, 4).map((child) => ({ eyebrow: child.relationship || "Student", title: child.name, meta: `${child.attendance_percentage == null ? "—" : `${child.attendance_percentage}%`} attendance · ${money(child.fee_balance)} due`, page: link("My Children") }));
    output.secondaryTitle = "Family essentials";
    output.secondary = [
      { label: "Messages", value: allowed.has("Messages") ? "Open" : "—" }, { label: "Transport", value: allowed.has("Transport") ? "Available" : "—" },
      { label: "Events", value: allowed.has("Events") ? "View" : "—" },
    ];
  } else if (user.role === "Teacher") {
    const roster = asObject(details[0]);
    const sessions = asArray(details[1]);
    const work = asArray(details[2]);
    const now = new Date();
    const upcoming = sessions.filter((row) => new Date(row.starts_at) >= now).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    output.cards = [
      { label: "Assigned classes", value: roster.classes?.length || 0, hint: "Current teaching scope", page: link("My Classes") },
      { label: "My students", value: roster.students?.length || 0, hint: "Unique enrolled students", page: link("My Students") },
      { label: "Upcoming sessions", value: upcoming.length, hint: "Scheduled ahead", page: link("Timetable") },
      { label: "Published work", value: work.length, hint: "Assignments and assessments", page: link("Assignments") },
    ];
    output.title = "Teaching schedule";
    output.rows = upcoming.slice(0, 4).map((row) => ({ eyebrow: safeDate(row.starts_at), title: row.unit_name || row.title, meta: row.room || "Room not assigned", page: link("Timetable") }));
    output.secondaryTitle = "Teaching scope";
    output.secondary = (roster.classes || []).slice(0, 3).map((row) => ({ label: row.name, value: `${row.student_count || 0} students` }));
  } else if (user.role === "Institution Admin") {
    const summary = details[0]?.summary || {};
    output.cards = [
      { label: "Students", value: summary.students ?? 0, hint: `${summary.active_students ?? 0} active`, page: link("Students") },
      { label: "Teachers", value: summary.teachers ?? 0, hint: `${summary.active_teachers ?? 0} active`, page: link("Staff") },
      { label: "Academic units", value: summary.academic_units ?? 0, hint: "Institution structure", page: link("Academics") },
      { label: "Fee collected", value: money(summary.fee_collected), hint: `${money(summary.fee_assigned)} assigned`, page: link("Fees & Payments") },
      { label: "Open grievances", value: summary.open_grievances ?? 0, hint: "Require oversight", page: link("Grievance") },
      { label: "Visitors inside", value: summary.visitors_inside ?? 0, hint: "Live campus presence", page: link("Visitors") },
    ];
    output.title = "Operational attention";
    output.rows = [
      { eyebrow: "Operations", title: "Assets requiring attention", meta: String(summary.assets_attention ?? 0), page: link("Inventory & Assets") },
      { eyebrow: "Inventory", title: "Low-stock items", meta: String(summary.low_stock ?? 0), page: link("Inventory & Assets") },
      { eyebrow: "Residential", title: "Hostel occupancy", meta: String(summary.hostel_occupancy ?? 0), page: link("Hostel") },
    ];
    output.secondaryTitle = "Financial position";
    output.secondary = [
      { label: "Assigned", value: money(summary.fee_assigned) }, { label: "Collected", value: money(summary.fee_collected) },
      { label: "Outstanding", value: money(Math.max(0, Number(summary.fee_assigned || 0) - Number(summary.fee_collected || 0))) },
    ];
  } else if (user.role === "Campus Admin") {
    const campus = details[0] || {};
    output.cards = [
      { label: "Students", value: campus.students?.total ?? 0, hint: `${campus.students?.active ?? 0} active`, page: link("Students") },
      { label: "Staff", value: campus.staff?.total ?? 0, hint: `${campus.staff?.active ?? 0} active`, page: link("Staff") },
      { label: "Campus attendance", value: allowed.has("Campus Attendance") ? "Ready" : "—", hint: "Daily operations", page: link("Campus Attendance") },
      { label: "Safety operations", value: allowed.has("Live Safety Map") ? "Live" : "—", hint: "Tracking and response", page: link("Live Safety Map") },
    ];
    output.title = "Campus priorities";
    output.rows = (dashboard.quick_actions || []).filter((page) => /transport|visitor|inventory|asset|hostel|health/i.test(page)).slice(0, 4).map((page) => ({ eyebrow: "Operations", title: page, meta: "Open workspace", page }));
  } else if (user.role === "Accounts") {
    const summary = asObject(details[0]);
    const payments = asArray(details[1]);
    output.cards = [
      { label: "Assigned", value: money(summary.assigned), hint: "Total fee assignment", page: link("Fees") },
      { label: "Collected", value: money(summary.collected), hint: "Recorded collection", page: link("Payments") },
      { label: "Outstanding", value: money(summary.outstanding), hint: "Pending balance", page: link("Fees") },
      { label: "Due accounts", value: summary.due_count ?? 0, hint: `${summary.partial_count ?? 0} partially paid`, page: link("Reconciliation") },
    ];
    output.title = "Recent payments";
    output.rows = payments.slice(0, 4).map((row) => ({ eyebrow: row.receipt_no || "Receipt", title: row.student_name, meta: `${money(row.amount)} · ${row.fee_title}`, page: link("Payments") }));
    output.secondaryTitle = "Collection status";
    output.secondary = [
      { label: "Paid", value: summary.paid_count ?? 0 }, { label: "Partial", value: summary.partial_count ?? 0 },
      { label: "Due", value: summary.due_count ?? 0 },
    ];
  } else if (user.role === "HR" && dashboard.sections) {
    const entries = Object.entries(dashboard.sections);
    output.title = "Workforce pulse";
    output.rows = entries.flatMap(([section, rows]) => (rows || []).slice(0, 2).map((row) => ({ eyebrow: section, title: row.name || row.day || row.status, meta: String(row.count ?? row.Present ?? row.amount_paise ?? "Live") }))).slice(0, 4);
    output.secondaryTitle = "People priorities";
    output.secondary = (dashboard.cards || []).slice(0, 3).map((card) => ({ label: card.label, value: card.value }));
  } else if (user.role === "Auditor") {
    output.title = "Assurance priorities";
    output.rows = (dashboard.cards || []).slice(0, 4).map((card) => ({ eyebrow: "Read-only oversight", title: card.label, meta: `${card.value} · ${card.hint}`, page: link(card.page) }));
    output.secondaryTitle = "Control posture";
    output.secondary = (dashboard.cards || []).slice(0, 3).map((card) => ({ label: card.label, value: card.value }));
  }
  return output;
}

function MetricCard({ card, onNavigate }) {
  const Icon = iconFor(card.label);
  const percent = /^\s*(\d+(?:\.\d+)?)%\s*$/.exec(String(card.value || ""));
  return <article className="role-metric">
    <div className="role-metric-head"><span className="role-icon"><Icon size={20} aria-hidden="true" /></span>{percent && <span className="role-percent">{percent[1]}%</span>}</div>
    <small>{t(card.label)}</small><strong>{card.value ?? "—"}</strong><span>{t(card.hint || "Live institution data")}</span>
    {card.page && <button type="button" onClick={() => onNavigate?.(card.page)}>{t("View details")}<ArrowRight size={15} aria-hidden="true" /></button>}
  </article>;
}

function ActivityRows({ rows, onNavigate }) {
  if (!rows.length) return <div className="role-empty"><CheckCircle2 size={20} aria-hidden="true" /><span>{t("No immediate items need attention.")}</span></div>;
  return <div className="role-activity-list">{rows.map((row, index) => {
    const content = <><span className="role-activity-dot" aria-hidden="true" /><span><small>{t(row.eyebrow || "Update")}</small><b>{t(row.title || "Untitled")}</b><em>{t(row.meta || "")}</em></span>{row.page && <ChevronRight size={17} aria-hidden="true" />}</>;
    return row.page ? <button type="button" key={`${row.title}-${index}`} onClick={() => onNavigate?.(row.page)}>{content}</button> : <div key={`${row.title}-${index}`}>{content}</div>;
  })}</div>;
}

export default function Dashboard({ user, onNavigate, collegeWeb, universityWeb = false }) {
  const [dashboard, setDashboard] = useState(null), [error, setError] = useState(""), [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api.get("/api/v1/dashboard", { signal: controller.signal }).then((response) => setDashboard(response.data)).catch((failure) => {
      if (!controller.signal.aborted) setError(failure?.response?.data?.detail || "Unable to load dashboard");
    });
    return () => controller.abort();
  }, [user.id, user.role, user.tenant_id, user.campus_id, refresh]);

  const details = useRoleDetails(user, refresh, !collegeWeb);
  const resolved = resolveInstitutionType(user);
  const edition = universityWeb ? "University" : collegeWeb ? "College" : resolved === "SCHOOL" ? "School" : resolved === "COLLEGE" ? "College" : "University";
  const role = ROLE_HERO[user.role] || ROLE_HERO.Student;
  const layout = ROLE_LAYOUT[user.role] || "general";
  const rootClass = edition === "School" ? "school-role-dashboard" : edition === "College" ? "college-dashboard" : "university-dashboard";
  const content = useMemo(() => dashboard ? deriveRoleContent(user, dashboard, details.data, collegeWeb) : null, [collegeWeb, dashboard, details.data, user]);
  const actions = useMemo(() => {
    if (!dashboard) return [];
    const priority = ROLE_PRIORITY[user.role] || /./;
    return [...(dashboard.quick_actions || [])].sort((a, b) => Number(priority.test(b)) - Number(priority.test(a))).slice(0, 8);
  }, [dashboard, user.role]);

  if (error) return <div className="dashboard-error" role="alert"><ShieldCheck size={24} aria-hidden="true" /><div><b>{t("Dashboard unavailable")}</b><span>{t(error)}</span></div><button type="button" onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={16} />{t("Retry")}</button></div>;
  if (!dashboard || !content) return <section className="premium-dashboard-loading" role="status" aria-busy="true"><span /><span /><span /><p>{t("Loading dashboard...")}</p></section>;

  const HeroIcon = role.icon;
  return <div className={`premium-role-dashboard ${rootClass}`} data-edition={edition.toLowerCase()} data-role-layout={layout}>
    <header className="role-welcome"><div className="role-welcome-copy">
      <span className="role-eyebrow"><Sparkles size={15} aria-hidden="true" />{t(user.role)} · {t(`${edition} Edition`)}</span>
      <h1>{t(role.title[edition] || dashboard.title)}</h1><p>{t(role.subtitle)}</p>
      <div className="role-live"><span />{t("Live workspace")}<b>{user.name}</b></div>
    </div><div className="role-hero-mark" aria-hidden="true"><HeroIcon size={42} strokeWidth={1.45} /></div></header>

    <section className="role-metrics-section" aria-labelledby="role-overview-heading">
      <div className="role-section-heading"><div><span>{t("Overview")}</span><h2 id="role-overview-heading">{t(dashboard.title)}</h2></div><small>{details.status === "loading" ? t("Updating live details…") : t(dashboard.subtitle)}</small></div>
      <div className="role-metrics">{content.cards.slice(0, 6).map((card) => <MetricCard key={card.label} card={card} onNavigate={onNavigate} />)}</div>
      {!content.cards.length && <div className="role-empty"><CheckCircle2 size={20} /><span>{t("No accessible records yet.")}</span></div>}
    </section>

    <div className="role-dashboard-grid">
      <section className="role-surface role-focus-panel"><div className="role-panel-title"><div><span>{t("Now")}</span><h2>{t(content.title)}</h2></div><Clock3 size={20} aria-hidden="true" /></div><ActivityRows rows={content.rows} onNavigate={onNavigate} /></section>
      <section className="role-surface role-snapshot-panel"><div className="role-panel-title"><div><span>{t("Snapshot")}</span><h2>{t(content.secondaryTitle)}</h2></div><TrendingUp size={20} aria-hidden="true" /></div>
        <div className="role-snapshot-list">{content.secondary.length ? content.secondary.map((item) => <div key={item.label}><span>{t(item.label)}</span><strong>{item.value}</strong></div>) : <div className="role-empty"><CheckCircle2 size={20} /><span>{t("No additional live details available.")}</span></div>}</div>
      </section>
      <section className="role-surface role-actions-panel"><div className="role-panel-title"><div><span>{t("Shortcuts")}</span><h2>{t("Quick actions")}</h2></div><Sparkles size={20} aria-hidden="true" /></div>
        <div className="role-actions">{actions.map((page) => { const Icon = iconFor(page); return <button type="button" key={page} onClick={() => onNavigate?.(page)}><span className="role-icon"><Icon size={18} aria-hidden="true" /></span><span>{t(page)}</span><ArrowRight size={15} aria-hidden="true" /></button>; })}</div>
        {!actions.length && <div className="role-empty"><CheckCircle2 size={20} /><span>{t("No accessible modules yet.")}</span></div>}
      </section>
    </div>
  </div>;
}
