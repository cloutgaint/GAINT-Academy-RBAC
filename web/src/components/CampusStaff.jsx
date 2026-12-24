import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusStaff({ ui }) {
  const [rows, setRows] = useState([]),
    [q, setQ] = useState(""),
    [role, setRole] = useState("ALL"),
    [err, setErr] = useState("");
  useEffect(() => {
    backend.campus
      .staff()
      .then((r) => setRows(r.data || []))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load campus staff."),
      );
  }, []);
  const roles = [...new Set(rows.map((x) => x.role))].sort();
  const filtered = useMemo(
    () =>
      rows.filter(
        (x) =>
          (role === "ALL" || x.role === role) &&
          (x.name + " " + x.email + " " + x.role)
            .toLowerCase()
            .includes(q.toLowerCase()),
      ),
    [rows, q, role],
  );
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Staff</h1>
          <p>View staff assigned to your campus.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Total Staff</small>
          <strong>{rows.length}</strong>
        </article>
        <article>
          <small>Active</small>
          <strong>{rows.filter((x) => x.is_active).length}</strong>
        </article>
        <article>
          <small>Teachers</small>
          <strong>{rows.filter((x) => x.role === "Teacher").length}</strong>
        </article>
        <article>
          <small>Inactive</small>
          <strong>{rows.filter((x) => !x.is_active).length}</strong>
        </article>
      </div>
      <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Campus Staff Directory</b>
          <span>{filtered.length} shown</span>
        </div>
        <div className="toolbar university:flex! university:flex-wrap! university:items-center! university:gap-3! school:flex! school:flex-wrap! school:items-center! school:gap-3! college:flex! college:flex-wrap! college:items-center! college:gap-3!">
          <input
            className="search-input"
            placeholder="Search staff"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="ALL">All roles</option>
            {roles.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Staff</th>
                <th>Email</th>
                <th>Role</th>
                <th>Campus</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length ? (
                filtered.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.name}</b>
                    </td>
                    <td>{x.email}</td>
                    <td>{x.role}</td>
                    <td>#{x.campus_id}</td>
                    <td>{x.is_active ? "Active" : "Inactive"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="empty-cell text-center">
                    No staff found for this campus.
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
