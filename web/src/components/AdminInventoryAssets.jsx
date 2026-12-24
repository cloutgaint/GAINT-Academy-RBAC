import { Package, Inbox } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AdminInventoryAssets({ ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState(""),
    [q, setQ] = useState(""),
    [view, setView] = useState("INVENTORY"),
    [invForm, setInvForm] = useState({
      campus_id: "",
      name: "",
      category: "General",
      item_code: "",
      quantity: "0",
      minimum_quantity: "0",
      location: "",
      status: "ACTIVE",
      notes: "",
    }),
    [assetForm, setAssetForm] = useState({
      campus_id: "",
      asset_code: "",
      name: "",
      category: "General",
      serial_number: "",
      location: "",
      assigned_to: "",
      condition: "GOOD",
      status: "ACTIVE",
      notes: "",
    });
  const load = () =>
    backend.operations
      .inventoryAssets()
      .then((r) => {
        setD(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(
          e?.response?.data?.detail || "Unable to load inventory and assets.",
        ),
      );
  useEffect(() => {
    load();
  }, []);
  const inv = useMemo(() => {
    if (!d) return [];
    const s = q.toLowerCase();
    return d.inventory.filter(
      (x) =>
        !s ||
        [
          x.name,
          x.category,
          x.item_code,
          x.location,
          x.campus_id,
          x.status,
        ].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(s),
        ),
    );
  }, [d, q]);
  const assets = useMemo(() => {
    if (!d) return [];
    const s = q.toLowerCase();
    return d.assets.filter(
      (x) =>
        !s ||
        [
          x.name,
          x.category,
          x.asset_code,
          x.serial_number,
          x.location,
          x.assigned_to,
          x.campus_id,
          x.status,
          x.condition,
        ].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(s),
        ),
    );
  }, [d, q]);
  const editInv = async (x) => {
    const qty = window.prompt("Quantity", x.quantity);
    if (qty === null) return;
    const status = window.prompt("Status: ACTIVE or INACTIVE", x.status);
    if (!status) return;
    const notes = window.prompt("Notes", x.notes || "");
    try {
      await backend.inventory.update(x.id, {
        quantity: Number(qty),
        status,
        notes: notes || "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update inventory.");
    }
  };
  const editAsset = async (x) => {
    const location = window.prompt("Location", x.location || "");
    if (location === null) return;
    const assigned_to = window.prompt("Assigned to", x.assigned_to || "");
    if (assigned_to === null) return;
    const condition = window.prompt(
      "Condition: GOOD, FAIR, DAMAGED or REPAIR",
      x.condition,
    );
    if (!condition) return;
    const status = window.prompt(
      "Status: ACTIVE, INACTIVE or RETIRED",
      x.status,
    );
    if (!status) return;
    const notes = window.prompt("Notes", x.notes || "");
    try {
      await backend.assets.update(x.id, {
        location,
        assigned_to,
        condition,
        status,
        notes: notes || "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update asset.");
    }
  };
  const createInv = async (e) => {
    e.preventDefault();
    try {
      await backend.inventory.create({
        ...invForm,
        campus_id: Number(invForm.campus_id),
        quantity: Number(invForm.quantity),
        minimum_quantity: Number(invForm.minimum_quantity),
      });
      setInvForm({
        campus_id: "",
        name: "",
        category: "General",
        item_code: "",
        quantity: "0",
        minimum_quantity: "0",
        location: "",
        status: "ACTIVE",
        notes: "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to create inventory item.");
    }
  };
  const createAsset = async (e) => {
    e.preventDefault();
    try {
      await backend.assets.create({
        ...assetForm,
        campus_id: Number(assetForm.campus_id),
      });
      setAssetForm({
        campus_id: "",
        asset_code: "",
        name: "",
        category: "General",
        serial_number: "",
        location: "",
        assigned_to: "",
        condition: "GOOD",
        status: "ACTIVE",
        notes: "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to create asset.");
    }
  };
  const remove = async (kind, x) => {
    if (!confirm("Delete " + (x.name || x.asset_code) + "?")) return;
    try {
      await backend.operations.remove(kind, x.id);
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to delete record.");
    }
  };
  const s = d?.summary || {};
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4 college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1 className="flex items-center gap-3">
            <Package size={24} className="shrink-0" aria-hidden="true" />
            Inventory & Assets
          </h1>
          <p>Institution-wide stock and asset oversight across campuses.</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>Inventory Items</small>
              <strong>{s.inventory_items}</strong>
            </article>
            <article>
              <small>Total Quantity</small>
              <strong>{s.total_quantity}</strong>
            </article>
            <article>
              <small>Low Stock</small>
              <strong>{s.low_stock}</strong>
            </article>
            <article>
              <small>Assets</small>
              <strong>{s.assets}</strong>
            </article>
            <article>
              <small>Active Assets</small>
              <strong>{s.active_assets}</strong>
            </article>
            <article>
              <small>Need Attention</small>
              <strong>{s.attention_assets}</strong>
            </article>
          </div>
          <div className="setup-grid min-w-0 gap-4">
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Add Inventory Item</b>
              </div>
              <form className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!" onSubmit={createInv}>
                <select
                  required
                  value={invForm.campus_id}
                  onChange={(e) =>
                    setInvForm({ ...invForm, campus_id: e.target.value })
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
                  value={invForm.name}
                  onChange={(e) =>
                    setInvForm({ ...invForm, name: e.target.value })
                  }
                  placeholder="Item name"
                />
                <input
                  value={invForm.item_code}
                  onChange={(e) =>
                    setInvForm({ ...invForm, item_code: e.target.value })
                  }
                  placeholder="Item code"
                />
                <input
                  value={invForm.category}
                  onChange={(e) =>
                    setInvForm({ ...invForm, category: e.target.value })
                  }
                  placeholder="Category"
                />
                <input
                  type="number"
                  min="0"
                  value={invForm.quantity}
                  onChange={(e) =>
                    setInvForm({ ...invForm, quantity: e.target.value })
                  }
                  placeholder="Quantity"
                />
                <input
                  type="number"
                  min="0"
                  value={invForm.minimum_quantity}
                  onChange={(e) =>
                    setInvForm({ ...invForm, minimum_quantity: e.target.value })
                  }
                  placeholder="Minimum quantity"
                />
                <input
                  value={invForm.location}
                  onChange={(e) =>
                    setInvForm({ ...invForm, location: e.target.value })
                  }
                  placeholder="Location"
                />
                <button className="w-auto! justify-self-start">
                  Add Inventory
                </button>
              </form>
            </section>
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Add Asset</b>
              </div>
              <form className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!" onSubmit={createAsset}>
                <select
                  required
                  value={assetForm.campus_id}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, campus_id: e.target.value })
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
                  value={assetForm.asset_code}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, asset_code: e.target.value })
                  }
                  placeholder="Asset code"
                />
                <input
                  required
                  value={assetForm.name}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, name: e.target.value })
                  }
                  placeholder="Asset name"
                />
                <input
                  value={assetForm.category}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, category: e.target.value })
                  }
                  placeholder="Category"
                />
                <input
                  value={assetForm.serial_number}
                  onChange={(e) =>
                    setAssetForm({
                      ...assetForm,
                      serial_number: e.target.value,
                    })
                  }
                  placeholder="Serial number"
                />
                <input
                  value={assetForm.location}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, location: e.target.value })
                  }
                  placeholder="Location"
                />
                <button className="w-auto! justify-self-start">
                  Add Asset
                </button>
              </form>
            </section>
          </div>
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Institution Register</b>
              <span>
                {view === "INVENTORY" ? inv.length : assets.length} visible
                records
              </span>
            </div>
            <div className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, code, campus, location or status..."
              />
              <select value={view} onChange={(e) => setView(e.target.value)}>
                <option value="INVENTORY">Inventory</option>
                <option value="ASSETS">Assets</option>
              </select>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
              {view === "INVENTORY" ? (
                <table>
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Code</th>
                      <th>Campus</th>
                      <th>Category</th>
                      <th>Location</th>
                      <th>Quantity</th>
                      <th>Minimum</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.length ? (
                      inv.map((x) => (
                        <tr key={x.id}>
                          <td>
                            <b>{x.name}</b>
                            {x.low_stock ? (
                              <>
                                <br />
                                <small>LOW STOCK</small>
                              </>
                            ) : null}
                          </td>
                          <td>{x.item_code || "—"}</td>
                          <td>{x.campus_id}</td>
                          <td>{x.category}</td>
                          <td>{x.location || "—"}</td>
                          <td>{x.quantity}</td>
                          <td>{x.minimum_quantity}</td>
                          <td>{x.status}</td>
                          <td>
                            <button onClick={() => editInv(x)}>Update</button>{" "}
                            <button onClick={() => remove("inventory", x)}>
                              Delete
                            </button>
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
                            <span>No inventory records.</span>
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
                      <th>Asset</th>
                      <th>Code</th>
                      <th>Campus</th>
                      <th>Category</th>
                      <th>Location</th>
                      <th>Assigned To</th>
                      <th>Condition</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assets.length ? (
                      assets.map((x) => (
                        <tr key={x.id}>
                          <td>
                            <b>{x.name}</b>
                            <br />
                            <small>{x.serial_number || "No serial"}</small>
                          </td>
                          <td>{x.asset_code}</td>
                          <td>{x.campus_id}</td>
                          <td>{x.category}</td>
                          <td>{x.location || "—"}</td>
                          <td>{x.assigned_to || "—"}</td>
                          <td>{x.condition}</td>
                          <td>{x.status}</td>
                          <td>
                            <button onClick={() => editAsset(x)}>Update</button>{" "}
                            <button onClick={() => remove("assets", x)}>
                              Delete
                            </button>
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
                            <span>No asset records.</span>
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
