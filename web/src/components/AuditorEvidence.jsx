import React,{useEffect,useMemo,useState} from "react";
import {api} from "../api";

export default function AuditorEvidence({ui}){
  const[data,setData]=useState(null),[error,setError]=useState(""),[moduleFilter,setModuleFilter]=useState("ALL"),[statusFilter,setStatusFilter]=useState("ALL"),[query,setQuery]=useState("");
  useEffect(()=>{api.get("/api/v1/auditor/evidence").then(r=>setData(r.data)).catch(e=>setError(e?.response?.data?.detail||"Unable to load evidence."))},[]);
  const rows=useMemo(()=>{if(!data)return[];const q=query.trim().toLowerCase();return data.evidence.filter(x=>(moduleFilter==="ALL"||x.module===moduleFilter)&&(statusFilter==="ALL"||x.status===statusFilter)&&(!q||[x.id,x.reference,x.title,x.owner,x.evidence_type,x.detail].some(v=>String(v||"").toLowerCase().includes(q))))},[data,moduleFilter,statusFilter,query]);
  const modules=useMemo(()=>data?[...new Set(data.evidence.map(x=>x.module))].sort():[],[data]);
  return <div>
    <section className="module-context"><div><span className="eyebrow">{ui.label} • Auditor • Read Only</span><h1>Evidence</h1><p>Traceable evidence derived from real institutional records. Auditor access is view-only.</p></div></section>
    {error&&<div className="error">{error}</div>}
    {data&&<>
      <div className="module-kpis min-w-0 university:!grid university:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] university:!gap-4 school:!grid school:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] school:!gap-4 college:!grid college:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] college:!gap-4"><article><small>Total Evidence</small><strong>{data.summary.total}</strong></article><article><small>Available</small><strong>{data.summary.available}</strong></article><article><small>Missing</small><strong>{data.summary.missing}</strong></article><article><small>Source Modules</small><strong>{data.summary.modules}</strong></article></div>
      <section className="panel structure-table university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 school:!flex-wrap school:!gap-3 college:!flex-wrap college:!gap-3"><b>Evidence Register</b><span>Read only • tenant scoped</span></div>
        <div className="form-grid">
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search evidence, reference, owner..." />
          <select value={moduleFilter} onChange={e=>setModuleFilter(e.target.value)}><option value="ALL">All modules</option>{modules.map(x=><option key={x}>{x}</option>)}</select>
          <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="ALL">All statuses</option><option value="AVAILABLE">Available</option><option value="MISSING">Missing</option></select>
        </div>
        <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_td]:!py-3"><table><thead><tr><th>Status</th><th>Module</th><th>Evidence Type</th><th>Reference</th><th>Record</th><th>Owner</th><th>Source Status</th><th>Evidence Reference</th><th>Recorded</th></tr></thead><tbody>
          {rows.length?rows.map(x=><tr key={x.id}><td><b>{x.status}</b></td><td>{x.module}</td><td>{x.evidence_type}</td><td>{x.reference||"—"}</td><td><b>{x.title}</b><br/><small>{x.detail}</small></td><td>{x.owner}</td><td>{x.source_status}</td><td>{x.evidence_ref||"—"}</td><td>{x.created_at?new Date(x.created_at).toLocaleString():"—"}</td></tr>):<tr><td colSpan="9" className="empty-cell text-center">No evidence matches these filters.</td></tr>}
        </tbody></table></div>
      </section>
    </>}
  </div>
}
