import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
const STAGES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFERED",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
];
export default function HRRecruitment({ ui }) {
  const [rows, setRows] = useState([]),
    [form, setForm] = useState({
      name: "",
      email: "",
      phone: "",
      position: "",
      stage: "APPLIED",
      source: "",
      notes: "",
    }),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    backend.hr
      .candidates()
      .then((r) => {
        setRows(r.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load recruitment pipeline.",
        ),
      );
  useEffect(() => {
    load();
  }, []);
  async function add(e) {
    e.preventDefault();
    try {
      await backend.hr.addCandidate(form);
      setMsg("Candidate added.");
      setForm({
        name: "",
        email: "",
        phone: "",
        position: "",
        stage: "APPLIED",
        source: "",
        notes: "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to add candidate.");
    }
  }
  async function stage(id, value) {
    try {
      await backend.hr.moveCandidate(id, { stage: value });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update candidate.");
    }
  }
  return (
    <div className="hr-aligned grid min-w-0 gap-4">
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • HR</span>
          <h1>Recruitment</h1>
          <p>Track candidates from application through hiring decision.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success-banner">{msg}</div>}
      <section className="panel university:rounded-xl! university:min-w-0! university:h-auto! school:rounded-xl! school:min-w-0! school:h-auto! college:rounded-xl! college:min-w-0! college:h-auto!">
        <form
          className="setup-form hr-form university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:items-end! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:items-end! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:items-end! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!"
          onSubmit={add}
        >
          <label>
            Name
            <input
              required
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
            Phone
            <input
              value={form.phone}
              onChange={(e) =>
                setForm((x) => ({ ...x, phone: e.target.value }))
              }
            />
          </label>
          <label>
            Position
            <input
              required
              value={form.position}
              onChange={(e) =>
                setForm((x) => ({ ...x, position: e.target.value }))
              }
            />
          </label>
          <label>
            Source
            <input
              placeholder="Referral, careers page..."
              value={form.source}
              onChange={(e) =>
                setForm((x) => ({ ...x, source: e.target.value }))
              }
            />
          </label>
          <label>
            Notes
            <textarea
              value={form.notes}
              onChange={(e) =>
                setForm((x) => ({ ...x, notes: e.target.value }))
              }
            />
          </label>
          <div className="hr-form-actions university:flex! university:col-span-full! university:justify-end! university:gap-3! school:flex! school:col-span-full! school:justify-end! school:gap-3! college:flex! college:col-span-full! college:justify-end! college:gap-3!">
            <button
              type="submit"
              className="primary hr-submit university:w-auto! university:min-w-32! university:min-h-11! university:px-5! school:w-auto! school:min-w-32! school:min-h-11! school:px-5! college:w-auto! college:min-w-32! college:min-h-11! college:px-5! college:rounded-full!"
            >
              Add Candidate
            </button>
          </div>
        </form>
      </section>
      <section className="panel structure-table university:rounded-xl! university:min-w-0! university:h-auto! school:rounded-xl! school:min-w-0! school:h-auto! college:rounded-xl! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between gap-2.5 college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Candidate Pipeline</b>
          <span>{rows.length}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Position</th>
                <th>Contact</th>
                <th>Source</th>
                <th>Stage</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.name}</b>
                    </td>
                    <td>{x.position}</td>
                    <td>
                      {x.email}
                      <br />
                      <small>{x.phone || "—"}</small>
                    </td>
                    <td>{x.source || "—"}</td>
                    <td>
                      <select
                        value={x.stage}
                        onChange={(e) => stage(x.id, e.target.value)}
                      >
                        {STAGES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td>{x.notes || "—"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty-cell text-center">
                    No candidates in recruitment pipeline.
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
