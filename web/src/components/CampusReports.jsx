import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusReports({ ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    backend.campus
      .reports()
      .then((r) => setD(r.data))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load campus reports."),
      );
  }, []);
  const cards = d
    ? [
        ["Students", d.people.students, "Active " + d.people.active_students],
        ["Staff", d.people.staff, "Active " + d.people.active_staff],
        [
          "Attendance",
          d.attendance.records,
          "Present " +
            d.attendance.present +
            " • Absent " +
            d.attendance.absent,
        ],
        [
          "Transport",
          d.transport.routes + " routes",
          d.transport.vehicles + " vehicles",
        ],
        ["Visitors", d.visitors.total, d.visitors.inside + " currently inside"],
        ["Inventory", d.inventory.items, d.inventory.low_stock + " low stock"],
        [
          "Assets",
          d.assets.total,
          d.assets.needs_attention + " need attention",
        ],
        ["Events", d.events.total, d.events.published + " published"],
        [
          "Grievances",
          d.grievances.total,
          d.grievances.open + " open • " + d.grievances.resolved + " resolved",
        ],
      ]
    : [];
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:text-white! college:[&_h1]:text-white! college:mb-4! college:[&_p]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Reports</h1>
          <p>Live operational summary for Campus #{d?.campus_id || "—"}.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {!d && !err && (
        <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          Loading campus report...
        </section>
      )}
      {d && (
        <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
          {cards.map(([name, value, note]) => (
            <article key={name}>
              <small>{name}</small>
              <strong>{value}</strong>
              <span>{note}</span>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
