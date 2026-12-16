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
    <section className="panel directory-workspace">
<style>{` .college-web .directory-workspace{display:grid;gap:14px;min-width:0}.college-web .directory-workspace>p[role=status]:empty{display:none}.college-web .directory-workspace>button{justify-self:start}.college-web .directory-search{display:flex;align-items:end;gap:10px;flex-wrap:wrap}.college-web .directory-search label{flex:1 1 240px;max-width:480px;display:grid;gap:6px}.college-web .directory-search button{min-height:44px}.college-web .directory-pagination{display:flex;align-items:center;flex-wrap:wrap;gap:10px}.college-web .directory-page-info{display:inline;color:var(--c-muted);font-size:13px;margin-inline-end:auto}.college-web .directory-workspace .record-form h2{grid-column:1/-1;margin:0}.college-web .directory-workspace .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}.college-web .directory-workspace td{overflow-wrap:anywhere}.directory-page-info{display:none}@media(max-width:600px){.college-web .directory-search label{max-width:none;flex-basis:100%}.college-web .directory-pagination button{flex:1}.college-web .directory-page-info{flex-basis:100%}} `}</style>
      <h1>{t(title)}</h1>
      {error && <p role="alert">{t(error)}</p>}
      <p role="status">{t(message)}</p>
      {onManageAccounts && user.role === "Institution Admin" && (
        <button onClick={onManageAccounts}>
          {t("Manage student accounts")}
        </button>
      )}
      {
        <form className="directory-search"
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
        <div className="directory-pagination">
          <span className="directory-page-info" aria-live="polite">{t("Page")} {Math.floor(offset/25)+1} · {rows.length ? `${offset+1}–${offset+rows.length}` : "0"} {t("accounts")}</span>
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
