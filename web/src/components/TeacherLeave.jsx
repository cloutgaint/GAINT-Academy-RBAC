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
      <div className="setup-grid min-w-0 gap-4 university:grid! university:grid-cols-1! university:xl:grid-cols-2! university:items-start! university:gap-4! school:grid! school:grid-cols-1! school:xl:grid-cols-2! school:items-start! school:gap-4! college:grid! college:grid-cols-1! college:xl:grid-cols-2! college:items-start! college:gap-4!">
        <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>Request Leave</b>
            <span>Self service</span>
          </div>
          <div className="setup-form university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:items-end! university:[&>label]:grid! university:[&>label]:gap-2! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:col-span-full! university:[&>button]:justify-self-end! university:[&>button]:w-auto! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:items-end! school:[&>label]:grid! school:[&>label]:gap-2! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:col-span-full! school:[&>button]:justify-self-end! school:[&>button]:w-auto! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:items-end! college:[&>label]:grid! college:[&>label]:gap-2! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:col-span-full! college:[&>button]:justify-self-end! college:[&>button]:w-auto!">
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
            className="primary university:w-auto! university:min-h-11! university:px-5! school:w-auto! school:min-h-11! school:px-5! college:w-auto! college:min-h-11! college:px-5!"
            disabled={!start || !end || !reason.trim()}
            onClick={submit}
          >
            Submit Leave Request
          </button>
        </section>
        <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>My Leave Requests</b>
            <span>{rows?.length || 0}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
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
