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
      <div className="setup-grid">
        <section className="panel">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>New Message</b>
            <span>Linked teachers only</span>
          </div>
          <div className="setup-form">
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
            className="primary"
            disabled={!selected || !subject.trim() || !body.trim()}
            onClick={send}
          >
            Send Message
          </button>
        </section>
        <section className="panel structure-table">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>Message History</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto">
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
