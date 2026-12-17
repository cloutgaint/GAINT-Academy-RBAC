import { FileText, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api";

export default function TeacherNotes({ ui }) {
  const [roster, setRoster] = useState({ classes: [], students: [] }),
    [rows, setRows] = useState([]),
    [student, setStudent] = useState(""),
    [unit, setUnit] = useState(""),
    [subject, setSubject] = useState(""),
    [note, setNote] = useState(""),
    [visibility, setVisibility] = useState("PRIVATE"),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    Promise.all([
      api.get("/api/v1/teacher-roster"),
      api.get("/api/v1/teacher/notes"),
    ])
      .then(([r, n]) => {
        setRoster(r.data);
        setRows(n.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load teacher notes."),
      );
  useEffect(() => {
    load();
  }, []);
  const selected = roster.students.find(
    (x) => String(x.student_user_id) === student,
  );
  useEffect(() => {
    if (
      selected?.classes?.length &&
      !selected.classes.some((x) => String(x.unit_id) === unit)
    )
      setUnit(String(selected.classes[0].unit_id));
  }, [student, roster]);
  async function edit(x) {
    const subject = prompt("Subject", x.subject);
    if (subject === null) return;
    const note = prompt("Note", x.note);
    if (note === null) return;
    const visibility = prompt(
      "Visibility: PRIVATE / STUDENT / GUARDIAN",
      x.visibility,
    );
    if (!visibility) return;
    try {
      await api.put("/api/v1/teacher/notes/" + x.id, {
        subject,
        note,
        visibility,
      });
      setMsg("Teacher note updated.");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update teacher note.");
    }
  }
  async function save() {
    try {
      await api.post("/api/v1/teacher/notes", {
        student_user_id: Number(student),
        unit_id: unit ? Number(unit) : null,
        subject: subject.trim(),
        note: note.trim(),
        visibility,
      });
      setSubject("");
      setNote("");
      setMsg("Teacher note saved.");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save teacher note.");
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4 university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!mb-4 school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!mb-4 college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!mb-4">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
          <h1 className="flex min-w-0 items-center gap-3"><FileText size={24} className="shrink-0" aria-hidden="true"/><span>Teacher Notes</span></h1>
          <p>
            Create student-specific notes only for students enrolled in your
            assigned classes.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid min-w-0 gap-4 university:!grid university:!grid-cols-1 university:xl:!grid-cols-2 university:!items-start university:!gap-4 school:!grid school:!grid-cols-1 school:xl:!grid-cols-2 school:!items-start school:!gap-4 college:!grid college:!grid-cols-1 college:xl:!grid-cols-2 college:!items-start college:!gap-4">
        <section className="panel university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
          <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 university:!pb-2 school:!flex-wrap school:!gap-3 school:!pb-2 college:!flex-wrap college:!gap-3 college:!pb-2">
            <b>New Student Note</b>
            <span>Teacher scoped</span>
          </div>
          <div className="setup-form min-w-0 gap-3 university:!grid university:!grid-cols-1 university:md:!grid-cols-2 university:!gap-4 university:!items-end university:[&>label]:!grid university:[&>label]:!gap-2 university:[&>label]:!min-w-0 university:[&>label:has(textarea)]:!col-span-full university:[&>button]:!col-span-full university:[&>button]:!justify-self-end university:[&>button]:!w-auto university:[&>button]:!px-5 university:[&>button]:!min-h-11 school:!grid school:!grid-cols-1 school:md:!grid-cols-2 school:!gap-4 school:!items-end school:[&>label]:!grid school:[&>label]:!gap-2 school:[&>label]:!min-w-0 school:[&>label:has(textarea)]:!col-span-full school:[&>button]:!col-span-full school:[&>button]:!justify-self-end school:[&>button]:!w-auto school:[&>button]:!px-5 school:[&>button]:!min-h-11 college:!grid college:!grid-cols-1 college:md:!grid-cols-2 college:!gap-4 college:!items-end college:[&>label]:!grid college:[&>label]:!gap-2 college:[&>label]:!min-w-0 college:[&>label:has(textarea)]:!col-span-full college:[&>button]:!col-span-full college:[&>button]:!justify-self-end college:[&>button]:!w-auto college:[&>button]:!px-5 college:[&>button]:!min-h-11">
            <label>
              Student
              <select
                value={student}
                onChange={(e) => setStudent(e.target.value)}
              >
                <option value="">Select student</option>
                {roster.students.map((x) => (
                  <option key={x.student_user_id} value={x.student_user_id}>
                    {x.student_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Class / Course
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                disabled={!selected}
              >
                <option value="">Select class</option>
                {(selected?.classes || []).map((x) => (
                  <option key={x.unit_id} value={x.unit_id}>
                    {x.name} ({x.code})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subject
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
            <label>
              Visibility
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
              >
                <option value="PRIVATE">Private</option>
                <option value="STUDENT">Student</option>
                <option value="GUARDIAN">Guardian</option>
              </select>
            </label>
            <label>
              Note
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
          <button
            className="primary !w-auto justify-self-start university:!w-auto university:!min-h-11 university:!px-5 university:!rounded-lg school:!w-auto school:!min-h-11 school:!px-5 school:!rounded-lg college:!w-auto college:!min-h-11 college:!px-5 college:!rounded-lg"
            disabled={!student || !unit || !subject.trim() || !note.trim()}
            onClick={save}
          >
            Save Note
          </button>
        </section>
        <section className="panel structure-table min-w-0 space-y-3 university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
          <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 university:!pb-2 school:!flex-wrap school:!gap-3 school:!pb-2 college:!flex-wrap college:!gap-3 college:!pb-2">
            <b>My Notes</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_th]:!px-3 university:[&_td]:!px-3 university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_th]:!px-3 school:[&_td]:!px-3 school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_th]:!px-3 college:[&_td]:!px-3 college:[&_td]:!py-3">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Note</th>
                  <th>Visibility</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.student_name}</b>
                      </td>
                      <td>{x.unit_name || "—"}</td>
                      <td>{x.subject}</td>
                      <td>{x.note}</td>
                      <td>{x.visibility}</td>
                      <td>{new Date(x.created_at).toLocaleString()}</td>
                      <td>
                        <button type="button" onClick={() => edit(x)}>
                          Update
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="empty-cell text-center"><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} className="opacity-60" aria-hidden="true"/><span>No teacher notes created yet.</span></div></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
