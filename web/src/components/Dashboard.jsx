import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BellRing,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  GraduationCap,
  HeartHandshake,
  Library,
  MapPinned,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRoundCheck,
  Users,
  WalletCards,
} from "lucide-react";
import { api } from "../api";
import { resolveInstitutionType } from "../institutionUI.js";
import { t } from "../i18n.js";

const ROLE_LAYOUT = {
  "Institution Admin": "executive",
  Teacher: "faculty",
  Student: "student",
  "Parent / Guardian": "guardian",
  Accounts: "finance",
  HR: "people",
  "Campus Admin": "operations",
  Auditor: "assurance",
};

const ROLE_PRIORITY = {
  "Institution Admin":
    /student|teacher|academic|fee|attendance|admission|approval|safety/i,
  Teacher: /class|student|attendance|assignment|homework|exam|result/i,
  Student:
    /attendance|class|course|homework|assignment|exam|result|fee|library|safety/i,
  "Parent / Guardian":
    /child|attendance|result|fee|message|location|transport|safety/i,
  Accounts: /fee|payment|receipt|refund|reconciliation|finance/i,
  HR: /staff|attendance|leave|payroll|recruitment|performance/i,
  "Campus Admin": /student|staff|attendance|transport|safety|visitor|asset/i,
  Auditor: /audit|compliance|exception|evidence|report/i,
};

const ROLE_HERO = {
  "Institution Admin": {
    icon: Building2,
    title: {
      School: "School command center",
      College: "College operations center",
      University: "University executive overview",
    },
    subtitle:
      "Academics, people, finance and operations—one decision-ready view.",
  },
  Teacher: {
    icon: BookOpen,
    title: {
      School: "Teaching studio",
      College: "Faculty command desk",
      University: "Faculty & research workspace",
    },
    subtitle:
      "Stay ahead of classes, attendance, assessments and student progress.",
  },
  Student: {
    icon: GraduationCap,
    title: {
      School: "My learning journey",
      College: "My semester cockpit",
      University: "My academic command center",
    },
    subtitle:
      "Everything important today, from classes and work to fees and safety.",
  },
  "Parent / Guardian": {
    icon: HeartHandshake,
    title: {
      School: "Family connection",
      College: "Student support overview",
      University: "Guardian insight center",
    },
    subtitle:
      "Follow progress, attendance, payments, communication and student wellbeing.",
  },
  Accounts: {
    icon: CircleDollarSign,
    title: {
      School: "School finance desk",
      College: "College finance control",
      University: "University finance intelligence",
    },
    subtitle: "Collections, balances, receipts and reconciliation at a glance.",
  },
  HR: {
    icon: BriefcaseBusiness,
    title: {
      School: "People & culture",
      College: "Faculty and staff operations",
      University: "University workforce intelligence",
    },
    subtitle:
      "A focused view of workforce, attendance, leave, payroll and hiring.",
  },
  "Campus Admin": {
    icon: MapPinned,
    title: {
      School: "School operations",
      College: "Campus operations hub",
      University: "Campus services command",
    },
    subtitle:
      "Keep people, facilities, transport and safety operations moving.",
  },
  Auditor: {
    icon: ShieldCheck,
    title: {
      School: "Assurance & compliance",
      College: "Audit oversight",
      University: "Governance, risk & assurance",
    },
    subtitle:
      "Read-only evidence, exceptions and control health in one trusted view.",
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

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

function iconFor(label = "") {
  return ICON_RULES.find(([pattern]) => pattern.test(label))?.[1] || TrendingUp;
}

function safeDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? ""
    : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

const asArray = (value) => (Array.isArray(value) ? value : []);
const asObject = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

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
      case "Student":
        requests = [
          "/api/v1/class-sessions",
          "/api/v1/my-attendance",
          "/api/v1/academic-work",
          "/api/v1/fee-ledger",
        ];
        break;
      case "Parent / Guardian":
        requests = ["/api/v1/parents/dashboard"];
        break;
      case "Teacher":
        requests = [
          "/api/v1/teacher-roster",
          "/api/v1/class-sessions",
          "/api/v1/academic-work",
        ];
        break;
      case "Institution Admin":
        requests = ["/api/v1/admin/dashboard"];
        break;
      case "Campus Admin":
        requests = ["/api/v1/campus/dashboard"];
        break;
      case "Accounts":
        requests = ["/api/v1/finance/summary", "/api/v1/finance/payments"];
        break;
      default:
        requests = [];
    }
    if (!requests.length) {
      setState({ status: "ready", data: null });
      return () => controller.abort();
    }
    setState({ status: "loading", data: null });
    Promise.allSettled(requests.map((url) => api.get(url, config))).then(
      (results) => {
        if (controller.signal.aborted) return;
        const values = results.map((result) =>
          result.status === "fulfilled" ? result.value.data : null,
        );
        setState({
          status: values.some(Boolean) ? "ready" : "unavailable",
          data: values,
        });
      },
    );
    return () => controller.abort();
  }, [enabled, user.id, user.role, user.tenant_id, user.campus_id, refresh]);
  return state;
}

function deriveRoleContent(user, dashboard, details, canonicalOnly = false) {
  const allowed = new Set(dashboard.quick_actions || []);
  const link = (page) => (allowed.has(page) ? page : undefined);
  const priority = ROLE_PRIORITY[user.role] || /./;
  const fallbackCards = (dashboard.cards || []).map((card) => ({
    ...card,
    page: link(card.page || card.label),
  }));
  const prioritized = [...fallbackCards].sort(
    (a, b) => Number(priority.test(b.label)) - Number(priority.test(a.label)),
  );
  const output = canonicalOnly
    ? {
        cards: fallbackCards,
        title: "Live priorities",
        rows: prioritized
          .slice(0, 4)
          .map((card) => ({
            eyebrow: card.hint || "Live data",
            title: card.label,
            meta: String(card.value ?? "—"),
            page: card.page,
          })),
        secondaryTitle: "At a glance",
        secondary: prioritized
          .slice(0, 3)
          .map((card) => ({ label: card.label, value: card.value })),
      }
    : {
        cards: fallbackCards,
        title: "Live priorities",
        rows: [],
        secondaryTitle: "At a glance",
        secondary: [],
      };
  if (!details && !["HR", "Auditor"].includes(user.role)) return output;

  if (user.role === "Student") {
    const sessions = asArray(details[0]);
    const attendance = asObject(details[1]);
    const work = asArray(details[2]);
    const fees = asArray(details[3]);
    const now = new Date();
    const upcoming = sessions
      .filter((row) => new Date(row.starts_at) >= now)
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const pending = work.filter(
      (row) =>
        ["HOMEWORK", "ASSIGNMENT"].includes(row.work_type) &&
        !["SUBMITTED", "GRADED"].includes(row.submission?.status),
    ).length;
    const balance = fees.reduce(
      (sum, row) => sum + Number(row.balance || 0),
      0,
    );
    output.cards = [
      {
        label: "Attendance",
        value:
          attendance?.percentage == null ? "—" : `${attendance.percentage}%`,
        hint: "Current attendance",
        page: link("Attendance"),
      },
      {
        label: "Pending work",
        value: pending,
        hint: "Homework and assignments",
        page: link("Assignments") || link("Homework"),
      },
      {
        label: "Upcoming classes",
        value: upcoming.length,
        hint: "Scheduled ahead",
        page: link("Timetable"),
      },
      {
        label: "Fee balance",
        value: money(balance),
        hint: "Outstanding fees",
        page: link("Fees"),
      },
    ];
    output.title = "Today & upcoming";
    output.rows = upcoming
      .slice(0, 4)
      .map((row) => ({
        eyebrow: safeDate(row.starts_at),
        title: row.title || row.unit_name,
        meta: row.room || "Room not assigned",
        page: link("Timetable"),
      }));
    output.secondaryTitle = "Academic pulse";
    output.secondary = [
      { label: "Attended", value: attendance?.attended ?? 0 },
      { label: "Absent", value: attendance?.absent ?? 0 },
      { label: "Published work", value: work.length },
    ];
  } else if (user.role === "Parent / Guardian") {
    const parent = details[0] || {};
    const children = parent.children || [];
    const percentages = children
      .map((child) => Number(child.attendance_percentage))
      .filter(Number.isFinite);
    output.cards = [
      {
        label: "Linked children",
        value: parent.linked_children ?? children.length,
        hint: "Authorized student profiles",
        page: link("My Children"),
      },
      {
        label: "Average attendance",
        value: percentages.length
          ? `${Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length)}%`
          : "—",
        hint: "Across linked children",
        page: link("Attendance"),
      },
      {
        label: "Total fee balance",
        value: money(parent.total_fee_balance),
        hint: "Outstanding student fees",
        page: link("Fees"),
      },
      {
        label: "Safety access",
        value: allowed.has("Live Location") ? "Live" : "—",
        hint: "Location and transport",
        page: link("Live Location") || link("Transport"),
      },
    ];
    output.title = "Children overview";
    output.rows = children
      .slice(0, 4)
      .map((child) => ({
        eyebrow: child.relationship || "Student",
        title: child.name,
        meta: `${child.attendance_percentage == null ? "—" : `${child.attendance_percentage}%`} attendance · ${money(child.fee_balance)} due`,
        page: link("My Children"),
      }));
    output.secondaryTitle = "Family essentials";
    output.secondary = [
      { label: "Messages", value: allowed.has("Messages") ? "Open" : "—" },
      {
        label: "Transport",
        value: allowed.has("Transport") ? "Available" : "—",
      },
      { label: "Events", value: allowed.has("Events") ? "View" : "—" },
    ];
  } else if (user.role === "Teacher") {
    const roster = asObject(details[0]);
    const sessions = asArray(details[1]);
    const work = asArray(details[2]);
    const now = new Date();
    const upcoming = sessions
      .filter((row) => new Date(row.starts_at) >= now)
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    output.cards = [
      {
        label: "Assigned classes",
        value: roster.classes?.length || 0,
        hint: "Current teaching scope",
        page: link("My Classes"),
      },
      {
        label: "My students",
        value: roster.students?.length || 0,
        hint: "Unique enrolled students",
        page: link("My Students"),
      },
      {
        label: "Upcoming sessions",
        value: upcoming.length,
        hint: "Scheduled ahead",
        page: link("Timetable"),
      },
      {
        label: "Published work",
        value: work.length,
        hint: "Assignments and assessments",
        page: link("Assignments"),
      },
    ];
    output.title = "Teaching schedule";
    output.rows = upcoming
      .slice(0, 4)
      .map((row) => ({
        eyebrow: safeDate(row.starts_at),
        title: row.unit_name || row.title,
        meta: row.room || "Room not assigned",
        page: link("Timetable"),
      }));
    output.secondaryTitle = "Teaching scope";
    output.secondary = (roster.classes || [])
      .slice(0, 3)
      .map((row) => ({
        label: row.name,
        value: `${row.student_count || 0} students`,
      }));
  } else if (user.role === "Institution Admin") {
    const summary = details[0]?.summary || {};
    output.cards = [
      {
        label: "Students",
        value: summary.students ?? 0,
        hint: `${summary.active_students ?? 0} active`,
        page: link("Students"),
      },
      {
        label: "Teachers",
        value: summary.teachers ?? 0,
        hint: `${summary.active_teachers ?? 0} active`,
        page: link("Staff"),
      },
      {
        label: "Academic units",
        value: summary.academic_units ?? 0,
        hint: "Institution structure",
        page: link("Academics"),
      },
      {
        label: "Fee collected",
        value: money(summary.fee_collected),
        hint: `${money(summary.fee_assigned)} assigned`,
        page: link("Fees & Payments"),
      },
      {
        label: "Open grievances",
        value: summary.open_grievances ?? 0,
        hint: "Require oversight",
        page: link("Grievance"),
      },
      {
        label: "Visitors inside",
        value: summary.visitors_inside ?? 0,
        hint: "Live campus presence",
        page: link("Visitors"),
      },
    ];
    output.title = "Operational attention";
    output.rows = [
      {
        eyebrow: "Operations",
        title: "Assets requiring attention",
        meta: String(summary.assets_attention ?? 0),
        page: link("Inventory & Assets"),
      },
      {
        eyebrow: "Inventory",
        title: "Low-stock items",
        meta: String(summary.low_stock ?? 0),
        page: link("Inventory & Assets"),
      },
      {
        eyebrow: "Residential",
        title: "Hostel occupancy",
        meta: String(summary.hostel_occupancy ?? 0),
        page: link("Hostel"),
      },
    ];
    output.secondaryTitle = "Financial position";
    output.secondary = [
      { label: "Assigned", value: money(summary.fee_assigned) },
      { label: "Collected", value: money(summary.fee_collected) },
      {
        label: "Outstanding",
        value: money(
          Math.max(
            0,
            Number(summary.fee_assigned || 0) -
              Number(summary.fee_collected || 0),
          ),
        ),
      },
    ];
  } else if (user.role === "Campus Admin") {
    const campus = details[0] || {};
    output.cards = [
      {
        label: "Students",
        value: campus.students?.total ?? 0,
        hint: `${campus.students?.active ?? 0} active`,
        page: link("Students"),
      },
      {
        label: "Staff",
        value: campus.staff?.total ?? 0,
        hint: `${campus.staff?.active ?? 0} active`,
        page: link("Staff"),
      },
      {
        label: "Campus attendance",
        value: allowed.has("Campus Attendance") ? "Ready" : "—",
        hint: "Daily operations",
        page: link("Campus Attendance"),
      },
      {
        label: "Safety operations",
        value: allowed.has("Live Safety Map") ? "Live" : "—",
        hint: "Tracking and response",
        page: link("Live Safety Map"),
      },
    ];
    output.title = "Campus priorities";
    output.rows = (dashboard.quick_actions || [])
      .filter((page) =>
        /transport|visitor|inventory|asset|hostel|health/i.test(page),
      )
      .slice(0, 4)
      .map((page) => ({
        eyebrow: "Operations",
        title: page,
        meta: "Open workspace",
        page,
      }));
  } else if (user.role === "Accounts") {
    const summary = asObject(details[0]);
    const payments = asArray(details[1]);
    output.cards = [
      {
        label: "Assigned",
        value: money(summary.assigned),
        hint: "Total fee assignment",
        page: link("Fees"),
      },
      {
        label: "Collected",
        value: money(summary.collected),
        hint: "Recorded collection",
        page: link("Payments"),
      },
      {
        label: "Outstanding",
        value: money(summary.outstanding),
        hint: "Pending balance",
        page: link("Fees"),
      },
      {
        label: "Due accounts",
        value: summary.due_count ?? 0,
        hint: `${summary.partial_count ?? 0} partially paid`,
        page: link("Reconciliation"),
      },
    ];
    output.title = "Recent payments";
    output.rows = payments
      .slice(0, 4)
      .map((row) => ({
        eyebrow: row.receipt_no || "Receipt",
        title: row.student_name,
        meta: `${money(row.amount)} · ${row.fee_title}`,
        page: link("Payments"),
      }));
    output.secondaryTitle = "Collection status";
    output.secondary = [
      { label: "Paid", value: summary.paid_count ?? 0 },
      { label: "Partial", value: summary.partial_count ?? 0 },
      { label: "Due", value: summary.due_count ?? 0 },
    ];
  } else if (user.role === "HR" && dashboard.sections) {
    const entries = Object.entries(dashboard.sections);
    output.title = "Workforce pulse";
    output.rows = entries
      .flatMap(([section, rows]) =>
        (rows || [])
          .slice(0, 2)
          .map((row) => ({
            eyebrow: section,
            title: row.name || row.day || row.status,
            meta: String(
              row.count ?? row.Present ?? row.amount_paise ?? "Live",
            ),
          })),
      )
      .slice(0, 4);
    output.secondaryTitle = "People priorities";
    output.secondary = (dashboard.cards || [])
      .slice(0, 3)
      .map((card) => ({ label: card.label, value: card.value }));
  } else if (user.role === "Auditor") {
    output.title = "Assurance priorities";
    output.rows = (dashboard.cards || [])
      .slice(0, 4)
      .map((card) => ({
        eyebrow: "Read-only oversight",
        title: card.label,
        meta: `${card.value} · ${card.hint}`,
        page: link(card.page),
      }));
    output.secondaryTitle = "Control posture";
    output.secondary = (dashboard.cards || [])
      .slice(0, 3)
      .map((card) => ({ label: card.label, value: card.value }));
  }
  return output;
}

// Full literal class strings so Tailwind's scanner picks them up; keeps each edition's accent isolated.
const ACCENT = {
  School: {
    text: "text-blue-700 dark:text-blue-300",
    chip: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    dot: "bg-blue-600 ring-blue-100 dark:bg-blue-300 dark:ring-blue-950",
    hover:
      "hover:border-blue-500 hover:bg-blue-50 dark:hover:border-blue-400 dark:hover:bg-slate-700",
  },
  College: {
    text: "text-violet-700 dark:text-violet-300",
    chip: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
    dot: "bg-violet-600 ring-violet-100 dark:bg-violet-300 dark:ring-violet-950",
    hover:
      "hover:border-violet-500 hover:bg-violet-50 dark:hover:border-violet-400 dark:hover:bg-slate-700",
  },
  University: {
    text: "text-blue-700 dark:text-blue-300",
    chip: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    dot: "bg-blue-600 ring-blue-100 dark:bg-blue-300 dark:ring-blue-950",
    hover:
      "hover:border-blue-500 hover:bg-blue-50 dark:hover:border-blue-400 dark:hover:bg-slate-700",
  },
};

function MetricCard({ card, onNavigate, edition }) {
  const Icon = iconFor(card.label);
  const percent = /^\s*(\d+(?:\.\d+)?)%\s*$/.exec(String(card.value || ""));
  const ac = ACCENT[edition] || ACCENT.College;
  const accent = edition === "University" && /outstanding|due|exception|pending|grievance/i.test(card.label) ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : edition === "College" && /outstanding|due|exception|pending|grievance/i.test(card.label) ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : edition === "College" && /attendance|collected|active|safety/i.test(card.label) ? "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300" : edition === "School" && /outstanding|due|exception|pending|grievance/i.test(card.label) ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : edition === "School" && /attendance|collected|active|safety/i.test(card.label) ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : ac.chip;
  const shape =
    edition === "School"
      ? "rounded-2xl border-t-2 border-t-blue-400"
      : edition === "University"
        ? "rounded-xl border-t-2 border-t-amber-400"
        : "rounded-2xl border-t-2 border-t-violet-400";
  return (
    <article
      className={`relative flex min-h-40 min-w-0 flex-col overflow-hidden border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 ${shape}`}
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${accent}`}
        >
          <Icon size={20} aria-hidden="true" />
        </span>
        {percent && (
          <span
            className={`rounded-full px-2 py-1 text-[11px] font-extrabold ${accent}`}
          >
            {percent[1]}%
          </span>
        )}
      </div>
      <small className="text-xs font-bold text-slate-500 dark:text-slate-300">
        {t(card.label)}
      </small>
      <strong className="my-1 min-w-0 wrap-break-word text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">
        {card.value ?? "—"}
      </strong>
      <span className="relative z-10 text-xs leading-5 text-slate-500 dark:text-slate-300">
        {t(card.hint || "Live institution data")}
      </span>
      {card.page && (
        <button
          className={`relative z-10 mt-auto flex w-full items-center justify-between gap-2 border-0 bg-transparent pt-3 text-left text-xs font-bold hover:underline ${ac.text}`}
          type="button"
          onClick={() => onNavigate?.(card.page)}
        >
          {t("View details")}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      )}
    </article>
  );
}

function ActivityRows({ rows, onNavigate, edition }) {
  const ac = ACCENT[edition] || ACCENT.College;
  if (!rows.length)
    return (
      <div className="flex min-h-24 items-center justify-center gap-2 p-5 text-center text-sm text-slate-500 dark:text-slate-300">
        <CheckCircle2 size={20} aria-hidden="true" />
        <span>{t("No immediate items need attention.")}</span>
      </div>
    );
  return (
    <div className="grid">
      {rows.map((row, index) => {
        const content = (
          <>
            <span
              className={`size-2 rounded-full ring-4 ${ac.dot}`}
              aria-hidden="true"
            />
            <span className="min-w-0">
              <small className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t(row.eyebrow || "Update")}
              </small>
              <b className="block wrap-break-word text-sm text-slate-900 dark:text-white">
                {t(row.title || "Untitled")}
              </b>
              <em className="mt-1 block text-xs not-italic text-slate-500 dark:text-slate-300">
                {t(row.meta || "")}
              </em>
            </span>
            {row.page && (
              <ChevronRight
                className="text-slate-400"
                size={17}
                aria-hidden="true"
              />
            )}
          </>
        );
        const classes =
          "grid w-full grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-3 border-0 border-b border-slate-200 bg-white px-1 py-3.5 text-left text-slate-900 last:border-0 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800";
        return row.page ? (
          <button
            className={classes}
            type="button"
            key={`${row.title}-${index}`}
            onClick={() => onNavigate?.(row.page)}
          >
            {content}
          </button>
        ) : (
          <div className={classes} key={`${row.title}-${index}`}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

export default function Dashboard({
  user,
  onNavigate,
  collegeWeb,
  universityWeb = false,
}) {
  const [dashboard, setDashboard] = useState(null),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api
      .get("/api/v1/dashboard", { signal: controller.signal })
      .then((response) => setDashboard(response.data))
      .catch((failure) => {
        if (!controller.signal.aborted)
          setError(
            failure?.response?.data?.detail || "Unable to load dashboard",
          );
      });
    return () => controller.abort();
  }, [user.id, user.role, user.tenant_id, user.campus_id, refresh]);

  const details = useRoleDetails(user, refresh, !collegeWeb);
  const resolved = resolveInstitutionType(user);
  const edition = universityWeb
    ? "University"
    : collegeWeb
      ? "College"
      : resolved === "SCHOOL"
        ? "School"
        : resolved === "COLLEGE"
          ? "College"
          : "University";
  const role = ROLE_HERO[user.role] || ROLE_HERO.Student;
  const layout = ROLE_LAYOUT[user.role] || "general";
  const rootClass =
    edition === "School"
      ? "school-role-dashboard"
      : edition === "College"
        ? "college-dashboard"
        : "university-dashboard";
  const collegeDashboard = edition === "College";
  const universityDashboard = edition === "University";
  const schoolOperations = edition === "School" && ["Accounts", "HR", "Campus Admin", "Auditor"].includes(user.role);
  const content = useMemo(
    () =>
      dashboard
        ? deriveRoleContent(user, dashboard, details.data, collegeWeb)
        : null,
    [collegeWeb, dashboard, details.data, user],
  );
  const actions = useMemo(() => {
    if (!dashboard) return [];
    const priority = ROLE_PRIORITY[user.role] || /./;
    return [...(dashboard.quick_actions || [])]
      .sort((a, b) => Number(priority.test(b)) - Number(priority.test(a)))
      .slice(0, 8);
  }, [dashboard, user.role]);

  if (error)
    return (
      <div
        className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
        role="alert"
      >
        <ShieldCheck size={24} aria-hidden="true" />
        <div className="grid flex-1">
          <b>{t("Dashboard unavailable")}</b>
          <span className="text-sm">{t(error)}</span>
        </div>
        <button
          className="flex min-h-10 items-center gap-2 rounded-xl border border-red-300 bg-white px-3 py-2 font-bold text-red-800"
          type="button"
          onClick={() => setRefresh((value) => value + 1)}
        >
          <RefreshCw size={16} />
          {t("Retry")}
        </button>
      </div>
    );
  if (!dashboard || !content)
    return (
      <section
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        role="status"
        aria-busy="true"
      >
        {Array.from({length:3},(_,index)=><span key={index} aria-hidden="true" className="h-36 animate-pulse rounded-2xl bg-slate-200 motion-reduce:animate-none dark:bg-slate-800" />)}
        <p className="col-span-full text-slate-500">
          {t("Loading dashboard...")}
        </p>
      </section>
    );

  const HeroIcon = role.icon;
  const ac = ACCENT[edition] || ACCENT.College;
  const hero =
    edition === "School"
      ? ({ "Institution Admin":"from-blue-950 via-blue-800 to-teal-700", Teacher:"from-blue-900 via-blue-700 to-cyan-700", Student:"from-emerald-900 via-teal-700 to-blue-700", "Parent / Guardian":"from-blue-950 via-indigo-800 to-blue-700", Parent:"from-blue-950 via-indigo-800 to-blue-700", Accounts:"from-emerald-950 via-emerald-800 to-teal-700", HR:"from-indigo-950 via-indigo-800 to-violet-700", "Campus Admin":"from-slate-900 via-blue-900 to-cyan-700", Auditor:"from-slate-950 via-slate-800 to-indigo-800" }[user.role] || "from-blue-950 via-blue-800 to-teal-700") + " rounded-2xl"
      : edition === "University"
        ? ({ "Institution Admin":"from-slate-950 via-[#142d52] to-blue-800", Teacher:"from-[#142d52] via-blue-900 to-indigo-800", Student:"from-blue-950 via-blue-800 to-indigo-700", "Parent / Guardian":"from-slate-950 via-[#142d52] to-blue-800", Accounts:"from-slate-950 via-[#142d52] to-emerald-800", HR:"from-[#142d52] via-indigo-900 to-indigo-700", "Campus Admin":"from-slate-950 via-blue-900 to-cyan-800", Auditor:"from-slate-950 via-slate-800 to-[#142d52]" }[user.role] || "from-slate-950 via-teal-950 to-amber-800") + " rounded-xl border-t-4 border-amber-400"
        : ({ "Institution Admin":"from-violet-950 via-violet-800 to-indigo-700", Teacher:"from-indigo-950 via-violet-800 to-teal-700", Student:"from-violet-900 via-violet-700 to-teal-700", "Parent / Guardian":"from-indigo-950 via-indigo-800 to-violet-700", Accounts:"from-teal-950 via-teal-800 to-emerald-700", HR:"from-violet-950 via-purple-800 to-indigo-700", "Campus Admin":"from-indigo-950 via-blue-800 to-teal-700", Auditor:"from-slate-950 via-indigo-950 to-violet-800" }[user.role] || "from-indigo-950 via-indigo-800 to-cyan-700") + " rounded-2xl";
  return (
    <div
      className={`premium-role-dashboard ${rootClass} grid min-w-0 gap-5 max-sm:gap-3`}
      data-edition={edition.toLowerCase()}
      data-role-layout={layout}
    >
      <header
        className={`relative isolate flex min-h-48 items-center justify-between gap-6 overflow-hidden bg-linear-to-br p-[clamp(22px,4vw,38px)] text-white shadow-lg max-md:min-h-0 max-md:rounded-2xl max-md:p-5 max-sm:p-4 ${hero}`}
      >
        <div className="min-w-0 max-w-3xl">
          <span className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-white">
            <Sparkles size={15} aria-hidden="true" />
            {t(user.role)} · {t(`${edition} Edition`)}
          </span>
          <h1 className="my-2.5 wrap-break-word text-[clamp(23px,4vw,42px)] font-black leading-tight tracking-[-.04em] text-white">
            {t(role.title[edition] || dashboard.title)}
          </h1>
          <p className="m-0 max-w-2xl text-[clamp(14px,1.5vw,17px)] leading-6 text-white/85">
            {t(role.subtitle)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-white/80">
            <span className="size-2 rounded-full bg-emerald-300 ring-4 ring-emerald-300/15" />
            {t("Live workspace")}
            <b className="text-white">{user.name}</b>
          </div>
        </div>
        <div
          className="grid size-24 shrink-0 place-items-center rounded-3xl border border-white/20 bg-white/10 shadow-inner max-md:hidden"
          aria-hidden="true"
        >
          <HeroIcon size={42} strokeWidth={1.45} />
        </div>
      </header>

      <section aria-labelledby="role-overview-heading">
        <div className="mb-3 flex items-start justify-between gap-4 max-md:flex-col max-md:gap-1">
          <div>
            <span
              className={`mb-1 block text-[11px] font-semibold tracking-wide ${ac.text}`}
            >
              {t("Overview")}
            </span>
            <h2
              className="m-0 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
              id="role-overview-heading"
            >
              {t(dashboard.title)}
            </h2>
          </div>
          <small className="max-w-[48%] text-right leading-5 text-slate-500 max-md:max-w-full max-md:text-left dark:text-slate-300">
            {details.status === "loading"
              ? t("Updating live details…")
              : t(dashboard.subtitle)}
          </small>
        </div>
        <div className={`grid min-w-0 ${edition === "School" || collegeDashboard || universityDashboard ? "grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4 max-sm:grid-cols-1" : "grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-3"} items-stretch`}>
          {/* Auditor receives nine live assurance metrics; the exception KPIs are the last three. */}
          {content.cards.slice(0, user.role === "Auditor" ? 9 : 6).map((card) => (
            <MetricCard
              key={card.label}
              card={card}
              onNavigate={onNavigate}
              edition={edition}
            />
          ))}
        </div>
        {!content.cards.length && (
          <div className="flex min-h-24 items-center justify-center gap-2 p-5 text-center text-sm text-slate-500">
            <CheckCircle2 size={20} />
            <span>{t("No accessible records yet.")}</span>
          </div>
        )}
      </section>

      <div className={`grid min-w-0 items-start gap-4 max-xl:grid-cols-1 ${schoolOperations || collegeDashboard || universityDashboard ? "grid-cols-[minmax(0,1.1fr)_minmax(240px,.9fr)]" : "grid-cols-[minmax(0,1.35fr)_minmax(240px,.65fr)]"}`}>
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm max-xl:row-auto max-md:p-4 max-sm:p-3 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5 dark:border-slate-700">
            <div>
              <span
                className={`mb-1 block text-[11px] font-semibold tracking-wide ${ac.text}`}
              >
                {t("Now")}
              </span>
              <h2 className="m-0 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                {t(content.title)}
              </h2>
            </div>
            <Clock3 className={ac.text} size={20} aria-hidden="true" />
          </div>
          <ActivityRows
            rows={content.rows}
            onNavigate={onNavigate}
            edition={edition}
          />
        </section>
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm max-md:p-4 max-sm:p-3 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5 dark:border-slate-700">
            <div>
              <span
                className={`mb-1 block text-[11px] font-semibold tracking-wide ${ac.text}`}
              >
                {t("Snapshot")}
              </span>
              <h2 className="m-0 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                {t(content.secondaryTitle)}
              </h2>
            </div>
            <TrendingUp className={ac.text} size={20} aria-hidden="true" />
          </div>
          <div className="grid">
            {content.secondary.length ? (
              content.secondary.map((item) => (
                <div
                  className="flex items-center justify-between gap-3 border-b border-slate-200 px-0.5 py-3 last:border-0 dark:border-slate-700"
                  key={item.label}
                >
                  <span className="min-w-0 wrap-break-word text-sm text-slate-500 dark:text-slate-300">
                    {t(item.label)}
                  </span>
                  <strong className="min-w-0 wrap-break-word text-right text-sm tabular-nums text-slate-900 dark:text-white">
                    {item.value}
                  </strong>
                </div>
              ))
            ) : (
              <div className="flex min-h-24 items-center justify-center gap-2 p-5 text-center text-sm text-slate-500">
                <CheckCircle2 size={20} />
                <span>{t("No additional live details available.")}</span>
              </div>
            )}
          </div>
        </section>
        <section className="col-span-full min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm max-md:col-auto max-md:p-4 max-sm:p-3 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5 dark:border-slate-700">
            <div>
              <span
                className={`mb-1 block text-[11px] font-semibold tracking-wide ${ac.text}`}
              >
                {t("Shortcuts")}
              </span>
              <h2 className="m-0 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                {t("Quick actions")}
              </h2>
            </div>
            <Sparkles className={ac.text} size={20} aria-hidden="true" />
          </div>
          <div className="mt-3.5 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-2">
            {actions.map((page) => {
              const Icon = iconFor(page);
              return (
                <button
                  className={`flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-slate-900 transition dark:border-slate-700 dark:bg-slate-800 dark:text-white ${ac.hover}`}
                  type="button"
                  key={page}
                  onClick={() => onNavigate?.(page)}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-lg ${ac.chip}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 wrap-break-word text-sm font-bold">
                    {t(page)}
                  </span>
                  <ArrowRight
                    className="shrink-0 text-slate-400"
                    size={15}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          {!actions.length && (
            <div className="flex min-h-24 items-center justify-center gap-2 p-5 text-center text-sm text-slate-500">
              <CheckCircle2 size={20} />
              <span>{t("No accessible modules yet.")}</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
