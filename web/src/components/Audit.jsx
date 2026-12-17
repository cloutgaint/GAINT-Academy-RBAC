import React,{useEffect,useState} from "react";
import {api} from "../api";
export default function Audit(){
  const [rows,setRows]=useState([]);
  useEffect(()=>{api.get("/api/v1/audit").then(r=>setRows(r.data))},[]);
  return <>
    <div className="page-title"><div><h1>Audit Trail</h1><p>Privileged and safety-sensitive access history.</p></div></div>
    <section className="panel audit-workspace min-w-0 overflow-x-auto !min-w-0 !h-auto !rounded-xl !border !border-current/10 !p-4"><style>{`.college-web .audit-workspace{display:grid;gap:14px;min-width:0}.college-web .audit-workspace>p[role=status]:empty{display:none}.college-web .audit-workspace form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;align-items:end}.college-web .audit-workspace form label{display:grid;gap:6px;min-width:0}.college-web .audit-workspace form :is(input,select,textarea){width:100%;min-width:0;min-height:44px}.college-web .audit-workspace :is(h2,h3){margin:8px 0;color:var(--c-text)}.college-web .audit-workspace td{overflow-wrap:anywhere}.college-web .audit-workspace td button{margin:3px;min-height:36px}@media(max-width:600px){.college-web .audit-workspace form{grid-template-columns:1fr}}`}</style>
      <table><thead><tr><th>Actor</th><th>Action</th><th>Resource</th><th>Details</th><th>Time</th></tr></thead>
      <tbody>{rows.map(x=><tr key={x.id}><td>{x.actor}</td><td>{x.action}</td><td>{x.resource}</td><td>{x.details}</td><td>{String(x.created_at)}</td></tr>)}</tbody></table>
    </section>
  </>
}
