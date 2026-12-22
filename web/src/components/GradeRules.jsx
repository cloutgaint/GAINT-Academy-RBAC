import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function GradeRules({ ui }) {
  const [rows, setRows] = useState([]),
    [form, setForm] = useState({
      name: "",
      min_percentage: "",
      max_percentage: "",
      grade: "",
      grade_point: "",
      result_status: "PASS",
    }),
    [err, setErr] = useState("");
  const load = () =>
    backend.gradeRules
      .list()
      .then((r) => setRows(r.data))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load grade rules."),
      );
  useEffect(() => {
    load();
  }, []);
  const set = (k, v) => setForm((x) => ({ ...x, [k]: v }));
  const valid =
    form.name.trim() &&
    form.grade.trim() &&
    form.min_percentage !== "" &&
    form.max_percentage !== "" &&
    Number(form.min_percentage) >= 0 &&
    Number(form.max_percentage) <= 100 &&
    Number(form.min_percentage) <= Number(form.max_percentage) &&
    (form.grade_point === "" || Number(form.grade_point) >= 0);
  async function add() {
    try {
      await backend.gradeRules.create({
        ...form,
        min_percentage: Number(form.min_percentage),
        max_percentage: Number(form.max_percentage),
        grade_point: form.grade_point === "" ? null : Number(form.grade_point),
      });
      setForm({
        name: "",
        min_percentage: "",
        max_percentage: "",
        grade: "",
        grade_point: "",
        result_status: "PASS",
      });
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save grade rule.");
    }
  }
  async function del(id) {
    await backend.gradeRules.remove(id);
    load();
  }
  return (
    <div>
      <section className="role-hero">
        <div>
          <span className="eyebrow">{ui.label} Academic Policy</span>
          <h1>Grading Scheme</h1>
          <p>
            Configure institution-specific percentage, grade, grade point and
            result rules.
          </p>
        </div>
      </section>
      <div className="setup-grid grid! grid-cols-1! xl:grid-cols-2! gap-4! items-start!">
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="setup-form grid! grid-cols-1! md:grid-cols-2! gap-4! [&>label]:grid! [&>label]:gap-2!">
            <label>
              Rule Name
              <input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </label>
            <label>
              Minimum %
              <input
                type="number"
                min="0"
                max="100"
                value={form.min_percentage}
                onChange={(e) => set("min_percentage", e.target.value)}
              />
            </label>
            <label>
              Maximum %
              <input
                type="number"
                min="0"
                max="100"
                value={form.max_percentage}
                onChange={(e) => set("max_percentage", e.target.value)}
              />
            </label>
            <label>
              Grade
              <input
                value={form.grade}
                onChange={(e) => set("grade", e.target.value)}
              />
            </label>
            <label>
              Grade Point
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.grade_point}
                onChange={(e) => set("grade_point", e.target.value)}
              />
            </label>
            <label>
              Result
              <select
                value={form.result_status}
                onChange={(e) => set("result_status", e.target.value)}
              >
                <option>PASS</option>
                <option>FAIL</option>
              </select>
            </label>
          </div>
          {err && <div className="error">{err}</div>}
          <button
            className="primary w-auto! min-h-11! px-5!"
            disabled={!valid}
            onClick={add}
          >
            Add Grade Rule
          </button>
        </section>
        <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Range</th>
                  <th>Grade</th>
                  <th>Point</th>
                  <th>Result</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.min_percentage}% – {r.max_percentage}%
                    </td>
                    <td>
                      <b>{r.grade}</b>
                    </td>
                    <td>{r.grade_point ?? "—"}</td>
                    <td>{r.result_status}</td>
                    <td>
                      <button
                        className="table-action danger"
                        onClick={() => del(r.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
