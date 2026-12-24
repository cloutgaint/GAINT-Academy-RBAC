import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function ParentGrievance({ ui }) {
  const [rows, setRows] = useState(null),
    [category, setCategory] = useState("General"),
    [priority, setPriority] = useState("Normal"),
    [subject, setSubject] = useState(""),
    [details, setDetails] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    backend.grievances.list()
      .then((r) => {
        setRows(r.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load grievances."),
      );
  useEffect(() => {
    load();
  }, []);
  async function submit() {
    try {
      const r = await backend.grievances.create( {
        category,
        priority,
        subject: subject.trim(),
        details: details.trim(),
      });
      setSubject("");
      setDetails("");
      setMsg("Grievance submitted: " + r.data.ticket_no);
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to submit grievance.");
    }
  }
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:text-white! college:[&_h1]:text-white! college:mb-4! college:[&_p]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Parent / Guardian</span>
          <h1>Grievance</h1>
          <p>Raise and track support requests from your parent account.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid">
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Raise Grievance</b>
            <span>Parent self service</span>
          </div>
          <div className="setup-form college:rounded-xl! college:border! college:border-current/10! college:p-4! college:[&>button]:rounded-full!">
            <label>
              Category
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </label>
            <label>
              Priority
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                {["Low", "Normal", "High", "Urgent"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Subject
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
            <label>
              Details
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
            </label>
          </div>
          <button
            className="primary w-auto! min-h-11! px-5!"
            disabled={!subject.trim() || !details.trim()}
            onClick={submit}
          >
            Submit Grievance
          </button>
        </section>
        <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>My Grievances</b>
            <span>{rows?.length || 0}</span>
          </div>
          <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Category</th>
                  <th>Subject</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Latest Update</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {rows === null ? (
                  <tr>
                    <td colSpan="7" className="empty-cell text-center">
                      Loading grievances...
                    </td>
                  </tr>
                ) : rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.ticket_no}</b>
                      </td>
                      <td>{x.category}</td>
                      <td>{x.subject}</td>
                      <td>{x.priority}</td>
                      <td>{x.status}</td>
                      <td>{x.latest_update || "—"}</td>
                      <td>{new Date(x.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="empty-cell text-center">
                      No grievances submitted yet.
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
