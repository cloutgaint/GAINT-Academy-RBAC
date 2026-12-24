import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
const money = (n) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export default function AccountsConcessions({ ui }) {
  const [fees, setFees] = useState([]),
    [rows, setRows] = useState([]),
    [ledger, setLedger] = useState(""),
    [amount, setAmount] = useState(""),
    [reason, setReason] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    Promise.all([backend.finance.ledger(), backend.finance.concessions()])
      .then(([a, b]) => {
        setFees(
          (a.data || []).filter(
            (x) => x.status !== "CANCELLED" && x.balance > 0,
          ),
        );
        setRows(b.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load concessions."),
      );
  useEffect(() => {
    load();
  }, []);
  const selected = fees.find((x) => String(x.id) === ledger);
  async function submit() {
    try {
      await backend.finance.addConcession({
        ledger_id: Number(ledger),
        amount: Number(amount),
        reason: reason.trim(),
      });
      setLedger("");
      setAmount("");
      setReason("");
      setMsg("Concession applied.");
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to apply concession.");
    }
  }
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Accounts</span>
          <h1>Concessions</h1>
          <p>
            Apply approved fee concessions with a recorded reason and audit
            trail.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid">
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Apply Concession</b>
            <span>Outstanding fees only</span>
          </div>
          <div className="setup-form college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!">
            <label>
              Fee
              <select
                value={ledger}
                onChange={(e) => setLedger(e.target.value)}
              >
                <option value="">Select fee</option>
                {fees.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.fee_code} · Student {x.student_user_id} ·{" "}
                    {money(x.balance)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount
              <input
                type="number"
                min="0.01"
                step="0.01"
                max={selected?.balance}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <label>
              Reason
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          </div>
          <button
            className="primary w-auto! min-h-11! px-5!"
            disabled={
              !selected ||
              Number(amount) <= 0 ||
              Number(amount) > selected.balance ||
              !reason.trim()
            }
            onClick={submit}
          >
            Apply Concession
          </button>
        </section>
        <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Concession History</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Fee</th>
                  <th>Amount</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.student_name}</b>
                      </td>
                      <td>
                        {x.fee_title}
                        <br />
                        <small>{x.fee_code}</small>
                      </td>
                      <td>{money(x.amount)}</td>
                      <td>{x.reason}</td>
                      <td>{x.status}</td>
                      <td>{new Date(x.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="empty-cell text-center">
                      No concessions recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
