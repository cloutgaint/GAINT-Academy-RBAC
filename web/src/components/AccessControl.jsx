import React, { useEffect, useState } from "react";
import { api } from "../api";

const detail = (e) =>
  typeof e?.response?.data?.detail === "string"
    ? e.response.data.detail
    : "Request failed";
const MEMBER_ROLES = [
  "Teacher",
  "Parent / Guardian",
  "Accounts",
  "HR",
  "Campus Admin",
  "Auditor",
];

function useRunner(reload) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function run(fn, ok = "Saved") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      await reload?.();
      setNotice(ok);
    } catch (e) {
      setError(detail(e));
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    messages: (
      <>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="success-message" role="status">
            {notice}
          </p>
        )}
      </>
    ),
  };
}

export function Memberships({ campuses }) {
  const [rows, setRows] = useState([]),
    [form, setForm] = useState({ email: "", role: "Teacher", campus_id: "" });
  const load = async () =>
    setRows((await api.get("/api/v1/admin/memberships")).data);
  const { busy, run, messages } = useRunner(load);
  useEffect(() => {
    load().catch(() => {});
  }, []);
  const campusName = (c) =>
    campuses.find((x) => x.campus_code === c)?.name || `Campus ${c}`;
  return (
    <section className="panel settings-section" aria-labelledby="acl-members">
      <h2 id="acl-members">Members from other institutions</h2>
      {messages}
      <p>
        Give an existing account from another institution a role here. They
        switch institutions from the sidebar.
      </p>
      <form
        className="record-form form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api.post("/api/v1/admin/memberships", {
              ...form,
              campus_id: Number(
                form.campus_id || campuses[0]?.campus_code || 1,
              ),
            });
            setForm({ ...form, email: "" });
          }, "Member added");
        }}
      >
        <label>
          Email
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label>
          Role here
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            {MEMBER_ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Campus
          <select
            value={form.campus_id}
            onChange={(e) => setForm({ ...form, campus_id: e.target.value })}
          >
            {(campuses.length
              ? campuses
              : [{ campus_code: 1, name: "Campus 1" }]
            ).map((c) => (
              <option key={c.campus_code} value={c.campus_code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="form-actions">
          <button className="primary" disabled={busy}>
            Add member
          </button>
        </div>
      </form>
      {rows.length > 0 && (
        <div className="table-scroll">
          <table>
            <caption className="sr-only">Institution members</caption>
            <thead>
              <tr>
                <th>Name</th>
                <th>Home institution</th>
                <th>Role</th>
                <th>Campus</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.name}
                    <br />
                    <small>{m.email}</small>
                  </td>
                  <td>{m.home_institution}</td>
                  <td>
                    {m.role === "Institution Admin" ? (
                      m.role
                    ) : (
                      <select
                        aria-label={`Role for ${m.name}`}
                        value={m.role}
                        disabled={busy}
                        onChange={(e) =>
                          run(
                            () =>
                              api.patch(`/api/v1/admin/memberships/${m.id}`, {
                                role: e.target.value,
                              }),
                            "Role updated",
                          )
                        }
                      >
                        {MEMBER_ROLES.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>{campusName(m.campus_id)}</td>
                  <td>{m.is_active ? "Active" : "Suspended"}</td>
                  <td>
                    {m.role !== "Institution Admin" && (
                      <button
                        className="table-action"
                        disabled={busy}
                        onClick={() =>
                          run(
                            () =>
                              api.patch(`/api/v1/admin/memberships/${m.id}`, {
                                is_active: !m.is_active,
                              }),
                            m.is_active
                              ? "Membership suspended"
                              : "Membership restored",
                          )
                        }
                      >
                        {m.is_active ? "Suspend" : "Restore"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function CampusAssignments({ people, campuses, onChanged }) {
  const [rows, setRows] = useState([]),
    [uid, setUid] = useState(""),
    [campus, setCampus] = useState("");
  const load = async () =>
    setRows((await api.get("/api/v1/admin/campus-assignments")).data);
  const { busy, run, messages } = useRunner(async () => {
    await load();
    await onChanged?.();
  });
  useEffect(() => {
    load().catch(() => {});
  }, []);
  const eligible = people.filter(
    (p) => p.is_active && p.role !== "Institution Admin",
  );
  const person = eligible.find((p) => String(p.id) === uid);
  const name = (id) => people.find((p) => p.id === id)?.name || `Account ${id}`;
  const campusName = (c) =>
    campuses.find((x) => x.campus_code === c)?.name || `Campus ${c}`;
  return (
    <section className="panel settings-section" aria-labelledby="acl-campus">
      <h2 id="acl-campus">Campus assignment</h2>
      {messages}
      <p>
        The primary campus is where an account works by default; moving it signs
        the person out. Additional campuses let staff switch campus from the
        sidebar.
      </p>
      <div className="record-form form-grid">
        <label>
          Account
          <select value={uid} onChange={(e) => setUid(e.target.value)}>
            <option value="">Select account</option>
            {eligible.map((p) => (
              <option key={`${p.id}-${p.membership ? "m" : "h"}`} value={p.id}>
                {p.name} — {p.role} ({campusName(p.campus_id)})
              </option>
            ))}
          </select>
        </label>
        <label>
          Campus
          <select value={campus} onChange={(e) => setCampus(e.target.value)}>
            <option value="">Select campus</option>
            {campuses.map((c) => (
              <option key={c.campus_code} value={c.campus_code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="form-actions">
          <button
            className="primary"
            disabled={busy || !uid || !campus || person?.membership}
            onClick={() => {
              if (
                window.confirm(
                  `Move ${person?.name} to ${campusName(Number(campus))}? They will be signed out.`,
                )
              )
                run(
                  () =>
                    api.put(`/api/v1/admin/accounts/${uid}/campus`, {
                      campus_id: Number(campus),
                    }),
                  "Primary campus moved",
                );
            }}
          >
            Set primary campus
          </button>
          <button
            className="secondary"
            disabled={busy || !uid || !campus || person?.role === "Student"}
            onClick={() =>
              run(
                () =>
                  api.post("/api/v1/admin/campus-assignments", {
                    user_id: Number(uid),
                    campus_code: Number(campus),
                  }),
                "Additional campus assigned",
              )
            }
          >
            Add additional campus
          </button>
        </div>
      </div>
      {rows.length > 0 && (
        <div className="table-scroll">
          <table>
            <caption className="sr-only">Additional campus assignments</caption>
            <thead>
              <tr>
                <th>Account</th>
                <th>Additional campus</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{name(a.user_id)}</td>
                  <td>{campusName(a.campus_code)}</td>
                  <td>
                    <button
                      className="table-action danger"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () =>
                            api.delete(
                              `/api/v1/admin/campus-assignments/${a.id}`,
                            ),
                          "Assignment removed",
                        )
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function PermissionMatrix({ readOnly = false, people = [] }) {
  const [catalog, setCatalog] = useState(null),
    [role, setRole] = useState("Teacher"),
    [pages, setPages] = useState([]),
    [overrides, setOverrides] = useState([]);
  const [form, setForm] = useState({
    page: "",
    action: "",
    effect: "grant",
    user_id: "",
  });
  const load = async () => {
    const [m, o] = await Promise.all([
      api.get(`/api/v1/permissions/roles/${encodeURIComponent(role)}`),
      api.get("/api/v1/permissions/overrides"),
    ]);
    setPages(m.data.pages);
    setOverrides(o.data);
  };
  const { busy, run, messages } = useRunner(load);
  useEffect(() => {
    api
      .get("/api/v1/permissions/catalog")
      .then((r) => setCatalog(r.data))
      .catch(() => {});
  }, []);
  useEffect(() => {
    load().catch(() => {});
    setForm((f) => ({ ...f, page: "", user_id: "" }));
  }, [role]);
  if (!catalog) return null;
  const roleOverrides = overrides.filter((o) => o.role === role);
  const name = (id) => people.find((p) => p.id === id)?.name || `Account ${id}`;
  const actions = catalog.actions.filter(
    (a) =>
      !(
        catalog.read_only_roles.includes(role) &&
        catalog.mutating_actions.includes(a) &&
        form.effect === "grant"
      ) &&
      !(
        role !== "Institution Admin" &&
        catalog.admin_only_actions.includes(a) &&
        form.effect === "grant"
      ),
  );
  return (
    <section className="panel settings-section" aria-labelledby="acl-perms">
      <h2 id="acl-perms">
        {readOnly ? "Permission policy review" : "Custom permissions"}
      </h2>
      {messages}
      <p>
        Built-in role policy with this institution's grants and denials.
        Read-only roles (Student, Parent / Guardian, Auditor) can never receive
        write permissions{readOnly ? "" : "; denying view hides a page"}.
      </p>
      <label>
        Role
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          {catalog.roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <div className="table-scroll">
        <table className="perm-table">
          <caption className="sr-only">
            Effective permissions for {role}
          </caption>
          <thead>
            <tr>
              <th scope="col">Page</th>
              <th scope="col">Effective permissions</th>
              <th scope="col">Institution overrides</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.page}>
                <th scope="row">{p.page}</th>
                <td>
                  {p.effective.length ? (
                    p.effective.map((a) => (
                      <span
                        key={a}
                        className={`chip ${p.base.includes(a) ? "" : "chip-granted"}`}
                      >
                        {a}
                      </span>
                    ))
                  ) : (
                    <span className="chip chip-denied">hidden</span>
                  )}
                </td>
                <td>
                  {Object.entries(p.overrides).map(([a, e]) => (
                    <span
                      key={a}
                      className={`chip ${e === "grant" ? "chip-granted" : "chip-denied"}`}
                    >
                      {e} {a}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!readOnly && (
        <form
          className="record-form form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                api.put("/api/v1/permissions/overrides", {
                  role,
                  page: form.page,
                  action: form.action,
                  effect: form.effect,
                  user_id: form.user_id ? Number(form.user_id) : null,
                }),
              "Permission updated",
            );
          }}
        >
          <label>
            Effect
            <select
              value={form.effect}
              onChange={(e) => setForm({ ...form, effect: e.target.value })}
            >
              <option value="grant">Grant</option>
              <option value="deny">Deny</option>
            </select>
          </label>
          <label>
            Page
            <select
              required
              value={form.page}
              onChange={(e) => setForm({ ...form, page: e.target.value })}
            >
              <option value="">Select page</option>
              {pages.map((p) => (
                <option key={p.page}>{p.page}</option>
              ))}
            </select>
          </label>
          <label>
            Action
            <select
              required
              value={form.action}
              onChange={(e) => setForm({ ...form, action: e.target.value })}
            >
              <option value="">Select action</option>
              {actions.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            Applies to
            <select
              value={form.user_id}
              onChange={(e) => setForm({ ...form, user_id: e.target.value })}
            >
              <option value="">Everyone with role {role}</option>
              {people
                .filter((p) => p.role === role && p.is_active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    Only {p.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="form-actions">
            <button className="primary" disabled={busy}>
              Apply
            </button>
          </div>
        </form>
      )}
      {roleOverrides.length > 0 && (
        <>
          <h3>Overrides for {role}</h3>
          <ul className="plain-list">
            {roleOverrides.map((o) => (
              <li key={o.id} className="row-form">
                <span>
                  <span
                    className={`chip ${o.effect === "grant" ? "chip-granted" : "chip-denied"}`}
                  >
                    {o.effect}
                  </span>{" "}
                  {o.page}: {o.action}
                  {o.user_id ? ` — only ${name(o.user_id)}` : ""}
                </span>
                {!readOnly && (
                  <button
                    className="table-action danger"
                    disabled={busy}
                    aria-label={`Remove ${o.effect} ${o.page} ${o.action}`}
                    onClick={() =>
                      run(
                        () =>
                          api.delete(`/api/v1/permissions/overrides/${o.id}`),
                        "Override removed",
                      )
                    }
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default function AccessControl() {
  const [people, setPeople] = useState([]),
    [campuses, setCampuses] = useState([]);
  const load = async () => {
    const [u, c] = await Promise.all([
      api.get("/api/v1/users"),
      api.get("/api/v1/campuses"),
    ]);
    setPeople(u.data);
    setCampuses(c.data);
  };
  useEffect(() => {
    load().catch(() => {});
  }, []);
  return (
    <>
      <Memberships campuses={campuses} />
      <CampusAssignments people={people} campuses={campuses} onChanged={load} />
      <PermissionMatrix people={people} />
    </>
  );
}
