import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function ParentEvents({ ui }) {
  const [rows, setRows] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    api
      .get("/api/v1/parents/events")
      .then((r) => {
        setRows(r.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load parent events."),
      );
  }, []);
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Parent / Guardian</span>
          <h1>Events</h1>
          <p>
            Published institution and campus events available to parents and
            guardians.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Upcoming Events</b>
          <span>{rows?.length || 0}</span>
        </div>
        <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Type</th>
                <th>Date</th>
                <th>Time</th>
                <th>Venue</th>
                <th>Organizer</th>
                <th>Registration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows === null ? (
                <tr>
                  <td colSpan="8" className="empty-cell text-center">
                    Loading events...
                  </td>
                </tr>
              ) : rows.length ? (
                rows.map((x) => {
                  const d = new Date(x.starts_at);
                  return (
                    <tr key={x.id}>
                      <td>
                        <b>{x.title}</b>
                      </td>
                      <td>{x.event_type || "—"}</td>
                      <td>{d.toLocaleDateString()}</td>
                      <td>
                        {d.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td>{x.venue || "—"}</td>
                      <td>{x.organizer || "—"}</td>
                      <td>
                        {x.registration_required ? "Required" : "Not Required"}
                      </td>
                      <td>{x.status}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="empty-cell text-center">
                    No published parent events are available.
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
