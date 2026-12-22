import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AdminDashboard({ ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    backend.admin
      .dashboard()
      .then((r) => setD(r.data))
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load institution dashboard.",
        ),
      );
  }, []);
  const s = d?.summary || {};
  const cards = [
    ["Students", s.students],
    ["Active Students", s.active_students],
    ["Teachers", s.teachers],
    ["Active Teachers", s.active_teachers],
    ["Academic Units", s.academic_units],
    ["Open Grievances", s.open_grievances],
    ["Visitors Inside", s.visitors_inside],
    ["Hostel Occupancy", s.hostel_occupancy],
    ["Low Stock", s.low_stock],
    ["Assets Need Attention", s.assets_attention],
  ];
  return (
    <div className={"role-dashboard role-" + ui.label.toLowerCase()}>
      <section className="role-hero">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>{ui.label} Administration</h1>
          <p>
            Institution-wide academic, student, finance and campus operations
            overview.
          </p>
        </div>
        <div className="hero-badge">{ui.label}</div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4!">
            {cards.map(([l, v]) => (
              <article key={l}>
                <small>{l}</small>
                <strong>{v ?? 0}</strong>
              </article>
            ))}
          </div>
          <div className="student-grid">
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
                <b>Finance Snapshot</b>
                <span>Institution</span>
              </div>
              <div className="timeline-list">
                <div className="timeline-row flex flex-wrap items-center justify-between gap-2">
                  <span>Assigned</span>
                  <b>₹{Number(s.fee_assigned || 0).toLocaleString()}</b>
                </div>
                <div className="timeline-row flex flex-wrap items-center justify-between gap-2">
                  <span>Collected</span>
                  <b>₹{Number(s.fee_collected || 0).toLocaleString()}</b>
                </div>
                <div className="timeline-row flex flex-wrap items-center justify-between gap-2">
                  <span>Outstanding</span>
                  <b>
                    ₹
                    {Math.max(
                      0,
                      Number(s.fee_assigned || 0) -
                        Number(s.fee_collected || 0),
                    ).toLocaleString()}
                  </b>
                </div>
              </div>
            </section>
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
                <b>Operations Attention</b>
                <span>Live</span>
              </div>
              <div className="timeline-list">
                <div className="timeline-row flex flex-wrap items-center justify-between gap-2">
                  <span>Open grievances</span>
                  <b>{s.open_grievances}</b>
                </div>
                <div className="timeline-row flex flex-wrap items-center justify-between gap-2">
                  <span>Low-stock items</span>
                  <b>{s.low_stock}</b>
                </div>
                <div className="timeline-row flex flex-wrap items-center justify-between gap-2">
                  <span>Assets requiring attention</span>
                  <b>{s.assets_attention}</b>
                </div>
                <div className="timeline-row flex flex-wrap items-center justify-between gap-2">
                  <span>Visitors currently inside</span>
                  <b>{s.visitors_inside}</b>
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
