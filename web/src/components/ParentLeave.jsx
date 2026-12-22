import React, { useEffect, useState } from "react";
import { api } from "../api";import * as backend from "../backend-adapters.js";
export default function ParentLeave({ ui }) {
  const [children, setChildren] = useState([]),
    [child, setChild] = useState(""),
    [rows, setRows] = useState([]),
    [type, setType] = useState("Casual"),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [reason, setReason] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    Promise.all([
      api.get("/api/v1/parents/children"),
      backend.leave.students(),
    ])
      .then(([a, b]) => {
        setChildren(a.data || []);
        setRows(b.data || []);
        if (!child && a.data?.length) setChild(String(a.data[0].id));
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load leave requests."),
      );
  useEffect(() => {
    load();
  }, []);
  async function submit() {
    try {
      await backend.leave.requestForChild( {
        student_user_id: Number(child),
        leave_type: type,
        start_date: start,
        end_date: end,
        reason: reason.trim(),
      });
      setStart("");
      setEnd("");
      setReason("");
      setMsg("Leave request submitted.");
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to submit leave request.");
    }
  }
  return (
    <div>
      <section className="module-context">
        <div>
          <span className="eyebrow">{ui.label} • Parent / Guardian</span>
          <h1>Leave Request</h1>
          <p>Request student leave for a child linked to your account.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid">
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
            <b>New Leave Request</b>
            <span>Linked children only</span>
          </div>
          <div className="setup-form">
            <label>
              Child
              <select value={child} onChange={(e) => setChild(e.target.value)}>
                {children.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} — {x.relationship}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Leave Type
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {["Casual", "Sick", "Emergency", "Other"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              From
              <input
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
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
            disabled={!child || !start || !end || !reason.trim()}
            onClick={submit}
          >
            Submit Leave Request
          </button>
        </section>
        <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
            <b>Leave History</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Type</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Reviewer Note</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.student_name}</b>
                      </td>
                      <td>{x.leave_type}</td>
                      <td>{new Date(x.start_date).toLocaleDateString()}</td>
                      <td>{new Date(x.end_date).toLocaleDateString()}</td>
                      <td>{x.reason}</td>
                      <td>{x.status}</td>
                      <td>{x.reviewer_note || "—"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="empty-cell text-center">
                      No leave requests submitted yet.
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
