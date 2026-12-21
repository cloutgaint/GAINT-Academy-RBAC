import { BriefcaseBusiness, Inbox } from "lucide-react";
import { t } from "../i18n.js";
import React, { useEffect, useState } from "react";
import { api } from "../api";
import { saveDownload } from "../downloads.js";
const root = "/api/v1/hr";
const f = (key, label, type = "text", options) => ({
  key,
  label,
  type,
  options,
});
function Form({ title, fields, submit, busy }) {
  const [v, setV] = useState({}),
    [error, setError] = useState(""),
    [reading, setReading] = useState(false);
  return (
    <form
      className="record-form hr-form university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:justify-self-end! university:[&>button]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:justify-self-end! school:[&>button]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:justify-self-end! college:[&>button]:col-span-full!"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (busy || reading) return;
        setReading(true);
        setError("");
        try {
          const p = {};
          for (const x of fields) {
            let val = v[x.key];
            if (x.type === "file") {
              if (!val || val.size > 5 * 1024 * 1024 || !val.size)
                throw new Error("Select a PDF no larger than 5 MB");
              const bytes = new Uint8Array(await val.arrayBuffer());
              if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-")
                throw new Error("Select a valid PDF document");
              let str = "";
              for (let i = 0; i < bytes.length; i += 8192)
                str += String.fromCharCode(...bytes.subarray(i, i + 8192));
              p[x.key] = btoa(str);
            } else p[x.key] = x.type === "number" ? Number(val) : (val ?? "");
          }
          if (await submit(p)) {
            setV({});
            form.reset();
          }
        } catch (error) {
          setError(error.message || "Unable to prepare document");
        } finally {
          setReading(false);
        }
      }}
    >
      <h3>{t(title)}</h3>
      {fields.map((x) => (
        <label key={x.key}>
          {t(x.label)}
          {x.options ? (
            <select
              required
              value={v[x.key] ?? ""}
              onChange={(e) => setV({ ...v, [x.key]: e.target.value })}
            >
              <option value="">{t("Select")}</option>
              {x.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              required={!x.key.endsWith("_time") && !x.key.startsWith("check_")}
              type={x.type}
              accept={x.type === "file" ? "application/pdf" : undefined}
              {...(x.type === "file" ? {} : { value: v[x.key] ?? "" })}
              onChange={(e) =>
                setV({
                  ...v,
                  [x.key]:
                    x.type === "file" ? e.target.files[0] : e.target.value,
                })
              }
            />
          )}
        </label>
      ))}
      {error && <p role="alert">{t(error)}</p>}
      <div className="hr-form-actions university:flex! university:justify-end! university:col-span-full! university:gap-2! school:flex! school:justify-end! school:col-span-full! school:gap-2! college:flex! college:justify-end! college:col-span-full! college:gap-2!">
        <button
          type="submit"
          className="primary hr-submit university:w-auto! university:min-h-11! university:px-5! school:w-auto! school:min-h-11! school:px-5! college:w-auto! college:min-h-11! college:px-5!"
          disabled={busy || reading}
        >
          <span className="hr-button-label">{t("Save")}</span>
        </button>
      </div>
    </form>
  );
}
const opts = (xs) => xs.map((x) => ({ id: x, name: x }));
const money = (n) =>
  (n / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
function Table({ rows, actions }) {
  if (!rows.length)
    return (
      <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-current/20 p-6 text-center">
        <Inbox size={24} aria-hidden="true" />
        {t("No records")}
      </div>
    );
  if (!rows.length)
    return (
      <div className="hr-empty" role="status">
        {t("No records")}
      </div>
    );
  const keys = Object.keys(rows[0] || {});
  return (
    <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
      <table>
        <thead>
          <tr>
            {keys.map((k) => (
              <th key={k}>{t(k.replaceAll("_", " "))}</th>
            ))}
            {actions && <th>{t("Actions")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {keys.map((k) => (
                <td key={k}>
                  {k.endsWith("_paise")
                    ? money(r[k])
                    : ["status", "method", "kind"].includes(k)
                      ? t(String(r[k] ?? ""))
                      : String(r[k] ?? "")}
                </td>
              ))}
              {actions && (
                <td>
                  <div className="hr-row-actions">{actions(r)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function HRWorkspace({ user, title }) {
  return (
    <HRContent
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${title}`}
      user={user}
      title={title}
    />
  );
}
function HRContent({ user, title }) {
  const [data, setData] = useState({}),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false),
    [staffTab, setStaffTab] = useState("Department");
  const paths = [
    "masters",
    "employees",
    "staff-accounts",
    "attendance",
    "leave-allowances",
    "salaries",
    "payroll",
    "documents",
    "candidates",
    "evaluations",
    "reports",
  ];
  async function load() {
    try {
      const r = await Promise.allSettled(
        paths.map((p) => api.get(root + "/" + p)),
      );
      setData(
        Object.fromEntries(
          paths.flatMap((p, i) =>
            r[i].status === "fulfilled" ? [[p, r[i].value.data]] : [],
          ),
        ),
      );
      if (r.some((x) => x.status === "rejected")) {
        setMsg("Some HR records could not be loaded");
        return false;
      }
      return true;
    } catch (e) {
      setMsg("Unable to load HR records");
      return false;
    }
  }
  useEffect(() => {
    load();
  }, [user.id, user.tenant_id]);
  async function run(path, p, method = "post") {
    if (busy) return false;
    setBusy(true);
    try {
      await api[method](root + "/" + path, p);
      const refreshed = await load();
      setMsg(
        refreshed
          ? "Saved successfully"
          : "Saved, but some HR records could not be refreshed",
      );
      return true;
    } catch (e) {
      setMsg(
        typeof e.response?.data?.detail === "string"
          ? e.response.data.detail
          : "Unable to save",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function download(path) {
    try {
      const r = await api.get(root + "/" + path, { responseType: "blob" });
      await saveDownload(r.data, path.replaceAll("/", "-") + ".pdf", {
        expectedToken: r.config?.headers?.Authorization?.replace(
          /^Bearer /,
          "",
        ),
      });
    } catch (error) {
      setMsg(error.message || "Download failed");
    }
  }
  const rows = (k) => (Array.isArray(data[k]) ? data[k] : []);
  const emp = f(
    "employee_id",
    "Employee",
    "number",
    rows("employees").map((x) => ({
      id: x.id,
      name:
        x.code +
        " — " +
        (rows("staff-accounts").find((a) => a.id === x.user_id)?.name ||
          x.user_id),
    })),
  );
  const master = (k) =>
    f(
      k.toLowerCase() + "_id",
      k,
      "number",
      rows("masters").filter((x) => x.kind === k),
    );
  const form = (name, path, fields) => (
    <Form
      title={name}
      fields={fields}
      busy={busy}
      submit={(p) => run(path, p)}
    />
  );
  const staffTabs = ["Department", "Designation", "Shift", "Employees"];
  const staffCount = (k) =>
    k === "Employees"
      ? rows("employees").length
      : rows("masters").filter((x) => x.kind === k).length;
  return (
    <section
      className={`panel college-hrworkspace hr-aligned grid min-w-0 gap-4 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!${title === "Staff" ? " hr-masters-page" : ""}`}
    >
      <style>{`.hr-masters-page{background:#F4F6F9!important}.hr-masters-page .hr-master-tabs{display:flex;gap:4px;overflow-x:auto;padding:4px;border:1px solid #dbe3ed;border-radius:12px;background:#fff}.hr-masters-page .hr-master-tab{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:8px 14px;border:0;border-radius:9999px!important;background:transparent;color:#52647a;font-weight:600;white-space:nowrap}.hr-masters-page .hr-master-tab[aria-selected=true]{background:#2563eb;color:#fff}.hr-masters-page .hr-tab-count{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#e8eef7;color:#334155;font-size:12px}.hr-masters-page .hr-master-tab[aria-selected=true] .hr-tab-count{background:#ffffff2e;color:#fff}.hr-masters-page .hr-master-panel{display:grid;gap:12px;min-width:0}.hr-masters-page .hr-master-panel>.hr-form{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px 12px!important;align-items:end!important;padding:14px 16px!important;border:1px solid #dbe3ed!important;border-radius:12px!important;background:#fff!important}.hr-masters-page .hr-master-compact>.hr-form,.hr-masters-page .hr-master-compact>.hr-form:has(input[type=time]){grid-template-columns:minmax(240px,420px)!important;justify-content:start}.hr-masters-page .hr-master-panel>.hr-form h3{grid-column:1/-1!important;margin:0 0 2px;font-size:16px}.hr-masters-page .hr-master-panel>.hr-form label{display:grid;gap:4px;min-width:0;font-size:13px}.hr-masters-page .hr-master-compact>.hr-form>label{grid-column:1!important}.hr-masters-page .hr-master-panel>.hr-form :is(input,select){min-height:40px!important;height:40px}.hr-masters-page .hr-master-panel>.hr-form .hr-form-actions{grid-column:1/-1!important;margin-top:2px}.hr-masters-page .hr-master-compact>.hr-form .hr-form-actions,.hr-masters-page .hr-master-compact>.hr-form:has(input[type=time]) .hr-form-actions{grid-column:1!important;grid-row:auto!important;width:fit-content!important;margin:2px 0 0!important;justify-self:start!important;align-self:auto}.hr-masters-page .hr-master-panel>.hr-form .hr-submit{min-height:40px!important;padding:8px 22px!important;border-radius:9999px!important}.hr-masters-page .hr-master-panel>.table-scroll{background:#fff}.college-web .college-hrworkspace{display:grid;gap:14px;min-width:0}.college-web .college-hrworkspace>h1{margin:0;font-size:clamp(22px,2vw,26px)}.college-web .college-hrworkspace>p[role=status]:empty{display:none}.college-web .college-hrworkspace .record-form{min-width:0;align-items:end}.college-web .college-hrworkspace .record-form :is(h2,h3,fieldset){grid-column:1/-1}.college-web .college-hrworkspace :is(article,p,td){overflow-wrap:anywhere}.college-web .college-hrworkspace .table-scroll{min-width:0;max-width:100%}.college-web .college-hrworkspace .record-form button{min-height:44px}.college-web .college-hrworkspace .bg-slate-100{background:var(--c-bg);color:var(--c-text);border:1px solid var(--c-border)}@media(max-width:700px){.college-web .college-hrworkspace .grid-cols-2{grid-template-columns:minmax(0,1fr)}.hr-masters-page .hr-master-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));overflow:visible}.hr-masters-page .hr-master-tab{padding-inline:8px}.hr-masters-page .hr-master-panel>.hr-form,.hr-masters-page .hr-master-compact>.hr-form,.hr-masters-page .hr-master-compact>.hr-form:has(input[type=time]){grid-template-columns:1fr!important;padding:14px!important}.hr-masters-page .hr-master-panel>.hr-form>*{grid-column:1!important;grid-row:auto!important}}`}</style>
      <h1 className="flex items-center gap-3">
        <BriefcaseBusiness size={24} aria-hidden="true" />
        {t(title === "Staff" ? "Staff and HR masters" : title)}
      </h1>
      {msg && <p role="status">{t(msg)}</p>}
      {title === "Staff" && (
        <>
          <nav
            className="hr-master-tabs"
            role="tablist"
            aria-label={t("Staff master sections")}
          >
            {staffTabs.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                className="hr-master-tab"
                aria-selected={staffTab === k}
                aria-controls="hr-master-panel"
                onClick={() => setStaffTab(k)}
              >
                {t(k)}
                <span className="hr-tab-count">{staffCount(k)}</span>
              </button>
            ))}
          </nav>
          <div
            id="hr-master-panel"
            className={`hr-master-panel${staffTab !== "Employees" ? " hr-master-compact" : ""}`}
            role="tabpanel"
          >
            {staffTab !== "Employees" ? (
              <>
                <Form
                  title={staffTab + " master"}
                  busy={busy}
                  fields={[
                    f("code", "Code"),
                    f("name", "Name"),
                    ...(staffTab === "Shift"
                      ? [
                          f("start_time", "Start time", "time"),
                          f("end_time", "End time", "time"),
                        ]
                      : []),
                  ]}
                  submit={(p) => run("masters", { ...p, kind: staffTab })}
                />
                <Table
                  rows={rows("masters").filter((x) => x.kind === staffTab)}
                />
              </>
            ) : (
              <>
                {form("Employee master", "employees", [
                  f(
                    "user_id",
                    "Existing staff account",
                    "number",
                    rows("staff-accounts"),
                  ),
                  f("code", "Employee code"),
                  master("Department"),
                  master("Designation"),
                  master("Shift"),
                  f("joined", "Joining date", "date"),
                ])}
                <Table
                  rows={rows("employees")}
                  actions={(r) => (
                    <button
                      disabled={busy}
                      onClick={() => {
                        const { id, ...p } = r;
                        run(
                          "employees/" + id,
                          { ...p, active: !r.active },
                          "put",
                        );
                      }}
                    >
                      {t(
                        r.active ? "Deactivate employee" : "Activate employee",
                      )}
                    </button>
                  )}
                />
              </>
            )}
          </div>
        </>
      )}
      {title === "Attendance" && (
        <>
          {form("Mark staff attendance", "attendance", [
            emp,
            f("day", "Date", "date"),
            f(
              "status",
              "Status",
              "text",
              opts(["Present", "Absent", "Leave", "Holiday"]),
            ),
            f("check_in", "Check in", "time"),
            f("check_out", "Check out", "time"),
          ])}
          <Table rows={rows("attendance")} />
        </>
      )}
      {title === "Leave" && (
        <>
          {form("Annual leave allowance", "leave-allowances", [
            emp,
            f("year", "Year", "number"),
            f("days", "Days", "number"),
          ])}
          <Table rows={rows("leave-allowances")} />
        </>
      )}
      {title === "Payroll" && (
        <>
          {form("Salary structure", "salaries", [
            emp,
            f("effective_month", "Effective month", "month"),
            f("basic_paise", "Basic salary (paise)", "number"),
            f("allowance_paise", "Allowances (paise)", "number"),
            f("deduction_paise", "Deductions (paise)", "number"),
          ])}
          <Table rows={rows("salaries")} />
          {form("Generate payroll draft", "payroll", [
            emp,
            f("month", "Month", "month"),
          ])}
          <Table
            rows={rows("payroll")}
            actions={(r) => (
              <>
                {user.role === "Institution Admin" &&
                  r.status === "Draft" &&
                  r.created_by !== user.id && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        run("payroll/" + r.id, { status: "Approved" }, "put")
                      }
                    >
                      {t("Approve")}
                    </button>
                  )}
                {user.role === "Institution Admin" &&
                  r.status === "Approved" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        const reference = window.prompt(
                          t("Verified bank transfer reference"),
                        );
                        if (reference?.trim())
                          run(
                            "payroll/" + r.id,
                            { status: "Paid", reference },
                            "put",
                          );
                      }}
                    >
                      {t("Record payment")}
                    </button>
                  )}
                {r.status !== "Draft" && (
                  <button
                    onClick={() => download("payroll/" + r.id + "/payslip.pdf")}
                  >
                    {t("Payslip")}
                  </button>
                )}
              </>
            )}
          />
        </>
      )}
      {title === "Documents" && (
        <>
          {form("Upload employee PDF", "documents", [
            emp,
            f("name", "Document name"),
            f("content_base64", "PDF (max 5 MB)", "file"),
          ])}
          <Table
            rows={rows("documents")}
            actions={(r) => (
              <button
                onClick={() => download("documents/" + r.id + "/download")}
              >
                {t("Download")}
              </button>
            )}
          />
        </>
      )}
      {title === "Recruitment" && (
        <>
          {form("Register candidate", "candidates", [
            f("name", "Candidate"),
            f("email", "Email", "email"),
            f("position", "Position"),
          ])}
          <Table
            rows={rows("candidates")}
            actions={(r) => (
              <>
                {(
                  {
                    Applied: ["Interview", "Rejected"],
                    Interview: ["Offered", "Rejected"],
                    Offered: ["Hired", "Rejected"],
                  }[r.status] || []
                ).map((s) => (
                  <button
                    key={s}
                    disabled={busy}
                    onClick={() =>
                      run("candidates/" + r.id, { status: s }, "put")
                    }
                  >
                    {t(s)}
                  </button>
                ))}
              </>
            )}
          />
        </>
      )}
      {title === "Performance" && (
        <>
          {form("Employee evaluation", "evaluations", [
            emp,
            f("period", "Review period"),
            f("score", "Score / 100", "number"),
            f("feedback", "Feedback"),
          ])}
          <Table rows={rows("evaluations")} />
        </>
      )}
      {title === "HR Reports" && (
        <div className="hr-kpis grid gap-4">
          {Object.entries(data.reports || {}).map(([k, v]) => (
            <div key={k} className="rounded-xl border border-current/15 p-4">
              <p>{t(k.replaceAll("_", " "))}</p>
              <strong>{k.endsWith("_paise") ? money(v) : v}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
