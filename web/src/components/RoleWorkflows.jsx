import {
  LayoutGrid,
  Inbox,
  Package,
  UsersRound,
  CalendarDays,
  BedDouble,
  HeartPulse,
  ClipboardList,
  BookOpen,
  MessageSquareWarning,
  ChartNoAxesCombined,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { examDeadline, examRemaining, examAnswers } from "../exam-time.js";
import { api } from "../api";
import { saveDownload } from "../downloads.js";
import { t } from "../i18n.js";

const OPERATION_FIELDS = {
  HOSTEL: [
    ["building", "Hostel building"],
    ["room", "Room number"],
    ["bed", "Bed number"],
  ],
  ASSET: [
    ["asset_code", "Asset code"],
    ["category", "Category"],
    ["quantity", "Quantity", "number"],
    ["condition", "Condition"],
  ],
  VISITOR: [
    ["visitor_name", "Visitor name"],
    ["purpose", "Purpose"],
    ["host", "Person to visit"],
    ["check_in", "Check-in", "datetime-local"],
  ],
  HEALTH: [
    ["visit_date", "Visit date", "date"],
    ["symptoms", "Symptoms"],
    ["care", "Care provided"],
    ["follow_up", "Follow-up date", "date", false],
  ],
};
const CONFIG = {
  Events: {
    kind: "EVENT",
    label: "Event",
    creators: ["Institution Admin", "Teacher", "Campus Admin"],
  },
  Grievance: {
    kind: "GRIEVANCE",
    label: "Grievance",
    creators: ["Student", "Parent / Guardian"],
  },
  Hostel: {
    kind: "HOSTEL",
    label: "Hostel allocation",
    creators: ["Institution Admin", "Campus Admin"],
    subject: true,
    data: true,
  },
  "Inventory & Assets": {
    kind: "ASSET",
    label: "Asset",
    creators: ["Institution Admin", "Campus Admin"],
    data: true,
  },
  Visitors: {
    kind: "VISITOR",
    label: "Visitor",
    creators: ["Institution Admin", "Campus Admin"],
    data: true,
  },
  Health: {
    kind: "HEALTH",
    label: "Student health record",
    creators: ["Institution Admin", "Campus Admin"],
    subject: true,
    data: true,
  },
  "Learning / LMS": {
    kind: "MATERIAL",
    label: "Learning material",
    creators: ["Institution Admin", "Teacher"],
    group: true,
    data: true,
  },
  "Learning Materials": {
    kind: "MATERIAL",
    label: "Learning material",
    creators: ["Teacher", "Campus Admin"],
    group: true,
    data: true,
  },
  "Teacher Notes": {
    kind: "TEACHER_NOTE",
    label: "Private teacher note",
    creators: ["Teacher"],
    subject: true,
  },
  Communication: {
    kind: "MESSAGE",
    label: "Message",
    creators: ["Institution Admin", "Teacher"],
    recipient: true,
  },
  Messages: {
    kind: "MESSAGE",
    label: "Message",
    creators: ["Parent / Guardian"],
    recipient: true,
  },
  "Parent-Teacher Meetings": {
    kind: "PTM",
    label: "Parent-teacher meeting",
    creators: ["Teacher", "Parent / Guardian"],
    recipient: true,
  },
  Notifications: {
    kind: "NOTIFICATION",
    label: "Notification",
    creators: ["Institution Admin"],
    recipient: true,
  },
  Transport: {
    kind: "TRANSPORT",
    label: "Transport route/update",
    creators: ["Institution Admin"],
    data: true,
  },
  "Online Exams": {
    kind: "ONLINE_EXAM",
    label: "Online examination",
    creators: ["Teacher", "Institution Admin", "Campus Admin"],
    group: true,
    exam: true,
  },
};

function Profile() {
  const [form, setForm] = useState(null),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    api
      .get("/api/v1/profile/me")
      .then((r) => setForm(r.data))
      .catch(() => setMessage(t("Unable to load profile")));
  }, []);
  if (!form)
    return (
      <section className="panel college-roleworkflows-detail">
        <style>{`.college-web .college-roleworkflows-detail{display:grid;gap:12px;min-width:0}.college-web .college-roleworkflows-detail>p[role=status]:empty{display:none}.college-web .college-roleworkflows-detail .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;align-items:end}.college-web .college-roleworkflows-detail .record-form :is(h2,h3,fieldset){grid-column:1/-1}.college-web .college-roleworkflows-detail label{min-width:0;overflow-wrap:anywhere}.college-web .college-roleworkflows-detail :is(input:not([type=checkbox]):not([type=radio]),select,textarea){max-width:100%;min-width:0;min-height:44px}.college-web .college-roleworkflows-detail .table-scroll{overflow:auto;max-width:100%}.college-web .college-roleworkflows-detail td button{margin:3px}.college-web .college-roleworkflows-detail>button{justify-self:start}.college-web .college-roleworkflows-detail :is(h1,h2,h3){color:var(--c-text)}@media(max-width:600px){.college-web .college-roleworkflows-detail .record-form{grid-template-columns:1fr}}`}</style>
        <h1>{t("My profile")}</h1>
        <p>{message || t("Loading…")}</p>
      </section>
    );
  const keys = [
    ["phone", "Phone", "tel"],
    ["date_of_birth", "Date of birth", "date"],
    ["address", "Address", "text"],
    ["emergency_contact", "Emergency contact", "text"],
    ["blood_group", "Blood group", "text"],
  ];
  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    try {
      const { data } = await api.put(
        "/api/v1/profile/me",
        Object.fromEntries(keys.map(([key]) => [key, form[key] || ""])),
      );
      setForm(data);
      setMessage(t("Profile saved"));
    } catch (error) {
      setMessage(
        typeof error.response?.data?.detail === "string"
          ? t(error.response.data.detail)
          : t("Unable to save profile"),
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="panel college-roleworkflows-detail">
      <style>{`.college-web .college-roleworkflows-detail{display:grid;gap:12px;min-width:0}.college-web .college-roleworkflows-detail>p[role=status]:empty{display:none}.college-web .college-roleworkflows-detail .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;align-items:end}.college-web .college-roleworkflows-detail .record-form :is(h2,h3,fieldset){grid-column:1/-1}.college-web .college-roleworkflows-detail label{min-width:0;overflow-wrap:anywhere}.college-web .college-roleworkflows-detail :is(input:not([type=checkbox]):not([type=radio]),select,textarea){max-width:100%;min-width:0;min-height:44px}.college-web .college-roleworkflows-detail .table-scroll{overflow:auto;max-width:100%}.college-web .college-roleworkflows-detail td button{margin:3px}.college-web .college-roleworkflows-detail>button{justify-self:start}.college-web .college-roleworkflows-detail :is(h1,h2,h3){color:var(--c-text)}@media(max-width:600px){.college-web .college-roleworkflows-detail .record-form{grid-template-columns:1fr}}`}</style>
      <h1>{t("My profile")}</h1>
      <p>
        {form.name} · {form.email}
      </p>
      <form className="record-form min-w-0" aria-busy={saving} onSubmit={save}>
        {keys.map(([k, l, type]) => (
          <label key={k}>
            {t(l)}
            <input
              disabled={saving}
              type={type}
              maxLength={
                k === "address"
                  ? 2000
                  : k === "phone"
                    ? 30
                    : k === "blood_group" || k === "date_of_birth"
                      ? 10
                      : 180
              }
              value={form[k] || ""}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          </label>
        ))}
        <button disabled={saving}>{t("Save profile")}</button>
      </form>
      <p role="status">{message}</p>
    </section>
  );
}

function Reports({ user }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [filter, setFilter] = useState({}),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    api
      .get("/api/v1/institution-reports/summary", {
        params: filter,
        signal: controller.signal,
      })
      .then((r) => {
        if (!controller.signal.aborted) setData(r.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            typeof e.response?.data?.detail === "string"
              ? t(e.response.data.detail)
              : t("Unable to generate report"),
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filter]);
  const [exporting, setExporting] = useState(false);
  async function exportReport(format) {
    if (exporting || loading) return;
    setExporting(true);
    setError("");
    try {
      const response = await api.get("/api/v1/institution-reports/export", {
        params: { ...filter, format },
        responseType: "blob",
      });
      await saveDownload(
        response.data,
        `${user.role === "Campus Admin" ? "campus" : "institution"}-report.${format}`,
        {
          expectedToken: response.config.headers?.Authorization?.replace(
            /^Bearer /i,
            "",
          ),
        },
      );
    } catch (e) {
      setError(t(e.message || "Unable to export report"));
    } finally {
      setExporting(false);
    }
  }
  async function download() {
    try {
      const rows = [
        ["Report", "Category", "Count"],
        ...Object.entries(data || {}).flatMap(([report, values]) =>
          Object.entries(values).map(([category, count]) => [
            report,
            category,
            count,
          ]),
        ),
      ];
      const csv = rows
        .map((r) =>
          r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","),
        )
        .join("\n");
      await saveDownload(
        new Blob([csv], { type: "text/csv" }),
        user.role === "Campus Admin"
          ? "campus-report.csv"
          : "institution-report.csv",
      );
    } catch (error) {
      setError(t(error.message || "Unable to export report"));
    }
  }
  const button =
    "inline-flex! w-auto! min-w-0! items-center! justify-center! gap-2! rounded-full! border! border-current/15! px-4! py-2.5! text-sm! font-medium! leading-5! min-h-11! disabled:opacity-50";
  const field =
    "w-full! min-w-0! rounded-lg! border! border-current/15! bg-(--edition-surface)! px-3! py-2! min-h-10!";
  return (
    <section className="grid min-w-0 content-start gap-4 pt-2! pb-4!">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-600">
            <ChartNoAxesCombined size={24} aria-hidden="true" />
          </span>
          <h1 className="m-0! p-0! text-2xl! font-semibold!">
            {t(
              user.role === "Campus Admin"
                ? "Campus reports"
                : "Advanced institutional reports",
            )}
          </h1>
        </div>
        {data && (
          <div className="flex flex-wrap gap-2">
            <button className={button} disabled={exporting} onClick={download}>
              {t("Export CSV")}
            </button>
            <button
              className={button}
              disabled={exporting}
              onClick={() => exportReport("pdf")}
            >
              {t("Export PDF")}
            </button>
            <button
              className={button}
              disabled={exporting}
              onClick={() => exportReport("xlsx")}
            >
              {t("Export Excel")}
            </button>
          </div>
        )}
      </header>
      <div className="grid gap-3 rounded-xl border border-current/10 bg-(--edition-surface) p-4">
        <form
          className="flex! flex-wrap! items-end! gap-3! m-0! p-0!"
          onSubmit={(e) => {
            e.preventDefault();
            if (start && end && start > end) {
              setError(t("Start date must not follow end date"));
              return;
            }
            setFilter({ ...(start && { start }), ...(end && { end }) });
          }}
        >
          <label className="grid! gap-1.5! w-full! sm:w-44! min-w-0! text-sm!">
            {t("From (UTC)")}
            <input
              className={field}
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label className="grid! gap-1.5! w-full! sm:w-44! min-w-0! text-sm!">
            {t("To (UTC)")}
            <input
              className={field}
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              className={
                button + " bg-(--premium-accent)! text-white! hover:opacity-90"
              }
              type="submit"
              disabled={loading || exporting}
            >
              {t("Apply filters")}
            </button>
            <button
              className={button}
              type="button"
              disabled={exporting}
              onClick={() => {
                setStart("");
                setEnd("");
                setFilter({});
              }}
            >
              {t("Reset filters")}
            </button>
          </div>
        </form>
        <p className="m-0! text-xs opacity-70">
          {t(
            "Dates filter workflow creation; user counts reflect current accounts.",
          )}
        </p>
      </div>
      {loading && (
        <p role="status" className="rounded-xl border border-current/10 p-5">
          {t("Loading report…")}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-red-600">
          {error}
        </p>
      )}
      {data && (
        <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Object.entries(data).map(([name, values]) => (
            <article
              key={name}
              className="grid min-w-0 gap-4 rounded-xl border border-current/10 bg-(--edition-surface) p-4"
            >
              <header className="flex items-center justify-between gap-2">
                <h3 className="m-0! text-base! font-semibold! capitalize">
                  {t(name.replaceAll("_", " "))}
                </h3>
                <span className="rounded-lg bg-blue-500/10 px-3 py-1 text-lg font-semibold tabular-nums text-blue-600">
                  {Object.values(values).reduce(
                    (sum, count) => sum + Number(count),
                    0,
                  )}
                </span>
              </header>
              {Object.keys(values).length ? (
                <dl className="m-0! grid min-w-0 divide-y divide-current/10">
                  {Object.entries(values).map(([k, v]) => (
                    <div
                      key={k}
                      className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2"
                    >
                      <dt className="min-w-0 wrap-break-word text-sm">
                        {t(k)}
                      </dt>
                      <dd className="m-0! text-right text-sm font-semibold tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="grid justify-items-center gap-2 rounded-lg border border-dashed border-current/15 px-4 py-4 text-center text-sm opacity-70">
                  <Inbox size={24} aria-hidden="true" />
                  {t("No records available.")}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function RoleWorkflows({ title, user, collegeWeb = false }) {
  if (title === "My Profile") return <Profile />;
  if (title === "Reports") return <Reports user={user} />;
  return (
    <WorkflowContent
      collegeWeb={collegeWeb}
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${title}`}
      title={title}
      user={user}
    />
  );
}
function WorkflowContent({ title, user, collegeWeb = false }) {
  const cfg = CONFIG[title];
  const [rows, setRows] = useState([]),
    [groups, setGroups] = useState([]),
    [recipients, setRecipients] = useState([]),
    [form, setForm] = useState({
      title: "",
      details: "",
      status: "Active",
      group_id: "",
      assigned_to: "",
      subject_user_id: "",
      starts_at: "",
      ends_at: "",
      data: "",
    }),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [operationData, setOperationData] = useState({});
  const [materialFile, setMaterialFile] = useState(null),
    [materialProgress, setMaterialProgress] = useState([]),
    [learningReport, setLearningReport] = useState(null),
    [editingMaterial, setEditingMaterial] = useState(null);
  async function completeMaterial(row) {
    if (busy) return;
    setBusy(true);
    try {
      await api.put(`/api/v1/learning-materials/${row.id}/complete`);
      setMaterialProgress((old) => [...old, row.id]);
      setMessage(t("Learning material completed"));
    } catch (e) {
      setMessage(t(e.response?.data?.detail || "Unable to record completion"));
    } finally {
      setBusy(false);
    }
  }
  async function learningProgress(row) {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await api.get(
        `/api/v1/learning-materials/${row.id}/progress`,
      );
      setLearningReport(data);
    } catch (e) {
      setMessage(
        t(e.response?.data?.detail || "Unable to load learning report"),
      );
    } finally {
      setBusy(false);
    }
  }
  const [report, setReport] = useState(null),
    [submittedExamIds, setSubmittedExamIds] = useState([]),
    [history, setHistory] = useState([]),
    [historyOffset, setHistoryOffset] = useState(0),
    [historyMore, setHistoryMore] = useState(false);
  async function loadHistory(offset = 0) {
    const { data } = await api.get("/api/v1/workflows/EXAM_ATTEMPT", {
      params: { offset, limit: 51 },
    });
    setHistory(data.slice(0, 50));
    setSubmittedExamIds((old) => [
      ...new Set([
        ...old,
        ...data.map((row) => row.data?.exam_id).filter(Boolean),
      ]),
    ]);
    setHistoryOffset(offset);
    setHistoryMore(data.length > 50);
  }
  async function pageHistory(offset) {
    setBusy(true);
    try {
      await loadHistory(offset);
    } catch (e) {
      setMessage(
        t(e.response?.data?.detail || "Unable to load result history"),
      );
    } finally {
      setBusy(false);
    }
  }
  async function loadReport(row, offset = 0) {
    setBusy(true);
    setReport(null);
    try {
      const { data } = await api.get(`/api/v1/online-exams/${row.id}/results`, {
        params: { offset, limit: 50 },
      });
      setReport(data);
    } catch (e) {
      setMessage(t(e.response?.data?.detail || "Unable to load exam report"));
    } finally {
      setBusy(false);
    }
  }
  const [editingExam, setEditingExam] = useState(null);
  const [questions, setQuestions] = useState([
    { prompt: "", choices: ["", ""], correct: 0 },
  ]);
  const changeQuestion = (i, fn) =>
    setQuestions((old) => old.map((q, n) => (n === i ? fn(q) : q)));
  const [attempt, setAttempt] = useState(null),
    [answers, setAnswers] = useState({}),
    [now, setNow] = useState(Date.now()),
    [result, setResult] = useState(null);
  const deadline = examDeadline(attempt?.ends_at);
  const remaining = examRemaining(deadline, now);
  useEffect(() => {
    if (!attempt) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [attempt]);
  const canCreate = cfg?.creators.includes(user.role);
  async function load() {
    const [{ data }] = await Promise.all([
      api.get(`/api/v1/workflows/${cfg.kind}`),
    ]);
    setRows(data);
    if (cfg.kind === "ONLINE_EXAM" && user.role === "Student") {
      await loadHistory();
    }
    if (cfg.kind === "MATERIAL" && user.role === "Student") {
      const { data } = await api.get("/api/v1/workflows/MATERIAL_PROGRESS");
      setMaterialProgress(data.map((row) => row.data.material_id));
    }
    if (cfg.group && canCreate) {
      try {
        setGroups((await api.get("/api/v1/academic/groups")).data);
      } catch (e) {
        setGroups([]);
        throw e;
      }
    }
    if (canCreate && (cfg.recipient || cfg.subject)) {
      try {
        setRecipients((await api.get("/api/v1/workflow-recipients")).data);
      } catch (e) {
        setRecipients([]);
        throw e;
      }
    }
  }
  useEffect(() => {
    if (cfg)
      load().catch((e) =>
        setMessage(t(e.response?.data?.detail || "Unable to load workflow")),
      );
  }, [title, user.role]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      let data = {};
      if (cfg.exam) {
        if (
          questions.some(
            (q) =>
              !q.prompt.trim() ||
              q.choices.some((c) => !c.trim()) ||
              new Set(q.choices.map((c) => c.trim())).size !== q.choices.length,
          )
        )
          throw new Error(t("Enter a question and distinct nonempty choices"));
        data = {
          questions: questions.map((q) => ({
            prompt: q.prompt.trim(),
            choices: q.choices.map((c) => c.trim()),
            correct_answer: q.choices[q.correct].trim(),
          })),
        };
      } else if (OPERATION_FIELDS[cfg.kind]) data = operationData;
      else if (form.data.trim()) data = JSON.parse(form.data);
      const payload = {
        title: form.title,
        details: form.details,
        status: cfg.exam || cfg.kind === "MATERIAL" ? "Draft" : form.status,
        group_id: form.group_id ? Number(form.group_id) : null,
        assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
        subject_user_id: form.subject_user_id
          ? Number(form.subject_user_id)
          : null,
        starts_at: form.starts_at,
        ends_at: form.ends_at,
        data,
      };
      const created = editingMaterial
        ? await api.put(
            `/api/v1/workflows/MATERIAL/${editingMaterial}`,
            payload,
          )
        : editingExam
          ? await api.put(
              `/api/v1/workflows/ONLINE_EXAM/${editingExam}`,
              payload,
            )
          : await api.post(`/api/v1/workflows/${cfg.kind}`, payload);
      if (cfg.kind === "MATERIAL" && materialFile) {
        setEditingMaterial(created.data.id);
        const upload = new FormData();
        upload.append("upload", materialFile);
        await api.post(
          `/api/v1/workflows/MATERIAL/${created.data.id}/attachment`,
          upload,
        );
      }
      setOperationData({});
      setEditingMaterial(null);
      setEditingExam(null);
      setMaterialFile(null);
      setQuestions([{ prompt: "", choices: ["", ""], correct: 0 }]);
      setForm({
        title: "",
        details: "",
        status: "Active",
        group_id: "",
        assigned_to: "",
        subject_user_id: "",
        starts_at: "",
        ends_at: "",
        data: "",
      });
      setMessage(t("{{label}} saved", { label: t(cfg.label) }));
      await load();
    } catch (x) {
      setMessage(
        t(
          x instanceof SyntaxError
            ? "Additional data must be valid JSON"
            : x.response?.data?.detail || x.message || "Request failed",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function completeOperation(row) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await api.put(
        `/api/v1/institution-operations/${cfg.kind}/${row.id}/complete`,
      );
      await load();
      setMessage(t("Operation completed"));
    } catch (e) {
      setMessage(t(e.response?.data?.detail || "Completion failed"));
    } finally {
      setBusy(false);
    }
  }
  async function transition(row, status) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await api.put(`/api/v1/workflows/${cfg.kind}/${row.id}`, { status });
      await load();
    } catch (x) {
      setMessage(t(x.response?.data?.detail || "Update failed"));
    } finally {
      setBusy(false);
    }
  }
  async function remove(row) {
    if (busy || !confirm(t("Delete {{name}}?", { name: row.title }))) return;
    setBusy(true);
    try {
      await api.delete(`/api/v1/workflows/${cfg.kind}/${row.id}`);
      await load();
    } catch (x) {
      setMessage(t(x.response?.data?.detail || "Delete failed"));
    } finally {
      setBusy(false);
    }
  }
  async function submitExam(e) {
    e.preventDefault();
    if (busy || !attempt) return;
    if (deadline !== null && Date.now() >= deadline) {
      setMessage(t("Examination time has expired"));
      return;
    }
    const questions = attempt.data?.questions || [];
    const selected = examAnswers(questions, answers);
    if (!selected) {
      setMessage(t("Answer every question before submitting"));
      return;
    }
    setBusy(true);
    try {
      const response = await api.post("/api/v1/workflows/EXAM_ATTEMPT", {
        title: attempt.title,
        data: { exam_id: attempt.id, answers: selected },
      });
      setResult(response.data);
      setSubmittedExamIds((old) => [...new Set([...old, attempt.id])]);
      await loadHistory(0).catch(() => {});
      setAttempt(null);
      setAnswers({});
      setMessage(t("Online exam submitted"));
    } catch (x) {
      setMessage(t(x.response?.data?.detail || "Unable to submit online exam"));
    } finally {
      setBusy(false);
    }
  }
  async function downloadAttachment(row, a) {
    try {
      const response = await api.get(
        `/api/v1/workflows/MATERIAL/${row.id}/attachment/${a.id}`,
        { responseType: "blob" },
      );
      await saveDownload(response.data, a.filename, {
        expectedToken: response.config?.headers?.Authorization?.replace(
          /^Bearer /,
          "",
        ),
      });
    } catch (x) {
      setMessage(t(x.response?.data?.detail || x.message || "Download failed"));
    }
  }
  const [page, setPage] = useState(0),
    [pageSize, setPageSize] = useState(10);
  const collegePagination = collegeWeb;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize)),
    currentPage = Math.min(page, pageCount - 1);
  const visibleRows = collegePagination
    ? rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
    : rows;
  useEffect(() => {
    setPage(0);
  }, [title, pageSize]);
  if (!cfg) return null;
  return (
    <section
      className={`panel college-workflow ${["ASSET", "VISITOR", "EVENT", "HOSTEL", "HEALTH", "ONLINE_EXAM", "MATERIAL", "GRIEVANCE"].includes(cfg.kind) ? "school-campus-operations" : ""}`}
    >
      <style>{` .college-web .college-workflow{display:grid;gap:16px;padding:clamp(14px,2vw,24px);min-width:0} .college-web .college-workflow h1{font-size:26px;font-weight:700;margin:0} .college-web .college-workflow h2,.college-web .college-workflow h3{margin:0 0 10px;font-size:18px} .college-web .college-workflow>p{margin:0;color:var(--c-muted)} .college-web .college-workflow .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;align-items:end;padding:16px;background:var(--c-bg);border:1px solid var(--c-border);border-radius:12px} .college-web .college-workflow .record-form>section,.college-web .college-workflow .record-form>fieldset,.college-web .college-workflow .record-form>h2,.college-web .college-workflow .record-form>p{grid-column:1/-1;min-width:0} .college-web .college-workflow label{display:flex;flex-direction:column;gap:6px;font-weight:600;min-width:0} .college-web .college-workflow label:has(input[type=radio]),.college-web .college-workflow label:has(input[type=checkbox]){flex-direction:row;align-items:center} .college-web .college-workflow input:not([type=radio]):not([type=checkbox]),.college-web .college-workflow select,.college-web .college-workflow textarea{width:100%;min-width:0;min-height:44px;border-radius:9px} .college-web .college-workflow textarea{min-height:88px;resize:vertical} .college-web .college-workflow button{min-height:44px;border-radius:9px;max-width:100%;white-space:normal} .college-web .college-workflow>button{justify-self:start} .college-web .college-workflow fieldset,.college-web .college-workflow>section{min-width:0;padding:14px;border:1px solid var(--c-border);border-radius:12px} .college-web .college-workflow fieldset{margin:8px 0} .college-web .college-workflow fieldset button,.college-web .college-workflow td button,.college-web .college-workflow>section button{margin:4px} .college-web .college-workflow .table-scroll,.college-web .college-workflow>section{overflow:auto} .college-web .college-workflow .table-scroll{border:1px solid var(--c-border);border-radius:12px} .college-web .college-workflow th,.college-web .college-workflow td{padding:12px;text-align:left;vertical-align:top;overflow-wrap:anywhere} .college-web .college-workflow .table-scroll>p{padding:16px;margin:0;color:var(--c-muted)} .college-web .college-workflow [role=status],.college-web .college-workflow [role=timer]{padding:12px;background:var(--c-soft);color:var(--c-text);border-radius:9px} .college-web .workflow-status{display:inline-block;padding:4px 10px;border-radius:16px;background:var(--c-soft);color:var(--c-text);font-weight:600} .college-web .workflow-status:is([data-status=Approved],[data-status=Published],[data-status=Completed],[data-status=Resolved]){background:#dcfce7;color:#166534} .college-web .workflow-status:is([data-status=Pending],[data-status=Proposed]){background:#fef3c7;color:#92400e} @media(max-width:600px){.college-web .college-workflow h1{font-size:22px}.college-web .college-workflow .record-form{grid-template-columns:minmax(0,1fr);padding:12px}} `}</style>
      <header className="flex items-center gap-3 rounded-xl border border-current/10 bg-current/2.5 p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-600">
          {cfg.kind === "ASSET" ? (
            <Package size={22} aria-hidden="true" />
          ) : cfg.kind === "VISITOR" ? (
            <UsersRound size={22} aria-hidden="true" />
          ) : (
            React.createElement(
              {
                EVENT: CalendarDays,
                HOSTEL: BedDouble,
                HEALTH: HeartPulse,
                ONLINE_EXAM: ClipboardList,
                MATERIAL: BookOpen,
                GRIEVANCE: MessageSquareWarning,
              }[cfg.kind] || LayoutGrid,
              { size: 22, "aria-hidden": true },
            )
          )}
        </span>
        <h1 className="m-0! p-0! text-xl font-semibold">{t(title)}</h1>
      </header>
      <p>
        {t("Dedicated, tenant-scoped {{label}} workflow.", {
          label: t(cfg.label),
        })}
      </p>
      {message && (
        <p role="status">
          {typeof message === "string" ? message : JSON.stringify(message)}
        </p>
      )}
      {title === "Notifications" && user.role !== "Institution Admin" && (
        <button
          onClick={async () => {
            const token = prompt(
              t("Enter the device push token supplied by the mobile app"),
            );
            if (!token) return;
            try {
              await api.post("/api/v1/push-subscriptions", {
                platform: "web",
                device_token: token,
              });
              setMessage(t("Notification device registered"));
            } catch (x) {
              setMessage(t(x.response?.data?.detail || "Registration failed"));
            }
          }}
        >
          {t("Register notification device")}
        </button>
      )}
      {learningReport && (
        <section>
          <h2>
            {learningReport.title} — {t("Learning progress")}
          </h2>
          <p>
            {t("{{done}} / {{total}} completed", {
              done: learningReport.rows.filter((r) => r.completed).length,
              total: learningReport.rows.length,
            })}
          </p>
          <table>
            <thead>
              <tr>
                <th>{t("Student")}</th>
                <th>{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {learningReport.rows.map((r) => (
                <tr key={r.student_id}>
                  <td>{r.student_name}</td>
                  <td>{t(r.completed ? "Completed" : "Not completed")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={() => setLearningReport(null)}>
            {t("Close report")}
          </button>
        </section>
      )}
      {report && (
        <section>
          <h2>
            {report.title} — {t("Performance report")}
          </h2>
          <p>
            {t("Submissions: {{count}} · Average: {{average}}", {
              count: report.attempt_count,
              average:
                report.average_percentage === null
                  ? t("Not available")
                  : report.average_percentage + "%",
            })}
          </p>
          <div className="table-scroll min-w-0 overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>{t("Student")}</th>
                  <th>{t("Score")}</th>
                  <th>{t("Submitted")}</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.student_name || row.student_id}</td>
                    <td>
                      {row.score} / {row.total}
                    </td>
                    <td>{row.submitted_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {t("Showing {{start}}–{{end}} of {{total}}", {
              start: report.rows.length ? report.offset + 1 : 0,
              end: report.offset + report.rows.length,
              total: report.attempt_count,
            })}
          </p>
          <button
            type="button"
            disabled={busy || report.offset === 0}
            onClick={() =>
              loadReport(
                { id: report.exam_id },
                Math.max(0, report.offset - 50),
              )
            }
          >
            {t("Previous")}
          </button>
          <button
            type="button"
            disabled={
              busy || report.offset + report.rows.length >= report.attempt_count
            }
            onClick={() =>
              loadReport({ id: report.exam_id }, report.offset + 50)
            }
          >
            {t("Next")}
          </button>
          <button type="button" onClick={() => setReport(null)}>
            {t("Close report")}
          </button>
        </section>
      )}
      {cfg.kind === "ONLINE_EXAM" && user.role === "Student" && (
        <section>
          <h2>{t("Previous results")}</h2>
          {history.length ? (
            history.map((row) => (
              <p key={row.id}>
                {row.title}: {row.data?.score} / {row.data?.total}
              </p>
            ))
          ) : (
            <p>{t("No submitted examinations.")}</p>
          )}
          <button
            type="button"
            disabled={busy || historyOffset === 0}
            onClick={() => pageHistory(Math.max(0, historyOffset - 50))}
          >
            {t("Previous results")}
          </button>
          <button
            type="button"
            disabled={busy || !historyMore}
            onClick={() => pageHistory(historyOffset + 50)}
          >
            {t("Next results")}
          </button>
        </section>
      )}
      {result && (
        <section>
          <h2>{t("Examination result")}</h2>
          <p>
            {result.title}: {result.data?.score} / {result.data?.total}
          </p>
        </section>
      )}
      {attempt && (
        <form className="record-form min-w-0" onSubmit={submitExam}>
          <h2>{attempt.title}</h2>
          {remaining !== null && (
            <p role="timer">
              {t("Time remaining")}: {Math.floor(remaining / 60)}:
              {String(remaining % 60).padStart(2, "0")}
            </p>
          )}
          {(attempt.data?.questions || []).map((q, i) => (
            <fieldset key={i} disabled={busy || remaining === 0}>
              <legend>
                {i + 1}. {q.prompt}
              </legend>
              {q.choices.map((choice, j) => (
                <label key={j}>
                  <input
                    type="radio"
                    name={`exam-${i}`}
                    required
                    checked={answers[i] === choice}
                    onChange={() =>
                      setAnswers((old) => ({ ...old, [i]: choice }))
                    }
                  />
                  {String(choice)}
                </label>
              ))}
            </fieldset>
          ))}
          <button
            disabled={
              busy || remaining === 0 || !attempt.data?.questions?.length
            }
          >
            {t("Submit exam")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setAttempt(null);
              setAnswers({});
            }}
          >
            {t("Cancel")}
          </button>
        </form>
      )}
      {canCreate && (
        <form className="record-form min-w-0" onSubmit={submit}>
          <label>
            {t("Title")}
            <input
              required
              maxLength="180"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
            />
          </label>
          <label>
            {t("Details")}
            <textarea
              maxLength="20000"
              value={form.details}
              onChange={(e) => set("details", e.target.value)}
            />
          </label>
          {cfg.group && (
            <label>
              {t("Academic group")}
              <select
                required
                value={form.group_id}
                onChange={(e) => set("group_id", e.target.value)}
              >
                <option value="">{t("Select group")}</option>
                {groups.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {cfg.recipient && (
            <label>
              {t("Recipient")}
              <select
                required
                value={form.assigned_to}
                onChange={(e) => set("assigned_to", e.target.value)}
              >
                <option value="">{t("Select recipient")}</option>
                {recipients.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.role}
                  </option>
                ))}
              </select>
            </label>
          )}
          {cfg.subject && (
            <label>
              {t("Student / subject account")}
              <select
                required
                value={form.subject_user_id}
                onChange={(e) => set("subject_user_id", e.target.value)}
              >
                <option value="">{t("Select account")}</option>
                {recipients
                  .filter((x) => x.role === "Student")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label>
            {t("Starts")}
            <input
              type="datetime-local"
              value={form.starts_at}
              onChange={(e) => set("starts_at", e.target.value)}
            />
          </label>
          <label>
            {t("Ends")}
            <input
              type="datetime-local"
              value={form.ends_at}
              onChange={(e) => set("ends_at", e.target.value)}
            />
          </label>
          {cfg.exam && (
            <section className="exam-question-editor">
              <h3>{t("Exam questions")}</h3>
              {questions.map((q, i) => (
                <fieldset
                  className="exam-question-card"
                  key={i}
                  disabled={busy}
                >
                  <legend>{t("Question {{number}}", { number: i + 1 })}</legend>
                  <label>
                    {t("Question")}
                    <input
                      required
                      value={q.prompt}
                      onChange={(e) =>
                        changeQuestion(i, (q) => ({
                          ...q,
                          prompt: e.target.value,
                        }))
                      }
                    />
                  </label>
                  {q.choices.map((c, j) => (
                    <div className="exam-option-row" key={j}>
                      <label>
                        {t("Option {{number}}", { number: j + 1 })}
                        <input
                          required
                          value={c}
                          onChange={(e) =>
                            changeQuestion(i, (q) => ({
                              ...q,
                              choices: q.choices.map((v, n) =>
                                n === j ? e.target.value : v,
                              ),
                            }))
                          }
                        />
                      </label>
                      <label className="exam-correct-answer">
                        <input
                          type="radio"
                          name={`correct-${i}`}
                          checked={q.correct === j}
                          onChange={() =>
                            changeQuestion(i, (q) => ({ ...q, correct: j }))
                          }
                        />
                        {t("Correct answer")}
                      </label>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      changeQuestion(i, (q) => ({
                        ...q,
                        choices: [...q.choices, ""],
                      }))
                    }
                  >
                    {t("Add option")}
                  </button>
                  <button
                    type="button"
                    disabled={q.choices.length <= 2}
                    onClick={() =>
                      changeQuestion(i, (q) => ({
                        ...q,
                        choices: q.choices.slice(0, -1),
                        correct: Math.min(q.correct, q.choices.length - 2),
                      }))
                    }
                  >
                    {t("Remove last option")}
                  </button>
                  <button
                    type="button"
                    disabled={questions.length === 1}
                    onClick={() =>
                      setQuestions((old) => old.filter((_, n) => n !== i))
                    }
                  >
                    {t("Remove question")}
                  </button>
                </fieldset>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setQuestions((old) => [
                    ...old,
                    { prompt: "", choices: ["", ""], correct: 0 },
                  ])
                }
              >
                {t("Add question")}
              </button>
            </section>
          )}
          {OPERATION_FIELDS[cfg.kind]?.map(
            ([key, label, type = "text", required = true]) => (
              <label key={key}>
                {t(label)}
                <input
                  type={type}
                  required={required}
                  min={type === "number" ? 1 : undefined}
                  value={operationData[key] ?? ""}
                  onChange={(e) =>
                    setOperationData((old) => ({
                      ...old,
                      [key]:
                        type === "number"
                          ? Number(e.target.value)
                          : e.target.value,
                    }))
                  }
                />
              </label>
            ),
          )}
          {cfg.data && !OPERATION_FIELDS[cfg.kind] && (
            <label>
              {t("Structured details JSON")}
              <textarea
                value={form.data}
                onChange={(e) => set("data", e.target.value)}
              />
            </label>
          )}
          {cfg.kind === "MATERIAL" && (
            <label>
              {t("Material file (PDF, MP4, MP3, PNG, JPEG or text; max 10 MB)")}
              <input
                type="file"
                accept=".pdf,.mp4,.mp3,.png,.jpg,.jpeg,.txt"
                onChange={(e) => setMaterialFile(e.target.files?.[0] || null)}
              />
            </label>
          )}
          <button disabled={busy}>
            {editingMaterial
              ? t("Save material")
              : editingExam
                ? t("Save examination")
                : t("Create {{label}}", { label: t(cfg.label) })}
          </button>
          {(editingExam || editingMaterial) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditingMaterial(null);
                setEditingExam(null);
                setMaterialFile(null);
                setQuestions([{ prompt: "", choices: ["", ""], correct: 0 }]);
                setForm({
                  title: "",
                  details: "",
                  status: "Active",
                  group_id: "",
                  assigned_to: "",
                  subject_user_id: "",
                  starts_at: "",
                  ends_at: "",
                  data: "",
                });
              }}
            >
              {t("Cancel editing")}
            </button>
          )}
        </form>
      )}
      <div className="table-scroll min-w-0 overflow-x-auto">
        <table className="campus-record-table">
          <thead>
            <tr>
              <th>{t("Title")}</th>
              <th>{t("Details")}</th>
              <th>{t("Status")}</th>
              <th>{t("Schedule")}</th>
              <th>{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.id}>
                <td>{row.title}</td>
                <td>
                  {row.details}
                  {OPERATION_FIELDS[cfg.kind]?.map(
                    ([key, label]) =>
                      row.data?.[key] != null && (
                        <div key={key}>
                          {t(label)}: {String(row.data[key])}
                        </div>
                      ),
                  )}
                  {row.data?.score !== undefined && (
                    <div>
                      {t("Score {{score}}/{{total}}", {
                        score: row.data.score,
                        total: row.data.total,
                      })}
                    </div>
                  )}
                  {row.data?.attachments?.map((a) => (
                    <div key={a.id}>
                      <button
                        type="button"
                        onClick={() => downloadAttachment(row, a)}
                      >
                        {a.filename}
                      </button>
                    </div>
                  ))}
                </td>
                <td>
                  <span className="workflow-status" data-status={row.status}>
                    {t(row.status)}
                  </span>
                  {row.data?.check_out && (
                    <div>
                      {t("Checkout")}:{" "}
                      {new Date(row.data.check_out).toLocaleString()}
                    </div>
                  )}
                  {row.data?.follow_up_completed_at && (
                    <div>
                      {t("Follow-up completed")}:{" "}
                      {new Date(
                        row.data.follow_up_completed_at,
                      ).toLocaleString()}
                    </div>
                  )}
                </td>
                <td>
                  {row.starts_at}
                  {row.ends_at && ` – ${row.ends_at}`}
                </td>
                <td>
                  {["VISITOR", "HEALTH"].includes(cfg.kind) &&
                    (user.role === "Institution Admin" ||
                      (user.role === "Campus Admin" &&
                        ["VISITOR", "HEALTH"].includes(cfg.kind))) &&
                    ["Active", "Approved", "Pending"].includes(row.status) && (
                      <button
                        disabled={busy}
                        onClick={() => completeOperation(row)}
                      >
                        {t(
                          cfg.kind === "VISITOR"
                            ? "Check out visitor"
                            : "Complete follow-up",
                        )}
                      </button>
                    )}
                  {cfg.kind === "MATERIAL" && user.role === "Student" && (
                    <button
                      disabled={busy || materialProgress.includes(row.id)}
                      onClick={() => completeMaterial(row)}
                    >
                      {t(
                        materialProgress.includes(row.id)
                          ? "Completed"
                          : "Mark completed",
                      )}
                    </button>
                  )}
                  {cfg.kind === "MATERIAL" &&
                    (["Institution Admin", "Campus Admin"].includes(
                      user.role,
                    ) ||
                      (user.role === "Teacher" &&
                        row.created_by === user.id)) && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => learningProgress(row)}
                        >
                          {t("Learning progress")}
                        </button>
                        {row.status === "Draft" && (
                          <>
                            <button
                              disabled={busy}
                              onClick={() => {
                                setEditingMaterial(row.id);
                                setForm({
                                  title: row.title,
                                  details: row.details,
                                  status: "Draft",
                                  group_id: String(row.group_id || ""),
                                  assigned_to: "",
                                  subject_user_id: "",
                                  starts_at: row.starts_at || "",
                                  ends_at: row.ends_at || "",
                                  data: JSON.stringify(row.data || {}),
                                });
                              }}
                            >
                              {t("Edit material")}
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => transition(row, "Published")}
                            >
                              {t("Publish material")}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  {cfg.kind === "ONLINE_EXAM" &&
                    row.status === "Draft" &&
                    (["Institution Admin", "Campus Admin"].includes(
                      user.role,
                    ) ||
                      (user.role === "Teacher" &&
                        row.created_by === user.id)) && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          setEditingExam(row.id);
                          setForm({
                            title: row.title,
                            details: row.details,
                            status: "Draft",
                            group_id: String(row.group_id || ""),
                            assigned_to: "",
                            subject_user_id: "",
                            starts_at: row.starts_at || "",
                            ends_at: row.ends_at || "",
                            data: "",
                          });
                          setQuestions(
                            row.data.questions.map((q) => ({
                              prompt: q.prompt,
                              choices: q.choices,
                              correct: Math.max(
                                0,
                                q.choices.indexOf(q.correct_answer),
                              ),
                            })),
                          );
                        }}
                      >
                        {t("Edit draft")}
                      </button>
                    )}
                  {cfg.kind === "ONLINE_EXAM" &&
                    (["Institution Admin", "Campus Admin"].includes(
                      user.role,
                    ) ||
                      (user.role === "Teacher" &&
                        row.created_by === user.id)) && (
                      <button disabled={busy} onClick={() => loadReport(row)}>
                        {t("Performance report")}
                      </button>
                    )}
                  {(user.role === "Institution Admin" ||
                    (user.role === "Campus Admin" &&
                      [
                        "ASSET",
                        "VISITOR",
                        "EVENT",
                        "GRIEVANCE",
                        "HOSTEL",
                        "HEALTH",
                        "ONLINE_EXAM",
                      ].includes(cfg.kind)) ||
                    (cfg.kind === "ONLINE_EXAM" &&
                      user.role === "Teacher" &&
                      row.created_by === user.id)) &&
                    cfg.kind !== "MATERIAL" &&
                    ["Pending", "Proposed", "Active", "Draft"].includes(
                      row.status,
                    ) && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() =>
                            transition(
                              row,
                              cfg.kind === "GRIEVANCE"
                                ? "Resolved"
                                : cfg.kind === "ONLINE_EXAM"
                                  ? "Published"
                                  : "Approved",
                            )
                          }
                        >
                          {t(
                            cfg.kind === "GRIEVANCE"
                              ? "Resolve"
                              : cfg.kind === "ONLINE_EXAM"
                                ? "Publish"
                                : "Approve",
                          )}
                        </button>{" "}
                      </>
                    )}
                  {user.role === "Student" &&
                    cfg.kind === "ONLINE_EXAM" &&
                    row.status === "Published" &&
                    !submittedExamIds.includes(row.id) &&
                    examRemaining(examDeadline(row.ends_at), Date.now()) !==
                      0 && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          setAttempt(row);
                          setAnswers({});
                          setMessage("");
                        }}
                      >
                        {t("Take exam")}
                      </button>
                    )}
                  {(row.created_by === user.id ||
                    user.role === "Institution Admin") &&
                    ["Draft", "Pending", "Proposed"].includes(row.status) && (
                      <button disabled={busy} onClick={() => remove(row)}>
                        {t("Delete")}
                      </button>
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {collegePagination && rows.length > 0 && (
          <div
            className="college-table-pagination"
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              padding: "10px 12px",
            }}
          >
            <span>
              {currentPage * pageSize + 1}–
              {Math.min((currentPage + 1) * pageSize, rows.length)} /{" "}
              {rows.length}
            </span>
            <label
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
            >
              {t("Rows per page")}
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
              >
                {[10, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={currentPage === 0}
              onClick={() => setPage(currentPage - 1)}
            >
              {t("Previous")}
            </button>
            <span aria-live="polite">
              {currentPage + 1} / {pageCount}
            </span>
            <button
              type="button"
              disabled={currentPage + 1 >= pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              {t("Next")}
            </button>
          </div>
        )}
        {!rows.length && (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <Inbox size={28} aria-hidden="true" />
            <p>{t("No {{label}} records yet.", { label: t(cfg.label) })}</p>
          </div>
        )}
      </div>
    </section>
  );
}
