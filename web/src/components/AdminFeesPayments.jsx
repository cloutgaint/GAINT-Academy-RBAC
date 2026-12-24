import { Wallet, Inbox } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import * as backend from "../backend-adapters.js";
const money = (n) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const FEE_UI = {
  School: {
    title: "School Fees & Payments",
    fee: "School Fee",
    assign: "Assign Student Fee",
    examples: "Tuition / Term / Transport / Activity fee",
    description:
      "Manage school tuition, term, transport and activity fee assignments, collections, balances and receipts.",
    search: "Search student, term fee, transport fee or code...",
  },
  College: {
    title: "Semester Fees & Payments",
    fee: "College Fee",
    assign: "Assign Semester / Student Fee",
    examples: "Tuition / Semester / Exam / Lab fee",
    description:
      "Manage college tuition, semester, examination and laboratory fee assignments, collections, balances and receipts.",
    search: "Search student, semester fee, exam fee or code...",
  },
  University: {
    title: "University Fees & Payments",
    fee: "University Fee",
    assign: "Assign Student / Academic Fee",
    examples: "Tuition / Credit / Hostel / Research fee",
    description:
      "Manage university tuition, credit, hostel and research-related fee assignments, collections, balances and receipts.",
    search: "Search student, tuition, credit, hostel or fee code...",
  },
};
export default function AdminFeesPayments({ ui }) {
  const labels = FEE_UI[ui?.label] || FEE_UI.University;
  const [rows, setRows] = useState([]),
    [students, setStudents] = useState([]),
    [summary, setSummary] = useState(null),
    [payments, setPayments] = useState([]),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState("ALL"),
    [form, setForm] = useState({
      student_user_id: "",
      fee_code: "",
      title: "",
      amount_due: "",
      due_at: "",
    });
  const load = () =>
    Promise.all([
      backend.finance.ledger(),
      backend.finance.summary(),
      api.get("/api/v1/finance/students"),
      backend.finance.payments(),
    ])
      .then(([l, s, u, p]) => {
        setRows(l.data);
        setSummary(s.data);
        setStudents(u.data);
        setPayments(p.data);
        setError("");
      })
      .catch((e) =>
        setError(
          e?.response?.data?.detail || "Unable to load fees and payments.",
        ),
      );
  useEffect(() => {
    load();
  }, []);
  const editFee = async (x) => {
    const title = prompt("Fee description", x.title);
    if (title === null) return;
    const amount = prompt("Assigned amount", String(x.amount_due));
    if (amount === null) return;
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) {
      setError("Assigned amount must be greater than zero.");
      return;
    }
    const current = x.due_at ? String(x.due_at).slice(0, 16) : "";
    const due = prompt("Due date/time (YYYY-MM-DDTHH:MM) or blank", current);
    if (due === null) return;
    try {
      await backend.finance.update(x.id, {
        title,
        amount_due: n,
        due_at: due || null,
      });
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to update fee assignment.");
    }
  };
  const createFee = async (e) => {
    e.preventDefault();
    try {
      await backend.finance.create({
        ...form,
        student_user_id: Number(form.student_user_id),
        amount_due: Number(form.amount_due),
        due_at: form.due_at || null,
      });
      setForm({
        student_user_id: "",
        fee_code: "",
        title: "",
        amount_due: "",
        due_at: "",
      });
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to assign fee.");
    }
  };
  const payment = async (x) => {
    const amount = prompt("Payment amount", x.balance);
    if (amount === null) return;
    const reference = prompt("Payment reference", "") ?? "";
    try {
      await backend.finance.pay(x.id, { amount: Number(amount), reference });
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to record payment.");
    }
  };
  const cancel = async (x) => {
    if (!confirm("Cancel this fee assignment?")) return;
    try {
      await backend.finance.cancel(x.id);
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to cancel fee.");
    }
  };
  const exportCsv = async () => {
    try {
      const r = await backend.finance.report();
      const p = r.data.payments || [];
      const esc = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
      const csv = [
        "Receipt,Student,Email,Fee Code,Fee,Amount,Reference,Paid At",
        ...p.map((x) =>
          [
            x.receipt_no,
            x.student_name,
            x.student_email,
            x.fee_code,
            x.fee_title,
            x.amount,
            x.reference,
            x.paid_at,
          ]
            .map(esc)
            .join(","),
        ),
      ].join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "gaint-finance-report.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to export finance report.");
    }
  };
  const names = useMemo(
    () => Object.fromEntries(students.map((x) => [x.id, x])),
    [students],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (x) =>
        (status === "ALL" || x.status === status) &&
        (!q ||
          [
            x.fee_code,
            x.title,
            names[x.student_user_id]?.name,
            names[x.student_user_id]?.email,
          ].some((v) =>
            String(v || "")
              .toLowerCase()
              .includes(q),
          )),
    );
  }, [rows, names, query, status]);
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1 className="flex items-center gap-3">
            <Wallet size={24} className="shrink-0" aria-hidden="true" />
            {labels.title}
          </h1>
          <p>{labels.description}</p>
        </div>
      </section>
      {error && <div className="error">{error}</div>}
      <div className="finance-kpis college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Assigned</small>
          <strong>{money(summary?.assigned)}</strong>
        </article>
        <article>
          <small>Collected</small>
          <strong>{money(summary?.collected)}</strong>
        </article>
        <article>
          <small>Outstanding</small>
          <strong>{money(summary?.outstanding)}</strong>
        </article>
        <article>
          <small>Paid / Partial / Due</small>
          <strong>
            {summary
              ? summary.paid_count +
                " / " +
                summary.partial_count +
                " / " +
                summary.due_count
              : "—"}
          </strong>
        </article>
        <article>
          <small>Payments</small>
          <strong>{payments.length}</strong>
        </article>
      </div>
      <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>{labels.assign}</b>
          <button type="button" onClick={exportCsv}>
            Export Payments CSV
          </button>
        </div>
        <form className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!" onSubmit={createFee}>
          <select
            required
            value={form.student_user_id}
            onChange={(e) =>
              setForm({ ...form, student_user_id: e.target.value })
            }
          >
            <option value="">Select student</option>
            {students.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} — {x.email}
              </option>
            ))}
          </select>
          <input
            required
            value={form.fee_code}
            onChange={(e) => setForm({ ...form, fee_code: e.target.value })}
            placeholder="Fee code"
          />
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={labels.examples}
          />
          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            value={form.amount_due}
            onChange={(e) => setForm({ ...form, amount_due: e.target.value })}
            placeholder="Amount"
          />
          <input
            type="datetime-local"
            value={form.due_at}
            onChange={(e) => setForm({ ...form, due_at: e.target.value })}
          />
          <button className="w-auto! justify-self-start">
            Assign {labels.fee}
          </button>
        </form>
      </section>
      <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>{labels.fee} Ledger</b>
          <span>{visible.length} visible entries</span>
        </div>
        <div className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.search}
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="ALL">All statuses</option>
            {["DUE", "PARTIAL", "PAID", "CANCELLED"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>{labels.fee}</th>
                <th>Description</th>
                <th>Assigned</th>
                <th>Collected</th>
                <th>Balance</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length ? (
                visible.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>
                        {names[x.student_user_id]?.name ||
                          "Student #" + x.student_user_id}
                      </b>
                      <br />
                      <small>{names[x.student_user_id]?.email || ""}</small>
                    </td>
                    <td>{x.fee_code}</td>
                    <td>{x.title}</td>
                    <td>{money(x.amount_due)}</td>
                    <td>{money(x.amount_paid)}</td>
                    <td>{money(x.balance)}</td>
                    <td>
                      <b>{x.status}</b>
                    </td>
                    <td>
                      {x.status !== "CANCELLED" && (
                        <button type="button" onClick={() => editFee(x)}>
                          Update
                        </button>
                      )}{" "}
                      {x.status !== "CANCELLED" && x.balance > 0 && (
                        <button type="button" onClick={() => payment(x)}>
                          Record Payment
                        </button>
                      )}{" "}
                      {x.status !== "CANCELLED" && x.amount_paid <= 0 && (
                        <button type="button" onClick={() => cancel(x)}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="empty-cell">
                    <div className="flex flex-col items-center gap-2 py-5 text-center">
                      <Inbox
                        size={24}
                        className="opacity-60"
                        aria-hidden="true"
                      />
                      <span>No fee records match these filters.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Recent Payments</b>
          <span>{payments.length} recorded payments</span>
        </div>
        <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Student</th>
                <th>Fee</th>
                <th>Amount</th>
                <th>Reference</th>
                <th>Paid At</th>
              </tr>
            </thead>
            <tbody>
              {payments.slice(0, 100).map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.receipt_no}</b>
                  </td>
                  <td>{x.student_name}</td>
                  <td>
                    {x.fee_title}
                    <br />
                    <small>{x.fee_code}</small>
                  </td>
                  <td>{money(x.amount)}</td>
                  <td>{x.reference || "—"}</td>
                  <td>{new Date(x.paid_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
