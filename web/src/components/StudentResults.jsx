import { GraduationCap, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function StudentResults({ ui }) {
  const [data, setData] = useState({ results: [], gpa: null }),
    [err, setErr] = useState("");
  useEffect(() => {
    api
      .get("/api/v1/my-results")
      .then((r) => setData(r.data))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load results."),
      );
  }, []);
  return (
    <div>
      <div className="page-title flex flex-wrap items-center justify-between gap-3 university:!mb-4 university:!gap-3 school:!mb-4 school:!gap-3 college:!mb-4 college:!gap-3">
        <div>
          <span className="eyebrow">{ui.label} Student</span>
          <h1 className="flex min-w-0 items-center gap-3"><GraduationCap size={24} className="shrink-0" aria-hidden="true"/><span>Results & Academic Record</span></h1>
          <p>Only officially published examination results appear here.</p>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:!grid university:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] university:!gap-4 school:!grid school:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] school:!gap-4 college:!grid college:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] college:!gap-4">
        <article>
          <small>Published Results</small>
          <strong>{data.results.length}</strong>
        </article>
        <article>
          <small>GPA</small>
          <strong>{data.gpa ?? "—"}</strong>
        </article>
      </div>
      <section className="panel structure-table min-w-0 space-y-3 university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_th]:!px-3 university:[&_td]:!px-3 university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_th]:!px-3 school:[&_td]:!px-3 school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_th]:!px-3 college:[&_td]:!px-3 college:[&_td]:!py-3">
          <table>
            <thead>
              <tr>
                <th>Course</th>
                <th>Exam</th>
                <th>Marks</th>
                <th>%</th>
                <th>Grade</th>
                <th>Point</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {data.results.length ? (
                data.results.map((r, i) => (
                  <tr key={i}>
                    <td>{r.course}</td>
                    <td>
                      <b>{r.exam}</b>
                    </td>
                    <td>
                      {r.marks}/{r.max_marks}
                    </td>
                    <td>{r.percentage}%</td>
                    <td>{r.grade}</td>
                    <td>{r.grade_point ?? "—"}</td>
                    <td>{r.result_status}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="empty-cell"><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} className="opacity-60" aria-hidden="true"/><span>No published results yet.</span></div></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
