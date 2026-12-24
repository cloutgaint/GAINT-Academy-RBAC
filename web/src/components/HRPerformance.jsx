import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function HRPerformance({ ui }) {
  const [staff, setStaff] = useState([]),
    [rows, setRows] = useState([]),
    [form, setForm] = useState({
      staff_user_id: "",
      review_period: "",
      rating: 3,
      strengths: "",
      improvement_areas: "",
      goals: "",
      status: "COMPLETED",
    }),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    Promise.all([backend.hr.staff(), backend.hr.performance()])
      .then(([s, p]) => {
        setStaff(s.data || []);
        setRows(p.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load performance reviews.",
        ),
      );
  useEffect(() => {
    load();
  }, []);
  async function save(e) {
    e.preventDefault();
    try {
      await backend.hr.review({
        ...form,
        staff_user_id: Number(form.staff_user_id),
        rating: Number(form.rating),
      });
      setMsg("Performance review saved.");
      setErr("");
      setForm((x) => ({
        ...x,
        review_period: "",
        rating: 3,
        strengths: "",
        improvement_areas: "",
        goals: "",
      }));
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save review.");
    }
  }
  return (
    <div className="hr-aligned grid min-w-0 gap-4">
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • HR</span>
          <h1>Performance</h1>
          <p>
            Record structured staff performance reviews and development goals.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success-banner">{msg}</div>}
      <section className="panel university:rounded-xl! university:min-w-0! university:h-auto! school:rounded-xl! school:min-w-0! school:h-auto! college:rounded-xl! college:min-w-0! college:h-auto!">
        <form
          className="setup-form hr-form university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:items-end! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:items-end! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:items-end! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!"
          onSubmit={save}
        >
          <label>
            Staff
            <select
              required
              value={form.staff_user_id}
              onChange={(e) =>
                setForm((x) => ({ ...x, staff_user_id: e.target.value }))
              }
            >
              <option value="">Select staff</option>
              {staff
                .filter((x) => x.is_active)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} — {x.role}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Review Period
            <input
              required
              placeholder="2026 Annual / Q3 2026"
              value={form.review_period}
              onChange={(e) =>
                setForm((x) => ({ ...x, review_period: e.target.value }))
              }
            />
          </label>
          <label>
            Rating
            <select
              value={form.rating}
              onChange={(e) =>
                setForm((x) => ({ ...x, rating: e.target.value }))
              }
            >
              {[1, 2, 3, 4, 5].map((x) => (
                <option key={x} value={x}>
                  {x} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Strengths
            <textarea
              value={form.strengths}
              onChange={(e) =>
                setForm((x) => ({ ...x, strengths: e.target.value }))
              }
            />
          </label>
          <label>
            Improvement Areas
            <textarea
              value={form.improvement_areas}
              onChange={(e) =>
                setForm((x) => ({ ...x, improvement_areas: e.target.value }))
              }
            />
          </label>
          <label>
            Goals
            <textarea
              value={form.goals}
              onChange={(e) =>
                setForm((x) => ({ ...x, goals: e.target.value }))
              }
            />
          </label>
          <div className="hr-form-actions university:flex! university:col-span-full! university:justify-end! university:gap-3! school:flex! school:col-span-full! school:justify-end! school:gap-3! college:flex! college:col-span-full! college:justify-end! college:gap-3!">
            <button
              type="submit"
              className="primary hr-submit university:w-auto! university:min-w-32! university:min-h-11! university:px-5! school:w-auto! school:min-w-32! school:min-h-11! school:px-5! college:w-auto! college:min-w-32! college:min-h-11! college:px-5! college:rounded-full!"
            >
              Save Review
            </button>
          </div>
        </form>
      </section>
      <section className="panel structure-table university:rounded-xl! university:min-w-0! university:h-auto! school:rounded-xl! school:min-w-0! school:h-auto! college:rounded-xl! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between gap-2.5 college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Performance Reviews</b>
          <span>{rows.length}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Staff</th>
                <th>Role</th>
                <th>Period</th>
                <th>Rating</th>
                <th>Status</th>
                <th>Goals</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.staff_name}</b>
                    </td>
                    <td>{x.role}</td>
                    <td>{x.review_period}</td>
                    <td>{x.rating} / 5</td>
                    <td>{x.status}</td>
                    <td>{x.goals || "—"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty-cell text-center">
                    No performance reviews recorded.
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
