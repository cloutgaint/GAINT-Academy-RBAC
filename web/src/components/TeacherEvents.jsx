import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function TeacherEvents({ ui }) {
  const [rows, setRows] = useState(null),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    api
      .get("/api/v1/teacher/events")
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
      await api.post("/api/v1/teacher/events/" + id + "/register");
      setMsg("Event registration completed.");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to register for event.");
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4">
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
      <section className="panel structure-table university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="panel-title flex items-center justify-between gap-2.5">
          <b>Teacher Events</b>
          <span>{rows?.length || 0}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_td]:!py-3">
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
