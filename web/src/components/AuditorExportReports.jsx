import React,{useEffect,useMemo,useState} from "react";
import {api} from "../api";

function csvCell(value){const s=String(value??"");return '"'+s.replaceAll('"','""')+'"'}
function downloadCsv(report,rows){
  const header=["Report","Category","Description","Records","Status","Generated"];
  const values=rows.map(x=>[x.name,x.category,x.description,x.records,x.status,x.generated_at]);
  const csv=[header,...values].map(row=>row.map(csvCell).join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=report||"gaint-academy-auditor-reports.csv";a.click();URL.revokeObjectURL(url);
}
export default function AuditorExportReports({ui}){
  const[data,setData]=useState(null),[error,setError]=useState(""),[query,setQuery]=useState("");
  useEffect(()=>{api.get("/api/v1/auditor/export-reports").then(r=>setData(r.data)).catch(e=>setError(e?.response?.data?.detail||"Unable to load export reports."))},[]);
  const rows=useMemo(()=>{if(!data)return[];const q=query.trim().toLowerCase();return data.reports.filter(x=>!q||[x.name,x.category,x.description,x.status].some(v=>String(v||"").toLowerCase().includes(q)))},[data,query]);
  const exportOne=x=>downloadCsv("gaint-academy-"+x.key+".csv",[x]);
  return <div>
    <section className="module-context"><div><span className="eyebrow">{ui.label} • Auditor • Export Only</span><h1>Export Reports</h1><p>Prepare read-only audit, compliance, exception, evidence and access summaries from the current institution scope.</p></div></section>
    {error&&<div className="error">{error}</div>}
    {data&&<>
      <div className="module-kpis min-w-0 university:!grid university:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] university:!gap-4 school:!grid school:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] school:!gap-4 college:!grid college:!grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] college:!gap-4"><article><small>Reports</small><strong>{data.summary.reports}</strong></article><article><small>Ready</small><strong>{data.summary.ready}</strong></article><article><small>Audit Events</small><strong>{data.summary.audit_events}</strong></article><article><small>Exceptions</small><strong>{data.summary.exceptions}</strong></article></div>
      <section className="panel structure-table university:!rounded-xl university:!border university:!border-current/10 university:!p-4 university:!min-w-0 university:!h-auto school:!rounded-xl school:!border school:!border-current/10 school:!p-4 school:!min-w-0 school:!h-auto college:!rounded-xl college:!border college:!border-current/10 college:!p-4 college:!min-w-0 college:!h-auto">
        <div className="panel-title flex items-center justify-between gap-2.5 university:!flex-wrap university:!gap-3 school:!flex-wrap school:!gap-3 college:!flex-wrap college:!gap-3"><b>Report Centre</b><span>CSV export • tenant scoped</span></div>
        <div className="form-grid"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search report..." /><button type="button" onClick={()=>downloadCsv("gaint-academy-auditor-report-index.csv",rows)} disabled={!rows.length}>Export visible reports</button></div>
        <div className="table-scroll min-w-0 overflow-x-auto university:!rounded-lg university:!border university:!border-current/10 university:!max-w-full university:[&_td]:!py-3 school:!rounded-lg school:!border school:!border-current/10 school:!max-w-full school:[&_td]:!py-3 college:!rounded-lg college:!border college:!border-current/10 college:!max-w-full college:[&_td]:!py-3"><table><thead><tr><th>Report</th><th>Category</th><th>Description</th><th>Records</th><th>Status</th><th>Generated</th><th>Action</th></tr></thead><tbody>
          {rows.length?rows.map(x=><tr key={x.key}><td><b>{x.name}</b></td><td>{x.category}</td><td>{x.description}</td><td>{x.records}</td><td><b>{x.status}</b></td><td>{new Date(x.generated_at).toLocaleString()}</td><td><button type="button" onClick={()=>exportOne(x)}>Export CSV</button></td></tr>):<tr><td colSpan="7" className="empty-cell text-center">No reports match this search.</td></tr>}
        </tbody></table></div>
      </section>
    </>}
  </div>
}
