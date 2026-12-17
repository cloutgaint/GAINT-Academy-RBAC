import { MessageCircle, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function TeacherCommunication({ ui }) {
  const [recipients, setRecipients] = useState([]),
    [rows, setRows] = useState([]),
    [recipient, setRecipient] = useState(""),
    [subject, setSubject] = useState(""),
    [body, setBody] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const load = () =>
    Promise.all([
      api.get("/api/v1/teacher/communication/recipients"),
      api.get("/api/v1/teacher/communication"),
    ])
      .then(([r, m]) => {
        setRecipients(r.data || []);
        setRows(m.data || []);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load communication."),
      );
  useEffect(() => {
    load();
  }, []);
  const selected = recipients.find((x, i) => String(i) === recipient);
  async function send() {
    if (!selected) return;
    try {
      await api.post("/api/v1/teacher/communication", {
        recipient_user_id: selected.user_id,
        student_user_id: selected.student_user_id,
        subject: subject.trim(),
        body: body.trim(),
      });
      setSubject("");
      setBody("");
      setMsg("Message sent.");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to send message.");
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4">
        <div>
          <span className="eyebrow">{ui.label} • Faculty</span>
          <h1 className="flex min-w-0 items-center gap-3"><MessageCircle size={24} className="shrink-0" aria-hidden="true"/><span>Communication</span></h1>
          <p>
            Send academic communication only to students in your assigned
            classes or their linked guardians.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="setup-grid min-w-0 gap-4">
        <section className="panel">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>New Message</b>
            <span>Teacher scoped</span>
          </div>
          <div className="setup-form min-w-0 gap-3">
            <label>
              Recipient
              <select
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
              >
                <option value="">Select recipient</option>
                {recipients.map((x, i) => (
                  <option
                    key={x.user_id + "-" + x.student_user_id + "-" + i}
                    value={i}
                  >
                    {x.name} — {x.role}
                    {x.student_name ? " (" + x.student_name + ")" : ""}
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
            className="primary !w-auto justify-self-start"
            disabled={!selected || !subject.trim() || !body.trim()}
            onClick={send}
          >
            Send Message
          </button>
        </section>
        <section className="panel structure-table min-w-0 space-y-3">
          <div className="panel-title flex items-center justify-between gap-2.5">
            <b>Sent Messages</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Recipient</th>
                  <th>Student Context</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Sent</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.recipient}</b>
                        <div className="muted">{x.recipient_role}</div>
                      </td>
                      <td>{x.student_name || "—"}</td>
                      <td>{x.subject}</td>
                      <td>{x.status}</td>
                      <td>{new Date(x.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="empty-cell"><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} className="opacity-60" aria-hidden="true"/><span>No messages sent yet.</span></div></td>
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
