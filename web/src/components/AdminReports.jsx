import { ChartNoAxesCombined, Inbox } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";

const cell = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
function saveCsv(name, rows) {
  const header = ["Report", "Category", "Records", "Details"];
  const csv = [
    header,
    ...rows.map((x) => [x.name, x.category, x.records, x.detail]),
  ]
    .map((r) => r.map(cell).join(","))
    .join("\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
export default function AdminReports({ ui }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [query, setQuery] = useState("");
  useEffect(() => {
    backend.admin
      .reports()
      .then((r) => setData(r.data))
      .catch((e) =>
        setError(
          e?.response?.data?.detail || "Unable to load institution reports.",
        ),
      );
  }, []);
  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.reports.filter(
      (x) =>
        !q ||
        [x.name, x.category, x.detail].some((v) =>
          String(v).toLowerCase().includes(q),
        ),
    );
  }, [data, query]);
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:text-white! college:[&_h1]:text-white! college:mb-4! college:[&_p]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1 className="flex items-center gap-3">
            <ChartNoAxesCombined
              size={24}
              className="shrink-0"
              aria-hidden="true"
            />
            Institution Reports
          </h1>
          <p>
            Cross-module reporting for academics, administration, finance,
            operations and governance.
          </p>
        </div>
      </section>
      {error && <div className="error">{error}</div>}
      {data && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>Students</small>
              <strong>{data.summary.students}</strong>
            </article>
            <article>
              <small>Staff</small>
              <strong>{data.summary.staff}</strong>
            </article>
            <article>
              <small>Academic Units</small>
              <strong>{data.summary.academic_units}</strong>
            </article>
            <article>
              <small>Fee Collection</small>
              <strong>
                ₹{Number(data.summary.fee_collection).toLocaleString()}
              </strong>
            </article>
            <article>
              <small>Open Grievances</small>
              <strong>{data.summary.open_grievances}</strong>
            </article>
          </div>
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Report Centre</b>
              <span>Institution-wide • tenant scoped</span>
            </div>
            <div className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:[&>button]:rounded-full!">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search reports..."
              />
              <button
                type="button"
                disabled={!rows.length}
                onClick={() =>
                  saveCsv("gaint-academy-institution-reports.csv", rows)
                }
              >
                Export visible reports
              </button>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>Report</th>
                    <th>Category</th>
                    <th>Records</th>
                    <th>Details</th>
                    <th>Export</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((x) => (
                      <tr key={x.key}>
                        <td>
                          <b>{x.name}</b>
                        </td>
                        <td>{x.category}</td>
                        <td>{x.records}</td>
                        <td>{x.detail}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() =>
                              saveCsv(
                                "gaint-academy-" + x.key + "-report.csv",
                                [x],
                              )
                            }
                          >
                            CSV
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="empty-cell">
                        <div className="flex flex-col items-center gap-2 py-5 text-center">
                          <Inbox
                            size={24}
                            className="opacity-60"
                            aria-hidden="true"
                          />
                          <span>No reports match this search.</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
