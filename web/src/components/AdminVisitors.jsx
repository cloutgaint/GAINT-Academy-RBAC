import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AdminVisitors({ ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState(""),
    [q, setQ] = useState(""),
    [status, setStatus] = useState("ALL"),
    [form, setForm] = useState({
      campus_id: 1,
      name: "",
      phone: "",
      purpose: "",
      person_to_meet: "",
    });
  const load = () =>
    backend.admin
      .visitors()
      .then((r) => {
        setD(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load visitors."),
      );
  useEffect(() => {
    load();
  }, []);
  const rows = useMemo(() => {
    if (!d) return [];
    const s = q.toLowerCase();
    return d.visitors.filter(
      (x) =>
        (status === "ALL" || x.status === status) &&
        (!s ||
          [x.name, x.phone, x.purpose, x.person_to_meet, x.campus_id].some(
            (v) =>
              String(v || "")
                .toLowerCase()
                .includes(s),
          )),
    );
  }, [d, q, status]);
  const submit = async (e) => {
    e.preventDefault();
    try {
      const { campus_id, ...payload } = form;
      await backend.visitors.create({
        ...payload,
        campus_id: Number(campus_id),
      });
      setForm({
        campus_id: 1,
        name: "",
        phone: "",
        purpose: "",
        person_to_meet: "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to check in visitor.");
    }
  };
  const edit = async (x) => {
    const name = prompt("Visitor name", x.name);
    if (name === null) return;
    const phone = prompt("Phone", x.phone || "");
    if (phone === null) return;
    const purpose = prompt("Purpose", x.purpose);
    if (purpose === null) return;
    const person_to_meet = prompt("Person to meet", x.person_to_meet || "");
    if (person_to_meet === null) return;
    try {
      await backend.visitors.update(x.id, {
        name,
        phone,
        purpose,
        person_to_meet,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update visitor.");
    }
  };
  const checkout = async (x) => {
    if (!window.confirm("Check out " + x.name + "?")) return;
    try {
      await backend.visitors.update(x.id, { status: "CHECKED_OUT" });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to check out visitor.");
    }
  };
  const s = d?.summary || {};
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>Visitors</h1>
          <p>
            Monitor and manage visitor check-in and check-out across institution
            campuses.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>Visitor Records</small>
              <strong>{s.visitors}</strong>
            </article>
            <article>
              <small>Currently Checked In</small>
              <strong>{s.checked_in}</strong>
            </article>
            <article>
              <small>Checked Out</small>
              <strong>{s.checked_out}</strong>
            </article>
            <article>
              <small>Campuses</small>
              <strong>{s.campuses}</strong>
            </article>
          </div>
          <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Visitor Check-In</b>
            </div>
            <form className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!" onSubmit={submit}>
              <input
                type="number"
                min="1"
                value={form.campus_id}
                onChange={(e) =>
                  setForm({ ...form, campus_id: e.target.value })
                }
                placeholder="Campus ID"
              />
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Visitor name"
              />
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Phone"
              />
              <input
                required
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="Purpose"
              />
              <input
                value={form.person_to_meet}
                onChange={(e) =>
                  setForm({ ...form, person_to_meet: e.target.value })
                }
                placeholder="Person to meet"
              />
              <button>Check In</button>
            </form>
          </section>
          <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Visitor Register</b>
              <span>{rows.length} visible records</span>
            </div>
            <div className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search visitor, phone, purpose, person or campus..."
              />
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ALL">All statuses</option>
                <option>CHECKED_IN</option>
                <option>CHECKED_OUT</option>
              </select>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>Visitor</th>
                    <th>Campus</th>
                    <th>Phone</th>
                    <th>Purpose</th>
                    <th>Person to Meet</th>
                    <th>Check-In</th>
                    <th>Check-Out</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.name}</b>
                        </td>
                        <td>{x.campus_id}</td>
                        <td>{x.phone || "—"}</td>
                        <td>{x.purpose}</td>
                        <td>{x.person_to_meet || "—"}</td>
                        <td>{new Date(x.checked_in_at).toLocaleString()}</td>
                        <td>
                          {x.checked_out_at
                            ? new Date(x.checked_out_at).toLocaleString()
                            : "—"}
                        </td>
                        <td>{x.status}</td>
                        <td>
                          {x.status === "CHECKED_IN" ? (
                            <>
                              <button type="button" onClick={() => edit(x)}>
                                Update
                              </button>{" "}
                              <button type="button" onClick={() => checkout(x)}>
                                Check Out
                              </button>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="9" className="empty-cell text-center">
                        No visitor records match these filters.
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
