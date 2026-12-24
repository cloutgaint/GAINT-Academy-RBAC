import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
const money = (n) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const FINANCE_UI = {
  School: {
    title: "My School Fees",
    fee: "School Fee",
    description:
      "View tuition, term, transport and other school fee balances and receipts.",
  },
  College: {
    title: "My Semester Fees",
    fee: "College Fee",
    description:
      "View tuition, semester, exam and laboratory fee balances and receipts.",
  },
  University: {
    title: "My University Fees",
    fee: "University Fee",
    description:
      "View tuition, credit, hostel and other academic fee balances and receipts.",
  },
};
export default function StudentFinance({ ui }) {
  const labels = FINANCE_UI[ui?.label] || FINANCE_UI.University;
  const [rows, setRows] = useState([]),
    [receipts, setReceipts] = useState([]),
    [err, setErr] = useState("");
  useEffect(() => {
    backend.finance.ledger()
      .then((r) => setRows(r.data))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load fees."),
      );
  }, []);
  const due = rows.reduce((s, r) => s + r.amount_due, 0),
    paid = rows.reduce((s, r) => s + r.amount_paid, 0),
    balance = rows.reduce((s, r) => s + r.balance, 0);
  async function showReceipts(id) {
    try {
      const r = await backend.finance.receipts(id);
      setReceipts(r.data);
      setErr("");
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to load receipts.");
    }
  }
  return (
 <div className="grid min-w-0 gap-4">
      <div className="page-title flex flex-wrap items-center justify-between gap-3 university:mb-4! university:gap-3! school:mb-4! school:gap-3! college:mb-4! college:gap-3! college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} Student Finance</span>
          <h1>{labels.title}</h1>
          <p>{labels.description}</p>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="finance-kpis university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Total Fees</small>
          <strong>{money(due)}</strong>
        </article>
        <article>
          <small>Paid</small>
          <strong>{money(paid)}</strong>
        </article>
        <article>
          <small>Balance</small>
          <strong>{money(balance)}</strong>
        </article>
      </div>
      <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_th]:px-3! university:[&_td]:px-3! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_th]:px-3! school:[&_td]:px-3! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_th]:px-3! college:[&_td]:px-3! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>{labels.fee}</th>
                <th>Due</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <b>{r.title}</b>
                      <br />
                      <small>{r.fee_code}</small>
                    </td>
                    <td>{money(r.amount_due)}</td>
                    <td>{money(r.amount_paid)}</td>
                    <td>{money(r.balance)}</td>
                    <td>{r.status}</td>
                    <td>
                      <button
                        className="table-action"
                        onClick={() => showReceipts(r.id)}
                      >
                        Receipts
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty-cell py-6! text-center!">
                    No fee assignments available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {receipts.length > 0 && (
        <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! university:pb-2! school:flex-wrap! school:gap-3! school:pb-2! college:flex-wrap! college:gap-3! college:pb-2! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Receipts</b>
            <span>{receipts.length}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_th]:px-3! university:[&_td]:px-3! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_th]:px-3! school:[&_td]:px-3! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_th]:px-3! college:[&_td]:px-3! college:[&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Amount</th>
                  <th>Reference</th>
                  <th>Paid At</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((x) => (
                  <tr key={x.id}>
                    <td>{x.receipt_no}</td>
                    <td>{money(x.amount)}</td>
                    <td>{x.reference || "—"}</td>
                    <td>{new Date(x.paid_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
