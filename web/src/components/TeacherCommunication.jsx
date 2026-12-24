import { MessageCircle, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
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
      backend.conversations.recipients(),
      backend.conversations.list(),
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
      await backend.conversations.send( {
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
      <section className="module-context rounded-xl border p-4 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:mb-4! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:mb-4! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:mb-4! college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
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
      <div className="setup-grid min-w-0 gap-4 university:grid! university:grid-cols-1! university:xl:grid-cols-2! university:items-start! university:gap-4! school:grid! school:grid-cols-1! school:xl:grid-cols-2! school:items-start! school:gap-4! college:grid! college:grid-cols-1! college:xl:grid-cols-2! college:items-start! college:gap-4!">
        <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! university:pb-2! school:flex-wrap! school:gap-3! school:pb-2! college:flex-wrap! college:gap-3! college:pb-2! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>New Message</b>
            <span>Teacher scoped</span>
          </div>
          <div className="setup-form gap-3 university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:items-end! university:[&>label]:grid! university:[&>label]:gap-2! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:col-span-full! university:[&>button]:justify-self-end! university:[&>button]:w-auto! university:[&>button]:px-5! university:[&>button]:min-h-11! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:items-end! school:[&>label]:grid! school:[&>label]:gap-2! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:col-span-full! school:[&>button]:justify-self-end! school:[&>button]:w-auto! school:[&>button]:px-5! school:[&>button]:min-h-11! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:items-end! college:[&>label]:grid! college:[&>label]:gap-2! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:col-span-full! college:[&>button]:justify-self-end! college:[&>button]:w-auto! college:[&>button]:px-5! college:[&>button]:min-h-11! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:[&>button]:rounded-full!">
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
            className="primary w-auto! justify-self-start university:w-auto! university:min-h-11! university:px-5! university:rounded-lg! school:w-auto! school:min-h-11! school:px-5! school:rounded-lg! college:w-auto! college:min-h-11! college:px-5! college:rounded-lg!"
            disabled={!selected || !subject.trim() || !body.trim()}
            onClick={send}
          >
            Send Message
          </button>
        </section>
        <section className="panel structure-table space-y-3 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
          <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! university:pb-2! school:flex-wrap! school:gap-3! school:pb-2! college:flex-wrap! college:gap-3! college:pb-2! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
            <b>Sent Messages</b>
            <span>{rows.length}</span>
          </div>
          <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_th]:px-3! university:[&_td]:px-3! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_th]:px-3! school:[&_td]:px-3! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_th]:px-3! college:[&_td]:px-3! college:[&_td]:py-3!">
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
