import { MapPin, ShieldCheck, Users, RefreshCw, Bus, Inbox, MapPinned } from "lucide-react";
import {t} from "../i18n.js";
import React,{useEffect,useState} from "react";
import {api} from "../api";
export default function LiveSafetyMap(){
  const [rows,setRows]=useState([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  async function refresh(){setLoading(true);setError("");try{const r=await api.get("/api/v1/admin/live-locations");setRows(r.data)}catch(e){setError(e?.response?.data?.detail||e.message)}finally{setLoading(false)}}
  useEffect(()=>{refresh()},[]);
  const ready=!loading&&!error;
  const active=rows.filter(x=>x.status==="ACTIVE").length;
  const transport=rows.filter(x=>x.tracking_context==="TRANSPORT").length;
  const metrics=[[Users,t("Student"),rows.length],[ShieldCheck,t("Active"),active],[Bus,t("Transport"),transport]];
  return <section className="grid min-w-0 content-start gap-4 py-2">
    <header className="flex flex-wrap items-center justify-between gap-3 college:rounded-2xl college:bg-linear-to-br college:from-[#4c1d95] college:to-[#6d28d9] college:p-5 college:text-white college:[&_h1]:text-white!">
      <div className="flex min-w-0 items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-600 college:bg-white/15 college:text-white"><MapPin size={25} aria-hidden="true"/></span><div className="min-w-0"><h1 className="m-0! p-0! text-2xl! font-semibold!">{t("Live Safety Map")}</h1><p className="m-0! text-sm opacity-70">{t("Authorized campus/transport monitoring.")}</p></div></div>
      <button type="button" className="inline-flex! w-auto! min-w-0! max-w-full! flex-wrap! items-center! justify-center! gap-2! rounded-full! min-h-11! bg-blue-600! px-4! py-2.5! text-white! hover:bg-blue-700! college:bg-white/15! college:hover:bg-white/25! disabled:opacity-50" disabled={loading} onClick={refresh}><RefreshCw size={16} className={loading?"animate-spin":""} aria-hidden="true"/>{t("Refresh location")}</button>
    </header>
    {error&&<p role="alert" className="rounded-lg bg-red-500/10 p-3 text-red-600">{typeof error==="string"?error:JSON.stringify(error)}</p>}
    <div className="grid min-w-0 gap-3 sm:grid-cols-3">{metrics.map(([Icon,label,count])=><article key={label} className="flex min-w-0 items-center gap-4 rounded-xl border border-current/10 bg-(--edition-surface) p-4"><span className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-blue-600 college:bg-violet-500/10 college:text-violet-600"><Icon size={22} aria-hidden="true"/></span><div className="grid min-w-0 gap-1 wrap-anywhere"><span className="text-sm opacity-75">{label}</span><strong className="text-2xl font-semibold tabular-nums">{ready?count:"—"}</strong></div></article>)}</div>
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <article className="grid min-w-0 gap-3 rounded-xl border border-current/10 bg-(--edition-surface) p-4">
        <h2 className="m-0! text-base! font-semibold!">{t("Live Safety Map")}</h2>
        <div className="grid min-w-0 min-h-64 wrap-anywhere content-center justify-items-center gap-3 rounded-lg border border-dashed border-current/20 bg-blue-500/4 p-6 text-center"><MapPinned size={36} className="text-blue-500" aria-hidden="true"/><p className="m-0! text-sm font-medium">{t("Map unavailable")}</p><p className="m-0! max-w-xs text-xs opacity-70">{t("Geographic map integration is not configured. Authorized location records are available in the student locations panel.")}</p></div>
      </article>
      <article className="grid min-w-0 gap-3 rounded-xl border border-current/10 bg-(--edition-surface) p-4">
        <h2 className="m-0! text-base! font-semibold!">{t("Student locations")}</h2>
        {loading&&<p role="status" className="p-3 text-sm">{t("Loading…")}</p>}
        {ready&&!rows.length&&<div className="grid justify-items-center gap-2 rounded-lg border border-dashed border-current/15 p-6 text-sm opacity-70"><Inbox size={24} aria-hidden="true"/>{t("No records available.")}</div>}
        {ready&&rows.map(x=><div key={x.student_id} className="grid min-w-0 gap-3 rounded-lg border border-current/10 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="min-w-0 wrap-break-word text-sm">{x.name}</strong><span className={x.status==="ACTIVE"?"rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300":"rounded-full bg-current/10 px-3 py-1 text-xs font-medium"}>{t(x.status)}</span></div><dl className="m-0! grid min-w-0 grid-cols-1 min-[400px]:grid-cols-2 gap-3 text-sm wrap-anywhere"><div className="col-span-full"><dt className="text-xs opacity-65">{t("Context")}</dt><dd className="m-0! wrap-break-word">{t(x.tracking_context)}</dd></div><div className="min-w-0"><dt className="text-xs opacity-65">{t("Latitude")}</dt><dd className="m-0! break-all font-medium tabular-nums">{x.latitude??"—"}</dd></div><div className="min-w-0"><dt className="text-xs opacity-65">{t("Longitude")}</dt><dd className="m-0! break-all font-medium tabular-nums">{x.longitude??"—"}</dd></div></dl></div>)}
      </article>
    </div>
  </section>
}
