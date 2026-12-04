import React, { useEffect, useState } from "react";
import { api } from "../api";
export default function Dashboard({ user, onNavigate }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    setError("");
    api
      .get("/api/v1/dashboard")
      .then((r) => {
        if (live) setData(r.data);
      })
      .catch(() => {
        if (live) setError("Unable to load dashboard");
      });
    return () => {
      live = false;
    };
  }, [user.id, retry]);
  if (error)
    return (
      <div role="alert">
        {error}
        <button onClick={() => setRetry((v) => v + 1)}>Retry</button>
      </div>
    );
  if (!data) return <div role="status">Loading dashboard...</div>;
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{data.title}</h1>
          <p>{data.subtitle}</p>
        </div>
      </div>
      <div className="cards">
        {data.cards.map((c) => (
          <div className="kpi" key={c.label}>
            <small>{c.label}</small>
            <strong>{c.value}</strong>
            <span>{c.hint}</span>
          </div>
        ))}
      </div>
      {!data.cards.length && <p>No accessible records yet.</p>}
      <section className="panel">
        <h3>Modules</h3>
        <div className="actions">
          {data.quick_actions.map((p) => (
            <button key={p} onClick={() => onNavigate(p)}>
              {p}
              <span>›</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
