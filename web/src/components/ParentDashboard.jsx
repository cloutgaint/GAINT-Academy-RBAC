import { Users, Wallet, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function ParentDashboard({ ui }) {
  const [data, setData] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    api
      .get("/api/v1/parents/dashboard")
      .then((r) => {
        setData(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load parent dashboard."),
      );
  }, []);
  const money = (n) =>
    "₹" +
    Number(n || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const children = data?.children || [];
  return (
    <div className="grid min-w-0 gap-4">
      <section className="role-hero">
        <div>
          <span className="eyebrow">{ui.label} • Parent / Guardian</span>
          <h1>Parent Dashboard</h1>
          <p>Live overview of students officially linked to your account.</p>
        </div>
        <div className="hero-badge">{ui.label}</div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:!grid university:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] university:!gap-4 school:!grid school:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] school:!gap-4 college:!grid college:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] college:!gap-4">
        <article className="min-w-0 rounded-xl border border-current/10 p-4"><span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5"><Users size={19} aria-hidden="true"/></span><small>Linked Children</small>
          <strong>{data?.linked_children ?? 0}</strong>
        </article>
        <article className="min-w-0 rounded-xl border border-current/10 p-4"><span className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-current/5"><Wallet size={19} aria-hidden="true"/></span><small>Total Fee Balance</small>
          <strong>{money(data?.total_fee_balance)}</strong>
        </article>
      </div>
      <section className="panel structure-table min-w-0 space-y-3 university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 school:!flex-wrap school:!gap-3 college:!flex-wrap college:!gap-3">
          <b>Children Overview</b>
          <span>{children.length}</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_td]:!py-3">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Relationship</th>
                <th>Attendance</th>
                <th>Fee Balance</th>
              </tr>
            </thead>
            <tbody>
              {children.length ? (
                children.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.name}</b>
                      <br />
                      <small>{x.email}</small>
                    </td>
                    <td>{x.relationship}</td>
                    <td>
                      {x.attendance_percentage == null
                        ? "—"
                        : x.attendance_percentage + "%"}
                    </td>
                    <td>{money(x.fee_balance)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="empty-cell"><div className="flex flex-col items-center gap-2 py-5 text-center"><Inbox size={24} aria-hidden="true"/><span>
                    No students are linked to this parent account.
                  </span></div></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
