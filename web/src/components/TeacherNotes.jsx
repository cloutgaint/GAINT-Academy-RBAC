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
      <section className="module-context rounded-xl border p-4">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
          <h1>Teacher Notes</h1>
          <p>
            Create student-specific notes only for students enrolled in your
            assigned classes.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid min-w-0 gap-4">
        <section className="panel">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>New Student Note</b>
            <span>Teacher scoped</span>
          </div>
          <div className="setup-form">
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
            className="primary"
            disabled={!student || !unit || !subject.trim() || !note.trim()}
            onClick={save}
          >
            Save Note
          </button>
        </section>
        <section className="panel structure-table">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>My Notes</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto">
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
                    <td colSpan="7" className="empty-cell text-center">
                      No teacher notes created yet.
                    </td>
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
