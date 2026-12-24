import { Bell, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function Notices({ user }) {
  const [rows, setRows] = useState([]),
    [page, setPage] = useState(0),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load(p) {
    setRows(
      (
        await api.get("/api/v1/notices", {
          params: { offset: p * 50, limit: 50 },
        })
      ).data,
    );
  }
  useEffect(() => {
    let live = true;
    api
      .get("/api/v1/notices", { params: { offset: page * 50, limit: 50 } })
      .then((r) => {
        if (live) setRows(r.data);
      })
      .catch(() => {
        if (live) setError("Unable to load notices");
      });
    return () => {
      live = false;
    };
  }, [page]);
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await load(page);
    } catch {
      setError("Request failed. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
 <section className="panel college-notices mt-4 university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!"><style>{`.college-web .college-notices{display:grid;gap:14px;min-width:0}.college-web .college-notices>h1{margin:0;font-size:clamp(22px,2vw,26px)}.college-web .college-notices>p[role=status]:empty{display:none}.college-web .college-notices .record-form{min-width:0;align-items:end}.college-web .college-notices .record-form :is(h2,h3,fieldset){grid-column:1/-1}.college-web .college-notices :is(article,p,td){overflow-wrap:anywhere}.college-web .college-notices .table-scroll{min-width:0;max-width:100%}.college-web .college-notices .record-form button{min-height:44px}`}</style>
 <div className="flex items-center gap-3 border-b border-current/10 pb-3 college:rounded-xl college:bg-linear-to-br college:from-[#4c1d95] college:to-[#6d28d9] college:p-5 college:text-white college:[&_h3]:text-white!"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-current/5"><Bell size={20} aria-hidden="true"/></span><h3 className="m-0!">Institution notices</h3></div>
      <p>
        Visible to all authenticated users in this institution. Do not include
        private student information.
      </p>
      {error && <p role="alert">{error}</p>}
      {user.role === "Institution Admin" && (
        <form
          className="record-form university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:justify-self-end! university:[&>button]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:justify-self-end! school:[&>button]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:justify-self-end! college:[&>button]:col-span-full! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:[&>button]:rounded-full!"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api.post("/api/v1/notices", { title, body });
              setTitle("");
              setBody("");
            });
          }}
        >
          <label>
            Title
            <input
              required
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Notice
            <textarea
              required
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
 <button className="w-auto! justify-self-start" disabled={busy}>Publish notice</button>
        </form>
      )}
      {rows.map((n) => (
 <article key={n.id} className="grid gap-2 rounded-xl border border-current/10 p-4 college:border-l-4 college:border-l-violet-400 college:shadow-sm">
          <h4>{n.title}</h4>
          <p>{n.body}</p>
          {!n.read && (
            <button
              disabled={busy}
              onClick={() =>
                run(() => api.put("/api/v1/notices/" + n.id + "/read"))
              }
            >
              Mark as read
            </button>
          )}
        </article>
      ))}
 {!rows.length && <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-current/20 p-6 text-center"><Inbox size={24} aria-hidden="true"/><p className="m-0!">No notices available.</p></div>}
 {(page > 0 || rows.length >= 50) && <nav aria-label="Notice pagination" className="flex flex-wrap items-center justify-end gap-2 pt-2">
      <button
 className="w-auto! min-w-24! m-0! inline-flex items-center justify-center px-4 py-2"
        disabled={busy || page === 0}
        onClick={() => setPage((p) => p - 1)}
      >
        Previous
      </button>
      <button
 className="w-auto! min-w-24! m-0! inline-flex items-center justify-center px-4 py-2"
        disabled={busy || rows.length < 50}
        onClick={() => setPage((p) => p + 1)}
      >
        Next
      </button>
      </nav>}
    </section>
  );
}
