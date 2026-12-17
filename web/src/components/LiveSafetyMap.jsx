import { MapPin, ShieldCheck, Users, RefreshCw } from "lucide-react";
import {t} from "../i18n.js";
import React,{useEffect,useState} from "react";
import {api} from "../api";
export default function LiveSafetyMap(){
  const [rows,setRows]=useState([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  async function refresh(){setLoading(true);setError("");try{const r=await api.get("/api/v1/admin/live-locations");setRows(r.data)}catch(e){setError(e?.response?.data?.detail||e.message)}finally{setLoading(false)}}
  useEffect(()=>{refresh()},[]);
  return <>
    <div className="page-title"><div><h1 className="flex min-w-0 items-center gap-3"><MapPin size={24} className="shrink-0" aria-hidden="true"/><span>{t("Live Safety Map")}</span></h1><p>{t("Authorized campus/transport monitoring.")}</p></div></div>
    {error && <div className="error">{error}</div>}
    <section className="panel live-safety-map-workspace min-w-0"><style>{`.college-web .live-safety-map-workspace :is(h1,h2,h3){margin:0;line-height:1.35}.college-web .live-safety-map-workspace :is(p,small,td){overflow-wrap:anywhere}.college-web .live-safety-map-workspace button{min-height:40px;white-space:normal}.college-web .live-safety-map-workspace .readonly-note{background:var(--c-bg);color:var(--c-text);border:1px solid var(--c-border)}@media(max-width:600px){.college-web .live-safety-map-workspace button{min-height:44px}} .college-web .live-safety-map-workspace{display:grid;gap:14px;min-width:0}.college-web .live-safety-map-workspace>p[role=status]:empty{display:none}.college-web .live-safety-map-workspace form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;align-items:end}.college-web .live-safety-map-workspace form label{display:grid;gap:6px;min-width:0}.college-web .live-safety-map-workspace form :is(input,select,textarea){width:100%;min-width:0;min-height:44px}.college-web .live-safety-map-workspace :is(h2,h3){margin:8px 0;color:var(--c-text)}.college-web .live-safety-map-workspace td{overflow-wrap:anywhere}.college-web .live-safety-map-workspace td button{margin:3px;min-height:36px}@media(max-width:600px){.college-web .live-safety-map-workspace form{grid-template-columns:1fr}}.college-web .live-safety-map-workspace .map-placeholder{background:var(--c-soft);color:var(--c-text);border:1px solid var(--c-border);border-radius:12px;overflow-wrap:anywhere}`}</style>
      <div className="school-safety-summary"><div><Users size={22} aria-hidden="true"/><span>{t("Student")}</span><strong>{loading||error?"—":rows.length}</strong></div><div><ShieldCheck size={22} aria-hidden="true"/><span>{t("Authorized campus/transport monitoring.")}</span></div><button type="button" disabled={loading} onClick={refresh}><RefreshCw size={16} aria-hidden="true"/>{t("Refresh location")}</button></div><div className="map-placeholder large w-full overflow-hidden rounded-xl">AUTHORIZED LIVE LOCATION MAP</div>
      <div className="table-scroll min-w-0 overflow-x-auto"><table><thead><tr><th>Student</th><th>Status</th><th>Context</th><th>Latitude</th><th>Longitude</th></tr></thead>
      <tbody>{rows.map(x=><tr key={x.student_id}><td>{x.name}</td><td>{x.status}</td><td>{x.tracking_context}</td><td>{x.latitude}</td><td>{x.longitude}</td></tr>)}</tbody></table></div>{!loading&&!error&&!rows.length&&<p className="school-operation-empty">{t("No records available.")}</p>}
    </section>
  </>
}
