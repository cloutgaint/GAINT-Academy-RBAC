import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function ParentMessages({ ui }) {
  const [recipients, setRecipients] = useState([]),
    [rows, setRows] = useState([]),
    [choice, setChoice] = useState(""),
    [subject, setSubject] = useState(""),
    [body, setBody] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    Promise.all([
      api.get("/api/v1/parents/messages/recipients"),
      api.get("/api/v1/parents/messages"),
    ])
      .then(([a, b]) => {
        setRecipients(a.data || []);
        setRows(b.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load messages."),
      );
  useEffect(() => {
    load();
  }, []);
  const selected = recipients.find((x, i) => String(i) === choice);
  async function send() {
    if (!selected) return;
    try {
      await api.post("/api/v1/parents/messages", {
        recipient_user_id: selected.user_id,
        student_user_id: selected.student_user_id,
        subject: subject.trim(),
        body: body.trim(),
      });
      setSubject("");
      setBody("");
      setMsg("Message sent.");
      setErr("");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to send message.");
    }
  }
  return (
    <div>
      <section className="module-context">
        <div>
          <span className="eyebrow">{ui.label} • Parent / Guardian</span>
          <h1>Messages</h1>
          <p>Communicate with teachers assigned to your linked children.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid university:grid! university:grid-cols-1! university:xl:grid-cols-2! university:items-start! university:gap-4! school:grid! school:grid-cols-1! school:xl:grid-cols-2! school:items-start! school:gap-4! college:grid! college:grid-cols-1! college:xl:grid-cols-2! college:items-start! college:gap-4!">
        <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between gap-2.5 university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3!">
            <b>New Message</b>
            <span>Linked teachers only</span>
          </div>
          <div className="setup-form university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:items-end! university:[&>label]:grid! university:[&>label]:gap-2! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:col-span-full! university:[&>button]:justify-self-end! university:[&>button]:w-auto! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:items-end! school:[&>label]:grid! school:[&>label]:gap-2! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:col-span-full! school:[&>button]:justify-self-end! school:[&>button]:w-auto! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:items-end! college:[&>label]:grid! college:[&>label]:gap-2! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:col-span-full! college:[&>button]:justify-self-end! college:[&>button]:w-auto!">
            <label>
              Teacher
              <select
                value={choice}
                onChange={(e) => setChoice(e.target.value)}
              >
                <option value="">Select teacher</option>
                {recipients.map((x, i) => (
                  <option key={x.user_id + "-" + x.student_user_id} value={i}>
                    {x.name} — {x.student_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subject
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
            <label>
              Message
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
          </div>
          <button
            className="primary university:w-auto! university:min-h-11! university:px-5! school:w-auto! school:min-h-11! school:px-5! college:w-auto! college:min-h-11! college:px-5!"
            disabled={!selected || !subject.trim() || !body.trim()}
            onClick={send}
          >
            Send Message
          </button>
        </section>
        <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between gap-2.5 university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3!">
            <b>Message History</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Direction</th>
                  <th>Teacher</th>
                  <th>Student</th>
                  <th>Subject</th>
                  <th>Message</th>
                  <th>Sent</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>{x.direction}</td>
                      <td>{x.direction === "Sent" ? x.recipient : x.sender}</td>
                      <td>{x.student_name || "—"}</td>
                      <td>
                        <b>{x.subject}</b>
                      </td>
                      <td>{x.body}</td>
                      <td>{new Date(x.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="empty-cell">
                      No messages yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
