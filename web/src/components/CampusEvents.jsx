import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusEvents({ ui }) {
  const empty = {
    title: "",
    event_type: "General",
    venue: "",
    starts_at: "",
    ends_at: "",
    audience_role: "ALL",
    registration_required: false,
    registration_deadline: "",
  };
  const [rows, setRows] = useState([]),
    [form, setForm] = useState(empty),
    [err, setErr] = useState("");
  const load = () =>
    backend.events
      .list()
      .then((r) => setRows(r.data || []))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load events."),
      );
  useEffect(load, []);
  const submit = async (e) => {
    e.preventDefault();
    try {
      await backend.events.create({
        ...form,
        registration_deadline: form.registration_deadline || null,
      });
      setForm(empty);
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to create event.");
    }
  };
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Events</h1>
          <p>Create and monitor events for your campus.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Events</small>
          <strong>{rows.length}</strong>
        </article>
        <article>
          <small>Published</small>
          <strong>{rows.filter((x) => x.status === "Published").length}</strong>
        </article>
        <article>
          <small>Registration Required</small>
          <strong>{rows.filter((x) => x.registration_required).length}</strong>
        </article>
      </div>
      <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Create Campus Event</b>
        </div>
        <form className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!" onSubmit={submit}>
          <input
            required
            minLength="2"
            placeholder="Event title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <input
            placeholder="Event type"
            value={form.event_type}
            onChange={(e) => setForm({ ...form, event_type: e.target.value })}
          />
          <input
            placeholder="Venue"
            value={form.venue}
            onChange={(e) => setForm({ ...form, venue: e.target.value })}
          />
          <input
            required
            type="datetime-local"
            value={form.starts_at}
            onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
          />
          <input
            required
            type="datetime-local"
            value={form.ends_at}
            onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
          />
          <select
            value={form.audience_role}
            onChange={(e) =>
              setForm({ ...form, audience_role: e.target.value })
            }
          >
            <option>ALL</option>
            <option>Student</option>
            <option>Teacher</option>
            <option>Parent / Guardian</option>
          </select>
          <label>
            <input
              type="checkbox"
              checked={form.registration_required}
              onChange={(e) =>
                setForm({ ...form, registration_required: e.target.checked })
              }
            />{" "}
            Registration required
          </label>
          <input
            type="datetime-local"
            value={form.registration_deadline}
            onChange={(e) =>
              setForm({ ...form, registration_deadline: e.target.value })
            }
          />
          <button type="submit">Publish Event</button>
        </form>
      </section>
      <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Campus Events</b>
          <span>{rows.length}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Type</th>
                <th>Starts</th>
                <th>Ends</th>
                <th>Venue</th>
                <th>Audience</th>
                <th>Registration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.title}</b>
                    </td>
                    <td>{x.event_type}</td>
                    <td>{new Date(x.starts_at).toLocaleString()}</td>
                    <td>{new Date(x.ends_at).toLocaleString()}</td>
                    <td>{x.venue || "—"}</td>
                    <td>{x.audience_role}</td>
                    <td>{x.registration_required ? "Required" : "No"}</td>
                    <td>{x.status}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="empty-cell text-center">
                    No campus events.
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
