import { ClipboardList } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function StudentExams({ ui }) {
  const [rows, setRows] = useState([]),
    [err, setErr] = useState("");
  useEffect(() => {
    api
      .get("/api/v1/academic-work", { params: { work_type: "EXAM" } })
      .then((r) => {
        setRows(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load exams."),
      );
  }, []);
  return (
    <div>
      <div className="page-title flex flex-wrap items-center justify-between gap-3 university:mb-4! university:gap-3! school:mb-4! school:gap-3! college:mb-4! college:gap-3!">
        <div>
          <span className="eyebrow">{ui.label} Student</span>
          <h1 className="flex min-w-0 items-center gap-3"><ClipboardList size={24} className="shrink-0" aria-hidden="true"/><span>Exams</span></h1>
          <p>
            View examinations assigned to your enrolled courses and sections.
            Published marks are available separately under Results.
          </p>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="work-grid min-w-0 gap-4 university:grid! university:grid-cols-1! university:xl:grid-cols-2! university:items-start! university:gap-4! school:grid! school:grid-cols-1! school:xl:grid-cols-2! school:items-start! school:gap-4! college:grid! college:grid-cols-1! college:xl:grid-cols-2! college:items-start! college:gap-4!">
        {rows.length ? (
          rows.map((x) => (
            <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!" key={x.id}>
              <div className="panel-title flex items-center justify-between gap-2.5 university:flex-wrap! university:gap-3! university:pb-2! school:flex-wrap! school:gap-3! school:pb-2! college:flex-wrap! college:gap-3! college:pb-2!">
                <b>{x.title}</b>
                <span>{x.status}</span>
              </div>
              <p>{x.description || "No description"}</p>
              <div className="work-meta flex flex-wrap gap-2">
                <span>Maximum Marks: {x.max_marks}</span>
                <span>
                  Scheduled / Due:{" "}
                  {x.due_at ? new Date(x.due_at).toLocaleString() : "—"}
                </span>
              </div>
            </section>
          ))
        ) : (
          <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">No published exams.</section>
        )}
      </div>
    </div>
  );
}
