import React,{useEffect,useState} from "react";
import {api} from "../api";
import {t} from "../i18n.js";
export default function Audit(){
 const [rows,setRows]=useState([]),[error,setError]=useState(""),[query,setQuery]=useState(""),[page,setPage]=useState(0),[revision,setRevision]=useState(0);
 useEffect(()=>{const controller=new AbortController();setError("");api.get("/api/v1/audit",{signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setRows(r.data)}).catch(()=>{if(!controller.signal.aborted){setRows([]);setError("Unable to load records")}});return()=>controller.abort()},[revision]);
 const filtered=rows.filter(x=>[x.actor,x.action,x.resource,x.details,x.created_at].some(v=>String(v??"").toLowerCase().includes(query.trim().toLowerCase())));
 const current=Math.min(page,Math.max(0,Math.ceil(filtered.length/20)-1));
 return <><div className="page-title"><div><h1>{t("Audit Trail")}</h1><p>{t("Privileged and safety-sensitive access history.")}</p></div></div><section className="panel">
 <label>{t("search")}<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label><button onClick={()=>setRevision(v=>v+1)}>{t("Retry")}</button>
 {error&&<p role="alert">{t(error)}</p>}<div className="table-scroll"><table><caption className="sr-only">{t("Audit events")}</caption><thead><tr>{["Actor","Action","Resource","Details","Time"].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{filtered.slice(current*20,current*20+20).map(x=><tr key={x.id}><td>{x.actor}</td><td>{x.action}</td><td>{x.resource}</td><td>{x.details}</td><td>{String(x.created_at)}</td></tr>)}</tbody></table></div>
 {!filtered.length&&!error&&<p>{t("No records available.")}</p>}<div className="actions"><button disabled={!current} onClick={()=>setPage(current-1)}>{t("Previous")}</button><span>{current+1} / {Math.max(1,Math.ceil(filtered.length/20))}</span><button disabled={(current+1)*20>=filtered.length} onClick={()=>setPage(current+1)}>{t("Next")}</button></div></section></>
}
