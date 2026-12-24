import { ClipboardList } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
const KIND = { Homework: "HOMEWORK", Assignments: "ASSIGNMENT", Exams: "EXAM" };
export default function AcademicWorkStudent({ title, ui }) {
  const kind = KIND[title],
    [rows, setRows] = useState([]),
    [text, setText] = useState({}),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    backend.work
      .list({ params: { work_type: kind } })
      .then((r) => {
        setRows(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load academic work."),
      );
  useEffect(() => {
    load();
  }, [kind]);
  async function submit(id) {
    try {
      await backend.work.submit(id, { submission_text: text[id] || "" });
      setText((v) => ({ ...v, [id]: "" }));
      setMsg("Submission saved successfully.");
      setErr("");
      load();
    } catch (e) {
      setMsg("");
      setErr(e?.response?.data?.detail || "Unable to submit.");
    }
  }
  return (
    <div>
      <div className="page-title college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} Student</span>
          <h1 className="flex min-w-0 items-center gap-3">
            <ClipboardList size={24} className="shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </h1>
          <p>Published work from your enrolled courses and sections.</p>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="work-grid min-w-0 gap-4">
        {rows.length ? (
          rows.map((x) => (
            <section
              className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!"
              key={x.id}
            >
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>{x.title}</b>
                <span>{x.status}</span>
              </div>
              <p>{x.description || "No description"}</p>
              <div className="work-meta flex flex-wrap gap-2">
                <span>Max Marks: {x.max_marks}</span>
                <span>
                  Due: {x.due_at ? new Date(x.due_at).toLocaleString() : "—"}
                </span>
              </div>
              {x.submission?.status === "GRADED" ? (
                <div className="grade-box rounded-lg border border-current/10 p-3">
                  <b>
                    {x.submission.marks}/{x.max_marks}
                  </b>
                  <span>Grade {x.submission.grade || "—"}</span>
                  <small>{x.submission.feedback || "No feedback"}</small>
                </div>
              ) : (
                <>
                  <div className="work-meta flex flex-wrap gap-2">
                    <span>Submission: {x.submission?.status || "PENDING"}</span>
                    {x.submission?.submitted_at && (
                      <span>
                        Submitted:{" "}
                        {new Date(x.submission.submitted_at).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {x.due_at && new Date(x.due_at) < new Date() ? (
                    <div className="readonly-note">
                      Submission deadline has passed.
                    </div>
                  ) : (
                    <>
                      <textarea
                        value={text[x.id] || ""}
                        onChange={(e) =>
                          setText((v) => ({ ...v, [x.id]: e.target.value }))
                        }
                        placeholder="Enter your submission"
                      />
                      <button
                        className="primary w-auto! justify-self-start min-h-11! px-5!"
                        disabled={!(text[x.id] || "").trim()}
                        onClick={() => submit(x.id)}
                      >
                        {x.submission ? "Resubmit" : "Submit"}
                      </button>
                    </>
                  )}
                </>
              )}
            </section>
          ))
        ) : (
          <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            No published {title.toLowerCase()}.
          </section>
        )}
      </div>
    </div>
  );
}
