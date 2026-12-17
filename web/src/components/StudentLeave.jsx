import { CalendarOff, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function StudentLeave({ ui }) {
  const [rows, setRows] = useState([]),
    [form, setForm] = useState({
      leave_type: "Casual",
      start_date: "",
      end_date: "",
      reason: "",
    }),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    api
      .get("/api/v1/student/leave")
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
  async function submit(e) {
    e.preventDefault();
    try {
      await api.post("/api/v1/student/leave", form);
      setForm({
        leave_type: "Casual",
        start_date: "",
        end_date: "",
        reason: "",
      });
      setMsg("Leave request submitted.");
      setErr("");
      load();
    } catch (x) {
      setMsg("");
      setErr(x?.response?.data?.detail || "Unable to submit leave request.");
    }
  }
  return (
    <div>
      <div className="page-title flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="eyebrow">{ui.label} Student</span>
          <h1 className="flex min-w-0 items-center gap-3"><CalendarOff size={24} className="shrink-0" aria-hidden="true"/><span>Leave Request</span></h1>
          <p>Request leave and track approval status.</p>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <section className="panel university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <form onSubmit={submit}>
          <label>Leave Type</label>
          <select
            value={form.leave_type}
            onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
          >
            <option>Casual</option>
            <option>Sick</option>
            <option>Emergency</option>
            <option>Other</option>
          </select>
          <label>Start Date</label>
          <input
            required
            type="date"
            value={form.start_date}
            onChange={(e) => setForm({ ...form, start_date: e.target.value })}
          />
          <label>End Date</label>
          <input
            required
            type="date"
            value={form.end_date}
            onChange={(e) => setForm({ ...form, end_date: e.target.value })}
          />
          <label>Reason</label>
          <textarea
            required
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <div className="actions flex flex-wrap items-center gap-2">
            <button className="primary !w-auto university:!w-auto university:!min-h-11 university:!px-5 school:!w-auto school:!min-h-11 school:!px-5 college:!w-auto college:!min-h-11 college:!px-5">Submit Leave Request</button>
          </div>
        </form>
      </section>
      <section className="panel structure-table min-w-0 space-y-3 university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_td]:!py-3">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Reviewer Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>{x.leave_type}</td>
                    <td>{new Date(x.start_date).toLocaleDateString()}</td>
                    <td>{new Date(x.end_date).toLocaleDateString()}</td>
                    <td>{x.reason}</td>
                    <td>{x.status}</td>
                    <td>{x.reviewer_note || "—"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty-cell"><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} className="opacity-60" aria-hidden="true"/><span>No leave requests.</span></div></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
