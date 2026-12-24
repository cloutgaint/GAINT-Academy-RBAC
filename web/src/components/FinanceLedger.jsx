import {
  Wallet,
  Inbox,
  Receipt,
  IndianRupee,
  CircleCheck,
  SlidersHorizontal,
  RotateCcw,
  Clock,
} from "lucide-react";
import { t } from "../i18n.js";
import React, { useEffect, useState } from "react";
import { api } from "../api";
import { saveDownload } from "../downloads.js";
const root = "/api/v1/finance";
const money = (n) =>
  (Number(n || 0) / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
const field = (key, label, type = "text", options) => ({
  key,
  label,
  type,
  options,
});
function Entry({ title, fields, submit, busy }) {
  const [values, setValues] = useState({});
  return (
    <form
      className="record-form finance-compact-form college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = Object.fromEntries(
          fields.map((f) => [
            f.key,
            f.type === "number" || f.type === "id"
              ? Number(values[f.key])
              : values[f.key],
          ]),
        );
        if (await submit(data)) setValues({});
      }}
    >
      <h3 className="col-span-full m-0!">{t(title)}</h3>
      {fields.map((f) => (
        <label key={f.key}>
          {t(f.label)}
          {f.options ? (
            <select
              required
              value={values[f.key] || ""}
              onChange={(e) =>
                setValues({ ...values, [f.key]: e.target.value })
              }
            >
              <option value="">{t("Select")}</option>
              {f.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              required
              type={f.type === "id" ? "number" : f.type}
              min={f.type === "id" ? 1 : f.type === "number" ? 0 : undefined}
              step={["id", "number"].includes(f.type) ? 1 : undefined}
              value={values[f.key] || ""}
              onChange={(e) =>
                setValues({ ...values, [f.key]: e.target.value })
              }
            />
          )}
        </label>
      ))}
      <button
        type="submit"
        className="ledger-submit w-auto! min-h-11!"
        disabled={busy}
      >
        {t("Save")}
      </button>
    </form>
  );
}
function Table({ rows, columns, actions }) {
  if (!rows.length)
    return (
      <div className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-current/20 p-4 text-center">
        <Inbox size={26} aria-hidden="true" />
        {t("No records")}
      </div>
    );
  return (
    <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
      <table>
        <thead>
          <tr>
            {columns.map(([k, l]) => (
              <th key={k}>{t(l)}</th>
            ))}
            {actions && <th>{t("Actions")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {columns.map(([k, l]) => (
                <td key={k}>
                  {k.endsWith("_paise")
                    ? money(r[k])
                    : ["status", "method", "kind"].includes(k)
                      ? t(String(r[k] ?? ""))
                      : String(r[k] ?? "")}
                </td>
              ))}
              {actions && <td>{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>{t("No records")}</p>}
    </div>
  );
}
export default function FinanceLedger({ user, title }) {
  return (
    <LedgerContent
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${title}`}
      user={user}
      title={title}
    />
  );
}
function LedgerContent({ user, title }) {
  const [data, setData] = useState({}),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [selected, setSelected] = useState(""),
    [balance, setBalance] = useState(null);
  const paths = [
    "structures",
    "groups",
    "structure-allocations",
    "invoices",
    "payments",
    "refunds",
    "reconcile",
    "reports/summary",
  ];
  async function load() {
    const results = await Promise.allSettled(
      paths.map((p) => api.get(root + "/" + p)),
    );
    setData(
      Object.fromEntries(
        paths.map((p, i) => [
          p,
          results[i].status === "fulfilled" ? results[i].value.data : null,
        ]),
      ),
    );
    if (results.some((r) => r.status === "rejected")) {
      setMessage(
        "Some records could not be loaded. Check permissions and connection.",
      );
      return false;
    }
    return true;
  }
  useEffect(() => {
    load();
  }, [user.tenant_id, user.id]);
  // Authoritative per-invoice balance (installments + late fee as of today); the list row is the fallback.
  useEffect(() => {
    setBalance(null);
    if (!selected) return;
    const controller = new AbortController();
    api
      .get(root + "/invoices/" + selected + "/balance", {
        signal: controller.signal,
      })
      .then((r) => setBalance(r.data))
      .catch(() => {});
    return () => controller.abort();
  }, [selected, data.payments]);
  async function run(path, payload, method = "post") {
    if (busy) return false;
    setBusy(true);
    setMessage("");
    try {
      const r = await api[method](root + path, payload);
      const refreshed = await load();
      setMessage(
        "Saved: " +
          JSON.stringify(r.data) +
          (refreshed ? "" : " — records could not all be refreshed"),
      );
      return true;
    } catch (e) {
      setMessage(
        typeof e.response?.data?.detail === "string"
          ? e.response.data.detail
          : "Request failed",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function gatewayRefund(id) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const r = await api.post("/api/v1/gateway/refunds/" + id + "/execute");
      await load();
      setMessage(r.data.status);
    } catch (e) {
      setMessage(e.response?.data?.detail || "Refund verification failed");
    } finally {
      setBusy(false);
    }
  }
  async function download(id) {
    try {
      const r = await api.get(root + "/payments/" + id + "/receipt.pdf", {
        responseType: "blob",
      });
      await saveDownload(r.data, "fee-receipt-" + id + ".pdf", {
        expectedToken: r.config?.headers?.Authorization?.replace(
          /^Bearer /,
          "",
        ),
      });
    } catch (error) {
      setMessage(error.message || "Receipt download failed");
    }
  }
  const rows = (k) => (Array.isArray(data[k]) ? data[k] : []),
    structures = rows("structures"),
    groups = rows("groups"),
    invoices = rows("invoices"),
    payments = rows("payments"),
    refunds = rows("refunds");
  const listed = invoices.find((x) => String(x.id) === selected),
    invoice =
      listed && balance && String(balance.invoice_id) === selected
        ? { ...listed, ...balance }
        : listed;
  const invoiceField = field(
    "invoice_id",
    "Invoice",
    "id",
    invoices.map((x) => ({
      id: x.id,
      name: x.title + " #" + x.id + " — " + money(x.outstanding_paise),
    })),
  );
  const structureField = field(
      "structure_id",
      "Fee structure",
      "id",
      structures,
    ),
    groupField = field("group_id", "Class / course group", "id", groups);
  const all = title === "Fees & Payments",
    fee = all || title === "Fees",
    pay = all || ["Payments", "Receipts", "Fees"].includes(title),
    adjust = all || title === "Concessions",
    refund = all || title === "Refunds",
    reconcile = all || title === "Reconciliation",
    report = all || title === "Finance Reports";
  return (
    <section className="panel finance-ledger-workspace grid gap-4 university:rounded-xl! university:min-w-0! university:h-auto! school:rounded-xl! school:min-w-0! school:h-auto! college:rounded-xl! college:min-w-0! college:h-auto!">
      <style>{`.finance-ledger-workspace form.record-form>button.ledger-submit{grid-column:1/-1!important;justify-self:end!important;width:auto!important;min-width:112px!important;padding:10px 20px!important;min-height:44px!important;white-space:nowrap}.finance-ledger-workspace .ledger-summary{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr))!important;gap:16px!important}.finance-ledger-workspace .ledger-metric{min-width:0;border:1px solid color-mix(in srgb,currentColor 15%,transparent);border-radius:12px;padding:16px;display:grid;gap:8px;background:var(--edition-bg)}.finance-ledger-workspace .ledger-metric strong{font-size:clamp(20px,2vw,28px);overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.finance-ledger-workspace .ledger-metric p{margin:0;text-transform:capitalize} .college-web .finance-ledger-workspace{display:grid;gap:14px;min-width:0}.college-web .finance-ledger-workspace>p[role=status]:empty{display:none}.college-web .finance-ledger-workspace form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;align-items:end}.college-web .finance-ledger-workspace form label{display:grid;gap:6px;min-width:0}.college-web .finance-ledger-workspace form :is(input,select,textarea){width:100%;min-width:0;min-height:44px}.college-web .finance-ledger-workspace :is(h2,h3){margin:8px 0;color:var(--c-text)}.college-web .finance-ledger-workspace td{overflow-wrap:anywhere}.college-web .finance-ledger-workspace td button{margin:3px;min-height:36px}@media(max-width:600px){.college-web .finance-ledger-workspace form{grid-template-columns:1fr}}.college-web .finance-ledger-workspace .bg-slate-100{background:var(--c-soft);color:var(--c-text)}@media(max-width:600px){.college-web .finance-ledger-workspace .grid-cols-2{grid-template-columns:1fr}}`}</style>
      <h1 className="flex items-center gap-3 college:rounded-xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:to-[#6d28d9]! college:p-5! college:text-white!">
        <Wallet size={24} aria-hidden="true" />
        {t(
          ["Fees", "Payments", "Receipts", "Fees & Payments"].includes(title)
            ? "Financial operations"
            : title,
        )}
      </h1>
      {message && <p role="status">{t(message)}</p>}
      {fee && (
        <>
          <Entry
            title="Fee structure master"
            busy={busy}
            fields={[
              field("code", "Code"),
              field("name", "Name"),
              field("amount_paise", "Amount (paise)", "number"),
              field("installments", "Installments", "number"),
              field(
                "late_fee_paise_per_day",
                "Late fee per day (paise)",
                "number",
              ),
            ]}
            submit={(p) => run("/structures", p)}
          />
          <Table
            rows={structures}
            columns={[
              ["code", "Code"],
              ["name", "Name"],
              ["amount_paise", "Amount"],
              ["installments", "Installments"],
              ["late_fee_paise_per_day", "Late fee/day"],
            ]}
          />
          <Entry
            title="Allocate fee structure"
            busy={busy}
            fields={[structureField, groupField]}
            submit={(p) => run("/structure-allocations", p)}
          />
          <Table
            rows={rows("structure-allocations")}
            columns={[
              ["structure_id", "Structure"],
              ["group_id", "Group"],
            ]}
          />
          <Entry
            title="Generate group invoices"
            busy={busy}
            fields={[
              structureField,
              groupField,
              field("first_due_date", "First due date", "date"),
            ]}
            submit={(p) => run("/bulk-generate", p)}
          />
        </>
      )}
      {(fee || pay || adjust) && (
        <>
          <label className="grid w-full max-w-70 gap-2">
            {t("Invoice balance")}
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">{t("Select invoice")}</option>
              {invoices.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title} #{x.id}
                </option>
              ))}
            </select>
          </label>
          {invoice && (
            <>
              <p>
                {t("Outstanding")}: {money(invoice.outstanding_paise)} ·{" "}
                {t("Paid")}: {money(invoice.paid_paise)} · {t("Adjustments")}:{" "}
                {money(invoice.adjusted_paise)} · {t("Estimated late fee")}:{" "}
                {money(invoice.late_fee_paise)}
              </p>
              <Table
                rows={(invoice.installments || []).map((x) => ({
                  ...x,
                  id: x.sequence,
                }))}
                columns={[
                  ["sequence", "Installment"],
                  ["due_date", "Due"],
                  ["amount_paise", "Amount"],
                  ["outstanding_paise", "Outstanding"],
                ]}
              />
            </>
          )}
        </>
      )}
      {pay && (
        <>
          <Entry
            title="Record verified partial payment"
            busy={busy}
            fields={[
              invoiceField,
              field("amount_paise", "Amount (paise)", "number"),
              field("reference", "Verified reference"),
              field(
                "method",
                "Method",
                "text",
                ["Cash", "Bank", "Cheque", "Card"].map((x) => ({
                  id: x,
                  name: x,
                })),
              ),
            ]}
            submit={({ invoice_id, ...p }) =>
              window.confirm(t("Confirm payment was received?"))
                ? run("/invoices/" + invoice_id + "/payments", p)
                : false
            }
          />
          <Table
            rows={payments}
            columns={[
              ["id", "Payment"],
              ["invoice_id", "Invoice"],
              ["amount_paise", "Amount"],
              ["reference", "Reference"],
              ["method", "Method"],
            ]}
            actions={(r) => (
              <button onClick={() => download(r.id)}>{t("PDF receipt")}</button>
            )}
          />
        </>
      )}
      {adjust && (
        <Entry
          title="Concession / scholarship"
          busy={busy}
          fields={[
            invoiceField,
            field(
              "kind",
              "Type",
              "text",
              ["Concession", "Scholarship"].map((x) => ({ id: x, name: x })),
            ),
            field("amount_paise", "Amount (paise)", "number"),
            field("reason", "Reason"),
          ]}
          submit={({ invoice_id, ...p }) =>
            run("/invoices/" + invoice_id + "/adjustments", p)
          }
        />
      )}
      {refund && (
        <>
          <Entry
            title="Request refund"
            busy={busy}
            fields={[
              field(
                "payment_id",
                "Payment",
                "id",
                payments.map((x) => ({
                  id: x.id,
                  name: x.reference + " — " + money(x.amount_paise),
                })),
              ),
              field("amount_paise", "Amount (paise)", "number"),
              field("reason", "Reason"),
            ]}
            submit={(p) => run("/refunds", p)}
          />
          <Table
            rows={refunds}
            columns={[
              ["id", "Refund"],
              ["payment_id", "Payment"],
              ["amount_paise", "Amount"],
              ["reason", "Reason"],
              ["status", "Status"],
            ]}
            actions={(r) => (
              <>
                {r.status === "Pending" && r.created_by !== user.id && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run("/refunds/" + r.id, { status: "Approved" }, "put")
                    }
                  >
                    {t("Approve")}
                  </button>
                )}
                {r.status === "Pending" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run("/refunds/" + r.id, { status: "Rejected" }, "put")
                    }
                  >
                    {t("Reject")}
                  </button>
                )}
                {r.status === "Approved" &&
                  payments.find((p) => p.id === r.payment_id)?.method ===
                    "Gateway" &&
                  r.created_by !== user.id && (
                    <button disabled={busy} onClick={() => gatewayRefund(r.id)}>
                      {t("Execute or verify gateway refund")}
                    </button>
                  )}
                {r.status === "Approved" &&
                  payments.find((p) => p.id === r.payment_id)?.method !==
                    "Gateway" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        const reference = window.prompt(
                          t("Verified external refund reference"),
                        );
                        if (reference?.trim())
                          run(
                            "/refunds/" + r.id,
                            { status: "Completed", reference },
                            "put",
                          );
                      }}
                    >
                      {t("Confirm external refund")}
                    </button>
                  )}
              </>
            )}
          />
        </>
      )}
      {reconcile && (
        <>
          <Entry
            title="Reconcile statement references"
            busy={busy}
            fields={[
              field("statement_reference", "Statement reference"),
              field(
                "payment_references",
                "Payment references (comma separated)",
              ),
            ]}
            submit={(p) =>
              run("/reconcile", {
                ...p,
                payment_references: p.payment_references
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
              })
            }
          />
          <Table
            rows={rows("reconcile")}
            columns={[
              ["statement_reference", "Statement"],
              ["matched_count", "Matched"],
              ["unmatched_count", "Unmatched"],
              ["details", "Exceptions"],
            ]}
          />
        </>
      )}
      {report && data["reports/summary"] && (
        <div className="ledger-summary university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
          {Object.entries(data["reports/summary"]).map(([k, v], index) => (
            <div className="ledger-metric" key={k}>
              {React.createElement(
                [
                  Receipt,
                  IndianRupee,
                  CircleCheck,
                  SlidersHorizontal,
                  RotateCcw,
                  Clock,
                ][index % 6],
                { size: 24, "aria-hidden": true },
              )}
              <p>{t(k.replaceAll("_", " ").replace("paise", "").trim())}</p>
              <strong>{k.endsWith("_paise") ? money(v) : v}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
