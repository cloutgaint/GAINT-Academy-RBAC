import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function Accommodation({ user, ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState("");
  const parent = user.role === "Parent / Guardian";
  useEffect(() => {
    backend
      .accommodation(parent)
      .then((r) => setD(r.data))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load accommodation."),
      );
  }, [parent]);
  const type = String(
    user?.institution?.institution_type || "UNIVERSITY",
  ).toUpperCase();
  const labels =
    type === "SCHOOL"
      ? {
          title: "Boarding / Hostel",
          home: "Boarding House",
          resident: "Boarding Student",
          warden: "House Parent / Warden",
        }
      : type === "COLLEGE"
        ? {
            title: "Hostel",
            home: "Hostel",
            resident: "Student",
            warden: "Hostel Warden",
          }
        : {
            title: "Residence / Hostel",
            home: "Residence Hall",
            resident: "Resident Student",
            warden: "Residence Warden",
          };
  if (err) return <div className="error">{err}</div>;
  if (!d)
    return (
      <div className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        Loading accommodation...
      </div>
    );
  const Current = ({ x }) =>
    x ? (
      <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4!">
        <article>
          <small>{labels.home}</small>
          <strong>{x.hostel_name || "—"}</strong>
        </article>
        <article>
          <small>Room</small>
          <strong>{x.room_number || "—"}</strong>
        </article>
        <article>
          <small>Bed</small>
          <strong>{x.bed_number || "—"}</strong>
        </article>
        <article>
          <small>{labels.warden}</small>
          <strong>{x.warden_name || "—"}</strong>
          <small>{x.warden_phone || ""}</small>
        </article>
      </div>
    ) : (
      <div className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <p>No active accommodation allocation.</p>
      </div>
    );
  return (
    <div>
      <section className="module-context">
        <div>
          <span className="eyebrow">
            {ui.label} • {parent ? "Parent / Guardian" : labels.resident}
          </span>
          <h1>{labels.title}</h1>
          <p>
            {parent
              ? "View the current accommodation assigned to your linked children."
              : "View your current room, bed, residence contact and accommodation history."}
          </p>
        </div>
      </section>
      {parent ? (
        (d.children || []).map((ch) => (
          <section
            className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!"
            key={ch.student_user_id}
          >
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
              <b>{ch.student_name}</b>
              <span>{ch.relationship}</span>
            </div>
            <Current x={ch.current} />
          </section>
        ))
      ) : (
        <>
          <Current x={d.current} />
          <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3!">
              <b>Accommodation History</b>
              <span>{(d.history || []).length}</span>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>{labels.home}</th>
                    <th>Room</th>
                    <th>Bed</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(d.history || []).length ? (
                    (d.history || []).map((x) => (
                      <tr key={x.allocation_id}>
                        <td>{x.hostel_name || "—"}</td>
                        <td>{x.room_number || "—"}</td>
                        <td>{x.bed_number || "—"}</td>
                        <td>
                          {x.check_in_at
                            ? new Date(x.check_in_at).toLocaleString()
                            : "—"}
                        </td>
                        <td>
                          {x.check_out_at
                            ? new Date(x.check_out_at).toLocaleString()
                            : "—"}
                        </td>
                        <td>{x.status}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="empty-cell text-center">
                        No accommodation history.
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
