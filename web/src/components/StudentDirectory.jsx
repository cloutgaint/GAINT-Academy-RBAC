import React, { useEffect, useState } from "react";
import { api } from "../api";
import { t } from "../i18n.js";
export default function StudentDirectory({
  user,
  title,
  onManageAccounts,
  staff = false,
}) {
  return (
    <Directory
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${title}`}
      user={user}
      title={title}
      onManageAccounts={onManageAccounts}
      staff={staff}
    />
  );
}
function Directory({ user, title, onManageAccounts, staff }) {
  const [rows, setRows] = useState([]),
    [selected, setSelected] = useState(null),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [offset, setOffset] = useState(0),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const { data } = await api.get(
      staff ? "/api/v1/community/staff" : "/api/v1/community/students",
      { params: { search, offset, limit: 25 } },
    );
    setRows(data);
  }
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    api
      .get(staff ? "/api/v1/community/staff" : "/api/v1/community/students", {
        signal: controller.signal,
        params: { search, offset, limit: 25 },
      })
      .then((r) => {
        if (active) setRows(r.data);
      })
      .catch((e) => {
        if (active && !controller.signal.aborted)
          setError(e.response?.data?.detail || "Unable to load directory");
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [search, offset]);
  async function save(e) {
    e.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.put(
        "/api/v1/community/students/" + selected.id,
        Object.fromEntries(
          [
            "phone",
            "date_of_birth",
            "address",
            "emergency_contact",
            "blood_group",
          ].map((key) => [key, selected[key] || ""]),
        ),
      );
      await load();
      setMessage("Student profile saved");
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to save profile");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h1>{t(title)}</h1>
      {error && <p role="alert">{t(error)}</p>}
      <p role="status">{t(message)}</p>
      {onManageAccounts && user.role === "Institution Admin" && (
        <button onClick={onManageAccounts}>
          {t("Manage student accounts")}
        </button>
      )}
      {
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setOffset(0);
            setSearch(query);
          }}
        >
          <label>
            {t(staff ? "Find staff" : "Find student")}
            <input
              maxLength={100}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button disabled={busy}>
            {t(staff ? "Search staff" : "Search students")}
          </button>
        </form>
      }
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{t("Name")}</th>
              <th>{t("Email")}</th>
              <th>{t("Campus")}</th>
              {staff ? <th>{t("Role")}</th> : <th>{t("Profile")}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id + ":" + (row.membership_id || "home")}>
                <td>{row.name}</td>
                <td>{row.email}</td>
                <td>{row.campus_id}</td>
                {staff ? (
                  <td>{t(row.role)}</td>
                ) : (
                  <td>
                    <button
                      onClick={() => {
                        setSelected(row);
                        setError("");
                        setMessage("");
                      }}
                    >
                      {t("View profile")}: {row.name}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>{t("No accounts in the current scope.")}</p>}
      {
        <div>
          <button
            disabled={busy || offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 25))}
          >
            {t("Previous accounts")}
          </button>
          <button
            disabled={busy || rows.length < 25}
            onClick={() => setOffset(offset + 25)}
          >
            {t("Next accounts")}
          </button>
        </div>
      }
      {selected && (
        <form className="record-form" onSubmit={save}>
          <h2>{selected.name}</h2>
          {[
            ["phone", "Phone", "tel"],
            ...(selected.private_fields
              ? [
                  ["date_of_birth", "Date of birth", "date"],
                  ["address", "Address", "text"],
                  ["emergency_contact", "Emergency contact", "text"],
                  ["blood_group", "Blood group", "text"],
                ]
              : []),
          ].map(([key, label, type]) => (
            <label key={key}>
              {t(label)}
              <input
                type={type}
                maxLength={
                  key === "address"
                    ? 2000
                    : key === "emergency_contact"
                      ? 180
                      : key === "phone"
                        ? 30
                        : key === "blood_group"
                          ? 10
                          : undefined
                }
                readOnly={!selected.can_edit}
                value={selected[key] || ""}
                onChange={(e) =>
                  setSelected({ ...selected, [key]: e.target.value })
                }
              />
            </label>
          ))}
          {selected.can_edit && (
            <button disabled={busy}>{t("Save student profile")}</button>
          )}
          <button type="button" onClick={() => setSelected(null)}>
            {t("Close profile")}
          </button>
        </form>
      )}
    </section>
  );
}
