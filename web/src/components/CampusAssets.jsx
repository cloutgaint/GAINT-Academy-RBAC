import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusAssets({ ui }) {
  const empty = {
    asset_code: "",
    name: "",
    category: "General",
    serial_number: "",
    location: "",
    assigned_to: "",
    condition: "GOOD",
    status: "ACTIVE",
    notes: "",
  };
  const [rows, setRows] = useState([]),
    [form, setForm] = useState(empty),
    [err, setErr] = useState("");
  const load = () =>
    backend.assets
      .list()
      .then((r) => setRows(r.data || []))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load assets."),
      );
  useEffect(load, []);
  const submit = async (e) => {
    e.preventDefault();
    try {
      await backend.assets.create(form);
      setForm(empty);
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to add asset.");
    }
  };
  const update = async (x) => {
    const condition = window.prompt(
      "Condition: GOOD, FAIR, DAMAGED or REPAIR",
      x.condition,
    );
    if (!condition) return;
    try {
      await backend.assets.update(x.id, {
        location: x.location || "",
        assigned_to: x.assigned_to || "",
        condition: condition.toUpperCase(),
        status: x.status,
        notes: x.notes || "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update asset.");
    }
  };
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Assets</h1>
          <p>Register and monitor durable campus assets and their condition.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Total Assets</small>
          <strong>{rows.length}</strong>
        </article>
        <article>
          <small>Active</small>
          <strong>{rows.filter((x) => x.status === "ACTIVE").length}</strong>
        </article>
        <article>
          <small>Needs Attention</small>
          <strong>
            {
              rows.filter((x) => ["DAMAGED", "REPAIR"].includes(x.condition))
                .length
            }
          </strong>
        </article>
      </div>
      <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Register Asset</b>
        </div>
        <form className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!" onSubmit={submit}>
          <input
            required
            placeholder="Asset code"
            value={form.asset_code}
            onChange={(e) => setForm({ ...form, asset_code: e.target.value })}
          />
          <input
            required
            minLength="2"
            placeholder="Asset name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            placeholder="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <input
            placeholder="Serial number"
            value={form.serial_number}
            onChange={(e) =>
              setForm({ ...form, serial_number: e.target.value })
            }
          />
          <input
            placeholder="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <input
            placeholder="Assigned to"
            value={form.assigned_to}
            onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
          />
          <button type="submit">Register Asset</button>
        </form>
      </section>
      <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Asset Register</b>
          <span>{rows.length} assets</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Asset</th>
                <th>Category</th>
                <th>Serial</th>
                <th>Location</th>
                <th>Assigned To</th>
                <th>Condition</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.asset_code}</b>
                    </td>
                    <td>{x.name}</td>
                    <td>{x.category}</td>
                    <td>{x.serial_number || "—"}</td>
                    <td>{x.location || "—"}</td>
                    <td>{x.assigned_to || "—"}</td>
                    <td>{x.condition}</td>
                    <td>{x.status}</td>
                    <td>
                      <button type="button" onClick={() => update(x)}>
                        Update
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="empty-cell text-center">
                    No assets registered for this campus.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
