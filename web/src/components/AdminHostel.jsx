import { Building2, Inbox } from "lucide-react";
import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AdminHostel({ ui }) {
  const kind = ui?.type || ui?.institutionType || "UNIVERSITY";
  const term =
    kind === "SCHOOL"
      ? {
          module: "Boarding / Hostel",
          hostel: "Boarding House",
          hostels: "Boarding Houses",
          warden: "House Parent / Warden",
          student: "Boarding Student",
          allocation: "Boarding Allocation",
        }
      : kind === "COLLEGE"
        ? {
            module: "Hostel",
            hostel: "Hostel",
            hostels: "Hostels",
            warden: "Hostel Warden",
            student: "Student",
            allocation: "Hostel Allocation",
          }
        : {
            module: "Residence / Hostel",
            hostel: "Residence Hall",
            hostels: "Residence Halls",
            warden: "Residence Warden",
            student: "Resident Student",
            allocation: "Residence Allocation",
          };
  const [d, setD] = useState(null),
    [err, setErr] = useState("");
  const [h, setH] = useState({
      campus_id: "",
      name: "",
      code: "",
      hostel_type: "GENERAL",
      warden_name: "",
      warden_phone: "",
    }),
    [r, setR] = useState({
      hostel_id: "",
      room_number: "",
      floor: "",
      capacity: 1,
      room_type: "STANDARD",
    }),
    [a, setA] = useState({
      hostel_id: "",
      room_id: "",
      student_user_id: "",
      bed_number: "",
      notes: "",
    });
  const load = () =>
    backend.hostel
      .overview()
      .then((x) => {
        setD(x.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load hostel data."),
      );
  useEffect(() => {
    load();
  }, []);
  const save = async (path, payload, reset) => {
    try {
      await backend.hostel.save(path, payload);
      reset();
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save.");
    }
  };
  const checkout = async (x) => {
    const notes = window.prompt("Checkout note (optional)", "") ?? null;
    if (notes === null) return;
    try {
      await backend.hostel.checkout(x.id, { notes });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to check out student.");
    }
  };
  const editHostel = async (x) => {
    const name = prompt("Hostel name", x.name);
    if (name === null) return;
    const warden_name = prompt("Warden name", x.warden_name || "");
    if (warden_name === null) return;
    const warden_phone = prompt("Warden phone", x.warden_phone || "");
    if (warden_phone === null) return;
    const status = prompt("Status: ACTIVE / INACTIVE", x.status);
    if (!status) return;
    try {
      await backend.hostel.updateHostel(x.id, {
        name,
        code: x.code,
        hostel_type: x.hostel_type,
        warden_name,
        warden_phone,
        status,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update hostel.");
    }
  };
  const editRoom = async (x) => {
    const floor = prompt("Floor", x.floor || "");
    if (floor === null) return;
    const capacity = prompt("Capacity", String(x.capacity));
    if (capacity === null) return;
    const room_type = prompt("Room type", x.room_type);
    if (room_type === null) return;
    const status = prompt(
      "Status: AVAILABLE / MAINTENANCE / INACTIVE",
      x.status,
    );
    if (!status) return;
    try {
      await backend.hostel.updateRoom(x.id, {
        floor,
        capacity: Number(capacity),
        room_type,
        status,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update room.");
    }
  };
  const rooms = (d?.rooms || []).filter(
    (x) =>
      (!a.hostel_id || x.hostel_id === Number(a.hostel_id)) &&
      x.status === "AVAILABLE" &&
      x.occupied < x.capacity,
  );
  const allocated = new Set(
    (d?.allocations || [])
      .filter((x) => x.status === "ACTIVE")
      .map((x) => x.student_user_id),
  );
  const students = (d?.students || []).filter((x) => !allocated.has(x.id));
  const s = d?.summary || {};
  return (
    <div className="grid min-w-0 gap-4">
      <section className="module-context rounded-xl border p-4 college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1 className="flex items-center gap-3">
            <Building2 size={24} className="shrink-0" aria-hidden="true" />
            {term.module}
          </h1>
          <p>
            Manage {term.hostels.toLowerCase()}, rooms, capacity,{" "}
            {term.student.toLowerCase()} accommodation and checkout.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>{term.hostels}</small>
              <strong>{s.hostels}</strong>
            </article>
            <article>
              <small>Rooms</small>
              <strong>{s.rooms}</strong>
            </article>
            <article>
              <small>Total Beds</small>
              <strong>{s.capacity}</strong>
            </article>
            <article>
              <small>Occupied</small>
              <strong>{s.occupied}</strong>
            </article>
            <article>
              <small>Available Beds</small>
              <strong>{s.available_beds}</strong>
            </article>
          </div>
          <div className="setup-grid min-w-0 gap-4">
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Add {term.hostel}</b>
              </div>
              <form
                className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!"
                onSubmit={(e) => {
                  e.preventDefault();
                  save(
                    "hostels",
                    { ...h, campus_id: Number(h.campus_id) },
                    () =>
                      setH({
                        campus_id: "",
                        name: "",
                        code: "",
                        hostel_type: "GENERAL",
                        warden_name: "",
                        warden_phone: "",
                      }),
                  );
                }}
              >
                <select
                  required
                  value={h.campus_id}
                  onChange={(e) => setH({ ...h, campus_id: e.target.value })}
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
                  value={h.name}
                  onChange={(e) => setH({ ...h, name: e.target.value })}
                  placeholder={term.hostel + " name"}
                />
                <input
                  required
                  value={h.code}
                  onChange={(e) => setH({ ...h, code: e.target.value })}
                  placeholder="Code"
                />
                <input
                  value={h.hostel_type}
                  onChange={(e) => setH({ ...h, hostel_type: e.target.value })}
                  placeholder="Type"
                />
                <input
                  value={h.warden_name}
                  onChange={(e) => setH({ ...h, warden_name: e.target.value })}
                  placeholder={term.warden + " name"}
                />
                <input
                  value={h.warden_phone}
                  onChange={(e) => setH({ ...h, warden_phone: e.target.value })}
                  placeholder={term.warden + " phone"}
                />
                <button className="w-auto! justify-self-start">
                  Add {term.hostel}
                </button>
              </form>
            </section>
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Add Room</b>
              </div>
              <form
                className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!"
                onSubmit={(e) => {
                  e.preventDefault();
                  save(
                    "rooms",
                    {
                      ...r,
                      hostel_id: Number(r.hostel_id),
                      capacity: Number(r.capacity),
                    },
                    () =>
                      setR({
                        hostel_id: "",
                        room_number: "",
                        floor: "",
                        capacity: 1,
                        room_type: "STANDARD",
                      }),
                  );
                }}
              >
                <select
                  required
                  value={r.hostel_id}
                  onChange={(e) => setR({ ...r, hostel_id: e.target.value })}
                >
                  <option value="">Select {term.hostel.toLowerCase()}</option>
                  {d.hostels
                    .filter((x) => x.status === "ACTIVE")
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
                <input
                  required
                  value={r.room_number}
                  onChange={(e) => setR({ ...r, room_number: e.target.value })}
                  placeholder="Room number"
                />
                <input
                  value={r.floor}
                  onChange={(e) => setR({ ...r, floor: e.target.value })}
                  placeholder="Floor"
                />
                <input
                  type="number"
                  min="1"
                  value={r.capacity}
                  onChange={(e) => setR({ ...r, capacity: e.target.value })}
                />
                <input
                  value={r.room_type}
                  onChange={(e) => setR({ ...r, room_type: e.target.value })}
                  placeholder="Room type"
                />
                <button className="w-auto! justify-self-start">Add Room</button>
              </form>
            </section>
          </div>
          <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Allocate {term.student}</b>
            </div>
            <form
              className="form-grid min-w-0 gap-3 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!"
              onSubmit={(e) => {
                e.preventDefault();
                save(
                  "allocations",
                  {
                    ...a,
                    hostel_id: Number(a.hostel_id),
                    room_id: Number(a.room_id),
                    student_user_id: Number(a.student_user_id),
                  },
                  () =>
                    setA({
                      hostel_id: "",
                      room_id: "",
                      student_user_id: "",
                      bed_number: "",
                      notes: "",
                    }),
                );
              }}
            >
              <select
                required
                value={a.hostel_id}
                onChange={(e) =>
                  setA({ ...a, hostel_id: e.target.value, room_id: "" })
                }
              >
                <option value="">{term.hostel}</option>
                {d.hostels
                  .filter((x) => x.status === "ACTIVE")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
              <select
                required
                value={a.room_id}
                onChange={(e) => setA({ ...a, room_id: e.target.value })}
              >
                <option value="">Room</option>
                {rooms.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.room_number} ({x.occupied}/{x.capacity})
                  </option>
                ))}
              </select>
              <select
                required
                value={a.student_user_id}
                onChange={(e) =>
                  setA({ ...a, student_user_id: e.target.value })
                }
              >
                <option value="">{term.student}</option>
                {students.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} — {x.email}
                  </option>
                ))}
              </select>
              <input
                value={a.bed_number}
                onChange={(e) => setA({ ...a, bed_number: e.target.value })}
                placeholder="Bed number"
              />
              <input
                value={a.notes}
                onChange={(e) => setA({ ...a, notes: e.target.value })}
                placeholder="Notes"
              />
              <button className="w-auto! justify-self-start">Allocate</button>
            </form>
          </section>
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>{term.hostels}</b>
              <span>{d.hostels.length}</span>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Campus</th>
                    <th>Type</th>
                    <th>{term.warden}</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {d.hostels.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.name}</b>
                      </td>
                      <td>{x.code}</td>
                      <td>{x.campus_id}</td>
                      <td>{x.hostel_type}</td>
                      <td>
                        {x.warden_name || "—"}
                        <br />
                        <small>{x.warden_phone || ""}</small>
                      </td>
                      <td>{x.status}</td>
                      <td>
                        <button type="button" onClick={() => editHostel(x)}>
                          Update
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>{term.allocation}s</b>
              <span>{d.allocations.length}</span>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
              <table>
                <thead>
                  <tr>
                    <th>{term.student}</th>
                    <th>{term.hostel}</th>
                    <th>Room</th>
                    <th>Bed</th>
                    <th>Check-in</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {d.allocations.length ? (
                    d.allocations.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.student_name}</b>
                        </td>
                        <td>{x.hostel_name}</td>
                        <td>{x.room_number}</td>
                        <td>{x.bed_number || "—"}</td>
                        <td>{new Date(x.check_in_at).toLocaleString()}</td>
                        <td>{x.status}</td>
                        <td>
                          {x.status === "ACTIVE" ? (
                            <button type="button" onClick={() => checkout(x)}>
                              Check Out
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="empty-cell">
                        <div className="flex flex-col items-center gap-2 py-5 text-center">
                          <Inbox
                            size={24}
                            className="opacity-60"
                            aria-hidden="true"
                          />
                          <span>No {term.allocation.toLowerCase()}s.</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Rooms & Occupancy</b>
              <span>{d.rooms.length}</span>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
              <table>
                <thead>
                  <tr>
                    <th>{term.hostel}</th>
                    <th>Room</th>
                    <th>Floor</th>
                    <th>Type</th>
                    <th>Occupied</th>
                    <th>Capacity</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {d.rooms.map((x) => (
                    <tr key={x.id}>
                      <td>
                        {d.hostels.find((h) => h.id === x.hostel_id)?.name ||
                          x.hostel_id}
                      </td>
                      <td>
                        <b>{x.room_number}</b>
                      </td>
                      <td>{x.floor || "—"}</td>
                      <td>{x.room_type}</td>
                      <td>{x.occupied}</td>
                      <td>{x.capacity}</td>
                      <td>{x.status}</td>
                      <td>
                        <button type="button" onClick={() => editRoom(x)}>
                          Update
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
