import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function TeacherLeave({ ui }) {
  const [rows, setRows] = useState(null),
    [type, setType] = useState("Casual"),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [reason, setReason] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    api
      .get("/api/v1/teacher/leave")
      .then((r) => {
        setRows(r.data || []);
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
      await api.post("/api/v1/teacher/leave", {
        leave_type: type,
        start_date: start,
        end_date: end,
        reason: reason.trim(),
      });
      setStart("");
      setEnd("");
      setReason("");
      setMsg("Leave request submitted.");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to submit leave request.");
    }
  }
  const date = (v) => (v ? new Date(v).toLocaleDateString() : "—");
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
          <h1>Leave</h1>
          <p>Submit and track your leave requests.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid min-w-0 gap-4">
        <section className="panel">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>Request Leave</b>
            <span>Self service</span>
          </div>
          <div className="setup-form">
            <label>
              Leave Type
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {["Casual", "Sick", "Earned", "Emergency", "Other"].map((x) => (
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
            className="primary"
            disabled={!start || !end || !reason.trim()}
            onClick={submit}
          >
            Submit Leave Request
          </button>
        </section>
        <section className="panel structure-table">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>My Leave Requests</b>
            <span>{rows?.length || 0}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Reviewer Note</th>
                </tr>
              </thead>
              <tbody>
                {rows === null ? (
                  <tr>
                    <td colSpan="6" className="empty-cell text-center">
                      Loading leave requests...
                    </td>
                  </tr>
                ) : rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.leave_type}</b>
                      </td>
                      <td>{date(x.start_date)}</td>
                      <td>{date(x.end_date)}</td>
                      <td>{x.reason}</td>
                      <td>{x.status}</td>
                      <td>{x.reviewer_note || "—"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="empty-cell text-center">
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
