import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
const money = (n) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export default function AccountsReconciliation({ ui }) {
  const [rows, setRows] = useState([]),
    [date, setDate] = useState(""),
    [bank, setBank] = useState(""),
    [reference, setReference] = useState(""),
    [notes, setNotes] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    backend.finance
      .reconciliations()
      .then((r) => {
        setRows(r.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load reconciliations."),
      );
  useEffect(() => {
    load();
  }, []);
  async function submit() {
    try {
      const r = await backend.finance.reconcile({
        reconciliation_date: date,
        bank_amount: Number(bank),
        reference: reference.trim(),
        notes: notes.trim(),
      });
      setMsg("Reconciliation recorded: " + r.data.status);
      setDate("");
      setBank("");
      setReference("");
      setNotes("");
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to reconcile.");
    }
  }
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Accounts</span>
          <h1>Reconciliation</h1>
          <p>
            Compare recorded net collections with the verified bank amount for a
            day.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && (
        <div className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <p>{msg}</p>
        </div>
      )}
      <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="setup-form college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!">
          <label>
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Bank Amount
            <input
              type="number"
              min="0"
              step="0.01"
              value={bank}
              onChange={(e) => setBank(e.target.value)}
            />
          </label>
          <label>
            Statement Reference
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <label>
            Notes
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
        </div>
        <button
          className="primary w-auto! min-h-11! px-5!"
          disabled={!date || bank === "" || Number(bank) < 0}
          onClick={submit}
        >
          Reconcile Day
        </button>
      </section>
      <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Expected Net</th>
                <th>Bank</th>
                <th>Difference</th>
                <th>Status</th>
                <th>Reference</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>
                      {new Date(x.reconciliation_date).toLocaleDateString()}
                    </td>
                    <td>{money(x.expected_amount)}</td>
                    <td>{money(x.bank_amount)}</td>
                    <td>{money(x.difference)}</td>
                    <td>{x.status}</td>
                    <td>{x.reference || "—"}</td>
                    <td>{x.notes || "—"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="empty-cell text-center">
                    No reconciliations recorded.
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
