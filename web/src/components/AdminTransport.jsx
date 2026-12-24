import { Search, Inbox } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import * as backend from "../backend-adapters.js";
const TRANSPORT_UI = {
  School: {
    title: "School Transport",
    route: "School Bus Route",
    vehicle: "School Bus / Vehicle",
    stop: "Pickup / Drop Stop",
    allocation: "Student Bus Allocation",
    description:
      "Manage school bus routes, pickup/drop stops, vehicles, student allocations and daily transport timing.",
    search: "Search student, bus route, vehicle, stop or campus...",
  },
  College: {
    title: "College Transport",
    route: "College Route",
    vehicle: "College Bus / Vehicle",
    stop: "Boarding Stop",
    allocation: "Student Transport Allocation",
    description:
      "Manage college routes, boarding stops, buses, student allocations and pickup/drop schedules.",
    search: "Search student, college route, bus, boarding stop or campus...",
  },
  University: {
    title: "Campus Transport",
    route: "Campus / Shuttle Route",
    vehicle: "Bus / Shuttle",
    stop: "Campus / Boarding Stop",
    allocation: "Student Shuttle Allocation",
    description:
      "Manage campus and shuttle routes, boarding stops, vehicles, student allocations and transport schedules.",
    search:
      "Search student, shuttle route, vehicle, boarding stop or campus...",
  },
};
export default function AdminTransport({ ui }) {
  const labels = TRANSPORT_UI[ui?.label] || TRANSPORT_UI.University;
  const [d, setD] = useState(null),
    [err, setErr] = useState(""),
    [q, setQ] = useState(""),
    [route, setRoute] = useState({ campus_id: "", name: "", code: "" }),
    [vehicle, setVehicle] = useState({
      campus_id: "",
      vehicle_number: "",
      label: "",
    }),
    [stop, setStop] = useState({ route_id: "", name: "", stop_order: "0" }),
    [allocation, setAllocation] = useState({
      student_user_id: "",
      route_id: "",
      vehicle_id: "",
      stop_id: "",
      pickup_time: "",
      drop_time: "",
    });
  const load = () =>
    backend.transportAdmin
      .overview()
      .then((r) => {
        setD(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load transport."),
      );
  useEffect(() => {
    load();
  }, []);
  const create = async (path, payload, reset) => {
    try {
      await backend.transportAdmin.create(path, {
        ...payload,
        campus_id: Number(payload.campus_id),
      });
      reset();
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save transport record.");
    }
  };
  const editRoute = async (x) => {
    const name = prompt("Route name", x.name);
    if (name === null) return;
    const code = prompt("Route code", x.code);
    if (code === null) return;
    const status = prompt("Status: Active / Inactive", x.status);
    if (!status) return;
    try {
      await backend.transportAdmin.updateRoute(x.id, { name, code, status });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update route.");
    }
  };
  const editVehicle = async (x) => {
    const vehicle_number = prompt("Vehicle number", x.vehicle_number);
    if (vehicle_number === null) return;
    const label = prompt("Vehicle label", x.label || "");
    if (label === null) return;
    const status = prompt("Status: Active / Inactive", x.status);
    if (!status) return;
    try {
      await backend.transportAdmin.updateVehicle(x.id, {
        vehicle_number,
        label,
        status,
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to update vehicle.");
    }
  };
  const addStop = async (e) => {
    e.preventDefault();
    try {
      await backend.transportAdmin.addStop({
        route_id: Number(stop.route_id),
        name: stop.name,
        stop_order: Number(stop.stop_order),
      });
      setStop({ route_id: "", name: "", stop_order: "0" });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to add transport stop.");
    }
  };
  const saveAllocation = async (e) => {
    e.preventDefault();
    try {
      await backend.transportAdmin.allocate({
        student_user_id: Number(allocation.student_user_id),
        route_id: Number(allocation.route_id),
        vehicle_id: allocation.vehicle_id
          ? Number(allocation.vehicle_id)
          : null,
        stop_id: Number(allocation.stop_id),
        pickup_time: allocation.pickup_time,
        drop_time: allocation.drop_time,
        status: "Active",
      });
      setAllocation({
        student_user_id: "",
        route_id: "",
        vehicle_id: "",
        stop_id: "",
        pickup_time: "",
        drop_time: "",
      });
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to allocate transport.");
    }
  };
  const editAllocation = async (x) => {
    const status = prompt("Status: Active / Inactive", x.status);
    if (!status) return;
    const pickup_time = prompt("Pickup time", x.pickup_time || "");
    if (pickup_time === null) return;
    const drop_time = prompt("Drop time", x.drop_time || "");
    if (drop_time === null) return;
    try {
      await backend.transportAdmin.updateAllocation(x.id, {
        student_user_id: x.student_user_id,
        route_id: x.route_id,
        vehicle_id: x.vehicle_id || null,
        stop_id: x.stop_id,
        pickup_time,
        drop_time,
        status,
      });
      load();
    } catch (e) {
      setErr(
        e?.response?.data?.detail || "Unable to update transport allocation.",
      );
    }
  };
  const rows = useMemo(() => {
    if (!d) return [];
    const s = q.toLowerCase();
    return (d.allocations || []).filter(
      (x) =>
        !s ||
        [
          x.student_name,
          x.route_name,
          x.vehicle_number,
          x.campus_id,
          x.status,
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
      <section className="module-context rounded-xl border p-4 college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>{labels.title}</h1>
          <p>{labels.description}</p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>{labels.route}s</small>
              <strong>{s.routes}</strong>
            </article>
            <article>
              <small>Active Routes</small>
              <strong>{s.active_routes}</strong>
            </article>
            <article>
              <small>{labels.vehicle}s</small>
              <strong>{s.vehicles}</strong>
            </article>
            <article>
              <small>Active Vehicles</small>
              <strong>{s.active_vehicles}</strong>
            </article>
            <article>
              <small>{labels.allocation}s</small>
              <strong>{s.allocations}</strong>
            </article>
            <article>
              <small>Active Allocations</small>
              <strong>{s.active_allocations}</strong>
            </article>
          </div>
          <div className="setup-grid gap-4 min-w-0">
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Add {labels.route}</b>
              </div>
              <form
                className="form-grid gap-3 min-w-0 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!"
                onSubmit={(e) => {
                  e.preventDefault();
                  create("routes", route, () =>
                    setRoute({ campus_id: "", name: "", code: "" }),
                  );
                }}
              >
                <select
                  required
                  value={route.campus_id}
                  onChange={(e) =>
                    setRoute({ ...route, campus_id: e.target.value })
                  }
                >
                  <option value="">Select campus</option>
                  {(d.campuses || []).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} — {x.code}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={route.name}
                  onChange={(e) => setRoute({ ...route, name: e.target.value })}
                  placeholder={labels.route + " name"}
                />
                <input
                  required
                  value={route.code}
                  onChange={(e) => setRoute({ ...route, code: e.target.value })}
                  placeholder="Route code"
                />
                <button>Add Route</button>
              </form>
            </section>
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Add {labels.vehicle}</b>
              </div>
              <form
                className="form-grid gap-3 min-w-0 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!"
                onSubmit={(e) => {
                  e.preventDefault();
                  create("vehicles", vehicle, () =>
                    setVehicle({
                      campus_id: "",
                      vehicle_number: "",
                      label: "",
                    }),
                  );
                }}
              >
                <select
                  required
                  value={vehicle.campus_id}
                  onChange={(e) =>
                    setVehicle({ ...vehicle, campus_id: e.target.value })
                  }
                >
                  <option value="">Select campus</option>
                  {(d.campuses || []).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} — {x.code}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={vehicle.vehicle_number}
                  onChange={(e) =>
                    setVehicle({ ...vehicle, vehicle_number: e.target.value })
                  }
                  placeholder="Vehicle number"
                />
                <input
                  value={vehicle.label}
                  onChange={(e) =>
                    setVehicle({ ...vehicle, label: e.target.value })
                  }
                  placeholder={labels.vehicle + " label"}
                />
                <button>Add Vehicle</button>
              </form>
            </section>
          </div>{" "}
          <div className="setup-grid gap-4 min-w-0">
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Add {labels.stop}</b>
              </div>
              <form className="form-grid gap-3 min-w-0 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!" onSubmit={addStop}>
                <select
                  required
                  value={stop.route_id}
                  onChange={(e) =>
                    setStop({ ...stop, route_id: e.target.value })
                  }
                >
                  <option value="">Route</option>
                  {(d.routes || [])
                    .filter((x) => x.status === "Active")
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} — {x.code}
                      </option>
                    ))}
                </select>
                <input
                  required
                  value={stop.name}
                  onChange={(e) => setStop({ ...stop, name: e.target.value })}
                  placeholder={labels.stop + " name"}
                />
                <input
                  type="number"
                  min="0"
                  value={stop.stop_order}
                  onChange={(e) =>
                    setStop({ ...stop, stop_order: e.target.value })
                  }
                  placeholder="Stop order"
                />
                <button>Add Stop</button>
              </form>
            </section>
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>{labels.allocation}</b>
              </div>
              <form
                className="form-grid gap-3 min-w-0 college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3!"
                onSubmit={saveAllocation}
              >
                <select
                  required
                  value={allocation.student_user_id}
                  onChange={(e) =>
                    setAllocation({
                      ...allocation,
                      student_user_id: e.target.value,
                    })
                  }
                >
                  <option value="">Student</option>
                  {(d.students || []).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} — Campus {x.campus_id}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={allocation.route_id}
                  onChange={(e) =>
                    setAllocation({
                      ...allocation,
                      route_id: e.target.value,
                      stop_id: "",
                      vehicle_id: "",
                    })
                  }
                >
                  <option value="">Route</option>
                  {(d.routes || [])
                    .filter((x) => x.status === "Active")
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
                <select
                  required
                  value={allocation.stop_id}
                  onChange={(e) =>
                    setAllocation({ ...allocation, stop_id: e.target.value })
                  }
                >
                  <option value="">Stop</option>
                  {(d.stops || [])
                    .filter(
                      (x) => String(x.route_id) === String(allocation.route_id),
                    )
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.stop_order}. {x.name}
                      </option>
                    ))}
                </select>
                <select
                  value={allocation.vehicle_id}
                  onChange={(e) =>
                    setAllocation({ ...allocation, vehicle_id: e.target.value })
                  }
                >
                  <option value="">No vehicle</option>
                  {(d.vehicles || [])
                    .filter(
                      (x) =>
                        x.status === "Active" &&
                        (!allocation.route_id ||
                          x.campus_id ===
                            (d.routes || []).find(
                              (r) =>
                                String(r.id) === String(allocation.route_id),
                            )?.campus_id),
                    )
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.vehicle_number}
                      </option>
                    ))}
                </select>
                <input
                  value={allocation.pickup_time}
                  onChange={(e) =>
                    setAllocation({
                      ...allocation,
                      pickup_time: e.target.value,
                    })
                  }
                  placeholder="Pickup time"
                />
                <input
                  value={allocation.drop_time}
                  onChange={(e) =>
                    setAllocation({ ...allocation, drop_time: e.target.value })
                  }
                  placeholder="Drop time"
                />
                <button>Save {labels.allocation}</button>
              </form>
            </section>
          </div>
          <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>{labels.allocation}s</b>
              <span>{rows.length} visible records</span>
            </div>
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
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Campus</th>
                    <th>{labels.route}</th>
                    <th>{labels.stop}</th>
                    <th>{labels.vehicle}</th>
                    <th>Pickup</th>
                    <th>Drop</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.student_name}</b>
                        </td>
                        <td>{x.campus_id || "—"}</td>
                        <td>{x.route_name || "—"}</td>
                        <td>{x.stop_name || "—"}</td>
                        <td>{x.vehicle_number || "—"}</td>
                        <td>{x.pickup_time || "—"}</td>
                        <td>{x.drop_time || "—"}</td>
                        <td>{x.status}</td>
                        <td className="whitespace-nowrap">
                          <button
                            className="w-auto!"
                            type="button"
                            onClick={() => editAllocation(x)}
                          >
                            Update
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
                          <span>
                            No transport allocations match this search.
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <div className="setup-grid gap-4 min-w-0">
            <section className="panel structure-table space-y-3 min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>{labels.route}s</b>
                <span>{(d.routes || []).length}</span>
              </div>
              <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
                <table>
                  <thead>
                    <tr>
                      <th>Route</th>
                      <th>Code</th>
                      <th>Campus</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(d.routes || []).map((x) => (
                      <tr key={x.id}>
                        <td>{x.name}</td>
                        <td>{x.code}</td>
                        <td>{x.campus_id}</td>
                        <td>{x.status}</td>
                        <td className="whitespace-nowrap">
                          <button
                            className="w-auto!"
                            type="button"
                            onClick={() => editRoute(x)}
                          >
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
                <b>{labels.vehicle}s</b>
                <span>{(d.vehicles || []).length}</span>
              </div>
              <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
                <table>
                  <thead>
                    <tr>
                      <th>Vehicle</th>
                      <th>Label</th>
                      <th>Campus</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(d.vehicles || []).map((x) => (
                      <tr key={x.id}>
                        <td>{x.vehicle_number}</td>
                        <td>{x.label || "—"}</td>
                        <td>{x.campus_id}</td>
                        <td>{x.status}</td>
                        <td className="whitespace-nowrap">
                          <button
                            className="w-auto!"
                            type="button"
                            onClick={() => editVehicle(x)}
                          >
                            Update
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
