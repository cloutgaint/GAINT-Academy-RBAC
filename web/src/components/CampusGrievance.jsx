import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusGrievance({ ui }) {
  const [rows, setRows] = useState([]),
    [err, setErr] = useState("");
  const load = () =>
    backend.grievances
      .list()
      .then((r) => setRows(r.data || []))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load grievances."),
      );
  useEffect(load, []);
  const review = async (x) => {
    const status = window.prompt(
      "Status: Open, In Progress, Resolved or Closed",
      x.status,
    );
    if (!status) return;
    const note = window.prompt(
      "Update / resolution note",
      x.latest_update || "",
    );
    if (!note || note.trim().length < 2) return;
    try {
      await backend.grievances.update(x.id, {
        status,
        latest_update: note.trim(),
      });
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update grievance.");
    }
  };
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:text-white! college:[&_h1]:text-white! college:mb-4! college:[&_p]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Grievance</h1>
          <p>Review and resolve grievances assigned to your campus.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Total</small>
          <strong>{rows.length}</strong>
        </article>
        <article>
          <small>Open</small>
          <strong>{rows.filter((x) => x.status === "Open").length}</strong>
        </article>
        <article>
          <small>In Progress</small>
          <strong>
            {rows.filter((x) => x.status === "In Progress").length}
          </strong>
        </article>
        <article>
          <small>Resolved / Closed</small>
          <strong>
            {
              rows.filter((x) => ["Resolved", "Closed"].includes(x.status))
                .length
            }
          </strong>
        </article>
      </div>
      <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Campus Grievances</b>
          <span>{rows.length}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Raised By</th>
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
                    <td>{x.creator_name}</td>
                    <td>{x.category}</td>
                    <td title={x.details}>{x.subject}</td>
                    <td>{x.priority}</td>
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
                  <td colSpan="8" className="empty-cell text-center">
                    No grievances for this campus.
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
