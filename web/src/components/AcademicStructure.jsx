import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";

const LABELS = {
  School: [
    ["CAMPUS", "Campus"],
    ["SCHOOL_FACULTY", "School / Wing"],
    ["DEPARTMENT", "Department"],
    ["PROGRAM", "Grade / Program"],
    ["ACADEMIC_PERIOD", "Academic Year / Term"],
    ["COURSE", "Subject"],
    ["SECTION_BATCH", "Class / Section"],
  ],
  College: [
    ["CAMPUS", "Campus"],
    ["SCHOOL_FACULTY", "School / Faculty"],
    ["DEPARTMENT", "Department"],
    ["PROGRAM", "Program"],
    ["ACADEMIC_PERIOD", "Academic Year / Semester"],
    ["COURSE", "Course"],
    ["SECTION_BATCH", "Section / Batch"],
  ],
  University: [
    ["CAMPUS", "Campus"],
    ["SCHOOL_FACULTY", "School / Faculty"],
    ["DEPARTMENT", "Department"],
    ["PROGRAM", "Degree Program"],
    ["ACADEMIC_PERIOD", "Academic Year / Semester"],
    ["COURSE", "Course"],
    ["SECTION_BATCH", "Cohort / Section"],
  ],
  "Training Institute": [
    ["CAMPUS", "Center"],
    ["SCHOOL_FACULTY", "Division"],
    ["DEPARTMENT", "Department"],
    ["PROGRAM", "Program"],
    ["ACADEMIC_PERIOD", "Cohort Period"],
    ["COURSE", "Course"],
    ["SECTION_BATCH", "Batch"],
  ],
};

export default function AcademicStructure({ ui }) {
  const labels = LABELS[ui.label] || LABELS.University;
  const [rows, setRows] = useState([]),
    [type, setType] = useState(labels[0][0]),
    [name, setName] = useState(""),
    [code, setCode] = useState(""),
    [parent, setParent] = useState(""),
    [msg, setMsg] = useState(""),
    [err, setErr] = useState("");
  const load = () =>
    backend.structure
      .list()
      .then((r) => setRows(r.data))
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load academic structure.",
        ),
      );
  useEffect(() => {
    load();
  }, []);
  const parentType = {
    SCHOOL_FACULTY: "CAMPUS",
    DEPARTMENT: "SCHOOL_FACULTY",
    PROGRAM: "DEPARTMENT",
    ACADEMIC_PERIOD: "PROGRAM",
    COURSE: "ACADEMIC_PERIOD",
    SECTION_BATCH: "COURSE",
  }[type];
  const parents = useMemo(
    () => (parentType ? rows.filter((r) => r.unit_type === parentType) : []),
    [rows, parentType],
  );
  async function add() {
    try {
      setErr("");
      setMsg("");
      await backend.structure.create({
        unit_type: type,
        name,
        code,
        parent_id: parent ? Number(parent) : null,
        campus_id: 1,
        status: "Active",
      });
      setName("");
      setCode("");
      setParent("");
      setMsg("Academic unit added.");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to add academic unit.");
    }
  }
  const labelFor = (t) => labels.find((x) => x[0] === t)?.[1] || t;
  return (
    <div>
      <section className="role-hero">
        <div>
          <span className="eyebrow">{ui.label} Configuration</span>
          <h1>Academic Structure</h1>
          <p>
            Build the hierarchy used for academics, enrollment and reporting.
          </p>
        </div>
        <div className="hero-badge">{rows.length} Units</div>
      </section>
      <div className="setup-grid grid! grid-cols-1! xl:grid-cols-2! items-start! gap-4!">
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
            <b>Add Academic Unit</b>
            <span>Institution Admin</span>
          </div>
          <div className="setup-form grid! grid-cols-1! md:grid-cols-2! gap-4! [&>label]:grid! [&>label]:gap-2!">
            <label>
              Unit Type
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setParent("");
                }}
              >
                {labels.map(([v, l]) => (
                  <option value={v} key={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={"Enter " + labelFor(type) + " name"}
              />
            </label>
            <label>
              Code
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Unique academic code"
              />
            </label>
            <label>
              Parent Unit
              <select
                value={parent}
                disabled={!parentType}
                onChange={(e) => setParent(e.target.value)}
              >
                <option value="">
                  {parentType
                    ? "Select " + labelFor(parentType)
                    : "Top level — no parent"}
                </option>
                {parents.map((r) => (
                  <option value={r.id} key={r.id}>
                    {labelFor(r.unit_type)} — {r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {err && <div className="error">{err}</div>}
          {msg && <div className="success-message">{msg}</div>}
          <button
            className="primary w-auto! min-h-11! px-5!"
            disabled={!name.trim() || !code.trim() || (!!parentType && !parent)}
            onClick={add}
          >
            Add Unit
          </button>
        </section>
        <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
          <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
            <b>Recommended Hierarchy</b>
            <span>{ui.label}</span>
          </div>
          <div className="structure-flow">
            {labels.map(([, l], i) => (
              <React.Fragment key={l}>
                <span>{l}</span>
                {i < labels.length - 1 && <b>↓</b>}
              </React.Fragment>
            ))}
          </div>
        </section>
      </div>
      <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
          <b>Configured Structure</b>
          <span>{rows.length} records</span>
        </div>
        <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Name</th>
                <th>Code</th>
                <th>Parent</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan="5" className="empty-cell text-center">
                    No academic structure configured yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td>{labelFor(r.unit_type)}</td>
                    <td>
                      <b>{r.name}</b>
                    </td>
                    <td>{r.code}</td>
                    <td>
                      {rows.find((x) => x.id === r.parent_id)?.name || "—"}
                    </td>
                    <td>{r.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
