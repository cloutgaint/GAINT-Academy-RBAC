import { Wallet, CircleCheck, Clock, Receipt, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
const money = (n) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export default function AccountsDashboard({ ui }) {
  const [summary, setSummary] = useState(null),
    [payments, setPayments] = useState([]),
    [err, setErr] = useState("");
  useEffect(() => {
    Promise.all([backend.finance.summary(), backend.finance.payments()])
      .then(([s, p]) => {
        setSummary(s.data);
        setPayments((p.data || []).slice(0, 8));
        setErr("");
      })
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load accounts dashboard.",
        ),
      );
  }, []);
  return (
    <div className="grid min-w-0 gap-4">
      <section className="role-hero college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Accounts</span>
          <h1>Accounts Dashboard</h1>
          <p>
            Live institution fee collection and outstanding balance overview.
          </p>
        </div>
        <div className="hero-badge">{ui.label}</div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="finance-kpis university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm! college:[&>article]:p-4!">
        <article className="min-w-0 rounded-xl border border-current/10 p-4">
          <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
            <Wallet size={19} aria-hidden="true" />
          </span>
          <small>Assigned</small>
          <strong>{money(summary?.assigned)}</strong>
        </article>
        <article className="min-w-0 rounded-xl border border-current/10 p-4">
          <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
            <CircleCheck size={19} aria-hidden="true" />
          </span>
          <small>Collected</small>
          <strong>{money(summary?.collected)}</strong>
        </article>
        <article className="min-w-0 rounded-xl border border-current/10 p-4">
          <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
            <Clock size={19} aria-hidden="true" />
          </span>
          <small>Outstanding</small>
          <strong>{money(summary?.outstanding)}</strong>
        </article>
        <article className="min-w-0 rounded-xl border border-current/10 p-4">
          <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
            <Receipt size={19} aria-hidden="true" />
          </span>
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
      </div>
      <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Recent Payments</b>
          <span>{payments.length}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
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
              {payments.length ? (
                payments.map((x) => (
                  <tr key={x.id}>
                    <td>{x.receipt_no}</td>
                    <td>
                      <b>{x.student_name}</b>
                    </td>
                    <td>
                      {x.fee_title}
                      <br />
                      <small>{x.fee_code}</small>
                    </td>
                    <td>{money(x.amount)}</td>
                    <td>{x.reference || "—"}</td>
                    <td>{new Date(x.paid_at).toLocaleString()}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty-cell">
                    <div className="flex flex-col items-center gap-2 py-5 text-center">
                      <Inbox size={24} aria-hidden="true" />
                      <span>No payments have been recorded.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
