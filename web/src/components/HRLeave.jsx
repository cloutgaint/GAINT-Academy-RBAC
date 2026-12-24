import { CalendarDays, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function HRLeave({ ui }) {
  const [rows, setRows] = useState([]),
    [notes, setNotes] = useState({}),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    backend.hr
      .leave()
      .then((r) => {
        setRows(r.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load leave requests."),
      );
  useEffect(() => {
    load();
  }, []);
  async function review(id, status) {
    try {
      await backend.hr.reviewLeave(id, {
        status,
        reviewer_note: notes[id] || "",
      });
      setMsg("Leave request " + status.toLowerCase() + ".");
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to review leave request.");
    }
  }
  return (
    <div className="hr-aligned grid min-w-0 gap-4">
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • HR</span>
          <h1 className="flex items-center gap-3">
            <CalendarDays size={24} aria-hidden="true" />
            Leave
          </h1>
          <p>Review teacher leave requests and record approval decisions.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success-banner">{msg}</div>}
      <div className="module-kpis hr-kpis min-w-0 college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm! college:[&>article]:p-4!">
        <article>
          <small>Pending</small>
          <strong>{rows.filter((x) => x.status === "PENDING").length}</strong>
        </article>
        <article>
          <small>Approved</small>
          <strong>{rows.filter((x) => x.status === "APPROVED").length}</strong>
        </article>
        <article>
          <small>Rejected</small>
          <strong>{rows.filter((x) => x.status === "REJECTED").length}</strong>
        </article>
        <article>
          <small>Total</small>
          <strong>{rows.length}</strong>
        </article>
      </div>
      <section className="panel structure-table university:rounded-xl! university:min-w-0! university:h-auto! school:rounded-xl! school:min-w-0! school:h-auto! college:rounded-xl! college:min-w-0! college:h-auto!">
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
          <table>
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.teacher_name}</b>
                    </td>
                    <td>{x.leave_type}</td>
                    <td>
                      {new Date(x.start_date).toLocaleDateString()} –{" "}
                      {new Date(x.end_date).toLocaleDateString()}
                    </td>
                    <td>{x.reason}</td>
                    <td>{x.status}</td>
                    <td>
                      {x.status === "PENDING" ? (
                        <div className="hr-review">
                          <input
                            aria-label="Reviewer note"
                            placeholder="Reviewer note"
                            value={notes[x.id] || ""}
                            onChange={(e) =>
                              setNotes((n) => ({
                                ...n,
                                [x.id]: e.target.value,
                              }))
                            }
                          />
                          <div className="hr-row-actions university:flex! university:flex-wrap! university:gap-2! university:[&>button]:w-auto! school:flex! school:flex-wrap! school:gap-2! school:[&>button]:w-auto! college:flex! college:flex-wrap! college:gap-2! college:[&>button]:w-auto!">
                            <button
                              type="button"
                              className="table-action"
                              onClick={() => review(x.id, "APPROVED")}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="table-action"
                              onClick={() => review(x.id, "REJECTED")}
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        x.reviewer_note || "Reviewed"
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty-cell text-center">
                    <div className="grid justify-items-center gap-2 py-6">
                      <Inbox size={24} aria-hidden="true" />
                      No teacher leave requests.
                    </div>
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
