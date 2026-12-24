import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusAttendance({ ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    backend.campus
      .attendance()
      .then((r) => setD(r.data))
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load campus attendance.",
        ),
      );
  }, []);
  const s = d?.summary || {};
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Campus Attendance</h1>
          <p>
            Campus-wide student attendance visibility from recorded class
            sessions.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>Records</small>
              <strong>{s.total_records || 0}</strong>
            </article>
            <article>
              <small>Present</small>
              <strong>{s.present || 0}</strong>
            </article>
            <article>
              <small>Absent</small>
              <strong>{s.absent || 0}</strong>
            </article>
            <article>
              <small>Late</small>
              <strong>{s.late || 0}</strong>
            </article>
          </div>
          <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
            <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Recent Attendance</b>
              <span>Latest 200 records</span>
            </div>
            <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Session</th>
                    <th>Status</th>
                    <th>Note</th>
                    <th>Marked At</th>
                  </tr>
                </thead>
                <tbody>
                  {d.entries.length ? (
                    d.entries.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.student_name}</b>
                        </td>
                        <td>#{x.session_id}</td>
                        <td>{x.status}</td>
                        <td>{x.note || "—"}</td>
                        <td>
                          {x.marked_at
                            ? new Date(x.marked_at).toLocaleString()
                            : "—"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="empty-cell text-center">
                        No attendance records for this campus.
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
