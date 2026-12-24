import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusVisitors({ ui }) {
  const [rows, setRows] = useState([]),
    [form, setForm] = useState({
      name: "",
      phone: "",
      purpose: "",
      person_to_meet: "",
    }),
    [err, setErr] = useState("");
  const load = () =>
    backend.visitors
      .list()
      .then((r) => setRows(r.data || []))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load visitors."),
      );
  useEffect(load, []);
  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await backend.visitors.create(form);
      setForm({ name: "", phone: "", purpose: "", person_to_meet: "" });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to check in visitor.");
    }
  };
  const checkout = async (id) => {
    try {
      await backend.visitors.update(id, { status: "CHECKED_OUT" });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to check out visitor.");
    }
  };
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Visitors</h1>
          <p>Register and monitor visitors for your campus.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Total Records</small>
          <strong>{rows.length}</strong>
        </article>
        <article>
          <small>Currently Inside</small>
          <strong>
            {rows.filter((x) => x.status === "CHECKED_IN").length}
          </strong>
        </article>
        <article>
          <small>Checked Out</small>
          <strong>
            {rows.filter((x) => x.status === "CHECKED_OUT").length}
          </strong>
        </article>
      </div>
      <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Visitor Check-In</b>
        </div>
        <form className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!" onSubmit={submit}>
          <input
            required
            minLength="2"
            placeholder="Visitor name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <input
            required
            minLength="2"
            placeholder="Purpose"
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
          />
          <input
            placeholder="Person to meet"
            value={form.person_to_meet}
            onChange={(e) =>
              setForm({ ...form, person_to_meet: e.target.value })
            }
          />
          <button type="submit">Check In Visitor</button>
        </form>
      </section>
      <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Visitor Log</b>
          <span>{rows.length} records</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Visitor</th>
                <th>Phone</th>
                <th>Purpose</th>
                <th>Meeting</th>
                <th>Check In</th>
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
                    <td>{x.phone || "—"}</td>
                    <td>{x.purpose}</td>
                    <td>{x.person_to_meet || "—"}</td>
                    <td>
                      {x.checked_in_at
                        ? new Date(x.checked_in_at).toLocaleString()
                        : "—"}
                    </td>
                    <td>{x.status}</td>
                    <td>
                      {x.status === "CHECKED_IN" ? (
                        <button type="button" onClick={() => checkout(x.id)}>
                          Check Out
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="empty-cell text-center">
                    No visitor records for this campus.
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
