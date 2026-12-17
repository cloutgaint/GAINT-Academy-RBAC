import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function TeacherSessions({ ui, mode }) {
  const [units, setUnits] = useState([]),
    [sessions, setSessions] = useState([]),
    [unit, setUnit] = useState(""),
    [title, setTitle] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [room, setRoom] = useState(""),
    [selected, setSelected] = useState(null),
    [students, setStudents] = useState([]),
    [err, setErr] = useState("");
  const load = () =>
    Promise.all([
      api.get("/api/v1/my-academics"),
      api.get("/api/v1/class-sessions"),
    ])
      .then(([u, s]) => {
        setUnits(u.data);
        setSessions(s.data);
        if (!unit && u.data[0]) setUnit(String(u.data[0].unit_id));
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load sessions."),
      );
  useEffect(() => {
    load();
  }, []);
  async function create() {
    try {
      await api.post("/api/v1/class-sessions", {
        unit_id: Number(unit),
        title,
        starts_at: start,
        ends_at: end,
        room,
      });
      setTitle("");
      setStart("");
      setEnd("");
      setRoom("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to create class session.");
    }
  }
  async function openAttendance(id) {
    try {
      setSelected(id);
      const r = await api.get("/api/v1/class-sessions/" + id + "/attendance");
      setStudents(r.data);
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to load attendance.");
    }
  }
  async function mark(student, status, currentNote = "") {
    const note = prompt("Attendance note (optional)", currentNote || "");
    if (note === null) return;
    try {
      await api.put("/api/v1/class-sessions/" + selected + "/attendance", {
        student_user_id: student,
        status,
        note,
      });
      openAttendance(selected);
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to mark attendance.");
    }
  }
  async function editSession(s) {
    const title = prompt("Session title", s.title);
    if (title === null) return;
    const starts = prompt(
      "Starts (YYYY-MM-DDTHH:MM)",
      String(s.starts_at).slice(0, 16),
    );
    if (starts === null) return;
    const ends = prompt(
      "Ends (YYYY-MM-DDTHH:MM)",
      String(s.ends_at).slice(0, 16),
    );
    if (ends === null) return;
    const room = prompt("Room", s.room || "");
    if (room === null) return;
    const status = prompt(
      "Status: SCHEDULED / COMPLETED / CANCELLED",
      s.status || "SCHEDULED",
    );
    if (!status) return;
    try {
      await api.put("/api/v1/class-sessions/" + s.id, {
        title,
        starts_at: starts,
        ends_at: ends,
        room,
        status,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update class session.");
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4 university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!mb-4 school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!mb-4 college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!mb-4">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
          <h1>{mode}</h1>
          <p>
            Scheduled sessions and attendance are limited to your assigned
            academic units.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="setup-grid min-w-0 gap-4 university:!grid university:!grid-cols-1 university:xl:!grid-cols-2 university:!items-start university:!gap-4 school:!grid school:!grid-cols-1 school:xl:!grid-cols-2 school:!items-start school:!gap-4 college:!grid college:!grid-cols-1 college:xl:!grid-cols-2 college:!items-start college:!gap-4">
        {mode === "Timetable" && (
          <section className="panel university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
            <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 university:!pb-2 school:!flex-wrap school:!gap-3 school:!pb-2 college:!flex-wrap college:!gap-3 college:!pb-2">
              <b>Schedule Class</b>
              <span>Timetable</span>
            </div>
            <div className="setup-form university:!grid university:!grid-cols-1 university:md:!grid-cols-2 university:!gap-4 university:!items-end university:[&>label]:!grid university:[&>label]:!gap-2 university:[&>label]:!min-w-0 university:[&>label:has(textarea)]:!col-span-full university:[&>button]:!col-span-full university:[&>button]:!justify-self-end university:[&>button]:!w-auto university:[&>button]:!px-5 university:[&>button]:!min-h-11 school:!grid school:!grid-cols-1 school:md:!grid-cols-2 school:!gap-4 school:!items-end school:[&>label]:!grid school:[&>label]:!gap-2 school:[&>label]:!min-w-0 school:[&>label:has(textarea)]:!col-span-full school:[&>button]:!col-span-full school:[&>button]:!justify-self-end school:[&>button]:!w-auto school:[&>button]:!px-5 school:[&>button]:!min-h-11 college:!grid college:!grid-cols-1 college:md:!grid-cols-2 college:!gap-4 college:!items-end college:[&>label]:!grid college:[&>label]:!gap-2 college:[&>label]:!min-w-0 college:[&>label:has(textarea)]:!col-span-full college:[&>button]:!col-span-full college:[&>button]:!justify-self-end college:[&>button]:!w-auto college:[&>button]:!px-5 college:[&>button]:!min-h-11">
              <label>
                Course / Section
                <select value={unit} onChange={(e) => setUnit(e.target.value)}>
                  {units.map((x) => (
                    <option key={x.assignment_id} value={x.unit_id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Session
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Starts
                <input
                  type="datetime-local"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </label>
              <label>
                Ends
                <input
                  type="datetime-local"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
              <label>
                Room
                <input value={room} onChange={(e) => setRoom(e.target.value)} />
              </label>
            </div>
            <button
              className="primary university:!w-auto university:!min-h-11 university:!px-5 university:!rounded-lg school:!w-auto school:!min-h-11 school:!px-5 school:!rounded-lg college:!w-auto college:!min-h-11 college:!px-5 college:!rounded-lg"
              disabled={!unit || !title || !start || !end}
              onClick={create}
            >
              Schedule Session
            </button>
          </section>
        )}
        <section className="panel university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
          <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 university:!pb-2 school:!flex-wrap school:!gap-3 school:!pb-2 college:!flex-wrap college:!gap-3 college:!pb-2">
            <b>Sessions</b>
            <span>{sessions.length}</span>
          </div>
          <div className="session-list">
            {sessions.map((s) => (
              <button
                key={s.id}
                className={
                  selected === s.id ? "session-row selected" : "session-row"
                }
                onClick={() => openAttendance(s.id)}
              >
                <b>{s.title}</b>
                <span>
                  {new Date(s.starts_at).toLocaleString()} ·{" "}
                  {s.room || "Room TBA"} · {s.status}
                </span>
                <span
                  className="table-action"
                  onClick={(e) => {
                    e.stopPropagation();
                    editSession(s);
                  }}
                >
                  Update
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
      {selected && (
        <section className="panel structure-table university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
          <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 university:!pb-2 school:!flex-wrap school:!gap-3 school:!pb-2 college:!flex-wrap college:!gap-3 college:!pb-2">
            <b>Attendance Register</b>
            <span>{students.length} students</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_th]:!px-3 university:[&_td]:!px-3 university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_th]:!px-3 school:[&_td]:!px-3 school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_th]:!px-3 college:[&_td]:!px-3 college:[&_td]:!py-3">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Status</th>
                  <th>Note</th>
                  <th>Mark</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.student_user_id}>
                    <td>
                      <b>{s.student_name}</b>
                    </td>
                    <td>{s.status}</td>
                    <td>{s.note || "—"}</td>
                    <td className="attendance-actions">
                      {["PRESENT", "ABSENT", "LATE", "EXCUSED"].map((v) => (
                        <button
                          key={v}
                          onClick={() => mark(s.student_user_id, v, s.note)}
                        >
                          {v}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
