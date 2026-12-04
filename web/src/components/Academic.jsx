import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function Academic({ user, title }) {
  const admin = user.role === "Institution Admin",
    write = admin || user.role === "Teacher",
    roster = write || user.role === "Campus Admin",
    showAttendance = title === "Attendance" || title === "Campus Attendance";
  const [groups, setGroups] = useState([]),
    [gid, setGid] = useState(""),
    [users, setUsers] = useState([]),
    [students, setStudents] = useState([]),
    [rows, setRows] = useState([]),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
      name: "",
      code: "",
      academic_year: "",
      campus_id: user.campus_id,
    }),
    [uid, setUid] = useState(""),
    [student, setStudent] = useState(""),
    [day, setDay] = useState(""),
    [status, setStatus] = useState("Present");
  async function load() {
    setGroups((await api.get("/api/v1/academic/groups")).data);
    if (admin) setUsers((await api.get("/api/v1/users")).data);
  }
  async function detail(id) {
    if (!id) return;
    setRows(
      (await api.get("/api/v1/academic/groups/" + id + "/attendance")).data,
    );
    if (roster)
      setStudents(
        (await api.get("/api/v1/academic/groups/" + id + "/students")).data,
      );
  }
  useEffect(() => {
    load().catch(() => setMsg("Unable to load academic groups"));
  }, []);
  useEffect(() => {
    setRows([]);
    setStudents([]);
    setStudent("");
    detail(gid).catch(() => setMsg("Unable to load group"));
  }, [gid]);
  async function run(fn) {
    setBusy(true);
    setMsg("");
    try {
      await fn();
      await load();
      await detail(gid);
      setMsg("Saved successfully");
    } catch (e) {
      setMsg(
        typeof e.response?.data?.detail === "string"
          ? e.response.data.detail
          : "Request failed",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h1>{title}</h1>
      <p role="status">{msg}</p>
      {admin && title === "Academics" && (
        <form
          className="record-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              api.post("/api/v1/academic/groups", {
                ...form,
                campus_id: Number(form.campus_id),
              }),
            );
          }}
        >
          {Object.keys(form).map((k) => (
            <label key={k}>
              {k.replaceAll("_", " ")}
              <input
                required
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              />
            </label>
          ))}
          <button disabled={busy}>Create academic group</button>
        </form>
      )}
      <label>
        Academic group
        <select value={gid} onChange={(e) => setGid(e.target.value)}>
          <option value="">Select group</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} — {g.academic_year}
            </option>
          ))}
        </select>
      </label>
      {gid && admin && title === "Academics" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              api.post("/api/v1/academic/groups/" + gid + "/allocations", {
                user_id: Number(uid),
              }),
            );
          }}
        >
          <label>
            Allocate teacher or student
            <select
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
            >
              <option value="">Select account</option>
              {users
                .filter(
                  (u) => u.is_active && ["Teacher", "Student"].includes(u.role),
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.role}
                  </option>
                ))}
            </select>
          </label>
          <button disabled={busy}>Allocate</button>
        </form>
      )}
      {gid && admin && title === "Academics" && <GroupPlacement gid={gid} />}
      {gid && roster && (
        <>
          <h3>Enrolled students</h3>
          {students.length ? (
            <ul className="plain-list">
              {students.map((s) => (
                <li key={s.id}>{s.name}</li>
              ))}
            </ul>
          ) : (
            <p>No students enrolled.</p>
          )}
        </>
      )}
      {gid && write && title === "Attendance" && (
        <form
          className="record-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              api.post("/api/v1/academic/groups/" + gid + "/attendance", {
                student_id: Number(student),
                day,
                status,
              }),
            );
          }}
        >
          <label>
            Student
            <select
              required
              value={student}
              onChange={(e) => setStudent(e.target.value)}
            >
              <option value="">Select student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              required
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["Present", "Absent", "Late", "Excused"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button disabled={busy}>Save attendance</button>
        </form>
      )}
      {gid && showAttendance && (
        <div className="table-scroll">
          <table>
            <caption className="sr-only">Attendance records</caption>
            <thead>
              <tr>
                <th>Student</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.student_id + ":" + a.day}>
                  <td>
                    {students.find((s) => s.id === a.student_id)?.name ||
                      (a.student_id === user.id
                        ? user.name
                        : "Student " + a.student_id)}
                  </td>
                  <td>{a.day}</td>
                  <td>{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p>No attendance recorded yet.</p>}
        </div>
      )}
    </section>
  );
}

function GroupPlacement({ gid }) {
  const [h, setH] = useState(null),
    [node, setNode] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const r = await api.get("/api/v1/hierarchy");
    setH(r.data);
    setNode(
      String(
        r.data.placements.find((p) => String(p.group_id) === String(gid))
          ?.node_id || "",
      ),
    );
  }
  useEffect(() => {
    load().catch(() => {});
  }, [gid]);
  if (!h || !h.levels.length) return null;
  const leaf = h.levels.at(-1),
    byId = Object.fromEntries(h.nodes.map((n) => [n.id, n]));
  const path = (n) => {
    const parts = [];
    while (n) {
      parts.unshift(n.name);
      n = byId[n.parent_id];
    }
    return parts.join(" › ");
  };
  return (
    <form
      className="record-form form-grid"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        setMsg("");
        api
          .put("/api/v1/academic/groups/" + gid + "/placement", {
            node_id: node ? Number(node) : null,
          })
          .then(() => setMsg("Placement saved"))
          .catch((e) =>
            setMsg(
              typeof e.response?.data?.detail === "string"
                ? e.response.data.detail
                : "Request failed",
            ),
          )
          .finally(() => setBusy(false));
      }}
    >
      <label>
        {leaf} in hierarchy
        <select value={node} onChange={(e) => setNode(e.target.value)}>
          <option value="">Not placed</option>
          {h.nodes
            .filter((n) => n.level === leaf)
            .map((n) => (
              <option key={n.id} value={n.id}>
                {path(n)}
              </option>
            ))}
        </select>
      </label>
      <div className="form-actions">
        <button disabled={busy}>Save placement</button>
      </div>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
