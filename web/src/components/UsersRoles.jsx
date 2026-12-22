import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api";
const ROLES = [
  "Institution Admin",
  "Teacher",
  "Student",
  "Parent / Guardian",
  "Accounts",
  "HR",
  "Campus Admin",
  "Auditor",
];
export default function UsersRoles({ currentUser }) {
  const [rows, setRows] = useState([]),
    [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(null),
    [form, setForm] = useState({
      name: "",
      email: "",
      password: "",
      role: "Student",
      campus_id: 1,
    });
  const load = () =>
    api
      .get("/api/v1/users")
      .then((r) => {
        setRows(r.data);
        setError("");
      })
      .catch((e) =>
        setError(e?.response?.data?.detail || "Unable to load users."),
      );
  useEffect(() => {
    load();
  }, []);
  const visible = useMemo(
    () =>
      rows.filter((x) =>
        (x.name + " " + x.email + " " + x.role)
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [rows, query],
  );
  async function createUser(e) {
    e.preventDefault();
    try {
      setSaving("new");
      setError("");
      setMessage("");
      await api.post("/api/v1/users", form);
      setForm({
        name: "",
        email: "",
        password: "",
        role: "Student",
        campus_id: 1,
      });
      setMessage("User created successfully.");
      await load();
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to create user.");
    } finally {
      setSaving(null);
    }
  }
  async function update(id, patch) {
    try {
      setSaving(id);
      setError("");
      setMessage("");
      const r = await api.patch("/api/v1/users/" + id, patch);
      setRows((xs) => xs.map((x) => (x.id === id ? r.data : x)));
      setMessage("User updated successfully.");
    } catch (e) {
      setError(e?.response?.data?.detail || "Unable to update user.");
    } finally {
      setSaving(null);
    }
  }
  return (
    <div className="workspace-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Users & Roles</h1>
          <p>
            Manage users within this institution. Institution membership cannot
            be changed here.
          </p>
        </div>
      </div>
      {error && <div className="error-banner">{error}</div>}
      {message && <div className="success-banner">{message}</div>}
      <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
          <b>Add User</b>
          <span>Institution-scoped account</span>
        </div>
        <form
          className="setup-form grid! grid-cols-1! md:grid-cols-2! gap-4! [&>label]:grid! [&>label]:gap-2!"
          onSubmit={createUser}
        >
          <label>
            Name
            <input
              required
              minLength="2"
              value={form.name}
              onChange={(e) => setForm((x) => ({ ...x, name: e.target.value }))}
            />
          </label>
          <label>
            Email
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) =>
                setForm((x) => ({ ...x, email: e.target.value }))
              }
            />
          </label>
          <label>
            Temporary Password
            <input
              required
              type="password"
              minLength="8"
              value={form.password}
              onChange={(e) =>
                setForm((x) => ({ ...x, password: e.target.value }))
              }
            />
          </label>
          <label>
            Role
            <select
              value={form.role}
              onChange={(e) => setForm((x) => ({ ...x, role: e.target.value }))}
            >
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label>
            Campus ID
            <input
              type="number"
              min="1"
              value={form.campus_id}
              onChange={(e) =>
                setForm((x) => ({ ...x, campus_id: Number(e.target.value) }))
              }
            />
          </label>
          <button
            className="primary w-auto! min-h-11! px-5!"
            disabled={saving === "new"}
          >
            {saving === "new" ? "Creating..." : "Add User"}
          </button>
        </form>
      </section>
      <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
          <b>Institution Users</b>
          <span>{rows.length} users</span>
        </div>
        <input
          className="search-input"
          placeholder="Search name, email or role"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Campus</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.length ? (
                visible.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <input
                        value={x.name}
                        disabled={saving === x.id}
                        onChange={(e) =>
                          setRows((rs) =>
                            rs.map((r) =>
                              r.id === x.id
                                ? { ...r, name: e.target.value }
                                : r,
                            ),
                          )
                        }
                        onBlur={() => update(x.id, { name: x.name })}
                      />
                    </td>
                    <td>
                      {x.email}
                      {x.id === currentUser.id && (
                        <>
                          <br />
                          <small>Current account</small>
                        </>
                      )}
                    </td>
                    <td>
                      <select
                        value={x.role}
                        disabled={saving === x.id || x.id === currentUser.id}
                        onChange={(e) => update(x.id, { role: e.target.value })}
                      >
                        {ROLES.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="1"
                        value={x.campus_id}
                        disabled={saving === x.id}
                        onChange={(e) =>
                          setRows((rs) =>
                            rs.map((r) =>
                              r.id === x.id
                                ? { ...r, campus_id: Number(e.target.value) }
                                : r,
                            ),
                          )
                        }
                        onBlur={() => update(x.id, { campus_id: x.campus_id })}
                      />
                    </td>
                    <td>
                      <select
                        value={x.is_active ? "Active" : "Inactive"}
                        disabled={saving === x.id || x.id === currentUser.id}
                        onChange={(e) =>
                          update(x.id, {
                            is_active: e.target.value === "Active",
                          })
                        }
                      >
                        <option>Active</option>
                        <option>Inactive</option>
                      </select>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="empty-cell text-center">
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
