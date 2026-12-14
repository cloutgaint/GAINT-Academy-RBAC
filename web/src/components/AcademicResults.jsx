import {t} from "../i18n.js";
import React,{useEffect,useState} from "react";
import {api} from "../api";
import ReportCards from "./ReportCards";
export default function AcademicResults(){
 const [groups,setGroups]=useState([]),[gid,setGid]=useState(""),[rows,setRows]=useState([]),[error,setError]=useState("");
 useEffect(()=>{let live=true;api.get("/api/v1/academic/groups").then(r=>{if(live)setGroups(r.data)}).catch(()=>{if(live)setError("Unable to load groups")});return()=>{live=false}},[]);
 useEffect(()=>{let live=true;setRows([]);setError("");if(gid)api.get("/api/v1/academic/groups/"+gid+"/results").then(r=>{if(live)setRows(r.data)}).catch(()=>{if(live)setError("Unable to load results")});return()=>{live=false}},[gid]);
 return <section className="panel"><h1>{t("Published results")}</h1><label>{t("Academic group")}<select value={gid} onChange={e=>setGid(e.target.value)}><option value="">{t("Select group")}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>{error&&<p role="alert">{t(error)}</p>}{gid&&<div className="table-scroll"><table><thead><tr>{["Student ID","Subject","Activity","Date","Marks / 100","Feedback"].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{rows.map((x,i)=><tr key={i}><td>{x.student_id}</td><td>{x.subject}</td><td>{x.title}</td><td>{x.day}</td><td>{x.marks}</td><td>{x.feedback}</td></tr>)}</tbody></table>{!rows.length&&<p>{t("No published results.")}</p>}</div>}{gid&&<ReportCards key={gid} gid={gid}/>}</section>
}
