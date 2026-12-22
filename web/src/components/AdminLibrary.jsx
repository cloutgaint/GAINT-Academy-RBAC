import { Search, Inbox } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
const LIBRARY_UI = {
  School: {
    title: "School Library",
    resource: "Book",
    catalogue: "School Book Catalogue",
    borrower: "Student / Teacher",
    category: "Subject / Reading Category",
    description:
      "Manage school books, reading resources, issue/return activity, overdue items and fines.",
    search:
      "Search books, students, teachers, subject/category, campus or status...",
  },
  College: {
    title: "College Library",
    resource: "Book / Reference",
    catalogue: "College Resource Catalogue",
    borrower: "Student / Faculty",
    category: "Department / Subject Category",
    description:
      "Manage textbooks, references, department resources, circulation, overdue items and fines.",
    search:
      "Search books, references, students, faculty, department/category or status...",
  },
  University: {
    title: "University Library",
    resource: "Book / Research Resource",
    catalogue: "University Resource Catalogue",
    borrower: "Student / Faculty",
    category: "Discipline / Research Category",
    description:
      "Manage books, journals and research-oriented resources, circulation, overdue items and fines.",
    search:
      "Search books, research resources, students, faculty, discipline/category or status...",
  },
};
export default function AdminLibrary({ ui }) {
  const labels = LIBRARY_UI[ui?.label] || LIBRARY_UI.University;
  const [d, setD] = useState(null),
    [err, setErr] = useState(""),
    [q, setQ] = useState(""),
    [view, setView] = useState("BOOKS"),
    [form, setForm] = useState({
      campus_id: "",
      accession_no: "",
      isbn: "",
      title: "",
      author: "",
      category: "",
      resource_type: "Book",
      publisher: "",
      edition: "",
      publication_year: "",
      language: "",
      shelf_location: "",
      academic_unit_id: "",
    });
  const load = () =>
    backend.library
      .overview()
      .then((r) => {
        setD(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load library."),
      );
  useEffect(() => {
    load();
  }, []);
  const issueBook = async (x) => {
    const eligible = (d.borrowers || []).filter(
      (b) => b.campus_id === x.campus_id,
    );
    if (!eligible.length) {
      setErr("No active student or teacher is available in this campus.");
      return;
    }
    const borrower = prompt(
      "Borrower user ID:\n" +
        eligible
          .map((b) => b.id + " — " + b.name + " (" + b.role + ")")
          .join("\n"),
    );
    if (borrower === null) return;
    const due = prompt("Due date (YYYY-MM-DD)");
    if (!due) return;
    const fine = prompt("Fine per overdue day", "0");
    if (fine === null) return;
    try {
      await backend.library.issue({
        book_id: x.id,
        borrower_user_id: Number(borrower),
        due_at: due + "T23:59:00",
        fine_per_day: Number(fine) || 0,
      });
      setView("LOANS");
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to issue book.");
    }
  };
  const returnBook = async (x) => {
    const fine = prompt("Fine amount", String(x.fine_amount || 0));
    if (fine === null) return;
    const amount = Number(fine);
    if (!Number.isFinite(amount) || amount < 0) {
      setErr("Fine amount must be zero or greater.");
      return;
    }
    const condition = prompt("Return condition: Good / Damaged", "Good");
    if (condition === null) return;
    const fineStatus = prompt(
      "Fine status: Unpaid / Paid / Waived",
      amount > 0 ? "Unpaid" : "Waived",
    );
    if (fineStatus === null) return;
    try {
      await backend.library.returnLoan(x.id, {
        fine_amount: amount,
        return_condition: condition,
        fine_status: fineStatus,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to return book.");
    }
  };
  const addBook = async (e) => {
    e.preventDefault();
    try {
      await backend.library.addBook({
        ...form,
        campus_id: Number(form.campus_id),
        publication_year: form.publication_year
          ? Number(form.publication_year)
          : null,
        academic_unit_id: form.academic_unit_id
          ? Number(form.academic_unit_id)
          : null,
      });
      setForm({
        campus_id: "",
        accession_no: "",
        isbn: "",
        title: "",
        author: "",
        category: "",
        resource_type: "Book",
        publisher: "",
        edition: "",
        publication_year: "",
        language: "",
        shelf_location: "",
        academic_unit_id: "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to add book.");
    }
  };
  const editBook = async (x) => {
    const title = prompt("Title", x.title);
    if (title === null) return;
    const status = prompt(
      "Status: Available / Lost / Damaged / Inactive" +
        (x.status === "Issued"
          ? " (Issued is controlled by active loans)"
          : ""),
      x.status,
    );
    if (status === null) return;
    try {
      await backend.library.updateBook(x.id, {
        title,
        author: x.author || "",
        category: x.category || "",
        isbn: x.isbn || null,
        status,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update book.");
    }
  };
  const books = useMemo(() => {
    if (!d) return [];
    const s = q.toLowerCase();
    return d.books.filter(
      (x) =>
        !s ||
        [
          x.title,
          x.author,
          x.category,
          x.accession_no,
          x.isbn,
          x.status,
          x.campus_id,
        ].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(s),
        ),
    );
  }, [d, q]);
  const loans = useMemo(() => {
    if (!d) return [];
    const s = q.toLowerCase();
    return d.loans.filter(
      (x) =>
        !s ||
        [
          x.book_title,
          x.borrower_name,
          x.borrower_role,
          x.status,
          x.campus_id,
        ].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(s),
        ),
    );
  }, [d, q]);
  const s = d?.summary || {};
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>{labels.title}</h1>
          <p>{labels.description}</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4!">
            <article>
              <small>{labels.resource}s</small>
              <strong>{s.books}</strong>
            </article>
            <article>
              <small>Available</small>
              <strong>{s.available}</strong>
            </article>
            <article>
              <small>Loan Records</small>
              <strong>{s.loans}</strong>
            </article>
            <article>
              <small>Active Loans</small>
              <strong>{s.active_loans}</strong>
            </article>
            <article>
              <small>Overdue</small>
              <strong>{s.overdue}</strong>
            </article>
            <article>
              <small>Total Fines</small>
              <strong>₹{Number(s.fines || 0).toLocaleString()}</strong>
            </article>
          </div>
          <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
              <b>Add {labels.resource}</b>
            </div>
            <form className="form-grid gap-3 min-w-0" onSubmit={addBook}>
              <select
                required
                value={form.campus_id}
                onChange={(e) =>
                  setForm({ ...form, campus_id: e.target.value })
                }
              >
                <option value="">Select campus</option>
                {d.campuses.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} — {x.code}
                  </option>
                ))}
              </select>
              <input
                required
                value={form.accession_no}
                onChange={(e) =>
                  setForm({ ...form, accession_no: e.target.value })
                }
                placeholder="Accession number"
              />
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={labels.resource + " title"}
              />
              <input
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                placeholder="Author"
              />
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder={labels.category}
              />
              <input
                value={form.isbn}
                onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                placeholder="ISBN / ISSN"
              />
              <select
                value={form.resource_type}
                onChange={(e) =>
                  setForm({ ...form, resource_type: e.target.value })
                }
              >
                <option>Book</option>
                <option>Textbook</option>
                <option>Reference</option>
                <option>Journal</option>
                <option>Research Paper</option>
                <option>Digital Resource</option>
              </select>
              <input
                value={form.publisher}
                onChange={(e) =>
                  setForm({ ...form, publisher: e.target.value })
                }
                placeholder="Publisher"
              />
              <input
                value={form.edition}
                onChange={(e) => setForm({ ...form, edition: e.target.value })}
                placeholder="Edition"
              />
              <input
                type="number"
                min="1000"
                max="2100"
                value={form.publication_year}
                onChange={(e) =>
                  setForm({ ...form, publication_year: e.target.value })
                }
                placeholder="Publication year"
              />
              <input
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value })}
                placeholder="Language"
              />
              <input
                value={form.shelf_location}
                onChange={(e) =>
                  setForm({ ...form, shelf_location: e.target.value })
                }
                placeholder="Shelf / Rack / Location"
              />
              <select
                value={form.academic_unit_id}
                onChange={(e) =>
                  setForm({ ...form, academic_unit_id: e.target.value })
                }
              >
                <option value="">General resource</option>
                {(d.academic_units || [])
                  .filter((x) => x.unit_type !== "CAMPUS")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} — {String(x.unit_type).replaceAll("_", " ")}
                    </option>
                  ))}
              </select>
              <button>Add {labels.resource}</button>
            </form>
          </section>{" "}
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
              <b>{labels.catalogue}</b>
              <span>
                {view === "BOOKS" ? books.length : loans.length} visible records
              </span>
            </div>
            <div className="form-grid gap-3 min-w-0">
              <div className="relative min-w-0 w-full max-w-xl">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-60"
                  aria-hidden="true"
                />
                <input
                  aria-label="Search records"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={labels.search}
                  className="pl-10! w-full! min-w-0"
                />
              </div>
              <select value={view} onChange={(e) => setView(e.target.value)}>
                <option value="BOOKS">{labels.catalogue}</option>
                <option value="LOANS">Loan Register</option>
              </select>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              {view === "BOOKS" ? (
                <table>
                  <thead>
                    <tr>
                      <th>Accession</th>
                      <th>Type / Title</th>
                      <th>Author</th>
                      <th>Category / Academic Relevance</th>
                      <th>ISBN / ISSN</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {books.length ? (
                      books.map((x) => (
                        <tr key={x.id}>
                          <td>{x.accession_no}</td>
                          <td>
                            <small>{x.resource_type}</small>
                            <br />
                            <b>{x.title}</b>
                          </td>
                          <td>
                            {x.author || "—"}
                            <br />
                            <small>
                              {x.publisher || ""} {x.edition || ""}
                            </small>
                          </td>
                          <td>
                            {x.category || "—"}
                            <br />
                            <small>{x.academic_unit_name || "General"}</small>
                          </td>
                          <td>
                            {x.isbn || "—"}
                            <br />
                            <small>
                              {x.publication_year || ""} {x.language || ""}
                            </small>
                          </td>
                          <td>
                            {x.shelf_location || "—"}
                            <br />
                            <small>Campus {x.campus_id}</small>
                          </td>
                          <td>{x.status}</td>
                          <td className="whitespace-nowrap">
                            <button
                              className="w-auto!"
                              type="button"
                              onClick={() => editBook(x)}
                            >
                              Update
                            </button>
                            {x.status === "Available" ? (
                              <>
                                {" "}
                                <button
                                  type="button"
                                  onClick={() => issueBook(x)}
                                >
                                  Issue
                                </button>
                              </>
                            ) : null}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="empty-cell">
                          <div className="flex flex-col items-center gap-2 py-5 text-center">
                            <Inbox
                              size={24}
                              className="opacity-60"
                              aria-hidden="true"
                            />
                            <span>No library resources match this search.</span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>{labels.resource}</th>
                      <th>{labels.borrower}</th>
                      <th>Campus</th>
                      <th>Issued</th>
                      <th>Due</th>
                      <th>Returned</th>
                      <th>Fine</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.length ? (
                      loans.map((x) => (
                        <tr key={x.id}>
                          <td>
                            <b>{x.book_title}</b>
                          </td>
                          <td>
                            {x.borrower_name}
                            <br />
                            <small>{x.borrower_role}</small>
                          </td>
                          <td>{x.campus_id}</td>
                          <td>{new Date(x.issued_at).toLocaleDateString()}</td>
                          <td>
                            {new Date(x.due_at).toLocaleDateString()}
                            {x.overdue ? (
                              <>
                                <br />
                                <small>OVERDUE</small>
                              </>
                            ) : null}
                          </td>
                          <td>
                            {x.returned_at
                              ? new Date(x.returned_at).toLocaleDateString()
                              : "—"}
                          </td>
                          <td>
                            ₹{Number(x.fine_amount || 0).toLocaleString()}
                          </td>
                          <td>{x.status}</td>
                          <td>
                            {!x.returned_at ? (
                              <button
                                type="button"
                                onClick={() => returnBook(x)}
                              >
                                Return
                              </button>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="9" className="empty-cell">
                          <div className="flex flex-col items-center gap-2 py-5 text-center">
                            <Inbox
                              size={24}
                              className="opacity-60"
                              aria-hidden="true"
                            />
                            <span>No loans match this search.</span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
