import { CalendarDays, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function StudentAttendanceTimetable({ title, ui }) {
  const [sessions, setSessions] = useState([]),
    [summary, setSummary] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    const request =
      title === "Attendance"
        ? backend.myAttendance()
        : backend.sessions.list();
    request
      .then((r) => {
        if (title === "Attendance") setSummary(r.data);
        else setSessions(r.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(
          e?.response?.data?.detail ||
            "Unable to load " + title.toLowerCase() + ".",
        ),
      );
  }, [title]);
  const rows = title === "Attendance" ? summary?.sessions || [] : sessions;
  return (
    <div>
      <div className="page-title flex flex-wrap items-center justify-between gap-3 university:mb-4! university:gap-3! school:mb-4! school:gap-3! college:mb-4! college:gap-3! college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-5! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} Student</span>
 <h1 className="flex min-w-0 items-center gap-3"><CalendarDays size={24} className="shrink-0" aria-hidden="true"/><span>{title}</span></h1>
          <p>Live academic records from your enrolled classes.</p>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {title === "Attendance" && (
        <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-violet-200! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm! college:[&>article]:p-4!">
          <article>
            <small>Attendance</small>
            <strong>
              {summary?.percentage == null ? "—" : summary.percentage + "%"}
            </strong>
          </article>
          <article>
            <small>Attended</small>
            <strong>{summary?.attended || 0}</strong>
          </article>
          <article>
            <small>Absent</small>
            <strong>{summary?.absent || 0}</strong>
          </article>
          <article>
            <small>Late</small>
            <strong>{summary?.late || 0}</strong>
          </article>
          <article>
            <small>Excused</small>
            <strong>{summary?.excused || 0}</strong>
          </article>
          <article>
            <small>Counted Sessions</small>
            <strong>{summary?.counted_sessions || 0}</strong>
          </article>
        </div>
      )}
      <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! university:pb-2! school:flex-wrap! school:gap-3! school:pb-2! college:flex-wrap! college:gap-3! college:pb-2! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>{title}</b>
          <span>{rows.length} sessions</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_th]:px-3! university:[&_td]:px-3! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_th]:px-3! school:[&_td]:px-3! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_th]:px-3! college:[&_td]:px-3! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Course / Subject</th>
                <th>Session</th>
                <th>Date & Time</th>
                <th>Faculty</th>
                <th>Room</th>
                {title === "Attendance" && <th>Status</th>}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((s) => (
                  <tr key={s.session_id || s.id}>
                    <td>
                      <b>{s.unit_name || "—"}</b>
                      {s.unit_code && (
                        <>
                          <br />
                          <small>{s.unit_code}</small>
                        </>
                      )}
                    </td>
                    <td>{s.title}</td>
                    <td>{new Date(s.starts_at).toLocaleString()}</td>
                    <td>{s.teacher || "—"}</td>
                    <td>{s.room || "—"}</td>
                    {title === "Attendance" && <td>{s.status}</td>}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={title === "Attendance" ? 6 : 5}
                    className="empty-cell"
 ><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} className="opacity-60" aria-hidden="true"/><span>No class sessions available.</span></div></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
