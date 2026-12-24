import {
  Building2,
  GraduationCap,
  UserCheck,
  Users,
  Inbox,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusDashboard({ ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    backend.campus
      .dashboard()
      .then((r) => setD(r.data))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load campus dashboard."),
      );
  }, []);
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Campus Dashboard</h1>
          <p>Live operational overview for your assigned campus.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article className="min-w-0 rounded-xl border border-current/10 p-4">
              <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
                <Building2 size={19} aria-hidden="true" />
              </span>
              <small>Campus</small>
              <strong>#{d.campus_id}</strong>
            </article>
            <article className="min-w-0 rounded-xl border border-current/10 p-4">
              <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
                <GraduationCap size={19} aria-hidden="true" />
              </span>
              <small>Students</small>
              <strong>{d.students.total}</strong>
            </article>
            <article className="min-w-0 rounded-xl border border-current/10 p-4">
              <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
                <UserCheck size={19} aria-hidden="true" />
              </span>
              <small>Active Students</small>
              <strong>{d.students.active}</strong>
            </article>
            <article className="min-w-0 rounded-xl border border-current/10 p-4">
              <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
                <Users size={19} aria-hidden="true" />
              </span>
              <small>Staff</small>
              <strong>{d.staff.total}</strong>
            </article>
            <article className="min-w-0 rounded-xl border border-current/10 p-4">
              <span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5">
                <UserCheck size={19} aria-hidden="true" />
              </span>
              <small>Active Staff</small>
              <strong>{d.staff.active}</strong>
            </article>
          </div>
        </>
      )}
    </div>
  );
}
