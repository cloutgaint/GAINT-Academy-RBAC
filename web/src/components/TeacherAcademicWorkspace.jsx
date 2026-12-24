import { BookOpen, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";

export default function TeacherAcademicWorkspace({ title, ui }) {
  const [data, setData] = useState({ classes: [], students: [] }),
    [error, setError] = useState("");
  useEffect(() => {
    backend.teacherRoster()
      .then((r) => {
        setData(r.data);
        setError("");
      })
      .catch((e) =>
        setError(e?.response?.data?.detail || "Unable to load faculty roster."),
      );
  }, []);
  const rows = title === "My Students" ? data.students : data.classes;
  return (
    <div>
      <section className="module-context university:rounded-xl! university:border! university:border-current/10! university:p-4! university:mb-4! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:mb-4! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:mb-4! college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-5! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
 <h1 className="flex min-w-0 items-center gap-3"><BookOpen size={24} className="shrink-0" aria-hidden="true"/><span>{title}</span></h1>
          <p>
            Live faculty assignments and enrolled students from the academic
            structure.
          </p>
        </div>
        <div className="hero-badge">
          {rows.length} {title === "My Students" ? "Students" : "Classes"}
        </div>
      </section>
      {error && <div className="error">{error}</div>}
      {title === "My Classes" ? (
        <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! university:pb-2! school:flex-wrap! school:gap-3! school:pb-2! college:flex-wrap! college:gap-3! college:pb-2! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Assigned Classes</b>
            <span>{data.classes.length} active assignments</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_th]:px-3! university:[&_td]:px-3! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_th]:px-3! school:[&_td]:px-3! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_th]:px-3! college:[&_td]:px-3! college:[&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Class / Course</th>
                  <th>Code</th>
                  <th>Type</th>
                  <th>Assignment</th>
                  <th>Students</th>
                </tr>
              </thead>
              <tbody>
                {data.classes.length ? (
                  data.classes.map((r) => (
                    <tr key={r.assignment_id}>
                      <td>
                        <b>{r.name}</b>
                      </td>
                      <td>{r.code}</td>
                      <td>{r.unit_type.replaceAll("_", " ")}</td>
                      <td>{r.assignment_type.replaceAll("_", " ")}</td>
                      <td>{r.student_count}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
 <td colSpan="5" className="empty-cell"><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} className="opacity-60" aria-hidden="true"/><span>No course or section assignments yet.</span></div></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! university:pb-2! school:flex-wrap! school:gap-3! school:pb-2! college:flex-wrap! college:gap-3! college:pb-2! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>My Students</b>
            <span>{data.students.length} unique enrolled students</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_th]:px-3! university:[&_td]:px-3! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_th]:px-3! school:[&_td]:px-3! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_th]:px-3! college:[&_td]:px-3! college:[&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Assigned Classes</th>
                  <th>Class Count</th>
                </tr>
              </thead>
              <tbody>
                {data.students.length ? (
                  data.students.map((r) => (
                    <tr key={r.student_user_id}>
                      <td>
                        <b>{r.student_name}</b>
                      </td>
                      <td>
                        {r.classes
                          .map((x) => x.name + " (" + x.code + ")")
                          .join(", ")}
                      </td>
                      <td>{r.classes.length}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
 <td colSpan="3" className="empty-cell"><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} className="opacity-60" aria-hidden="true"/><span>No enrolled students found in your assigned classes.</span></div></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
