import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function CampusInventory({ ui }) {
  const [rows, setRows] = useState([]),
    [form, setForm] = useState({
      name: "",
      category: "General",
      item_code: "",
      quantity: 0,
      minimum_quantity: 0,
      location: "",
      status: "ACTIVE",
      notes: "",
    }),
    [err, setErr] = useState("");
  const load = () =>
    backend.inventory
      .list()
      .then((r) => setRows(r.data || []))
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load inventory."),
      );
  useEffect(load, []);
  const submit = async (e) => {
    e.preventDefault();
    try {
      await backend.inventory.create(form);
      setForm({
        name: "",
        category: "General",
        item_code: "",
        quantity: 0,
        minimum_quantity: 0,
        location: "",
        status: "ACTIVE",
        notes: "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to add inventory.");
    }
  };
  const adjust = async (x) => {
    const q = window.prompt("New quantity", String(x.quantity));
    if (q === null) return;
    const n = Number(q);
    if (!Number.isInteger(n) || n < 0) {
      setErr("Quantity must be a non-negative whole number.");
      return;
    }
    try {
      await backend.inventory.update(x.id, {
        quantity: n,
        status: x.status,
        notes: x.notes || "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update inventory.");
    }
  };
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Campus Admin</span>
          <h1>Inventory</h1>
          <p>Track consumable and operational stock for your campus.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      <div className="module-kpis min-w-0 university:grid! university:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! university:gap-4! school:grid! school:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! school:gap-4! college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! college:gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
        <article>
          <small>Items</small>
          <strong>{rows.length}</strong>
        </article>
        <article>
          <small>Total Units</small>
          <strong>{rows.reduce((a, x) => a + x.quantity, 0)}</strong>
        </article>
        <article>
          <small>Low Stock</small>
          <strong>
            {rows.filter((x) => x.quantity <= x.minimum_quantity).length}
          </strong>
        </article>
      </div>
      <section className="panel university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Add Inventory Item</b>
        </div>
        <form className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!" onSubmit={submit}>
          <input
            required
            minLength="2"
            placeholder="Item name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            placeholder="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <input
            placeholder="Item code"
            value={form.item_code}
            onChange={(e) => setForm({ ...form, item_code: e.target.value })}
          />
          <input
            type="number"
            min="0"
            value={form.quantity}
            onChange={(e) =>
              setForm({ ...form, quantity: Number(e.target.value) })
            }
          />
          <input
            type="number"
            min="0"
            value={form.minimum_quantity}
            onChange={(e) =>
              setForm({ ...form, minimum_quantity: Number(e.target.value) })
            }
          />
          <input
            placeholder="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <button type="submit">Add Item</button>
        </form>
      </section>
      <section className="panel structure-table university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
        <div className="panel-title flex items-center justify-between university:flex-wrap! university:gap-3! school:flex-wrap! school:gap-3! college:flex-wrap! college:gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
          <b>Campus Stock</b>
          <span>{rows.length} items</span>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Code</th>
                <th>Quantity</th>
                <th>Minimum</th>
                <th>Location</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.name}</b>
                    </td>
                    <td>{x.category}</td>
                    <td>{x.item_code || "—"}</td>
                    <td>{x.quantity}</td>
                    <td>{x.minimum_quantity}</td>
                    <td>{x.location || "—"}</td>
                    <td>
                      {x.quantity <= x.minimum_quantity
                        ? "LOW STOCK"
                        : x.status}
                    </td>
                    <td>
                      <button type="button" onClick={() => adjust(x)}>
                        Adjust
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="empty-cell text-center">
                    No inventory items for this campus.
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
