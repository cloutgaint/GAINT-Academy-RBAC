import React, { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { t } from "../i18n.js";
const roles = [
  "Teacher",
  "Student",
  "Parent / Guardian",
  "Accounts",
  "HR",
  "Campus Admin",
  "Auditor",
];
export default function AccountAdmin({ user, collegeWeb = false }) {
  const [links, setLinks] = useState([]),
    [resetId, setResetId] = useState(""),
    [mfaId, setMfaId] = useState(""),
    [password, setPassword] = useState("");
  const [rows, setRows] = useState([]),
    [form, setForm] = useState({
      name: "",
      email: "",
      password: "",
      role: "Student",
      campus_id: user.campus_id,
    }),
    [parent, setParent] = useState(""),
    [student, setStudent] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const [confirmation,setConfirmation] = useState(null);
  useEffect(()=>{if(confirmation && dialog.current && !dialog.current.open){dialog.current.showModal();dialog.current.querySelector("button")?.focus();}},[confirmation]);
  function confirmAction(message, action, label, destructive = false) {
    if (busy) return;
    if (collegeWeb && typeof dialog.current?.showModal === "function") setConfirmation({message,action,label,destructive});
    else if(window.confirm(message)) run(action);
  }
  async function load() {
    setRows((await api.get("/api/v1/users")).data);
    setLinks((await api.get("/api/v1/admin/guardian-links")).data);
  }
  useEffect(() => {
    load().catch(() => setMsg(t("Unable to load accounts")));
  }, []);
  async function run(fn) {
    setBusy(true);
    setMsg("");
    try {
      await fn();
      await load();
      setMsg(t("Saved successfully"));
    } catch (e) {
      setMsg(
        typeof e.response?.data?.detail === "string"
          ? t(e.response.data.detail)
          : t("Request failed"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
 <section className="panel college-accountadmin min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">{collegeWeb && <dialog ref={dialog} className="college-confirm-dialog" aria-labelledby="college-account-confirm-title" onClose={()=>setConfirmation(null)}><h2 id="college-account-confirm-title">{confirmation?.message}</h2><div className="college-confirm-actions"><button type="button" onClick={()=>dialog.current.close()}>{t("Cancel")}</button><button type="button" disabled={busy} className={confirmation?.destructive?"danger":""} onClick={()=>{const action=confirmation?.action;dialog.current.close();setConfirmation(null);if(action&&!busy)run(action);}}>{confirmation?.label}</button></div></dialog>}<style>{`.college-web .college-accountadmin{display:grid;gap:12px;min-width:0}.college-web .college-accountadmin>p[role=status]:empty{display:none}.college-web .college-accountadmin .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;align-items:end}.college-web .college-accountadmin .record-form :is(h2,h3,fieldset,textarea){grid-column:1/-1}.college-web .college-accountadmin .record-form label{min-width:0;overflow-wrap:anywhere}.college-web .college-accountadmin .record-form :is(input:not([type=checkbox]):not([type=radio]),select,textarea){width:100%;min-height:44px;min-width:0}.college-web .college-accountadmin fieldset{min-width:0;border-color:var(--c-border);border-radius:10px}.college-web .college-accountadmin td button{margin:3px}.college-web .college-accountadmin :is(h2,h3){color:var(--c-text)}@media(max-width:600px){.college-web .college-accountadmin .record-form{grid-template-columns:1fr}}`}</style>
      <h1>{t("Users & roles")}</h1>
      <p role="status">{msg}</p>
      <form
        className="record-form grid! grid-cols-1! md:grid-cols-2! gap-4! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>label:has(textarea)]:col-span-full! [&>button]:w-auto! [&>button]:col-span-full! [&>button]:justify-self-end!"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api.post("/api/v1/admin/accounts", {
              ...form,
              campus_id: Number(form.campus_id),
            });
            setForm({ ...form, name: "", email: "", password: "" });
          });
        }}
      >
        {["name", "email", "password", "campus_id"].map((k) => (
          <label key={k}>
            {t(k.replace("_", " ").replace(/^\w/, (letter) => letter.toUpperCase()))}
            <input
              required
              type={
                k === "password"
                  ? "password"
                  : k === "email"
                    ? "email"
                    : k === "campus_id"
                      ? "number"
                      : "text"
              }
              minLength={k === "password" ? 12 : undefined}
              value={form[k]}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          </label>
        ))}
        <label>
          {t("Role")}
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            {roles.map((r) => (
              <option key={r}>{t(r)}</option>
            ))}
          </select>
        </label>
        <button className="primary w-auto! min-h-11! px-5!" disabled={busy}>
          {t("Create account")}
        </button>
      </form>
      <h3>{t("Link guardian and student")}</h3>
      <form
        className="record-form grid! grid-cols-1! md:grid-cols-2! gap-4! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>label:has(textarea)]:col-span-full! [&>button]:w-auto! [&>button]:col-span-full! [&>button]:justify-self-end!"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            api.post("/api/v1/admin/guardian-links", {
              parent_id: Number(parent),
              student_id: Number(student),
            }),
          );
        }}
      >
        {[
          [parent, setParent, "Parent / Guardian"],
          [student, setStudent, "Student"],
        ].map(([v, set, role]) => (
          <label key={role}>
            {role}
            <select required value={v} onChange={(e) => set(e.target.value)}>
              <option value="">{t("Select account")}</option>
              {rows
                .filter((r) => r.role === role && r.is_active)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.email})
                  </option>
                ))}
            </select>
          </label>
        ))}
        <button disabled={busy}>{t("Link accounts")}</button>
      </form>
      <h3>{t("Reset account password")}</h3>
      <p>{t("Deactivated accounts require a new password before reuse.")}</p>
      <form
        className="record-form grid! grid-cols-1! md:grid-cols-2! gap-4! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>label:has(textarea)]:col-span-full! [&>button]:w-auto! [&>button]:col-span-full! [&>button]:justify-self-end!"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api.put(`/api/v1/admin/accounts/${resetId}/password`, {
              password,
            });
            setPassword("");
          });
        }}
      >
        <label>
          Account
          <select
            required
            value={resetId}
            onChange={(e) => setResetId(e.target.value)}
          >
            <option value="">{t("Select account")}</option>
            {rows
              .filter((r) => r.role !== "Institution Admin" && !r.membership)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.email}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("New password")}
          <input
            required
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button disabled={busy}>{t("Reset password")}</button>
      </form>
      <h3>{t("Two-step verification")}</h3>
      <p>{t("Require or remove the emailed sign-in code for an account. Administrator accounts manage their own setting.")}</p>
      <form
 className="record-form grid! grid-cols-1! md:grid-cols-2! gap-4! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>div]:col-span-full! [&>div]:flex! [&>div]:flex-wrap! [&>div]:justify-end! [&>div]:gap-2!"
        onSubmit={(e) => {
          e.preventDefault();
          const enabled = e.nativeEvent.submitter?.value === "on";
          const account = rows.find((r) => String(r.id) === mfaId);
          confirmAction(
            t(enabled ? "Require two-step verification for {{name}}?" : "Turn off two-step verification for {{name}}?", { name: account?.name || mfaId }),
            () => api.patch(`/api/v1/admin/accounts/${mfaId}/mfa`, { enabled }),
            t(enabled ? "Require" : "Turn off"),
            !enabled,
          );
        }}
      >
        <label>
          {t("Account")}
          <select
            required
            value={mfaId}
            onChange={(e) => setMfaId(e.target.value)}
          >
            <option value="">{t("Select account")}</option>
            {rows
              .filter((r) => r.role !== "Institution Admin" && !r.membership)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.email})
                </option>
              ))}
          </select>
        </label>
        <div>
          <button type="submit" value="on" disabled={busy}>{t("Require two-step verification")}</button>
          <button type="submit" value="off" disabled={busy}>{t("Turn off two-step verification")}</button>
        </div>
      </form>
      <h3>{t("Guardian links")}</h3>
      {links.map((l) => (
        <p key={`${l.parent_id}-${l.student_id}`}>
          {rows.find((r) => r.id === l.parent_id)?.name || l.parent_id} —{" "}
          {rows.find((r) => r.id === l.student_id)?.name || l.student_id}{" "}
          <button
            disabled={busy}
            onClick={() => {
              confirmAction(t("Remove guardian access?"),()=>api.delete(`/api/v1/admin/guardian-links/${l.parent_id}/${l.student_id}`),t("Unlink"),true);
            }}
          >
            {t("Unlink")}
          </button>
        </p>
      ))}
      <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
        <table>
          <thead>
            <tr>
              <th>{t("Name")}</th>
              <th>{t("Email")}</th>
              <th>{t("Role")}</th>
              <th>{t("Campus")}</th>
              <th>{t("Status")}</th>
              <th>{t("Action")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.id}-${r.membership ? "m" : "h"}`}>
                <td>{r.name}</td>
                <td>{r.email}</td>
                <td>
                  {t(r.role)}
                  {r.membership && <small> ({t("member")})</small>}
                </td>
                <td>{r.campus_id}</td>
                <td>{r.is_active ? t("Active") : t("Inactive")}</td>
                <td>
                  {r.role !== "Institution Admin" && !r.membership && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        confirmAction(t("{{action}} {{name}}?",{action:t(r.is_active?"Deactivate":"Activate"),name:r.name}),()=>api.patch(`/api/v1/admin/accounts/${r.id}/status`,{is_active:!r.is_active}),t(r.is_active?"Deactivate":"Activate"),r.is_active);
                      }}
                    >
                      {r.is_active ? t("Deactivate") : t("Activate")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
