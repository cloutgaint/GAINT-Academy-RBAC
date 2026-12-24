import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AdminGrievance({ ui }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState("ALL");
  const load = () =>
    backend.admin
      .grievances()
      .then((r) => {
        setData(r.data);
        setError("");
      })
      .catch((e) =>
        setError(e?.response?.data?.detail || "Unable to load grievances."),
      );
  useEffect(() => {
    load();
  }, []);
  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.toLowerCase();
    return data.grievances.filter(
      (x) =>
        (status === "ALL" || x.status === status) &&
        (!q ||
          [
            x.ticket_no,
            x.creator_name,
            x.creator_role,
            x.category,
            x.subject,
            x.priority,
          ].some((v) =>
            String(v || "")
              .toLowerCase()
              .includes(q),
          )),
    );
  }, [data, query, status]);
  async function review(x) {
    const next = window.prompt(
      "Status: Open, In Progress, Resolved or Closed",
      x.status,
    );
    if (!next) return;
    const note = window.prompt(
      "Update / resolution note",
      x.latest_update || "",
    );
    if (!note || note.trim().length < 2) return;
    try {
      await backend.grievances.update(x.id, {
        status: next,
        latest_update: note.trim(),
      });
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to update grievance.");
    }
  }
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:text-white! college:[&_h1]:text-white! college:mb-4! college:[&_p]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>Grievance</h1>
          <p>
            Institution-wide grievance oversight, escalation and resolution
            across campuses.
          </p>
        </div>
      </section>
      {error && <div className="error">{error}</div>}
      {data && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>Total</small>
              <strong>{data.summary.total}</strong>
            </article>
            <article>
              <small>Open</small>
              <strong>{data.summary.open}</strong>
            </article>
            <article>
              <small>In Progress</small>
              <strong>{data.summary.in_progress}</strong>
            </article>
            <article>
              <small>Resolved / Closed</small>
              <strong>{data.summary.resolved}</strong>
            </article>
            <article>
              <small>Urgent Open</small>
              <strong>{data.summary.urgent}</strong>
            </article>
          </div>
          <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Institution Grievance Register</b>
              <span>{rows.length} visible tickets</span>
            </div>
            <div className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:[&>button]:rounded-full!">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ticket, person, category or subject..."
              />
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ALL">All statuses</option>
                <option>Open</option>
                <option>In Progress</option>
                <option>Resolved</option>
                <option>Closed</option>
              </select>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Raised By</th>
                    <th>Campus</th>
                    <th>Category</th>
                    <th>Subject</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Latest Update</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.ticket_no}</b>
                        </td>
                        <td>
                          {x.creator_name}
                          <br />
                          <small>{x.creator_role}</small>
                        </td>
                        <td>{x.campus_id || "—"}</td>
                        <td>{x.category}</td>
                        <td title={x.details}>{x.subject}</td>
                        <td>
                          <b>{x.priority}</b>
                        </td>
                        <td>{x.status}</td>
                        <td>{x.latest_update || "—"}</td>
                        <td>
                          <button type="button" onClick={() => review(x)}>
                            Review
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="9" className="empty-cell text-center">
                        No grievances match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
