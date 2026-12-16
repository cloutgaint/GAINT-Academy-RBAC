import {t} from "../i18n.js";
import React, { useEffect, useState } from "react";
import { api } from "../api";
import { resolveInstitutionType } from "../institutionUI.js";
import { GraduationCap, Clock, CalendarDays, Library, ShieldCheck, Layers, Sparkles } from "lucide-react";
import { Users, CalendarCheck, Wallet, UserPlus, FolderOpen, ChartNoAxesCombined, ArrowUpRight, BookOpenCheck } from "lucide-react";
const hrIcons={Staff:Users,Attendance:CalendarCheck,Leave:CalendarCheck,Payroll:Wallet,Recruitment:UserPlus,Documents:FolderOpen,Performance:ChartNoAxesCombined};
const currencyFormatter=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"});
const money=n=>currencyFormatter.format(n/100);
function HRDetails({sections={},asOf}){return <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{Object.entries(sections).map(([key,rows])=><section className="panel" key={key}><h3>{t({departments:"Department headcount",attendance:"Attendance — last 7 days",payroll:"Current month payroll",recruitment:"Recruitment pipeline"}[key])}</h3>{!rows.length?<p>{t("No records yet")}</p>:key==="attendance"?<div className="table-scroll"><table><thead><tr>{["Date","Present","Absent","Leave","Holiday"].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.day}>{["day","Present","Absent","Leave","Holiday"].map(x=><td key={x}>{r[x]}</td>)}</tr>)}</tbody></table></div>:rows.map(r=><div className="flex items-center justify-between gap-3 py-2" key={r.name||r.status}><span>{r.name||r.status}</span><strong>{r.count}{key==="payroll"?" · "+money(r.amount_paise):""}</strong></div>)}</section>)}</div>}

export default function Dashboard({ user, onNavigate, collegeWeb, universityWeb=false }) {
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
  const college = collegeWeb ?? (resolveInstitutionType(user) === "COLLEGE" && !globalThis.Capacitor?.isNativePlatform?.());
  if (college && !error && !data) return <section aria-busy="true" role="status" className="college-loading"><p>{t("Loading dashboard...")}</p><div className="cards">{[0,1,2,3].map(i=><div className="kpi college-skeleton" key={i}/>)}</div></section>;
  if (error)
    return (
      <div role="alert">
        {t(error)}
        <button onClick={() => setRetry((v) => v + 1)}>{t("Retry")}</button>
      </div>
    );
  if (!data) return <div role="status">{t("Loading dashboard...")}</div>;
  const school = !college && !universityWeb && String(resolveInstitutionType(user)).toLowerCase()==="school" && !globalThis.Capacitor?.isNativePlatform?.();
  if(school){
    const profiles=[
      [/parent|guardian/i,"Student progress",/attendance|result|fee|safety|location|child/i,ShieldCheck],
      [/^student$/i,"Learning overview",/attendance|homework|assignment|class|exam|result|library/i,GraduationCap],
      [/principal|headmaster/i,"School performance",/attendance|student|teacher|report|exam|approval/i,ChartNoAxesCombined],
      [/teacher|faculty/i,"Teaching overview",/class|attendance|homework|assignment|student|exam/i,BookOpenCheck],
      [/admin|management/i,"School operations",/student|staff|admission|fee|attendance|transport/i,Users]
    ];
    const [,heading,priority,HeroIcon]=profiles.find(p=>p[0].test(user.role||""))||[/./,"Overview",/./,GraduationCap];
    const cards=Array.isArray(data.cards)?data.cards:[];
    const actions=Array.isArray(data.quick_actions)?data.quick_actions:[];
    const iconFor=label=>/attendance/i.test(label)?CalendarCheck:/fee|payment/i.test(label)?Wallet:/library/i.test(label)?Library:/safety|location/i.test(label)?ShieldCheck:/class|timetable/i.test(label)?CalendarDays:/homework|exam|result/i.test(label)?BookOpenCheck:Users;
    return <div className="school-role-dashboard">
      <style>{`
.school-web .school-role-dashboard{display:grid;gap:16px;min-width:0}
.school-web .school-welcome{display:flex;align-items:center;justify-content:space-between;gap:16px;background:linear-gradient(115deg,#1d4ed8,#0f766e);color:#fff;padding:clamp(16px,3vw,24px);border-radius:16px}
.school-web .school-welcome h1{font-size:clamp(22px,3vw,30px);margin:6px 0;overflow-wrap:anywhere;color:#fff}
.school-web .school-welcome p{margin:0;color:#fff}
.school-web .school-welcome svg{flex-shrink:0}
.school-web .school-role-dashboard h2{font-size:18px;margin:0 0 12px;color:var(--s-text)}
.school-web .school-role-dashboard .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px}
.school-web .school-role-dashboard .kpi{display:flex;flex-direction:column;gap:8px;padding:14px;min-width:0;color:var(--s-text);overflow-wrap:anywhere}
.school-web .school-role-dashboard .kpi strong{font-size:clamp(22px,3vw,30px);color:var(--s-text)}
.school-web .school-role-dashboard .kpi small,.school-web .school-role-dashboard .kpi span{color:var(--s-muted)}
.school-web .school-metric-icon{display:grid;place-items:center;width:38px;height:38px;flex-shrink:0;border-radius:10px;background:var(--s-soft);color:var(--s-accent)}
.school-web .school-role-dashboard .kpi button,.school-web .school-quick-actions button{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:8px;border:1px solid var(--s-border);border-radius:9px;background:var(--s-soft);color:var(--s-text);text-align:left;white-space:normal;overflow-wrap:anywhere}
.school-web .school-role-dashboard .kpi button{margin-top:auto}
.school-web .school-quick-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:10px}
.school-web .school-quick-actions button{background:var(--s-surface);min-height:62px;padding:10px;gap:10px;word-break:normal;overflow-wrap:normal}
.school-web .school-quick-actions button:hover{background:var(--s-soft);border-color:var(--s-accent)}
.school-web .school-quick-actions button span{flex:1;min-width:0;word-break:normal;overflow-wrap:break-word;line-height:1.4}
.school-web .school-quick-actions .school-metric-icon{width:32px;height:32px;background:var(--s-soft);color:var(--s-accent)}
.school-web .school-quick-actions button>svg{color:var(--s-muted)}
@media(max-width:480px){.school-web .school-quick-actions{grid-template-columns:minmax(0,1fr)}}
.school-web .school-quick-actions button svg{flex-shrink:0}
@media(max-width:600px){.school-web .school-role-dashboard .cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.school-web .school-role-dashboard .kpi{padding:10px}.school-web .school-welcome>svg{display:none}}
@media(max-width:359px){.school-web .school-role-dashboard .cards{grid-template-columns:1fr}}
.school-web .school-role-dashboard,.school-web .school-role-dashboard>section{min-width:0;max-width:100%}
.school-web .school-role-dashboard>section>h2{margin:0 0 12px;line-height:1.35;overflow-wrap:anywhere}
.school-web .school-role-dashboard .cards{align-items:stretch}
.school-web .school-role-dashboard .kpi{height:100%;box-sizing:border-box;align-items:stretch}
.school-web .school-role-dashboard .kpi :is(small,span){word-break:normal;overflow-wrap:break-word;line-height:1.4}
.school-web .school-role-dashboard .kpi strong{overflow-wrap:anywhere;line-height:1.2}
.school-web .school-role-dashboard .kpi button{width:100%;box-sizing:border-box}
.school-web .school-role-dashboard .kpi button svg{flex-shrink:0}
.school-web .school-welcome>div{min-width:0;overflow-wrap:anywhere}
.school-web .school-welcome>svg{flex-shrink:0}
.school-web .school-quick-actions{align-items:stretch}
.school-web .school-quick-actions button{width:100%;height:100%;box-sizing:border-box}
@media(max-width:420px){.school-web .school-role-dashboard .cards{grid-template-columns:minmax(0,1fr)}.school-web .school-role-dashboard .kpi{padding:12px}}

      `}</style>
      <header className="school-welcome"><div><small>{t(user.role)} · {t("School Edition")}</small><h1>{t("Welcome back")}{user.name?", "+user.name:""}</h1><p>{t(data.title)}{data.subtitle?" — "+t(data.subtitle):""}</p>{data.type==="hr"&&<p>{t("As of")} {data.as_of} · <button onClick={()=>setRetry(v=>v+1)}>{t("Refresh")}</button></p>}</div><HeroIcon size={42} aria-hidden="true"/></header>
      <section><h2>{t(heading)}</h2><div className="cards">{[...cards].sort((a,b)=>Number(priority.test(b.label))-Number(priority.test(a.label))).map(c=>{const Icon=iconFor(c.label);return <article className="kpi" key={c.label}><div className="school-metric-icon"><Icon size={20} aria-hidden="true"/></div><small>{t(c.label)}</small><strong>{c.value}</strong><span>{t(c.hint)}</span>{c.page&&<button onClick={()=>onNavigate?.(c.page)}>{t("View details")}<ArrowUpRight size={16} aria-hidden="true"/></button>}</article>})}</div>{!cards.length&&<p>{t("No accessible records yet.")}</p>}</section>
      {data.type==="hr"&&<HRDetails sections={data.sections} asOf={data.as_of}/>}
      <section className="panel"><h2>{t("Quick actions")}</h2><div className="school-quick-actions">{[...actions].sort((a,b)=>Number(priority.test(b))-Number(priority.test(a))).map(p=>{const Icon=iconFor(p);return <button key={p} onClick={()=>onNavigate?.(p)}><div className="school-metric-icon"><Icon size={18} aria-hidden="true"/></div><span>{t(p)}</span><ArrowUpRight size={16} aria-hidden="true"/></button>})}</div>{!actions.length&&<p>{t("No accessible records yet.")}</p>}</section>
    </div>;
  }
  if (college || universityWeb) {
    const iconFor = label => /attendance|presence/i.test(label) ? CalendarCheck : /fee|payment|payroll/i.test(label) ? Wallet : /student|faculty|staff/i.test(label) ? Users : /library/i.test(label) ? Library : /exam|result|cgpa|grade/i.test(label) ? GraduationCap : /safety|sos/i.test(label) ? ShieldCheck : /class|schedule|timetable/i.test(label) ? Clock : /assignment|course|learning/i.test(label) ? BookOpenCheck : Layers;
    const cards = Array.isArray(data.cards) ? data.cards : [];
    const actions = Array.isArray(data.quick_actions) ? data.quick_actions : [];
    const profiles = [
      [/parent|guardian/i,"parent","Student progress","Family essentials",/attendance|result|fee|safety|location|student/i,ShieldCheck],
      [/^student$/i,"student","Academic progress","Study essentials",/attendance|cgpa|sgpa|assignment|class|course|exam|credit|library/i,GraduationCap],
      [/principal/i,"principal","Institution performance","Leadership priorities",/performance|attendance|exam|faculty|approval|report/i,ChartNoAxesCombined],
      [/hod|head of department|department head/i,"hod","Department performance","Department operations",/department|faculty|student|subject|attendance|exam/i,Layers],
      [/faculty|teacher|lecturer|professor/i,"faculty","Teaching overview","Teaching essentials",/class|subject|attendance|assignment|evaluation|student/i,BookOpenCheck],
      [/admin|management/i,"admin","Institution overview","Administrative priorities",/student|faculty|admission|fee|attendance|approval|safety/i,Users]
    ];
    if(universityWeb) profiles.unshift([/vice.chancellor|registrar|dean|chancellor/i,"leadership","University overview","Administrative priorities",/department|research|faculty|admission|report|approval/i,ChartNoAxesCombined]);
    const [,kind,heading,actionHeading,priority,HeroIcon] = profiles.find(p=>p[0].test(user.role || "")) || [/./,"general","Overview","Quick actions",/./,GraduationCap];
    const orderedCards = [...cards].sort((a,b)=>Number(priority.test(b.label))-Number(priority.test(a.label)));
    const orderedActions = [...actions].sort((a,b)=>Number(priority.test(b))-Number(priority.test(a)));
    return <div className={universityWeb?"university-dashboard":"college-dashboard"} data-role-layout={kind}>
      <style>{`
        .college-web .college-dashboard{display:grid;gap:16px}
        .college-web .college-role-body{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;min-width:0}
        .college-web .college-role-body>section{min-width:0}
        .college-web .college-dashboard[data-role-layout="parent"] .college-hero{background:linear-gradient(115deg,#3346a0,#126b70)}
        .college-web .college-dashboard[data-role-layout="faculty"] .college-hero{background:linear-gradient(115deg,#40349e,#176b83)}
        .college-web .college-dashboard[data-role-layout="principal"] .college-hero,.college-web .college-dashboard[data-role-layout="admin"] .college-hero{background:linear-gradient(115deg,#34305f,#344ca0)}
        .college-web .college-hero{position:relative;overflow:hidden;isolation:isolate;background:linear-gradient(115deg,#5140c5,#3159b7);color:#fff;border-radius:16px;padding:clamp(16px,2vw,24px);display:flex;justify-content:space-between;align-items:center;gap:20px}
        .college-web .college-hero:after{content:"";position:absolute;z-index:-1;width:280px;height:280px;border:42px solid #ffffff12;border-radius:50%;right:-65px;top:-110px}
        .college-web .college-hero h1{font-size:clamp(24px,3vw,32px);font-weight:750;letter-spacing:-.035em;margin:8px 0}
        .college-web .college-hero p{color:#fff;max-width:620px;margin:0}
        .college-web .college-eyebrow{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:650}
        .college-web .college-hero-symbol{flex-shrink:0;padding:14px;background:#ffffff18;border:1px solid #ffffff30;border-radius:24px}
        .college-web .college-section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
        .college-web .college-section-heading h2{font-size:19px;font-weight:700;letter-spacing:-.02em;margin:0}
        .college-web .college-section-heading small{color:var(--c-muted)}
        .college-web .college-dashboard .cards{align-items:stretch;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}
        .college-web .college-metric{display:flex;flex-direction:column;gap:8px;padding:16px;min-height:140px;min-width:0;box-sizing:border-box}
        .college-web .college-metric strong,.college-web .college-metric small{overflow-wrap:anywhere;color:var(--c-text)}
        .college-web .college-metric-icon{flex-shrink:0}
        .college-web .college-hero>div:first-child{min-width:0;overflow-wrap:anywhere}
        .college-web .college-section-heading{flex-wrap:wrap}
        .college-web .college-action-grid button{height:100%;min-width:0;line-height:1.4}
        @media(max-width:600px){.college-web .college-dashboard .cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.college-web .college-dashboard .college-metric{padding:12px;min-height:132px}.college-web .college-metric strong{font-size:22px}.college-web .college-metric small{font-size:12px}.college-web .college-metric-top{gap:4px}.college-web .college-metric .college-metric-icon{width:32px;height:32px}.college-web .college-metric .college-ring{width:36px;height:36px}.college-web .college-metric button{padding:8px;font-size:12px;overflow-wrap:anywhere}}
        @media(max-width:359px){.college-web .college-dashboard .cards{grid-template-columns:minmax(0,1fr)}}
        .college-web .college-metric-top{display:flex;align-items:center;justify-content:space-between;gap:12px}
        .college-web .college-metric-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:var(--c-soft);color:var(--c-accent)}
        .college-web .college-metric:nth-child(3n+2) .college-metric-icon{background:#00cec91c;color:#087f7b}
        .college-web.college-dark .college-metric:nth-child(3n+2) .college-metric-icon{color:#5eead4}
        .college-web .college-metric strong{font-size:clamp(24px,2.5vw,32px);line-height:1.2;margin:0}
        .college-web .college-metric small{font-size:14px;font-weight:600}
        .college-web .college-metric button{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto;color:var(--c-text);background:var(--c-soft);border-radius:9px;padding:9px 12px;min-height:44px;text-align:left}
        .college-web .college-ring{width:54px;height:54px;flex-shrink:0;transform:rotate(-90deg)}
        .college-web .college-action-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr));gap:10px}
        .college-web .college-action-grid button{display:flex;align-items:center;gap:9px;text-align:left;padding:10px;min-height:54px;background:var(--c-bg);color:var(--c-text);border:1px solid var(--c-border);border-radius:12px}
        .college-web .college-action-grid .college-metric-icon{width:32px;height:32px;flex-shrink:0;border-radius:9px}
        .college-web .college-overview-empty{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;border:1px solid var(--c-border);border-radius:12px;background:var(--c-surface)}
        .college-web .college-overview-empty .college-section-heading{margin:0}
        .college-web .college-overview-empty p{margin:0;color:var(--c-muted)}
        .college-web .college-action-grid button:hover{border-color:var(--c-accent);background:var(--c-soft)}
        .college-web .college-action-grid button span{flex:1;overflow-wrap:anywhere}
        .college-web .college-action-grid button svg{flex-shrink:0}
        .college-web .college-skeleton{min-height:174px;background:var(--c-surface);border:1px solid var(--c-border)}
        @media(max-width:600px){.college-web .college-hero-symbol{display:none}.college-web .college-dashboard{gap:16px}.college-web .college-metric{min-height:150px;padding:16px}}
        ${universityWeb?"":`
        .college-web .college-dashboard .college-hero{min-width:0;overflow-wrap:anywhere}
        .college-web .college-dashboard .college-section-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}
        .college-web .college-dashboard .college-section-heading h2{margin:0;font-size:18px;line-height:1.35}
        .college-web .college-dashboard .college-metric{min-width:0;overflow-wrap:anywhere}
        .college-web .college-dashboard .college-action-grid button{min-width:0;min-height:64px;text-align:left}
        .college-web .college-dashboard .college-action-grid button span{min-width:0;overflow-wrap:anywhere}
        .college-web .college-dashboard .college-action-grid button:focus-visible{outline:2px solid var(--c-accent);outline-offset:2px}
        @media(max-width:600px){.college-web .college-dashboard .college-metric{min-height:116px;padding:12px}.college-web .college-dashboard .college-hero h1{font-size:23px;line-height:1.25}.college-web .college-dashboard .college-section-heading h2{font-size:16px}.college-web .college-dashboard .college-action-grid{gap:8px}}
        `}
      `.replaceAll(".college-web",universityWeb?".university-web":".college-web").replaceAll(".college-dashboard",universityWeb?".university-dashboard":".college-dashboard").replaceAll("var(--c-",universityWeb?"var(--u-":"var(--c-")}</style>
      {universityWeb&&<style>{`
.university-web .university-dashboard .college-hero{background:linear-gradient(115deg,#142b46,#087f83)}
.university-web .university-dashboard .college-metric{background:var(--u-surface);border:1px solid var(--u-border);border-radius:12px;color:var(--u-text)}
.university-web .university-dashboard .college-metric span{color:var(--u-muted)}
.university-web .university-dashboard .college-metric-icon{color:var(--u-accent);background:var(--u-soft)}
      `}</style>}
      <header className="college-hero"><div><div className="college-eyebrow"><Sparkles size={17} aria-hidden="true"/>{t(user.role)} · {t(universityWeb?"University Edition":"College Edition")}</div><h1>{t("Welcome back")}{user.name ? ", "+user.name : ""}</h1><p>{t(data.title)}{data.subtitle ? " — "+t(data.subtitle) : ""}</p>{data.type==="hr"&&<p>{t("As of")} {data.as_of} · <button onClick={()=>setRetry(v=>v+1)}>{t("Refresh")}</button></p>}</div><div className="college-hero-symbol"><HeroIcon size={40} strokeWidth={1.4} aria-hidden="true"/></div></header>
      <div className="college-role-body"><section className={cards.length ? "" : "college-overview-empty"} aria-label={t(heading)}><div className="college-section-heading"><h2>{t(heading)}</h2>{cards.length>0&&<small>{t("Academic workspace")}</small>}</div>{cards.length>0&&<div className="cards">{orderedCards.map(c=>{const Icon=iconFor(c.label);const match=/^\s*(\d+(?:\.\d+)?)\s*%\s*$/.exec(String(c.value));const percent=/attendance/i.test(c.label)&&match&&Number(match[1])<=100?Number(match[1]):null;return <article className="kpi college-metric" key={c.label}><div className="college-metric-top"><div className="college-metric-icon"><Icon size={22} aria-hidden="true"/></div>{percent!==null&&<svg className="college-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="var(--c-border)" strokeWidth="5"/><circle cx="24" cy="24" r="19" fill="none" stroke="var(--c-accent)" strokeWidth="5" pathLength="100" strokeDasharray={percent+" 100"} strokeLinecap="round"/></svg>}</div><small>{t(c.label)}</small><strong>{c.value}</strong><span>{t(c.hint)}</span>{c.page&&<button onClick={()=>onNavigate?.(c.page)}>{t("View details")}<ArrowUpRight size={16} aria-hidden="true"/></button>}</article>})}</div>}{!cards.length&&<p>{t("No accessible records yet.")}</p>}</section>
      <section className="panel"><div className="college-section-heading"><h2>{t(actionHeading)}</h2></div><div className="college-action-grid">{orderedActions.map(p=>{const Icon=iconFor(p);return <button key={p} onClick={()=>onNavigate?.(p)}><div className="college-metric-icon"><Icon size={20} aria-hidden="true"/></div><span>{t(p)}</span><ArrowUpRight size={17} aria-hidden="true"/></button>})}</div>{!actions.length&&<p>{t("No accessible records yet.")}</p>}</section>
      </div>
      {data.type==="hr"&&<HRDetails sections={data.sections} asOf={data.as_of}/>}
    </div>;
  }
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
