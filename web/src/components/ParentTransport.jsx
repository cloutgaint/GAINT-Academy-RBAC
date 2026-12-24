import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function ParentTransport({ ui }) {
  const [children, setChildren] = useState([]),
    [child, setChild] = useState(""),
    [data, setData] = useState(null),
    [err, setErr] = useState("");
  useEffect(() => {
    api
      .get("/api/v1/parents/children")
      .then((r) => {
        setChildren(r.data || []);
        if (r.data?.length) setChild(String(r.data[0].id));
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load linked children."),
      );
  }, []);
  useEffect(() => {
    if (!child) return;
    api
      .get("/api/v1/parents/children/" + child + "/transport")
      .then((r) => {
        setData(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load transport allocation.",
        ),
      );
  }, [child]);
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Parent / Guardian</span>
          <h1>Transport</h1>
          <p>Current transport allocation for your linked child.</p>
        </div>
        <label>
          Child
          <select value={child} onChange={(e) => setChild(e.target.value)}>
            {children.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} — {x.relationship}
              </option>
            ))}
          </select>
        </label>
      </section>
      {err && <div className="error">{err}</div>}
      <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
        <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>{data?.student?.name || "Child"} Transport</b>
          <span>{data?.allocated ? "Allocated" : "Not allocated"}</span>
        </div>
        {data?.allocated ? (
          <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Route Code</th>
                  <th>Vehicle</th>
                  <th>Stop</th>
                  <th>Pickup</th>
                  <th>Drop</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{data.route?.name || "—"}</td>
                  <td>{data.route?.code || "—"}</td>
                  <td>
                    {data.vehicle?.vehicle_number || data.vehicle?.label || "—"}
                  </td>
                  <td>{data.stop?.name || "—"}</td>
                  <td>{data.stop?.pickup_time || "—"}</td>
                  <td>{data.stop?.drop_time || "—"}</td>
                  <td>{data.status}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-cell text-center">
            No active transport allocation is available for this child.
          </div>
        )}
      </section>
    </div>
  );
}
