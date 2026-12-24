import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AdminEvents({ ui }) {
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
  const [data, setData] = useState(null),
    [form, setForm] = useState(empty),
    [error, setError] = useState(""),
    [query, setQuery] = useState("");
  const load = () =>
    backend.admin
      .events()
      .then((r) => {
        setData(r.data);
        setError("");
      })
      .catch((e) =>
        setError(e?.response?.data?.detail || "Unable to load events."),
      );
  useEffect(() => {
    load();
  }, []);
  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.toLowerCase();
    return data.events.filter(
      (x) =>
        !q ||
        [x.title, x.event_type, x.venue, x.organizer, x.audience_role].some(
          (v) =>
            String(v || "")
              .toLowerCase()
              .includes(q),
        ),
    );
  }, [data, query]);
  async function submit(e) {
    e.preventDefault();
    try {
      await backend.events.create({
        ...form,
        registration_deadline: form.registration_deadline || null,
      });
      setForm(empty);
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to publish event.");
    }
  }
  async function edit(x) {
    const title = prompt("Event title", x.title);
    if (title === null) return;
    const status = prompt(
      "Status: Published / Draft / Cancelled / Completed",
      x.status,
    );
    if (!status) return;
    try {
      await backend.events.update(x.id, {
        title,
        event_type: x.event_type,
        venue: x.venue || "",
        starts_at: x.starts_at,
        ends_at: x.ends_at,
        audience_role: x.audience_role,
        registration_required: x.registration_required,
        registration_deadline: x.registration_deadline || null,
        status,
      });
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to update event.");
    }
  }
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>Events</h1>
          <p>
            Create institution events and monitor campus event activity and
            registrations.
          </p>
        </div>
      </section>
      {error && <div className="error">{error}</div>}
      {data && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>Events</small>
              <strong>{data.summary.events}</strong>
            </article>
            <article>
              <small>Published</small>
              <strong>{data.summary.published}</strong>
            </article>
            <article>
              <small>Upcoming</small>
              <strong>{data.summary.upcoming}</strong>
            </article>
            <article>
              <small>Registration Required</small>
              <strong>{data.summary.registration_required}</strong>
            </article>
            <article>
              <small>Registrations</small>
              <strong>{data.summary.registrations}</strong>
            </article>
          </div>
          <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Create Institution Event</b>
              <span>Publishes immediately</span>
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
                onChange={(e) =>
                  setForm({ ...form, event_type: e.target.value })
                }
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
                onChange={(e) =>
                  setForm({ ...form, starts_at: e.target.value })
                }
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
                    setForm({
                      ...form,
                      registration_required: e.target.checked,
                    })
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
          <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Institution Event Register</b>
              <span>{rows.length} visible events</span>
            </div>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search event, venue, organizer or audience..."
            />
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
              <table>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Type</th>
                    <th>Organizer</th>
                    <th>Starts</th>
                    <th>Venue</th>
                    <th>Audience</th>
                    <th>Registrations</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.title}</b>
                      </td>
                      <td>{x.event_type}</td>
                      <td>{x.organizer}</td>
                      <td>{new Date(x.starts_at).toLocaleString()}</td>
                      <td>{x.venue || "—"}</td>
                      <td>{x.audience_role}</td>
                      <td>
                        {x.registration_required
                          ? x.registrations
                          : "Not required"}
                      </td>
                      <td>{x.status}</td>
                      <td>
                        <button type="button" onClick={() => edit(x)}>
                          Update
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
