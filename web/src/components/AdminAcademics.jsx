import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
const pretty = (s) =>
  String(s || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
export default function AdminAcademics({ ui }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [type, setType] = useState("ALL"),
    [query, setQuery] = useState(""),
    [form, setForm] = useState({
      unit_type: "CAMPUS",
      name: "",
      code: "",
      parent_id: "",
      campus_id: "1",
      status: "Active",
    });
  const load = () =>
    backend.structure
      .overview()
      .then((r) => setData(r.data))
      .catch((e) =>
        setError(e?.response?.data?.detail || "Unable to load academics."),
      );
  useEffect(() => {
    load();
  }, []);
  const addUnit = async (e) => {
    e.preventDefault();
    try {
      await backend.structure.create({
        ...form,
        campus_id: Number(form.campus_id),
        parent_id: form.parent_id ? Number(form.parent_id) : null,
      });
      setForm({
        unit_type: "CAMPUS",
        name: "",
        code: "",
        parent_id: "",
        campus_id: "1",
        status: "Active",
      });
      setError("");
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to add academic unit.");
    }
  };
  const editUnit = async (x) => {
    const name = prompt("Academic unit name", x.name);
    if (name === null) return;
    const code = prompt("Academic unit code", x.code);
    if (code === null) return;
    const status = prompt("Status: Active / Inactive", x.status);
    if (!status) return;
    try {
      await backend.structure.update(x.id, {
        unit_type: x.unit_type,
        name,
        code,
        parent_id: x.parent_id ?? null,
        campus_id: x.campus_id,
        status,
      });
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to update academic unit.");
    }
  };
  const removeUnit = async (x) => {
    if (!confirm("Delete " + x.name + "?")) return;
    try {
      await backend.structure.remove(x.id);
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to delete academic unit.");
    }
  };
  const types = useMemo(
    () => (data ? Object.keys(data.type_counts).sort() : []),
    [data],
  );
  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.units.filter(
      (x) =>
        (type === "ALL" || x.unit_type === type) &&
        (!q ||
          [x.name, x.code, x.parent, x.unit_type].some((v) =>
            String(v).toLowerCase().includes(q),
          )),
    );
  }, [data, type, query]);
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-5! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>Academics</h1>
          <p>
            Institution-wide academic hierarchy, programs, courses, sections and
            assignment coverage.
          </p>
        </div>
      </section>
      {error && <div className="error">{error}</div>}
      {data && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-violet-200! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm! college:[&>article]:p-4!">
            <article>
              <small>Academic Units</small>
              <strong>{data.summary.units}</strong>
            </article>
            <article>
              <small>Programs</small>
              <strong>{data.summary.programs}</strong>
            </article>
            <article>
              <small>Courses</small>
              <strong>{data.summary.courses}</strong>
            </article>
            <article>
              <small>Sections / Batches</small>
              <strong>{data.summary.sections}</strong>
            </article>
            <article>
              <small>Assigned Students</small>
              <strong>{data.summary.assigned_students}</strong>
            </article>
            <article>
              <small>Assigned Teachers</small>
              <strong>{data.summary.assigned_teachers}</strong>
            </article>
          </div>
          {(data.summary.unassigned_students > 0 ||
            data.summary.unassigned_teachers > 0) && (
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Assignment Attention</b>
                <span>Action required</span>
              </div>
              <p>
                {data.summary.unassigned_students} student(s) and{" "}
                {data.summary.unassigned_teachers} teacher(s) currently have no
                active academic assignment. Use <b>Enrollment & Assignments</b>{" "}
                to connect them.
              </p>
            </section>
          )}
          <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Add Academic Unit</b>
              <span>Build the hierarchy from Campus downward</span>
            </div>
            <form className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!" onSubmit={addUnit}>
              <select
                value={form.unit_type}
                onChange={(e) =>
                  setForm({ ...form, unit_type: e.target.value, parent_id: "" })
                }
              >
                {[
                  "CAMPUS",
                  "SCHOOL_FACULTY",
                  "DEPARTMENT",
                  "PROGRAM",
                  "ACADEMIC_PERIOD",
                  "COURSE",
                  "SECTION_BATCH",
                ].map((x) => (
                  <option key={x} value={x}>
                    {pretty(x)}
                  </option>
                ))}
              </select>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Unit name"
              />
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Unique code"
              />
              <input
                required
                type="number"
                min="1"
                value={form.campus_id}
                onChange={(e) =>
                  setForm({ ...form, campus_id: e.target.value })
                }
                placeholder="Campus ID"
              />
              {form.unit_type !== "CAMPUS" && (
                <select
                  required
                  value={form.parent_id}
                  onChange={(e) =>
                    setForm({ ...form, parent_id: e.target.value })
                  }
                >
                  <option value="">Select parent</option>
                  {data.units.map((x) => (
                    <option key={x.id} value={x.id}>
                      {pretty(x.unit_type)} — {x.name}
                    </option>
                  ))}
                </select>
              )}
              <button>Add Academic Unit</button>
            </form>
          </section>
          <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Academic Catalogue</b>
              <span>{rows.length} visible units</span>
            </div>
            <div className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, code or parent..."
              />
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="ALL">All unit types</option>
                {types.map((x) => (
                  <option key={x} value={x}>
                    {pretty(x)}
                  </option>
                ))}
              </select>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Parent</th>
                    <th>Students</th>
                    <th>Teachers</th>
                    <th>Links</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((x) => (
                      <tr key={x.id}>
                        <td>{pretty(x.unit_type)}</td>
                        <td>
                          <b>{x.name}</b>
                        </td>
                        <td>{x.code}</td>
                        <td>{x.parent}</td>
                        <td>{x.students}</td>
                        <td>{x.teachers}</td>
                        <td>{x.assignments}</td>
                        <td>{x.status}</td>
                        <td>
                          <button type="button" onClick={() => editUnit(x)}>
                            Update
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="9" className="empty-cell text-center">
                        No academic units match these filters.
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
