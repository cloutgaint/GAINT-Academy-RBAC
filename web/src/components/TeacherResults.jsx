import React, { useEffect, useState } from "react";
import { api } from "../api";
const RESULT_UI = {
  School: {
    actor: "Teacher",
    title: "Marks & Report Cards",
    assessment: "Exam",
    register: "Report Card Marks Register",
    publish: "Publish Report Card Results",
    description:
      "Enter student marks for school examinations. Grades follow the institution grading scheme and published report-card results are locked.",
  },
  College: {
    actor: "Faculty",
    title: "Marks & Semester Results",
    assessment: "Assessment",
    register: "Semester Marks Register",
    publish: "Publish Semester Results",
    description:
      "Enter marks for internal, practical and semester assessments. Grades follow the institution grading scheme and published results are locked.",
  },
  University: {
    actor: "Faculty",
    title: "Scores & Academic Results",
    assessment: "Assessment",
    register: "Academic Score Register",
    publish: "Publish Academic Results",
    description:
      "Enter scores for continuous, mid-semester and semester-end assessments. Grades follow the institution grading scheme and published results are locked.",
  },
};
export default function TeacherResults({ ui }) {
  const labels = RESULT_UI[ui?.label] || RESULT_UI.University;
  const [exams, setExams] = useState([]),
    [exam, setExam] = useState(""),
    [students, setStudents] = useState([]),
    [values, setValues] = useState({}),
    [complete, setComplete] = useState(false),
    [published, setPublished] = useState(false),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const loadExams = () =>
    api
      .get("/api/v1/academic-work", { params: { work_type: "EXAM" } })
      .then((r) => {
        setExams(r.data);
        if (!exam && r.data[0]) setExam(String(r.data[0].id));
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load exams."),
      );
  const loadRegister = () => {
    if (!exam) {
      setStudents([]);
      return;
    }
    api
      .get("/api/v1/exams/" + exam + "/results")
      .then((r) => {
        setStudents(r.data.students || []);
        setComplete(!!r.data.complete);
        setPublished(!!r.data.published);
        const next = {};
        (r.data.students || []).forEach((s) => {
          next[s.student_id] = {
            marks: s.marks ?? "",
            remarks: s.remarks || "",
          };
        });
        setValues(next);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load marks register."),
      );
  };
  useEffect(() => {
    loadExams();
  }, []);
  useEffect(() => {
    loadRegister();
  }, [exam]);
  const set = (id, k, v) =>
    setValues((x) => ({ ...x, [id]: { ...(x[id] || {}), [k]: v } }));
  async function save(s) {
    try {
      const v = values[s.student_id] || {};
      const numeric = Number(v.marks);
      if (
        v.marks === "" ||
        !Number.isFinite(numeric) ||
        numeric < 0 ||
        (current?.max_marks != null && numeric > Number(current.max_marks))
      ) {
        setErr("Marks must be between 0 and the exam maximum.");
        return;
      }
      const r = await api.put("/api/v1/exams/" + exam + "/results", {
        student_user_id: s.student_id,
        marks: numeric,
        remarks: v.remarks || "",
      });
      setMsg(
        "Marks saved: " +
          r.data.percentage +
          "% · " +
          r.data.grade +
          " · " +
          r.data.result_status,
      );
      setErr("");
      loadRegister();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save marks.");
    }
  }
  async function publish() {
    try {
      const r = await api.post("/api/v1/exams/" + exam + "/publish");
      setMsg(r.data.published + " results published to students.");
      setErr("");
      loadRegister();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to publish results.");
    }
  }
  const current = exams.find((x) => String(x.id) === exam);
  return (
    <div>
      <section className="module-context university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!mb-4 school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!mb-4 college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!mb-4">
        <div>
          <span className="eyebrow">
            {ui.label} • {labels.actor}
          </span>
          <h1>{labels.title}</h1>
          <p>{labels.description}</p>
        </div>
      </section>
      <section className="panel university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="setup-form university:!grid university:!grid-cols-1 university:md:!grid-cols-2 university:!gap-4 university:!items-end university:[&>label]:!grid university:[&>label]:!gap-2 university:[&>label]:!min-w-0 university:[&>label:has(textarea)]:!col-span-full university:[&>button]:!col-span-full university:[&>button]:!justify-self-end university:[&>button]:!w-auto university:[&>button]:!px-5 university:[&>button]:!min-h-11 school:!grid school:!grid-cols-1 school:md:!grid-cols-2 school:!gap-4 school:!items-end school:[&>label]:!grid school:[&>label]:!gap-2 school:[&>label]:!min-w-0 school:[&>label:has(textarea)]:!col-span-full school:[&>button]:!col-span-full school:[&>button]:!justify-self-end school:[&>button]:!w-auto school:[&>button]:!px-5 school:[&>button]:!min-h-11 college:!grid college:!grid-cols-1 college:md:!grid-cols-2 college:!gap-4 college:!items-end college:[&>label]:!grid college:[&>label]:!gap-2 college:[&>label]:!min-w-0 college:[&>label:has(textarea)]:!col-span-full college:[&>button]:!col-span-full college:[&>button]:!justify-self-end college:[&>button]:!w-auto college:[&>button]:!px-5 college:[&>button]:!min-h-11">
          <label>
            {labels.assessment}
            <select value={exam} onChange={(e) => setExam(e.target.value)}>
              <option value="">Select {labels.assessment.toLowerCase()}</option>
              {exams.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title} · Max {x.max_marks}
                </option>
              ))}
            </select>
          </label>
        </div>
        {err && <div className="error">{err}</div>}
        {msg && <div className="success-message">{msg}</div>}
      </section>
      <section className="panel structure-table university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 university:!pb-2 school:!flex-wrap school:!gap-3 school:!pb-2 college:!flex-wrap college:!gap-3 college:!pb-2">
          <div>
            <b>
              {current?.title || labels.assessment} — {labels.register}
            </b>
            <small>
              {published
                ? "Published & locked"
                : complete
                  ? "Ready to publish"
                  : "Complete all student marks before publishing"}
            </small>
          </div>
          <button
            className="primary university:!w-auto university:!min-h-11 university:!px-5 university:!rounded-lg school:!w-auto school:!min-h-11 school:!px-5 school:!rounded-lg college:!w-auto college:!min-h-11 college:!px-5 college:!rounded-lg"
            disabled={!exam || !students.length || !complete || published}
            onClick={publish}
          >
            {published ? "Published" : labels.publish}
          </button>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_th]:!px-3 university:[&_td]:!px-3 university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_th]:!px-3 school:[&_td]:!px-3 school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_th]:!px-3 college:[&_td]:!px-3 college:[&_td]:!py-3">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Marks</th>
                <th>%</th>
                <th>Grade</th>
                <th>Result</th>
                <th>Remarks</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {students.length ? (
                students.map((s) => (
                  <tr key={s.student_id}>
                    <td>
                      <b>{s.student_name}</b>
                    </td>
                    <td>
                      <input
                        className="marks-input"
                        type="number"
                        min="0"
                        max={current?.max_marks}
                        disabled={s.published}
                        value={values[s.student_id]?.marks ?? ""}
                        onChange={(e) =>
                          set(s.student_id, "marks", e.target.value)
                        }
                      />
                    </td>
                    <td>{s.percentage ?? "—"}</td>
                    <td>{s.grade || "—"}</td>
                    <td>{s.result_status || "—"}</td>
                    <td>
                      <input
                        disabled={s.published}
                        value={values[s.student_id]?.remarks ?? ""}
                        onChange={(e) =>
                          set(s.student_id, "remarks", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <button
                        className="table-action"
                        disabled={
                          s.published ||
                          values[s.student_id]?.marks == null ||
                          values[s.student_id]?.marks === ""
                        }
                        onClick={() => save(s)}
                      >
                        {s.published ? "Locked" : "Save Marks"}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="empty-cell">
                    No enrolled students for this exam.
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
