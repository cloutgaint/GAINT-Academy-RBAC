import {t} from "../i18n.js";
import React, { useEffect, useState } from "react";
import { api } from "../api";
import { Users, CalendarCheck, Wallet, UserPlus, FolderOpen, ChartNoAxesCombined, ArrowUpRight, Sparkles, BookOpenCheck } from "lucide-react";
const hrIcons={Staff:Users,Attendance:CalendarCheck,Leave:CalendarCheck,Payroll:Wallet,Recruitment:UserPlus,Documents:FolderOpen,Performance:ChartNoAxesCombined};
const currencyFormatter=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"});
const money=n=>currencyFormatter.format(n/100);
function HRDetails({sections={},asOf}){return <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{Object.entries(sections).map(([key,rows])=><section className="panel" key={key}><h3>{t({departments:"Department headcount",attendance:"Attendance — last 7 days",payroll:"Current month payroll",recruitment:"Recruitment pipeline"}[key])}</h3>{!rows.length?<p>{t("No records yet")}</p>:key==="attendance"?<div className="table-scroll"><table><thead><tr>{["Date","Present","Absent","Leave","Holiday"].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.day}>{["day","Present","Absent","Leave","Holiday"].map(x=><td key={x}>{r[x]}</td>)}</tr>)}</tbody></table></div>:rows.map(r=><div className="flex items-center justify-between gap-3 py-2" key={r.name||r.status}><span>{r.name||r.status}</span><strong>{r.count}{key==="payroll"?" · "+money(r.amount_paise):""}</strong></div>)}</section>)}</div>}

export default function Dashboard({ user, onNavigate }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    setError("");
    setData(null);
    api
      .get("/api/v1/dashboard", { signal: controller.signal })
      .then((r) => {
        if (live) setData(r.data);
      })
      .catch(() => {
        if (live) setError("Unable to load dashboard");
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [user.id, user.tenant_id, user.campus_id, user.role, retry]);
  if (error)
    return (
      <div role="alert">
        {t(error)}
        <button onClick={() => setRetry((v) => v + 1)}>{t("Retry")}</button>
      </div>
    );
  if (!data) return <div role="status">{t("Loading dashboard...")}</div>;
  return (
    <>
      <div className="page-title school-dashboard-header">
        <div>
          <h1>{t(data.title)}</h1>
          <p>{t(data.subtitle)}</p>
          {data.type==="hr"&&<p>{t("As of")} {data.as_of} · <button onClick={()=>setRetry(v=>v+1)}>{t("Refresh")}</button></p>}
        </div>
      </div>
      <div className="cards school-dashboard-cards">
        {data.cards.map((c) => {const Icon=hrIcons[c.page];return (
          <div className="kpi school-dashboard-kpi" key={c.label}>
            {data.type==="hr"&&Icon&&<Icon size={20} aria-hidden="true"/>}
            <small>{t(c.label)}</small>
            <strong>{c.value}</strong>
            <span>{t(c.hint)}</span>
            {c.page&&<button onClick={()=>onNavigate(c.page)}>{t("View details")} <ArrowUpRight size={16} aria-hidden="true"/></button>}
          </div>
        )})}
      </div>
      {!data.cards.length && <p>{t("No accessible records yet.")}</p>}
      {data.type==="hr"&&<HRDetails sections={data.sections} asOf={data.as_of}/>}
      <section className="panel school-dashboard-shortcuts">
        <h3><BookOpenCheck size={22} aria-hidden="true"/> {t("Modules")}</h3>
        <div className="actions school-dashboard-actions">
          {data.quick_actions.map((p) => (
            <button key={p} onClick={() => onNavigate(p)}>
              {t(p)}
              <ArrowUpRight size={18} aria-hidden="true"/>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
