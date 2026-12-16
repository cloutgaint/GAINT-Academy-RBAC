import { t } from "../i18n.js";
import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function Operations({ user, title }) {
  return (
    <OperationsContent
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${title}`}
      user={user}
      title={title}
    />
  );
}
function OperationsContent({ user, title }) {
  const library = title === "Library",
    url = "/api/v1/operations/" + (library ? "library" : "leave"),
    admin = user.role === "Institution Admin",
    hr = user.role === "HR",
    [rows, setRows] = useState([]),
    [form, setForm] = useState({}),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false),
    [loan, setLoan] = useState({}),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0);
  const filtered = rows.filter((x) =>
      [x.title, x.accession, x.status, x.reason, x.user_id, x.id].some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    ),
    currentPage = Math.min(
      page,
      Math.max(0, Math.ceil(filtered.length / 20) - 1),
    );
  async function load() {
    setRows((await api.get(url)).data);
  }
  useEffect(() => {
    let live = true;
    api
      .get(url)
      .then((r) => {
        if (live) setRows(r.data);
      })
      .catch(() => {
        if (live) setMsg("Unable to load records");
      });
    return () => {
      live = false;
    };
  }, [url]);
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await fn();
      try {
        await load();
        setMsg("Saved");
      } catch {
        setMsg("Saved, but records could not be refreshed");
      }
    } catch (e) {
      setMsg(
        typeof e.response?.data?.detail === "string"
          ? e.response.data.detail
          : "Request failed",
      );
    } finally {
      setBusy(false);
    }
  }
  const fields = library
    ? ["accession", "title"]
    : ["start_day", "end_day", "reason"];
  return (
    <section className="panel">
      <h1>{t(title)}</h1>
      <p role="status">{t(msg)}</p>
      {(library ? admin : !admin) && (
        <form
          className="record-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!library && form.start_day > form.end_day) {
              setMsg("End date must not precede start date");
              return;
            }
            run(async () => {
              await api.post(url, form);
              setForm({});
            });
          }}
        >
          {fields.map((k) => (
            <label key={k}>
              {t(k.replaceAll("_", " "))}
              <input
                required
                type={k.endsWith("_day") ? "date" : "text"}
                value={form[k] || ""}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              />
            </label>
          ))}
          <button disabled={busy}>
            {t(library ? "Add copy" : "Request leave")}
          </button>
        </form>
      )}
      <label>
        {t("search")}
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
      </label>
      {filtered.slice(currentPage * 20, currentPage * 20 + 20).map((x) => (
        <article key={x.id}>
          <h4>{library ? x.title : t("Leave") + " #" + x.id}</h4>
          {library ? (
            <>
              <p>
                {x.accession} · {t(x.available ? "Available" : "Issued")}{" "}
                {x.due_day}
              </p>
              {admin &&
                (x.available ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const studentId = Number(loan[x.id]?.student_id);
                      if (!Number.isSafeInteger(studentId) || studentId <= 0) {
                        setMsg("Select a valid student ID");
                        return;
                      }
                      run(() =>
                        api.post(url + "/" + x.id + "/issue", {
                          student_id: studentId,
                          due_day: loan[x.id]?.due_day,
                        }),
                      );
                    }}
                  >
                    {["student_id", "due_day"].map((k) => (
                      <label key={k}>
                        {t(k.replaceAll("_", " "))}
                        <input
                          required
                          type={k === "due_day" ? "date" : "number"}
                          min={k === "student_id" ? 1 : undefined}
                          step={k === "student_id" ? 1 : undefined}
                          value={loan[x.id]?.[k] || ""}
                          onChange={(e) =>
                            setLoan({
                              ...loan,
                              [x.id]: { ...loan[x.id], [k]: e.target.value },
                            })
                          }
                        />
                      </label>
                    ))}
                    <button disabled={busy}>{t("Issue")}</button>
                  </form>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(() => api.post(url + "/" + x.id + "/return"))
                    }
                  >
                    {t("Return")}
                  </button>
                ))}
            </>
          ) : (
            <>
              <p>
                {t("Staff")} #{x.user_id} · {x.start_day} – {x.end_day} ·{" "}
                {t(x.status)}
              </p>
              <p>{x.reason}</p>
              {(admin || hr) &&
                x.user_id !== user.id &&
                x.status === "Pending" &&
                ["Approved", "Rejected"].map((status) => (
                  <button
                    key={status}
                    disabled={busy}
                    onClick={() =>
                      run(() => api.put(url + "/" + x.id, { status }))
                    }
                  >
                    {t(status === "Approved" ? "Approve" : "Reject")}
                  </button>
                ))}
            </>
          )}
        </article>
      ))}
      {!filtered.length && <p>{t("No records available.")}</p>}
      <div className="actions">
        <button
          disabled={currentPage === 0}
          onClick={() => setPage(currentPage - 1)}
        >
          {t("Previous")}
        </button>
        <span>
          {currentPage + 1} / {Math.max(1, Math.ceil(filtered.length / 20))}
        </span>
        <button
          disabled={(currentPage + 1) * 20 >= filtered.length}
          onClick={() => setPage(currentPage + 1)}
        >
          {t("Next")}
        </button>
      </div>
    </section>
  );
}
