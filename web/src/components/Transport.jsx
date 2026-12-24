import { Bus, RefreshCw } from "lucide-react";
import { t } from "../i18n.js";
import React, { useEffect, useState, useRef } from "react";
import { api } from "../api";
import { session } from "../session.js";
import { backgroundTracking } from "../background-tracking.js";
export default function Transport({ user }) {
  return (
    <TransportContent
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}`}
      user={user}
    />
  );
}
function TransportContent({ user }) {
  const root = "/api/v1/transport",
    admin = ["Institution Admin", "Campus Admin"].includes(user.role);
  const [vehicles, V] = useState([]),
    [selected, S] = useState(""),
    [history, H] = useState([]),
    [events, E] = useState([]),
    [stops, T] = useState([]),
    [crossings, setCrossings] = useState([]),
    [drivers, D] = useState([]),
    [error, X] = useState(""),
    [busy, B] = useState(false);
  const [tracking, track] = useState(false),
    [child, childId] = useState("");
  const active = useRef(false);
  const [busConsent, setBusConsent] = useState(false),
    [busState, setBusState] = useState({ active: false, state: "stopped" });
  const mounted = useRef(false),
    refreshSequence = useRef(0);
  useEffect(() => {
    mounted.current = true;
    const poll = () =>
      backgroundTracking
        .status()
        .then((value) => {
          if (mounted.current) {
            setBusState(value);
            if (value.active && value.mode === "vehicle" && value.vehicleId)
              S(String(value.vehicleId));
          }
        })
        .catch(() => {});
    if (admin) poll();
    const timer = admin ? setInterval(poll, 3000) : null;
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [admin]);
  useEffect(() => {
    if (!busState.active) setBusConsent(false);
  }, [busState.active]);
  async function startBus() {
    if (!selected || !busConsent || busy) return;
    const token = session.getToken();
    B(true);
    X("");
    track(false);
    try {
      await api.get(`${root}/vehicles/${selected}/tracking-policy`);
      if (!mounted.current || !token || session.getToken() !== token) return;
      const result = await backgroundTracking.startVehicle({
        token,
        user,
        vehicleId: Number(selected),
        consent: busConsent,
      });
      if (mounted.current)
        setBusState({
          active: true,
          state: result.state || "authorizing",
          mode: "vehicle",
          vehicleId: Number(selected),
        });
    } catch (error) {
      if (mounted.current)
        X(
          typeof error.response?.data?.detail === "string"
            ? error.response.data.detail
            : error.message || "Unable to start continuous bus tracking",
        );
    } finally {
      if (mounted.current) B(false);
    }
  }
  async function stopBus() {
    if (busy) return;
    B(true);
    try {
      await backgroundTracking.stop();
      if (mounted.current) {
        setBusState(await backgroundTracking.status());
        setBusConsent(false);
      }
    } catch {
      X("Unable to stop tracking. Retry or use the native tracking controls.");
    } finally {
      if (mounted.current) B(false);
    }
  }
  useEffect(() => {
    if (!tracking || !selected || !admin) return;
    let timer;
    let stopped = false;
    let pending = null;
    let previous = null;
    const id = selected,
      token = session.getToken();
    active.current = true;
    async function tick() {
      let delay = 30000;
      try {
        if (!pending) {
          const p = await new Promise((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 15000,
              maximumAge: 10000,
            }),
          );
          if (stopped) return;
          pending = {
            latitude: p.coords.latitude,
            longitude: p.coords.longitude,
            accuracy: p.coords.accuracy,
          };
        }
        if (stopped || !token || session.getToken() !== token) return;
        await api.post(root + "/vehicles/" + id + "/position", pending);
        if (stopped) return;
        if (
          previous &&
          Math.abs(previous.latitude - pending.latitude) +
            Math.abs(previous.longitude - pending.longitude) <
            0.0001
        )
          delay = 90000;
        previous = pending;
        pending = null;
        await refresh(id);
      } catch (e) {
        pending = null;
        if (!stopped)
          X(
            "Tracking paused or retrying: " + (e.response?.status || e.message),
          );
        if (e.response) {
          track(false);
          return;
        }
      }
      if (!stopped) timer = setTimeout(tick, delay);
    }
    tick();
    return () => {
      stopped = true;
      active.current = false;
      clearTimeout(timer);
      pending = null;
    };
  }, [tracking, selected, admin]);
  async function run(fn) {
    if (busy) return;
    B(true);
    X("");
    try {
      await fn();
    } catch (e) {
      X(e.response?.data?.detail || e.message);
    } finally {
      B(false);
    }
  }
  async function load() {
    V((await api.get(root + "/vehicles")).data);
    if (admin) {
      E((await api.get(root + "/sos")).data);
      D((await api.get(root + "/drivers")).data);
    }
  }
  useEffect(() => {
    run(load);
  }, []);
  async function refresh(id = selected) {
    const seq = ++refreshSequence.current;
    if (!id) {
      H([]);
      T([]);
      setCrossings([]);
      return;
    }
    const [history, stops, fenceLog] = await Promise.all([
      api.get(root + "/vehicles/" + id + "/history"),
      api.get(root + "/vehicles/" + id + "/stops"),
      admin
        ? api
            .get(root + "/vehicles/" + id + "/crossings")
            .then((r) => r.data)
            .catch(() => null)
        : Promise.resolve([]),
    ]);
    if (mounted.current && seq === refreshSequence.current) {
      H(history.data);
      T(stops.data);
      setCrossings(fenceLog);
    }
  }
  function form(e, path, method = "post") {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    for (const k of [
      "capacity",
      "student_id",
      "vehicle_id",
      "latitude",
      "longitude",
      "radius",
      "sequence",
    ])
      if (k in body) body[k] = Number(body[k]);
    run(async () => {
      await api[method](root + path, body);
      await load();
      await refresh();
    });
  }
  return (
    <section className="panel transport-workspace min-w-0 [&_button]:rounded-full!">
      <style>{`.college-web .transport-workspace{display:grid;gap:14px;min-width:0}.college-web .transport-workspace>p[role=status]:empty{display:none}.college-web .transport-workspace form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;align-items:end}.college-web .transport-workspace form label{display:grid;gap:6px;min-width:0}.college-web .transport-workspace form :is(input,select,textarea){width:100%;min-width:0;min-height:44px}.college-web .transport-workspace :is(h2,h3){margin:8px 0;color:var(--c-text)}.college-web .transport-workspace td{overflow-wrap:anywhere}.college-web .transport-workspace td button{margin:3px;min-height:36px}@media(max-width:600px){.college-web .transport-workspace form{grid-template-columns:1fr}}`}</style>
      <h1 className="flex items-center gap-3 college:rounded-xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:to-[#6d28d9]! college:p-5! college:text-white!">
        <Bus size={24} aria-hidden="true" />
        {t("Transport and safety")}
      </h1>
      {error && <p role="alert">{String(error)}</p>}
      <div className="school-transport-summary college:grid! college:grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))]! college:gap-3! college:[&>div]:rounded-xl! college:[&>div]:border! college:[&>div]:border-current/10! college:[&>div]:p-4! college:[&>div]:shadow-sm!">
        <div>
          <span>{t("Vehicles")}</span>
          <strong>{vehicles.length}</strong>
        </div>
        {admin && (
          <>
            <div>
              <span>{t("Driver master")}</span>
              <strong>{drivers.length}</strong>
            </div>
            <div>
              <span>{t("SOS incidents")}</span>
              <strong>{events.length}</strong>
            </div>
          </>
        )}
      </div>
      {admin && (
        <>
          <h3>{t("Vehicle registration")}</h3>
          <form className="college:rounded-xl college:border college:border-current/10 college:p-4" onSubmit={(e) => form(e, "/vehicles")}>
            {["registration", "driver", "route", "capacity"].map((k) => (
              <label key={k}>
                {k}
                <input
                  name={k}
                  required
                  type={k === "capacity" ? "number" : "text"}
                />
              </label>
            ))}
            <div className="school-operation-actions">
              <button type="submit" disabled={busy}>
                {t("Add vehicle")}
              </button>
            </div>
          </form>
          <h3>{t("Driver master")}</h3>
          <form className="college:rounded-xl college:border college:border-current/10 college:p-4" onSubmit={(e) => form(e, "/drivers")}>
            <label>
              {t("Driver name")}
              <input name="name" required />
            </label>
            <label>
              {t("Licence number")}
              <input name="licence" required />
            </label>
            <div className="school-operation-actions">
              <button type="submit" disabled={busy}>
                {t("Register driver")}
              </button>
            </div>
          </form>
          <h3>{t("Student allocation")}</h3>
          <form className="college:rounded-xl college:border college:border-current/10 college:p-4" onSubmit={(e) => form(e, "/allocation", "put")}>
            <label>
              {t("Student ID")}
              <input name="student_id" type="number" required />
            </label>
            <label>
              {t("Vehicle")}
              <select name="vehicle_id" required>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registration}
                  </option>
                ))}
              </select>
            </label>
            <div className="school-operation-actions">
              <button type="submit" disabled={busy}>
                {t("Allocate")}
              </button>
            </div>
          </form>
          <h3>{t("Geofence")}</h3>
          <form className="college:rounded-xl college:border college:border-current/10 college:p-4" onSubmit={(e) => form(e, "/fences")}>
            {["name", "latitude", "longitude", "radius"].map((k) => (
              <label key={k}>
                {k}
                <input
                  name={k}
                  required
                  type={k === "name" ? "text" : "number"}
                  step="any"
                />
              </label>
            ))}
            <div className="school-operation-actions">
              <button type="submit" disabled={busy}>
                {t("Create boundary")}
              </button>
            </div>
          </form>
        </>
      )}
      {user.role === "Parent / Guardian" && (
        <>
          <h3>{t("Child tracking consent")}</h3>
          <input
            aria-label="Linked student ID"
            value={child}
            onChange={(e) => childId(e.target.value)}
            type="number"
          />
          {[true, false].map((enabled) => (
            <button
              key={String(enabled)}
              disabled={!child || busy}
              onClick={() =>
                run(async () => {
                  await api.put(root + "/students/" + child + "/consent", {
                    enabled,
                  });
                  X(
                    enabled
                      ? "Consent granted for eight hours"
                      : "Consent revoked",
                  );
                })
              }
            >
              {enabled ? "Grant consent" : "Revoke consent"}
            </button>
          ))}
        </>
      )}
      <h3>{t("Vehicles")}</h3>
      {!vehicles.length && !busy && !error && !admin ? (
        <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-current/20 p-5 text-center">
          <Bus size={32} className="opacity-60" aria-hidden="true" />
          <p className="m-0">{t("No records available.")}</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid w-full min-w-0 max-w-md gap-2">
            {t("Vehicle")}
            <select
              disabled={busState.active || busy}
              value={selected}
              onChange={(e) => {
                track(false);
                S(e.target.value);
                H([]);
                T([]);
                run(() => refresh(e.target.value));
              }}
            >
              <option value="">{t("Select vehicle")}</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registration} — {v.route}
                </option>
              ))}
            </select>
          </label>
          <button
            className="w-auto! max-w-full! inline-flex flex-wrap items-center gap-2"
            disabled={busy || !selected}
            onClick={() => run(() => refresh())}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {t("Refresh location")}
          </button>
        </div>
      )}
      {admin && (
        <div className="bus-tracking min-w-0 max-w-full wrap-anywhere">
          <h3>{t("Continuous school bus tracking")}</h3>
          <p>
            Use this mobile device on the selected bus. Tracking continues with
            an ongoing notification while the screen is locked, for up to four
            hours or until the session expires. GPS pauses during network
            outages and resumes after live authorization succeeds. No stale
            coordinates are replayed.
          </p>
          <p role="status">
            Bus tracking: {busState.state}
            {busState.reason ? ` — ${busState.reason}` : ""}
            {busState.active && busState.vehicleId
              ? ` · Vehicle #${busState.vehicleId}`
              : ""}
          </p>
          {backgroundTracking.available() ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={busConsent}
                  disabled={busy || busState.active}
                  onChange={(e) => setBusConsent(e.target.checked)}
                />{" "}
                I authorize sharing this bus device's location for this trip.
              </label>
              <button
                disabled={busy || busState.active || !selected || !busConsent}
                onClick={startBus}
              >
                {t("Start continuous bus tracking")}
              </button>
              <button onClick={stopBus}>
                {t("Stop continuous bus tracking")}
              </button>
            </>
          ) : (
            <p>
              Continuous screen-off tracking is available in supported GAINT
              Android and iOS apps. Foreground tracking below requires this page
              to stay open.
            </p>
          )}
        </div>
      )}
      {admin && selected && (
        <button disabled={busState.active} onClick={() => track(!tracking)}>
          {tracking ? "Stop foreground tracking" : "Start foreground tracking"}
        </button>
      )}
      {admin && selected && (
        <button
          disabled={busy || tracking || busState.active}
          onClick={() =>
            run(async () => {
              const p = await new Promise((resolve, reject) =>
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                  enableHighAccuracy: true,
                  timeout: 15000,
                }),
              );
              await api.post(root + "/vehicles/" + selected + "/position", {
                latitude: p.coords.latitude,
                longitude: p.coords.longitude,
                accuracy: p.coords.accuracy,
              });
              await refresh();
            })
          }
        >
          {t("Share current device as vehicle location")}
        </button>
      )}
      {admin && selected && (
        <>
          <h3>{t("Assign driver")}</h3>
          {drivers.map((d) => (
            <button
              key={d.id}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api.put(
                    root + "/vehicles/" + selected + "/driver/" + d.id,
                  );
                  await load();
                })
              }
            >
              {d.name}
            </button>
          ))}
          <h3>{t("Route stops")}</h3>
          <form className="college:rounded-xl college:border college:border-current/10 college:p-4" onSubmit={(e) => form(e, "/vehicles/" + selected + "/stops")}>
            {["name", "sequence", "latitude", "longitude"].map((k) => (
              <label key={k}>
                {k}
                <input
                  name={k}
                  required
                  type={k === "name" ? "text" : "number"}
                  step="any"
                />
              </label>
            ))}
            <div className="school-operation-actions">
              <button type="submit" disabled={busy}>
                {t("Add stop")}
              </button>
            </div>
          </form>
        </>
      )}
      {stops.map((t) => (
        <p key={t.id}>
          {t.sequence}. {t.name} —{" "}
          {t.estimated_minutes == null
            ? "ETA unavailable"
            : t.estimated_minutes + " min (road estimate)"}
        </p>
      ))}
      {history.map((p, i) => (
        <article key={i}>
          <p>
            {p.latitude}, {p.longitude} — {p.stale ? "Stale" : "Recent"}
          </p>
          <small>{p.recorded_at}</small>
        </article>
      ))}
      {admin && selected && (
        <section aria-labelledby="transport-crossings-title">
          <h3 id="transport-crossings-title">{t("Geofence crossings")}</h3>
          {crossings === null ? (
            <p role="alert">{t("Unable to load geofence crossings")}</p>
          ) : !crossings.length ? (
            <p>{t("No geofence crossings recorded for this vehicle")}</p>
          ) : (
            <div className="table-scroll min-w-0 overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>{t("Recorded")}</th>
                    <th>{t("Geofence")}</th>
                    <th>{t("Event")}</th>
                  </tr>
                </thead>
                <tbody>
                  {crossings.slice(0, 50).map((row, index) => (
                    <tr key={`${row.recorded_at}-${row.fence_id}-${index}`}>
                      <td>
                        {row.recorded_at
                          ? new Date(row.recorded_at).toLocaleString()
                          : "—"}
                      </td>
                      <td>#{row.fence_id}</td>
                      <td>
                        {t(
                          row.state === "INSIDE"
                            ? "Entered geofence"
                            : row.state === "OUTSIDE"
                              ? "Left geofence"
                              : String(row.state || "—"),
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {crossings.length > 50 && (
                <p>{t("Showing the latest 50 crossings")}</p>
              )}
            </div>
          )}
        </section>
      )}
      {admin && (
        <>
          <h3>{t("SOS incidents")}</h3>
          {events.map((e) => (
            <article key={e.id}>
              <p>
                Student {e.student_id}: {e.message} — {e.status}
              </p>
              {e.status !== "RESOLVED" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api.put(root + "/sos/" + e.id, {
                        status:
                          e.status === "OPEN" ? "ACKNOWLEDGED" : "RESOLVED",
                      });
                      await load();
                    })
                  }
                >
                  {e.status === "OPEN" ? "Acknowledge" : "Resolve"}
                </button>
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
