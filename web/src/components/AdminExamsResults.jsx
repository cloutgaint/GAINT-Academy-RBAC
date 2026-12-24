import { GraduationCap, Inbox } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
const EXAM_UI = {
  School: {
    title: "Exams & Report Cards",
    assessment: "Exam",
    create: "Create School Exam",
    unit: "Class / Subject",
    person: "Teacher",
    marks: "Marks",
    result: "Report Card Result",
    description:
      "Manage unit tests, term examinations, annual examinations, marks, grades and report-card publication.",
    placeholder: "Unit / Term / Annual exam title",
    search: "Search exam, class, subject or teacher...",
  },
  College: {
    title: "Exams & Results",
    assessment: "Assessment",
    create: "Create College Assessment",
    unit: "Semester / Course",
    person: "Faculty",
    marks: "Marks",
    result: "Semester Result",
    description:
      "Manage internal assessments, practicals, semester examinations, marks, grades and result publication.",
    placeholder: "Internal / Practical / Semester exam title",
    search: "Search assessment, semester, course or faculty...",
  },
  University: {
    title: "Assessments & Results",
    assessment: "Assessment",
    create: "Create University Assessment",
    unit: "Course / Cohort",
    person: "Faculty",
    marks: "Marks / Score",
    result: "Academic Result",
    description:
      "Manage continuous assessment, mid-semester and semester-end examinations, grades and academic result publication.",
    placeholder: "Continuous / Mid / Semester-End assessment title",
    search: "Search assessment, course, cohort or faculty...",
  },
};
export default function AdminExamsResults({ ui }) {
  const labels = EXAM_UI[ui?.label] || EXAM_UI.University;
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState("ALL"),
    [form, setForm] = useState({
      unit_id: "",
      teacher_user_id: "",
      title: "",
      max_marks: "100",
      due_at: "",
    }),
    [register, setRegister] = useState(null);
  const load = () =>
    backend.exams
      .overview()
      .then((r) => {
        setData(r.data);
        setError("");
      })
      .catch((e) =>
        setError(
          e?.response?.data?.detail || "Unable to load exams and results.",
        ),
      );
  useEffect(() => {
    load();
  }, []);
  const createExam = async (e) => {
    e.preventDefault();
    try {
      await backend.exams.create({
        teacher_user_id: form.teacher_user_id,
        unit_id: Number(form.unit_id),
        work_type: "EXAM",
        title: form.title,
        description: "",
        max_marks: Number(form.max_marks),
        due_at: form.due_at || null,
      });
      setForm({
        unit_id: "",
        teacher_user_id: "",
        title: "",
        max_marks: "100",
        due_at: "",
      });
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to create exam.");
    }
  };
  const openResults = async (id) => {
    try {
      const r = await backend.exams.register(id);
      setRegister(r.data);
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to load result register.");
    }
  };
  const saveMarks = async (exam, student, current, currentRemarks) => {
    const marks = prompt("Marks", current ?? "");
    if (marks === null) return;
    const remarks = prompt("Remarks", currentRemarks || "");
    if (remarks === null) return;
    try {
      await backend.exams.saveMarks(exam, {
        student_user_id: student,
        marks: Number(marks),
        remarks,
      });
      openResults(exam);
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to save result.");
    }
  };
  const approve = async (id) => {
    if (
      !confirm(
        "Approve and publish all results for this exam? Published results will be locked.",
      )
    )
      return;
    try {
      await backend.exams.publish(id);
      openResults(id);
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to approve results.");
    }
  };
  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.exams.filter(
      (x) =>
        (status === "ALL" || x.status === status) &&
        (!q ||
          [x.title, x.unit_name, x.teacher_name, x.status].some((v) =>
            String(v || "")
              .toLowerCase()
              .includes(q),
          )),
    );
  }, [data, query, status]);
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-5! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1 className="flex items-center gap-3">
            <GraduationCap size={24} className="shrink-0" aria-hidden="true" />
            {labels.title}
          </h1>
          <p>{labels.description}</p>
        </div>
      </section>
      {error && <div className="error">{error}</div>}
      {data && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-violet-200! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm! college:[&>article]:p-4!">
            <article>
              <small>{labels.assessment}s</small>
              <strong>{data.summary.exams}</strong>
            </article>
            <article>
              <small>Result Records</small>
              <strong>{data.summary.results}</strong>
            </article>
            <article>
              <small>Published</small>
              <strong>{data.summary.published}</strong>
            </article>
            <article>
              <small>Draft</small>
              <strong>{data.summary.draft}</strong>
            </article>
            <article>
              <small>Pass Rate</small>
              <strong>
                {data.summary.pass_rate == null
                  ? "—"
                  : data.summary.pass_rate + "%"}
              </strong>
            </article>
          </div>
          <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>{labels.create}</b>
              <span>
                Assign {labels.person.toLowerCase()} and assessment details
              </span>
            </div>
            <form className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!" onSubmit={createExam}>
              <select
                required
                value={form.unit_id}
                onChange={(e) => setForm({ ...form, unit_id: e.target.value })}
              >
                <option value="">{labels.unit}</option>
                {data.units.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} — {x.code}
                  </option>
                ))}
              </select>
              <select
                required
                value={form.teacher_user_id}
                onChange={(e) =>
                  setForm({ ...form, teacher_user_id: e.target.value })
                }
              >
                <option value="">{labels.person}</option>
                {data.teachers.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} — Campus {x.campus_id}
                  </option>
                ))}
              </select>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={labels.placeholder}
              />
              <input
                required
                type="number"
                min="1"
                value={form.max_marks}
                onChange={(e) =>
                  setForm({ ...form, max_marks: e.target.value })
                }
                placeholder="Maximum marks"
              />
              <input
                type="datetime-local"
                value={form.due_at}
                onChange={(e) => setForm({ ...form, due_at: e.target.value })}
              />
              <button className="w-auto! justify-self-start">
                {labels.create}
              </button>
            </form>
          </section>
          {register && (
            <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>
                  {register.exam.title} — {labels.result} Register
                </b>
                <button type="button" onClick={() => approve(register.exam.id)}>
                  Approve & Publish
                </button>
              </div>
              <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>{labels.marks}</th>
                      <th>Percentage</th>
                      <th>Grade</th>
                      <th>Result</th>
                      <th>Remarks</th>
                      <th>Published</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {register.students.map((x) => (
                      <tr key={x.student_id}>
                        <td>
                          <b>{x.student_name}</b>
                        </td>
                        <td>
                          {x.marks ?? "—"} / {register.exam.max_marks}
                        </td>
                        <td>
                          {x.percentage == null ? "—" : x.percentage + "%"}
                        </td>
                        <td>{x.grade || "—"}</td>
                        <td>{x.result_status || "—"}</td>
                        <td>{x.remarks || "—"}</td>
                        <td>{x.published ? "Yes" : "No"}</td>
                        <td>
                          <button
                            type="button"
                            disabled={x.published}
                            onClick={() =>
                              saveMarks(
                                register.exam.id,
                                x.student_id,
                                x.marks,
                                x.remarks,
                              )
                            }
                          >
                            Enter / Update Marks
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>{labels.assessment} Register</b>
              <span>{rows.length} visible exams</span>
            </div>
            <div className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={labels.search}
              />
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ALL">All statuses</option>
                <option value="AWAITING RESULTS">Awaiting Results</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>{labels.assessment}</th>
                    <th>{labels.unit}</th>
                    <th>{labels.person}</th>
                    <th>Max {labels.marks}</th>
                    <th>Results</th>
                    <th>Pass / Fail</th>
                    <th>Average</th>
                    <th>Publication</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.title}</b>
                          {x.due_at && (
                            <>
                              <br />
                              <small>
                                {new Date(x.due_at).toLocaleString()}
                              </small>
                            </>
                          )}
                        </td>
                        <td>{x.unit_name}</td>
                        <td>{x.teacher_name}</td>
                        <td>{x.max_marks}</td>
                        <td>{x.results}</td>
                        <td>
                          {x.passed} / {x.failed}
                        </td>
                        <td>
                          {x.average_percentage == null
                            ? "—"
                            : x.average_percentage + "%"}
                        </td>
                        <td>
                          <b>{x.status}</b>
                          {x.results > 0 && (
                            <>
                              <br />
                              <small>
                                {x.published}/{x.results} published
                              </small>
                            </>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => openResults(x.id)}
                          >
                            Manage Results
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="9" className="empty-cell">
                        <div className="flex flex-col items-center gap-2 py-5 text-center">
                          <Inbox
                            size={24}
                            className="opacity-60"
                            aria-hidden="true"
                          />
                          <span>No exams match these filters.</span>
                        </div>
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
