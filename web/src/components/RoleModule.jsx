import { LoadingSpinner } from "./LoadingSpinner.jsx";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { saveDownload } from "../downloads.js";
import { t } from "../i18n.js";
import { resolveInstitutionType } from "../institutionUI.js";
import {
  Search,
  Database,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
} from "lucide-react";

const recordActionClass = "primary w-auto! min-h-11! px-5!";

const DEMO = {
  Attendance: [
    ["23 Sep 2026", "Present", "Daily", "Present"],
    ["22 Sep 2026", "Present", "Daily", "Present"],
    ["21 Sep 2026", "Absent", "Daily", "Absent"],
  ],
  Homework: [
    ["Algebra Exercise – Chapter 4", "MAT-104", "Mathematics", "Pending"],
    ["Chapter 6 Worksheet", "SCI-206", "Science", "Submitted"],
  ],
  Results: [
    ["Mathematics", "92/100", "Semester I", "A+"],
    ["Science", "88/100", "Semester I", "A"],
  ],
  Fees: [
    ["Term I Fee", "₹25,000", "Tuition", "Paid"],
    ["Transport Fee", "₹6,000", "Transport", "Paid"],
  ],
  Transport: [["Route A1", "GAINT BUS 12", "Pickup 08:00", "Active"]],
  "My Children": [["Demo Student", "STU-1001", "Class 10-A", "Active"]],
  "My Classes": [
    ["Class 10-A Mathematics", "10A-MAT", "Period 2", "Today"],
    ["Class 9-B Mathematics", "9B-MAT", "Period 5", "Today"],
  ],
  "My Students": [
    ["Aarav Sharma", "STU-1001", "10-A", "Active"],
    ["Diya Reddy", "STU-1002", "10-A", "Active"],
  ],
  Payments: [["PAY-2026-901", "₹12,500", "UPI", "Success"]],
  Receipts: [["RCPT-2026-901", "₹12,500", "Tuition", "Issued"]],
  Refunds: [["RF-2026-04", "₹2,000", "Duplicate Payment", "Pending"]],
  Staff: [
    ["Ananya Rao", "EMP-101", "Teacher", "Active"],
    ["Rahul Verma", "EMP-102", "Administration", "Active"],
  ],
  Visitors: [["Ramesh Kumar", "VIS-902", "Parent Meeting", "Checked In"]],
  Inventory: [["Projectors", "INV-PRJ", "AV Equipment", "42 Available"]],
  Assets: [["Computer Lab", "AST-LAB-01", "IT", "Operational"]],
  Compliance: [["Fee Reconciliation Review", "CMP-09", "Finance", "In Review"]],
  "Exception Reports": [["Unusual Fee Adjustment", "EX-14", "Finance", "Open"]],
  Evidence: [["September Audit Evidence", "EVD-SEP", "Audit", "Available"]],
};

function demoRows(title) {
  return (DEMO[title] || []).map((item, index) => ({
    id: `demo-${index}`,
    name: item[0],
    code: item[1],
    category: item[2],
    status: item[3],
    notes: "",
    isDemo: true,
  }));
}

function csvEscape(value) {
  const raw = String(value ?? "");
  const text = /^[\s]*[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  return `"${text.replaceAll('"', '""')}"`;
}

export default function RoleModule({
  title,
  user,
  collegeWeb,
  universityWeb = false,
}) {
  const school =
    String(resolveInstitutionType(user)).toLowerCase() === "school" &&
    !globalThis.Capacitor?.isNativePlatform?.();
  const college =
    school ||
    universityWeb ||
    (collegeWeb ??
      (resolveInstitutionType(user) === "COLLEGE" &&
        !globalThis.Capacitor?.isNativePlatform?.()));
  const separateSearch = school || universityWeb;
  const [access, setAccess] = useState(null);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({
    name: "",
    code: "",
    category: "General",
    status: "Active",
    notes: "",
  });
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const deleteDialog = useRef(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  useEffect(() => {
    if (deleteTarget && deleteDialog.current && !deleteDialog.current.open) {
      deleteDialog.current.showModal();
      deleteDialog.current.querySelector("button")?.focus();
    }
  }, [deleteTarget]);

  const permissions = useMemo(
    () => new Set(access?.permissions || []),
    [access],
  );

  const canCreate = permissions.has("create");
  const canUpdate = permissions.has("update");
  const canDelete = permissions.has("delete");
  const canExport = permissions.has("export");
  const canPay = permissions.has("pay");
  const canMessage = permissions.has("message");
  const canApprove = permissions.has("approve");
  const canCreateGrievance = permissions.has("create_grievance");
  const canRequestLeave = permissions.has("request_leave");
  const canManageUsers = permissions.has("manage_users");

  const resetForm = () => {
    setForm({
      name: "",
      code: "",
      category: "General",
      status: "Active",
      notes: "",
    });
    setEditingId(null);
  };

  async function fetchRows(accessData, isCurrent = () => true) {
    const perms = new Set(accessData?.permissions || []);
    const mutatingPage =
      perms.has("create") || perms.has("update") || perms.has("delete");

    if (!college && !mutatingPage && DEMO[title]) {
      if (isCurrent()) setRows(demoRows(title));
      return;
    }

    const response = await api.get("/api/v1/records", {
      params: { module: title, q: query, offset: page * 50, limit: 50 },
    });
    if (isCurrent()) setRows(response.data);
  }

  async function initialize(isCurrent = () => true) {
    try {
      setLoading(true);
      setError("");
      setSuccess("");
      setAccess(null);
      setRows([]);
      resetForm();

      const accessResponse = await api.get(
        `/api/v1/module-access/${encodeURIComponent(title)}`,
      );
      if (!isCurrent()) return;
      setAccess(accessResponse.data);
      if (!separateSearch) await fetchRows(accessResponse.data, isCurrent);
    } catch (err) {
      if (!isCurrent()) return;
      setError(
        err?.response?.data?.detail ||
          err.message ||
          t("Unable to load module."),
      );
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }

  useEffect(() => {
    let current = true;
    initialize(() => current);
    return () => {
      current = false;
    };
  }, [
    title,
    user.role,
    separateSearch,
    separateSearch ? 0 : page,
    separateSearch ? "" : query,
  ]);
  useEffect(() => {
    if (!separateSearch || !access) return;
    let current = true;
    setLoading(true);
    fetchRows(access, () => current)
      .catch((err) => {
        if (current)
          setError(
            err?.response?.data?.detail ||
              err.message ||
              t("Unable to load module."),
          );
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [separateSearch, access, title, page, query]);

  function setField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccess("");
  }

  async function handleSave() {
    if (saving || loading) return;
    const name = form.name.trim();

    if (!name) {
      setError(t("Please enter a record name first."));
      setSuccess("");
      return;
    }

    const payload = {
      module: title,
      name,
      code: form.code.trim(),
      category: form.category.trim() || "General",
      status: form.status.trim() || "Active",
      notes: form.notes.trim(),
    };

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (editingId !== null) {
        if (!canUpdate) {
          throw new Error(
            t("You do not have permission to update this record."),
          );
        }
        await api.put(`/api/v1/records/${editingId}`, payload);
        setSuccess(t("Record updated successfully."));
      } else {
        if (!canCreate) {
          throw new Error(
            t("You do not have permission to create records in this module."),
          );
        }
        await api.post("/api/v1/records", payload);
        setSuccess(t("Record added successfully."));
      }

      resetForm();
      const response = await api.get("/api/v1/records", {
        params: { module: title, q: query, offset: page * 50, limit: 50 },
      });
      setRows(response.data);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err.message ||
          t("Unable to save record."),
      );
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(record) {
    if (!canUpdate || record.isDemo) {
      setError(
        record.isDemo
          ? t("Demo rows are read-only.")
          : t("You do not have permission to update this record."),
      );
      return;
    }

    setEditingId(record.id);
    setForm({
      name: record.name || "",
      code: record.code || "",
      category: record.category || "General",
      status: record.status || "Active",
      notes: record.notes || "",
    });
    setError("");
    setSuccess(t("Editing {{name}}.", { name: record.name }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(record, confirmed = false) {
    if (!canDelete || record.isDemo) {
      setError(
        record.isDemo
          ? t("Demo rows cannot be deleted.")
          : t("You do not have permission to delete this record."),
      );
      return;
    }

    if (!confirmed) {
      if (college && typeof deleteDialog.current?.showModal === "function") {
        setDeleteTarget(record);
        return;
      }
      if (!window.confirm(t('Delete "{{name}}"?', { name: record.name })))
        return;
    }

    try {
      setError("");
      setSuccess("");
      await api.delete(`/api/v1/records/${record.id}`);
      setRows((current) => current.filter((item) => item.id !== record.id));
      setSuccess(t("Record deleted successfully."));
      if (editingId === record.id) resetForm();
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err.message ||
          t("Unable to delete record."),
      );
    }
  }

  async function handleExport() {
    if (!canExport) return;

    const headers = [
      "Name / Item",
      "Code / Value",
      "Category",
      "Status",
      "Notes",
    ];
    const body = rows.map((row) => [
      row.name,
      row.code,
      row.category,
      row.status,
      row.notes || "",
    ]);
    const csv = [headers, ...body]
      .map((line) => line.map(csvEscape).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    try {
      await saveDownload(
        blob,
        `${title.replaceAll(/[^a-zA-Z0-9]+/g, "_")}.csv`,
      );
      setSuccess(t("Current page CSV export generated."));
    } catch (error) {
      setError(error.message || t("Unable to export CSV."));
    }
  }

  async function runModuleAction(action, label) {
    try {
      setError("");
      setSuccess("");

      let details = `${label} requested from ${title}.`;
      if (["message", "create_grievance", "request_leave"].includes(action)) {
        const entered = window.prompt(`${t(label)}: ${t("Enter details")}`);
        if (entered === null) return;
        if (!entered.trim()) {
          setError(t("Please enter details."));
          return;
        }
        details = entered.trim();
      }

      const { data } = await api.post(`/api/v1/module-actions/${action}`, {
        page: title,
        details,
      });
      setSuccess(
        data.message || t("{{action}} completed.", { action: t(label) }),
      );
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err.message ||
          t("{{action}} failed.", { action: t(label) }),
      );
    }
  }

  if (!access && error)
    return (
      <div className="error" role="alert">
        {error}
      </div>
    );
  if (!access)
    return (
      <div
        role="status"
        className="flex min-h-32 items-center justify-center gap-3 rounded-xl border border-current/10 p-4 text-sm"
      >
        <LoadingSpinner />
        {t("Loading module...")}
      </div>
    );

  return (
    <div className={college ? "college-records" : undefined}>
      {college && (
        <dialog
          ref={deleteDialog}
          className="college-delete-dialog"
          aria-labelledby="college-delete-title"
          onClose={() => setDeleteTarget(null)}
        >
          <style>
            {`.college-web .college-delete-dialog{box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;border:1px solid var(--c-border);border-radius:16px;padding:24px;background:var(--c-surface);color:var(--c-text);box-shadow:0 16px 48px #0003}.college-web .college-delete-dialog::backdrop{background:#0f172a88}.college-web .college-delete-dialog h2{font-size:18px;margin:0 0 20px;overflow-wrap:anywhere;color:var(--c-text)}.college-web .college-delete-dialog-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px}.college-web .college-delete-dialog-actions button{min-height:44px;padding:8px 16px;border-radius:9px}.college-web .college-delete-dialog-actions .danger{background:#b91c1c;color:white;border:1px solid #b91c1c}`
              .replaceAll(
                ".college-web",
                school
                  ? ".school-web"
                  : universityWeb
                    ? ".university-web"
                    : ".college-web",
              )
              .replaceAll(
                "var(--c-",
                school ? "var(--s-" : universityWeb ? "var(--u-" : "var(--c-",
              )}
          </style>
          <h2 id="college-delete-title">
            {t('Delete "{{name}}"?', { name: deleteTarget?.name || "" })}
          </h2>
          <div className="college-delete-dialog-actions">
            <button type="button" onClick={() => deleteDialog.current.close()}>
              {t("Cancel")}
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                const target = deleteTarget;
                deleteDialog.current.close();
                setDeleteTarget(null);
                if (target) handleDelete(target, true);
              }}
            >
              {t("Delete")}
            </button>
          </div>
        </dialog>
      )}
      {college && (
        <style>
          {`
        .college-web .college-records{display:grid;gap:18px}
        ${school ? `.school-web .college-records .record-form{grid-template-columns:1fr}.school-web .college-records .record-search input{background:transparent;border:0;box-shadow:none}.school-web .college-records .record-search:focus-within{outline:2px solid var(--s-accent)}.school-web .college-records .record-search svg{flex-shrink:0}` : ""}
        .college-web .college-records .page-title{margin:0;align-items:flex-start}
        .college-web .college-records .panel{padding:0;overflow:hidden}
        .college-web .college-records .record-form{display:grid;gap:14px;padding:20px;background:var(--c-bg);border-bottom:1px solid var(--c-border);margin:0}
        .college-web .college-records .inline-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:12px;margin:0}
        .college-web .college-records .inline-form input,.college-web .college-records .inline-form select{width:100%;min-width:0;min-height:44px}
        .college-web .college-records .record-form textarea{width:100%;resize:vertical}
        .college-web .college-records .record-form-heading{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:700;margin:0}
        .college-web .college-records .record-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;flex-wrap:wrap}
        .college-web .college-records .record-toolbar h2{font-size:18px;font-weight:700;margin:0}
        .college-web .college-records .record-toolbar small{color:var(--c-muted)}
        .college-web .college-records .record-search{display:flex;align-items:center;gap:8px;border:1px solid var(--c-border);border-radius:10px;padding:0 12px;flex:0 1 320px;min-width:0;color:var(--c-muted)}
        .college-web .college-records .record-search input{width:100%;min-width:0;border:0;background:transparent;min-height:44px}
        .college-web .college-records th,.college-web .college-records td{padding:14px 18px;font-size:14px}
        .college-web .college-records tbody tr:hover{background:var(--c-bg)}
        .college-web .college-records td:first-child{font-weight:600}
        .college-web .college-records .record-status{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:4px 10px;background:var(--c-soft);color:var(--c-text);font-size:12px;font-weight:650}
        .college-web .college-records .record-status:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--c-accent)}
        .college-web .college-records .record-status[data-tone=good]:before{background:#16a34a}
        .college-web .college-records .record-status[data-tone=warn]:before{background:#d97706}
        .college-web .college-records .record-status[data-tone=bad]:before{background:#dc2626}
        .college-web .college-records .record-pagination{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 20px;border-top:1px solid var(--c-border);flex-wrap:wrap}
        .college-web .college-records .record-pagination button{display:inline-flex;align-items:center;gap:6px;min-height:44px}
        .college-web .college-records .record-empty{display:grid;justify-items:center;gap:8px;padding:32px 12px;color:var(--c-muted)}
        .college-web .college-records .readonly-note,.college-web .college-records .error,.college-web .college-records .success-message{margin:12px 20px}
        .college-web .college-records .readonly-note{background:var(--c-soft);color:var(--c-text);border-color:var(--c-border)}
        @media(max-width:600px){.college-web .college-records .record-toolbar,.college-web .college-records .record-form{padding:14px}.college-web .college-records .record-search{flex-basis:100%}.college-web .college-records .table-scroll{overflow-x:auto}.college-web .college-records table{min-width:540px}.college-web .college-records .record-pagination{padding:10px 14px}}
      `
            .replaceAll(
              ".college-web",
              school
                ? ".school-web"
                : universityWeb
                  ? ".university-web"
                  : ".college-web",
            )
            .replaceAll(
              "var(--c-",
              school ? "var(--s-" : universityWeb ? "var(--u-" : "var(--c-",
            )}
        </style>
      )}
      <div className="page-title">
        <div>
          <h1>{t(title)}</h1>
          <p>
            {access.read_only
              ? t("Read-only records for {{role}}", { role: t(user.role) })
              : t("{{role}} workspace", { role: t(user.role) })}
          </p>
        </div>

        <div className="page-actions flex flex-wrap gap-2">
          {canExport && (
            <button type="button" className="secondary" onClick={handleExport}>
              {t("Export")}
            </button>
          )}
          {canPay && (
            <button
              type="button"
              className={recordActionClass}
              onClick={() => runModuleAction("pay", "Payment")}
            >
              {t("Pay / Payment Details")}
            </button>
          )}
          {canMessage && (
            <button
              type="button"
              className={recordActionClass}
              onClick={() => runModuleAction("message", "New Message")}
            >
              {t("New Message")}
            </button>
          )}
          {canApprove && (
            <button
              type="button"
              className={recordActionClass}
              onClick={() => runModuleAction("approve", "Approval")}
            >
              {t("Approvals")}
            </button>
          )}
          {canCreateGrievance && (
            <button
              type="button"
              className={recordActionClass}
              onClick={() =>
                runModuleAction("create_grievance", "Raise Grievance")
              }
            >
              {t("Raise Grievance")}
            </button>
          )}
          {canRequestLeave && (
            <button
              type="button"
              className={recordActionClass}
              onClick={() => runModuleAction("request_leave", "Request Leave")}
            >
              {t("Request Leave")}
            </button>
          )}
          {canManageUsers && (
            <button
              type="button"
              className={recordActionClass}
              onClick={() => runModuleAction("manage_users", "User Management")}
            >
              {t("Manage Users")}
            </button>
          )}
        </div>
      </div>

      <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        {canCreate || (canUpdate && editingId !== null) ? (
          <div className="record-form grid! grid-cols-1! md:grid-cols-2! gap-4! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>button]:w-auto! [&>button]:col-span-full! [&>button]:justify-self-end!">
            {college && (
              <h2 className="record-form-heading col-span-full!">
                {editingId !== null ? <Pencil size={18} /> : <Plus size={18} />}{" "}
                {t(editingId !== null ? "Edit record" : "Add record")}
              </h2>
            )}
            <div className="inline-form">
              <input
                type="text"
                value={form.name}
                placeholder={t("Enter a record name")}
                aria-label={t("Record name")}
                onChange={(e) => setField("name", e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSave();
                  }
                }}
              />
              <input
                type="text"
                value={form.code}
                placeholder={t("Code / Value")}
                aria-label={t("Code or value")}
                onChange={(e) => setField("code", e.target.value)}
              />
              <input
                type="text"
                value={form.category}
                placeholder={t("Category")}
                aria-label={t("Category")}
                onChange={(e) => setField("category", e.target.value)}
              />
              <select
                aria-label={t("Status")}
                value={form.status}
                onChange={(e) => setField("status", e.target.value)}
              >
                <option>{t("Active")}</option>
                <option>{t("Pending")}</option>
                <option>{t("Approved")}</option>
                <option>{t("Completed")}</option>
                <option>{t("Inactive")}</option>
              </select>
              <button
                type="button"
                className={recordActionClass}
                onClick={handleSave}
                disabled={saving || loading}
              >
                {saving
                  ? t("Saving...")
                  : editingId !== null
                    ? t("Update")
                    : t("Add")}
              </button>
              {editingId !== null && (
                <button type="button" className="secondary" onClick={resetForm}>
                  {t("Cancel")}
                </button>
              )}
            </div>
            <textarea
              value={form.notes}
              placeholder={t("Notes (optional)")}
              aria-label={t("Notes")}
              onChange={(e) => setField("notes", e.target.value)}
              rows={3}
            />
          </div>
        ) : (
          <div className="readonly-note">
            {t(
              "No record create/edit controls are available for {{role}} on this page.",
              { role: t(user.role) },
            )}
          </div>
        )}

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {success && <div className="success-message">{success}</div>}

        {college ? (
          <div className="record-toolbar flex! flex-wrap! items-center! gap-3!">
            <div>
              <h2>{t("Records")}</h2>
              <small>
                {rows.length} {t("records on this page")}
              </small>
            </div>
            <label className="record-search">
              <Search size={18} aria-hidden="true" />
              <input
                placeholder={t("Search records")}
                aria-label={t("Search records")}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </label>
          </div>
        ) : (
          <label className="grid w-full max-w-md gap-2">
            {t("Search records")}
            <span className="relative block">
              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-60"
                aria-hidden="true"
              />
              <input
                className="w-full! pl-10!"
                aria-label={t("Search records")}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </span>
          </label>
        )}
        {!college && (page > 0 || rows.length >= 50) && (
          <div className="page-actions flex flex-wrap justify-end gap-2">
            <button
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              {t("Previous")}
            </button>
            <span>{t("Page {{number}}", { number: page + 1 })}</span>
            <button
              disabled={rows.length < 50 || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("Next")}
            </button>
          </div>
        )}
        {loading ? (
          <div
            role="status"
            className="readonly-note flex min-h-24 items-center justify-center gap-3"
          >
            <LoadingSpinner />
            {t("Loading records...")}
          </div>
        ) : (
          <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>{t("Name / Item")}</th>
                  <th>{t("Code / Value")}</th>
                  <th>{t("Category")}</th>
                  <th>{t("Status")}</th>
                  {(canUpdate || canDelete) && <th>{t("Actions")}</th>}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canUpdate || canDelete ? 5 : 4}
                      className="empty-cell"
                    >
                      <div className="record-empty flex min-h-28 flex-col items-center justify-center gap-3 px-4 py-6 text-center">
                        <Database
                          size={32}
                          className="shrink-0 opacity-60"
                          aria-hidden="true"
                        />
                        <strong>{t("No records available.")}</strong>
                      </div>
                    </td>
                  </tr>
                ) : (
                  rows.map((record, index) => (
                    <tr key={record.id ?? index}>
                      <td>{record.name}</td>
                      <td>{record.code || "—"}</td>
                      <td>{record.category || "—"}</td>
                      <td>
                        {college ? (
                          <span
                            className="record-status"
                            data-tone={
                              /^(active|approved|completed|paid|present|success)$/i.test(
                                record.status,
                              )
                                ? "good"
                                : /^(pending|in review)$/i.test(record.status)
                                  ? "warn"
                                  : /^(inactive|absent|failed|rejected)$/i.test(
                                        record.status,
                                      )
                                    ? "bad"
                                    : "neutral"
                            }
                          >
                            {record.status || "—"}
                          </span>
                        ) : (
                          record.status || "—"
                        )}
                      </td>
                      {(canUpdate || canDelete) && (
                        <td>
                          {canUpdate && !record.isDemo && (
                            <button
                              type="button"
                              className="table-action"
                              onClick={() => handleEdit(record)}
                            >
                              {t("Edit")}
                            </button>
                          )}
                          {canDelete && !record.isDemo && (
                            <button
                              type="button"
                              className="table-action danger"
                              onClick={() => handleDelete(record)}
                            >
                              {t("Delete")}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        {college && (page > 0 || rows.length >= 50) && (
          <div className="record-pagination flex! flex-wrap! justify-end! gap-2! [&>button]:w-auto!">
            <button
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={16} />
              {t("Previous")}
            </button>
            <span>{t("Page {{number}}", { number: page + 1 })}</span>
            <button
              disabled={rows.length < 50 || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("Next")}
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
