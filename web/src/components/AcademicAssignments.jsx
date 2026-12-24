import { GraduationCap, Inbox } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import * as backend from "../backend-adapters.js";
const TYPES = [
  ["ENROLLMENT", "Program / Grade Enrollment"],
  ["COURSE_REGISTRATION", "Course Registration"],
  ["SECTION_ASSIGNMENT", "Section / Batch Assignment"],
  ["FACULTY_ASSIGNMENT", "Faculty Assignment"],
  ["ADVISOR_ASSIGNMENT", "Advisor Assignment"],
];
export default function AcademicAssignments({ ui }) {
  const [users, setUsers] = useState([]),
    [units, setUnits] = useState([]),
    [rows, setRows] = useState([]),
    [userId, setUserId] = useState(""),
    [unitId, setUnitId] = useState(""),
    [type, setType] = useState("ENROLLMENT"),
    [msg, setMsg] = useState(""),
    [err, setErr] = useState("");
  async function load() {
    try {
      setErr("");
      const [u, s, a] = await Promise.all([
        api.get("/api/v1/users"),
        backend.structure.list(),
        backend.allocations.list(),
      ]);
      setUsers(u.data.filter((x) => ["Student", "Teacher"].includes(x.role)));
      setUnits(s.data);
      setRows(a.data);
    } catch (e) {
      setErr(
        e?.response?.data?.detail || "Unable to load academic assignments.",
      );
    }
  }
  useEffect(() => {
    load();
  }, []);
  const selected = useMemo(
    () => users.find((x) => x.id === Number(userId)),
    [users, userId],
  );
  const allowedTypes = useMemo(
    () =>
      selected?.role === "Teacher"
        ? TYPES.filter(([v]) =>
            ["FACULTY_ASSIGNMENT", "ADVISOR_ASSIGNMENT"].includes(v),
          )
        : TYPES.filter(([v]) =>
            [
              "ENROLLMENT",
              "COURSE_REGISTRATION",
              "SECTION_ASSIGNMENT",
            ].includes(v),
          ),
    [selected],
  );
  const unitTypes = useMemo(
    () =>
      ({
        ENROLLMENT: ["PROGRAM", "ACADEMIC_PERIOD"],
        COURSE_REGISTRATION: ["COURSE"],
        SECTION_ASSIGNMENT: ["SECTION_BATCH"],
        FACULTY_ASSIGNMENT: ["COURSE", "SECTION_BATCH"],
        ADVISOR_ASSIGNMENT: ["PROGRAM", "SECTION_BATCH"],
      })[type] || [],
    [type],
  );
  const allowedUnits = useMemo(
    () => units.filter((x) => unitTypes.includes(x.unit_type)),
    [units, unitTypes],
  );
  async function add() {
    try {
      setErr("");
      setMsg("");
      await backend.allocations.create({
        user_id: Number(userId),
        unit_id: Number(unitId),
        assignment_type: type,
        status: "Active",
      });
      setMsg("Academic assignment saved.");
      setUnitId("");
      await load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save assignment.");
    }
  }
  async function remove(id) {
    if (!window.confirm("Remove this assignment?")) return;
    try {
      await backend.allocations.remove(id);
      setMsg("Assignment removed.");
      await load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to remove assignment.");
    }
  }
  return (
    <div>
      <section className="role-hero college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} Academic Operations</span>
          <h1 className="flex min-w-0 items-center gap-3">
            <GraduationCap size={24} className="shrink-0" aria-hidden="true" />
            <span>Enrollment & Faculty Assignment</span>
          </h1>
          <p>
            Connect students and faculty to the academic structure configured
            for this institution.
          </p>
        </div>
        <div className="hero-badge">{rows.length} Links</div>
      </section>
      <div className="setup-grid min-w-0 gap-4 university:grid! university:grid-cols-1! university:xl:grid-cols-2! university:items-start! university:gap-4! school:grid! school:grid-cols-1! school:xl:grid-cols-2! school:items-start! school:gap-4! college:grid! college:grid-cols-1! college:xl:grid-cols-2! college:items-start! college:gap-4!">
        <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between gap-2.5 college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Create Assignment</b>
            <span>RBAC controlled</span>
          </div>
          <div className="setup-form min-w-0 gap-3 university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:items-end! university:[&>label]:grid! university:[&>label]:gap-2! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:col-span-full! university:[&>button]:justify-self-end! university:[&>button]:w-auto! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:items-end! school:[&>label]:grid! school:[&>label]:gap-2! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:col-span-full! school:[&>button]:justify-self-end! school:[&>button]:w-auto! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:items-end! college:[&>label]:grid! college:[&>label]:gap-2! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:col-span-full! college:[&>button]:justify-self-end! college:[&>button]:w-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!">
            <label>
              Student / Faculty
              <select
                value={userId}
                onChange={(e) => {
                  const id = e.target.value;
                  setUserId(id);
                  setUnitId("");
                  const role = users.find((x) => x.id === Number(id))?.role;
                  setType(
                    role === "Teacher" ? "FACULTY_ASSIGNMENT" : "ENROLLMENT",
                  );
                }}
              >
                <option value="">Select user</option>
                {users.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name} — {x.role}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Assignment Type
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setUnitId("");
                }}
              >
                {allowedTypes.map(([v, l]) => (
                  <option value={v} key={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Academic Unit
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              >
                <option value="">Select academic unit</option>
                {allowedUnits.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name} — {x.code}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {err && <div className="error">{err}</div>}
          {msg && <div className="success-message">{msg}</div>}
          <button
            className="primary w-auto! justify-self-start university:w-auto! university:min-h-11! university:px-5! school:w-auto! school:min-h-11! school:px-5! college:w-auto! college:min-h-11! college:px-5!"
            disabled={!userId || !unitId}
            onClick={add}
          >
            Assign
          </button>
        </section>
        <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between gap-2.5 college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Operational Flow</b>
            <span>{ui.label}</span>
          </div>
          <div className="structure-flow">
            <span>Student Admission / Faculty</span>
            <b>↓</b>
            <span>Program / Grade</span>
            <b>↓</b>
            <span>Academic Period</span>
            <b>↓</b>
            <span>Course</span>
            <b>↓</b>
            <span>Section / Batch</span>
          </div>
        </section>
      </div>
      <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between gap-2.5 college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Current Assignments</b>
          <span>{rows.length} records</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Assignment</th>
                <th>Academic Unit</th>
                <th>Type</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-cell text-center">
                    <div className="flex flex-col items-center gap-2 py-5 text-center">
                      <Inbox
                        size={24}
                        className="opacity-60"
                        aria-hidden="true"
                      />
                      <span>No assignments configured.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <b>{r.user_name}</b>
                    </td>
                    <td>{r.user_role}</td>
                    <td>{r.assignment_type.replaceAll("_", " ")}</td>
                    <td>{r.unit_name}</td>
                    <td>{r.unit_type.replaceAll("_", " ")}</td>
                    <td>{r.status}</td>
                    <td>
                      <button
                        className="table-action danger"
                        onClick={() => remove(r.id)}
                      >
                        Remove
                      </button>
                    </td>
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
