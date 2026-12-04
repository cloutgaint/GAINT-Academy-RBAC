import React, { useEffect, useState } from "react";
import { api } from "../api";
import { Users, CalendarCheck, Wallet, UserPlus, FolderOpen, ChartNoAxesCombined } from "lucide-react";
const hrIcons={Staff:Users,Attendance:CalendarCheck,Leave:CalendarCheck,Payroll:Wallet,Recruitment:UserPlus,Documents:FolderOpen,Performance:ChartNoAxesCombined};
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
function HRDetails({sections={},asOf}){return <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{Object.entries(sections).map(([key,rows])=><section className="panel" key={key}><h3>{{departments:"Department headcount",attendance:"Attendance — last 7 days",payroll:"Current month payroll",recruitment:"Recruitment pipeline"}[key]}</h3>{!rows.length?<p>No records yet</p>:key==="attendance"?<div className="table-scroll"><table><thead><tr>{["Date","Present","Absent","Leave","Holiday"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.day}>{["day","Present","Absent","Leave","Holiday"].map(x=><td key={x}>{r[x]}</td>)}</tr>)}</tbody></table></div>:rows.map(r=><div className="flex items-center justify-between gap-3 py-2" key={r.name||r.status}><span>{r.name||r.status}</span><strong>{r.count}{key==="payroll"?" · "+money(r.amount_paise):""}</strong></div>)}</section>)}</div>}

export default function Dashboard({ user, onNavigate }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    setError("");
    setData(null);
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
  }, [user.id, user.tenant_id, user.campus_id, user.role, retry]);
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
          {data.type==="hr"&&<p>As of {data.as_of} · <button onClick={()=>setRetry(v=>v+1)}>Refresh</button></p>}
        </div>
      </div>
      <div className="cards">
        {data.cards.map((c) => {const Icon=hrIcons[c.page];return (
          <div className="kpi" key={c.label}>
            {data.type==="hr"&&Icon&&<Icon size={20} aria-hidden="true"/>}
            <small>{c.label}</small>
            <strong>{c.value}</strong>
            <span>{c.hint}</span>
            {c.page&&<button onClick={()=>onNavigate(c.page)}>View details</button>}
          </div>
        )})}
      </div>
      {!data.cards.length && <p>No accessible records yet.</p>}
      {data.type==="hr"&&<HRDetails sections={data.sections} asOf={data.as_of}/>}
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
