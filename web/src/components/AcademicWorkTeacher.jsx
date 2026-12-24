import { BookOpen, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
const KIND = { Homework: "HOMEWORK", Assignments: "ASSIGNMENT", Exams: "EXAM" };
export default function AcademicWorkTeacher({ title, ui }) {
  const kind = KIND[title],
    [units, setUnits] = useState([]),
    [rows, setRows] = useState([]),
    [unit, setUnit] = useState(""),
    [name, setName] = useState(""),
    [desc, setDesc] = useState(""),
    [marks, setMarks] = useState("100"),
    [due, setDue] = useState(""),
    [err, setErr] = useState("");
  const load = () =>
    Promise.all([
      backend.myAcademics(),
      backend.work.list({ params: { work_type: kind } }),
    ])
      .then(([u, w]) => {
        setUnits(u.data);
        setRows(w.data);
        if (!unit && u.data[0]) setUnit(String(u.data[0].unit_id));
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load academic work."),
      );
  useEffect(() => {
    load();
  }, [kind]);
  async function edit(x) {
    const title = prompt("Title", x.title);
    if (title === null) return;
    const description = prompt("Description", x.description || "");
    if (description === null) return;
    const max_marks = prompt("Maximum marks", String(x.max_marks ?? 0));
    if (max_marks === null) return;
    const n = Number(max_marks);
    if (!Number.isFinite(n) || n < 0) {
      setErr("Maximum marks must be zero or greater.");
      return;
    }
    const due_at = prompt(
      "Due date/time (YYYY-MM-DDTHH:MM, blank for none)",
      x.due_at ? String(x.due_at).slice(0, 16) : "",
    );
    if (due_at === null) return;
    const status = prompt(
      "Status: PUBLISHED / CLOSED / CANCELLED",
      x.status || "PUBLISHED",
    );
    if (!status) return;
    try {
      await backend.work.update(x.id, {
        title,
        description,
        max_marks: n,
        due_at: due_at || null,
        status,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update academic work.");
    }
  }
  async function create() {
    try {
      await backend.work.create({
        unit_id: Number(unit),
        work_type: kind,
        title: name,
        description: desc,
        max_marks: Number(marks) || 0,
        due_at: due || null,
      });
      setName("");
      setDesc("");
      setDue("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to publish.");
    }
  }
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
          <h1 className="flex min-w-0 items-center gap-3">
            <BookOpen size={24} className="shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </h1>
          <p>Publish work only to your assigned course or section.</p>
        </div>
      </section>
      <div className="setup-grid min-w-0 gap-4">
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Publish {title}</b>
            <span>Real academic transaction</span>
          </div>
          <div className="setup-form min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!">
            <label>
              Course / Section
              <select value={unit} onChange={(e) => setUnit(e.target.value)}>
                {units.map((x) => (
                  <option value={x.unit_id} key={x.assignment_id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Title
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Description
              <input value={desc} onChange={(e) => setDesc(e.target.value)} />
            </label>
            <label>
              Maximum Marks
              <input
                type="number"
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
              />
            </label>
            <label>
              Due Date
              <input
                type="datetime-local"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
          </div>
          {err && <div className="error">{err}</div>}
          <button
            className="primary w-auto! justify-self-start min-h-11! px-5!"
            disabled={!unit || !name.trim()}
            onClick={create}
          >
            Publish
          </button>
        </section>
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Published</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Course / Section</th>
                  <th>Maximum Marks</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.title}</b>
                      </td>
                      <td>{x.unit_name || "—"}</td>
                      <td>{x.max_marks ?? "—"}</td>
                      <td>
                        {x.due_at ? new Date(x.due_at).toLocaleString() : "—"}
                      </td>
                      <td>{x.status}</td>
                      <td>
                        <button type="button" onClick={() => edit(x)}>
                          Update
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="empty-cell text-center">
                      <div className="flex flex-col items-center gap-2 py-5 text-center">
                        <Inbox
                          size={24}
                          className="opacity-60"
                          aria-hidden="true"
                        />
                        <span>No published items yet.</span>
                      </div>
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
