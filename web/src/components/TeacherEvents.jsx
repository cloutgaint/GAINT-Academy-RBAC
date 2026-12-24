import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function TeacherEvents({ ui }) {
  const [rows, setRows] = useState(null),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    backend.events.list()
      .then((r) => {
        setRows(r.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load teacher events."),
      );
  useEffect(() => {
    load();
  }, []);
  async function register(id) {
    try {
      await backend.events.register(id);
      setMsg("Event registration completed.");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to register for event.");
    }
  }
  return (
 <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4 college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
          <h1>Events</h1>
          <p>
            Published campus and faculty events available to your teacher
            account.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between gap-2.5 college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Teacher Events</b>
          <span>{rows?.length || 0}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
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
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows === null ? (
                <tr>
                  <td colSpan="9" className="empty-cell text-center">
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
                      <td>{x.registration_status}</td>
                      <td>{x.status}</td>
                      <td>
                        {x.registration_required &&
                        x.registration_status === "Not Registered" ? (
                          <button type="button" onClick={() => register(x.id)}>
                            Register
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="empty-cell text-center">
                    No published events are available for your teacher account.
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
