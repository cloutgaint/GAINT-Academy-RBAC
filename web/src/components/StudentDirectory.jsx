import React, { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
import { api } from "../api";
import { t } from "../i18n.js";
import { resolveInstitutionType } from "../institutionUI.js";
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
  const school = String(resolveInstitutionType(user)).toLowerCase() === "school" && !globalThis.Capacitor?.isNativePlatform?.();
  const college = String(resolveInstitutionType(user)).toLowerCase() === "college" && !globalThis.Capacitor?.isNativePlatform?.();
  const university = String(resolveInstitutionType(user)).toLowerCase() === "university" && !globalThis.Capacitor?.isNativePlatform?.();
  const enhanced = school || college || university;
  const [loading, setLoading] = useState(true);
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
    if (enhanced) { setLoading(true); setError(""); }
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
        if (active && !controller.signal.aborted) {
          if (college || university) setRows([]);
          setError(e.response?.data?.detail || "Unable to load directory");
        }
      }).finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [search, offset, enhanced, college, staff]);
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
    <section className="panel directory-workspace min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
<style>{`

.school-web .directory-workspace{display:grid;gap:16px;padding:20px;min-width:0}
.school-web .directory-workspace>h1{margin:0;font-size:22px;font-weight:650;color:var(--s-text)}
.school-web .directory-workspace>p[role=status]:empty{display:none}
.school-web .directory-search{display:flex;align-items:end;gap:10px;flex-wrap:wrap}
.school-web .directory-search label{display:grid;gap:6px;flex:1 1 240px;max-width:420px}
.school-web .directory-search input{width:100%;min-height:44px;padding:10px 12px;border-radius:9px}
.school-web .directory-search button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 16px;background:#2563eb;color:#fff;border:1px solid #2563eb;border-radius:9px}
.school-web .directory-search button:hover:not(:disabled){background:#1d4ed8}
.school-web .directory-workspace .table-scroll{border:1px solid var(--s-border);border-radius:10px}
.school-web .directory-workspace table{width:100%;border-collapse:collapse}
.school-web .directory-workspace th{background:var(--s-soft);text-align:start;padding:12px}
.school-web .directory-workspace td{padding:12px;overflow-wrap:anywhere}
.school-directory-empty,.school-directory-search-icon{display:none}
.school-web .school-directory-search-icon{display:inline-flex}
.school-web .school-directory-empty{display:table-row}
.school-web .school-directory-empty td{text-align:center;padding:30px 12px;color:var(--s-muted)}
.school-web .school-directory-empty svg{display:block;margin:0 auto 10px;color:var(--s-accent)}
.school-web .directory-legacy-empty{display:none}
.school-web .directory-pagination{justify-content:flex-end;gap:8px;padding:0}
.school-web .directory-page-info{display:inline;margin-inline-end:auto;color:var(--s-muted);font-size:13px}
.school-web .directory-pagination button{min-height:40px;padding:8px 12px;background:var(--s-surface);color:var(--s-text);border:1px solid var(--s-border);border-radius:8px}
.school-web .directory-workspace .record-form h2{grid-column:1/-1;margin:0}
.school-web .directory-workspace>button{justify-self:start;min-height:44px}
.school-web .directory-workspace .record-form>button{min-height:44px}
.school-web .directory-workspace td:last-child button{max-width:100%;white-space:normal;text-align:start}
.school-web .directory-workspace td[role=status]{text-align:center;padding:20px;color:var(--s-muted)}
.school-web .directory-search label{min-width:0}
.school-web .directory-search input{box-sizing:border-box}
@media(max-width:600px){.school-web .directory-workspace{padding:12px;gap:12px}.school-web .directory-search label{max-width:none;flex-basis:100%}.school-web .directory-search button{width:100%}.school-web .directory-page-info{flex-basis:100%}.school-web .directory-pagination button{flex:1}}
 .college-web .directory-workspace{display:grid;gap:14px;min-width:0}.college-web .directory-workspace>p[role=status]:empty{display:none}.college-web .directory-workspace>button{justify-self:start}.college-web .directory-search{display:flex;align-items:end;gap:10px;flex-wrap:wrap}.college-web .directory-search label{flex:1 1 240px;max-width:480px;display:grid;gap:6px}.college-web .directory-search button{min-height:44px}.college-web .directory-pagination{display:flex;align-items:center;flex-wrap:wrap;gap:10px}.college-web .directory-page-info{display:inline;color:var(--c-muted);font-size:13px;margin-inline-end:auto}.college-web .directory-workspace .record-form h2{grid-column:1/-1;margin:0}.college-web .directory-workspace .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}.college-web .directory-workspace td{overflow-wrap:anywhere}.directory-page-info{display:none}@media(max-width:600px){.college-web .directory-search label{max-width:none;flex-basis:100%}.college-web .directory-pagination button{flex:1}.college-web .directory-page-info{flex-basis:100%}} 
.college-web .directory-search label{min-width:0}
.college-web .directory-search input{width:100%;min-height:44px}
.college-web .directory-search button{display:flex;align-items:center;justify-content:center;gap:8px;background:#6d28d9;color:white;border-radius:9999px}
.college-web .school-directory-search-icon{display:inline-flex}
.college-web .school-directory-empty{display:table-row}
.college-web .school-directory-empty td,.college-web .directory-workspace td[role=status]{text-align:center;padding:24px 12px;color:var(--c-muted)}
.college-web .school-directory-empty svg{display:block;margin:0 auto 8px;color:var(--c-accent)}
.college-web .directory-legacy-empty{display:none}
.college-web .directory-workspace .table-scroll{border:1px solid var(--c-border);border-radius:10px}
.college-web .directory-pagination button{min-height:40px}
@media(max-width:600px){.college-web .directory-search button{width:100%}.college-web .directory-pagination button{min-height:44px}.college-web .directory-workspace .record-form{grid-template-columns:1fr}}

.university-web .directory-workspace{display:grid;gap:14px;min-width:0;padding:16px}
.university-web .directory-workspace>h1{margin:0;font-size:clamp(20px,2vw,25px);font-weight:650;color:var(--u-text)}
.university-web .directory-workspace>p[role=status]:empty{display:none}
.university-web .directory-search{display:flex;align-items:flex-end;flex-wrap:wrap;gap:10px}
.university-web .directory-search label{display:grid;gap:6px;flex:1 1 260px;max-width:480px;min-width:0;color:var(--u-text)}
.university-web .directory-search input{width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--u-border);border-radius:9px;background:var(--u-surface);color:var(--u-text);box-sizing:border-box}
.university-web .directory-search button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 16px;background:#087579;color:#fff;border:1px solid #087579;border-radius:9px}
.university-web .directory-search button:hover:not(:disabled){background:#065f63}
.university-web .directory-workspace .table-scroll{max-width:100%;overflow-x:auto;border:1px solid var(--u-border);border-radius:10px}
.university-web .directory-workspace table{width:100%;border-collapse:collapse;color:var(--u-text)}
.university-web .directory-workspace th{background:var(--u-soft);color:var(--u-text);text-align:start;padding:12px}
.university-web .directory-workspace td{padding:12px;border-bottom:1px solid var(--u-border);overflow-wrap:anywhere;vertical-align:middle}
.university-web .school-directory-search-icon{display:inline-flex}
.university-web .school-directory-empty{display:table-row}
.university-web .school-directory-empty td,.university-web .directory-workspace td[role=status]{text-align:center;padding:24px 12px;color:var(--u-muted)}
.university-web .school-directory-empty svg{display:block;margin:0 auto 8px;color:var(--u-accent)}
.university-web .directory-legacy-empty{display:none}
.university-web .directory-pagination{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px}
.university-web .directory-page-info{display:inline;margin-inline-end:auto;color:var(--u-muted);font-size:13px}
.university-web .directory-pagination button{min-height:40px;padding:8px 12px;background:var(--u-surface);color:var(--u-text);border:1px solid var(--u-border);border-radius:8px}
.university-web .directory-workspace .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}
.university-web .directory-workspace .record-form h2{grid-column:1/-1;margin:0}
.university-web .directory-workspace .record-form label{display:grid;gap:6px;min-width:0}
.university-web .directory-workspace .record-form :is(input,select,textarea){width:100%;max-width:100%;min-height:42px;box-sizing:border-box}
.university-web .directory-workspace .record-form>button{justify-self:start;min-height:44px}
@media(max-width:600px){.university-web .directory-workspace{padding:12px;gap:12px}.university-web .directory-search label{max-width:none;flex-basis:100%}.university-web .directory-search button{width:100%}.university-web .directory-page-info{flex-basis:100%}.university-web .directory-pagination button{flex:1;min-height:44px}.university-web .directory-workspace .record-form{grid-template-columns:1fr}.university-web .directory-workspace .record-form>button{width:100%}}
`}</style>
      {college ? <header className="flex flex-wrap items-center gap-4 rounded-xl bg-linear-to-br from-[#4c1d95] via-[#6d28d9] to-[#5b21b6] p-5 text-white"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/15"><Users size={24} aria-hidden="true"/></span><div className="min-w-0 flex-1"><h1 className="m-0! text-xl font-bold text-white!">{t(title)}</h1><p className="mt-1 text-sm text-violet-100!">{t(staff ? "Browse staff accounts in your current scope." : "Browse student accounts and manage profiles in your current scope.")}</p></div></header> : <h1>{t(title)}</h1>}
      {error && <p role="alert">{t(error)}</p>}
      <p role="status">{t(message)}</p>
      {onManageAccounts && user.role === "Institution Admin" && (
        <button className={college ? "rounded-full! bg-[#6d28d9]! px-4! text-white! hover:bg-[#5b21b6]!" : undefined} onClick={onManageAccounts}>
          {t("Manage student accounts")}
        </button>
      )}
      {
 <form className="directory-search"
          onSubmit={(e) => {
            e.preventDefault();
            setOffset(0);
            setSearch(enhanced ? query.trim() : query);
          }}
        >
          <label>
            {t(staff ? "Find staff" : "Find student")}
            <input
              maxLength={100}
              placeholder={college ? t(staff ? "Search staff" : "Search students") : undefined}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button disabled={busy || (enhanced && loading)}>
 <span className="school-directory-search-icon"><Search size={17} aria-hidden="true"/></span>{t(staff ? "Search staff" : "Search students")}
          </button>
        </form>
      }
 <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!" aria-busy={enhanced ? loading : undefined}>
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
            {enhanced && loading && <tr><td colSpan={4} role="status">{t("Loading records...")}</td></tr>}
 {!rows.length && (!enhanced || (!loading && !error)) && <tr className="school-directory-empty"><td colSpan={4}><div className="flex w-full flex-col items-center justify-center gap-2 py-3 text-center"><Users size={28} className="shrink-0 m-0!" aria-hidden="true"/><span className="block text-center">{t("No accounts in the current scope.")}</span></div></td></tr>}
            {(!enhanced || !loading) && rows.map((row) => (
              <tr key={row.id + ":" + (row.membership_id || "home")}>
                <td>{college ? <div className="flex items-center gap-3"><span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-violet-100 text-sm font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200">{String(row.name || "?").trim().slice(0,1).toUpperCase() || "?"}</span><span className="font-semibold">{row.name}</span></div> : row.name}</td>
                <td>{row.email}</td>
                <td>{row.campus_id}</td>
                {staff ? (
                  <td>{t(row.role)}</td>
                ) : (
                  <td>
                    <button
                      className={college ? "rounded-full! px-3! text-sm" : undefined}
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
 {!rows.length && <p className="directory-legacy-empty">{t("No accounts in the current scope.")}</p>}
      {
 <div className="directory-pagination">
 <span className="directory-page-info" aria-live="polite">{t("Page")} {Math.floor(offset/25)+1} · {rows.length ? `${offset+1}–${offset+rows.length}` : "0"} {t("accounts")}</span>
          <button
            disabled={busy || (enhanced && loading) || offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 25))}
          >
            {t("Previous accounts")}
          </button>
          <button
            disabled={busy || (enhanced && loading) || rows.length < 25}
            onClick={() => setOffset(offset + 25)}
          >
            {t("Next accounts")}
          </button>
        </div>
      }
      {selected && (
        <form className="record-form grid! grid-cols-1! md:grid-cols-2! gap-4! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>label:has(textarea)]:col-span-full! [&>button]:w-auto! [&>button]:col-span-full! [&>button]:justify-self-end!" onSubmit={save}>
          <h2 className={college ? "col-span-full rounded-lg bg-violet-50 p-3 font-semibold dark:bg-violet-950/40" : undefined}>{selected.name}</h2>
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
