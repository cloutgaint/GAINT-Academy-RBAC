import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AcademicTranscript({ ui, user }) {
  const [data, setData] = useState({ results: [], average_grade_point: null }),
    [err, setErr] = useState("");
  useEffect(() => {
    backend
      .myResults()
      .then((r) => setData(r.data))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load academic record."),
      );
  }, []);
  const title =
    ui.label === "School"
      ? "Report Card"
      : ui.label === "College"
        ? "Grade Sheet"
        : "Academic Record";
  const print = () => window.print();
  return (
    <div className="transcript">
      <section className="transcript-head">
        <div>
          <span className="eyebrow">{ui.institutionName}</span>
          <h1>{title}</h1>
          <p>
            {user.name} · {user.email}
          </p>
        </div>
        <button
          className="primary no-print w-auto! min-h-11! px-5!"
          onClick={print}
        >
          Print / Save PDF
        </button>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4!">
        <article>
          <small>Published Exams</small>
          <strong>{data.results.length}</strong>
        </article>
        <article>
          <small>Average Grade Point</small>
          <strong>{data.average_grade_point ?? data.gpa ?? "—"}</strong>
        </article>
      </div>
      <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Course / Subject</th>
                <th>Assessment</th>
                <th>Marks</th>
                <th>Percentage</th>
                <th>Grade</th>
                <th>Grade Point</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {data.results.length ? (
                data.results.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <b>{r.course}</b>
                    </td>
                    <td>{r.exam}</td>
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
                  <td colSpan="7" className="empty-cell text-center">
                    No published academic results.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <div className="transcript-note">
        This academic record is generated from published examination results in
        GAINT Academy. Average Grade Point is not a credit-weighted GPA.
      </div>
    </div>
  );
}
