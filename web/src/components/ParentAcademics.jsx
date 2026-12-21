import React, { useEffect, useState } from "react";
import { api } from "../api";

export default function ParentAcademics({ title, ui }) {
  const [children, setChildren] = useState([]),
    [childId, setChildId] = useState(""),
    [data, setData] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    api
      .get("/api/v1/parents/children")
      .then((r) => {
        setChildren(r.data);
        if (r.data.length) setChildId(String(r.data[0].id));
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load linked children."),
      );
  }, []);
  useEffect(() => {
    if (!childId) return;
    api
      .get("/api/v1/parents/children/" + childId + "/academics")
      .then((r) => {
        setData(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load child academics."),
      );
  }, [childId]);
  const attendance = data?.attendance;
  const rows =
    title === "Attendance"
      ? attendance?.sessions || []
      : title === "Results"
        ? data?.results || []
        : data?.homework || [];
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4">
        <div>
          <span className="eyebrow">{ui.label} • Parent / Guardian</span>
          <h1>{title}</h1>
          <p>
            Live academic information for students linked to your parent
            account.
          </p>
        </div>
        <label>
          Child
          <select value={childId} onChange={(e) => setChildId(e.target.value)}>
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.relationship}
              </option>
            ))}
          </select>
        </label>
      </section>
      {err && <div className="error">{err}</div>}
      {title === "Attendance" && (
        <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4!">
          <article>
            <small>Attendance</small>
            <strong>
              {attendance?.percentage == null
                ? "—"
                : attendance.percentage + "%"}
            </strong>
          </article>
          <article>
            <small>Attended</small>
            <strong>{attendance?.attended || 0}</strong>
          </article>
          <article>
            <small>Excused</small>
            <strong>{attendance?.excused || 0}</strong>
          </article>
        </div>
      )}
      <section className="panel structure-table min-w-0 space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between gap-2.5 university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3!">
          <b>{title}</b>
          <span>{rows.length} records</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                {title === "Attendance" ? (
                  <>
                    <th>Session</th>
                    <th>Date</th>
                    <th>Room</th>
                    <th>Status</th>
                  </>
                ) : title === "Results" ? (
                  <>
                    <th>Exam</th>
                    <th>Marks</th>
                    <th>Percentage</th>
                    <th>Grade</th>
                    <th>Result</th>
                  </>
                ) : (
                  <>
                    <th>Work</th>
                    <th>Type</th>
                    <th>Due</th>
                    <th>Status</th>
                    <th>Score</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((r, i) => (
                  <tr key={r.id || r.exam_id || r.session_id || i}>
                    {title === "Attendance" ? (
                      <>
                        <td>
                          <b>{r.title}</b>
                        </td>
                        <td>{new Date(r.starts_at).toLocaleString()}</td>
                        <td>{r.room || "—"}</td>
                        <td>{r.status}</td>
                      </>
                    ) : title === "Results" ? (
                      <>
                        <td>
                          <b>{r.title}</b>
                        </td>
                        <td>{r.marks}</td>
                        <td>{r.percentage}%</td>
                        <td>{r.grade}</td>
                        <td>{r.result_status}</td>
                      </>
                    ) : (
                      <>
                        <td>
                          <b>{r.title}</b>
                        </td>
                        <td>{r.work_type}</td>
                        <td>
                          {r.due_at ? new Date(r.due_at).toLocaleString() : "—"}
                        </td>
                        <td>{r.status}</td>
                        <td>{r.score ?? "—"}</td>
                      </>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="empty-cell py-6! text-center!">
                    No records available for this child.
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
