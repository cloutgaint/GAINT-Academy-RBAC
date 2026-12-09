import {saveDownload} from "../downloads.js";
import {t} from "../i18n.js";
import ReportCards from "./ReportCards";
import React,{useEffect,useState} from "react";
import {api} from "../api";
import AcademicAssessment from "./AcademicAssessment";
export default function AcademicItems({user,title}){
 const kind=title==="Exams & Results"?"Exams":title,write=user.role==="Institution Admin"||(user.role==="Teacher"&&kind!=="Timetable");
 const [groups,setGroups]=useState([]),[gid,setGid]=useState(""),[rows,setRows]=useState([]),[error,setError]=useState(""),[busy,setBusy]=useState(false),[form,setForm]=useState({title:"",subject:"",day:"",details:""});
 useEffect(()=>{let live=true;api.get("/api/v1/academic/groups").then(r=>{if(live)setGroups(r.data)}).catch(()=>{if(live)setError("Unable to load groups")});return()=>{live=false}},[]);
 useEffect(()=>{let live=true;setRows([]);if(gid)api.get("/api/v1/academic/groups/"+gid+"/items",{params:{kind}}).then(r=>{if(live)setRows(r.data)}).catch(()=>{if(live)setError("Unable to load records")});return()=>{live=false}},[gid,kind]);
 async function save(e){e.preventDefault();setBusy(true);setError("");try{await api.post("/api/v1/academic/groups/"+gid+"/items",{...form,kind});setRows((await api.get("/api/v1/academic/groups/"+gid+"/items",{params:{kind}})).data);setForm({title:"",subject:"",day:"",details:""})}catch(e){setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Unable to save")}finally{setBusy(false)}}
 async function hallTicket(){if(busy||!gid)return;setBusy(true);setError("");try{const response=await api.get("/api/v1/academic/groups/"+gid+"/hall-ticket/pdf",{responseType:"blob"});await saveDownload(response.data,"hall-ticket-"+gid+".pdf",{expectedToken:response.config?.headers?.Authorization?.replace(/^Bearer /,"")});}catch(e){setError(e.response?.status===404?t("No upcoming examinations"):t("Unable to download hall ticket"));}finally{setBusy(false)}}
 return <section className="panel"><h1>{title}</h1>{error&&<p role="alert">{error}</p>}<label>Academic group<select disabled={busy} value={gid} onChange={e=>setGid(e.target.value)}><option value="">Select group</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
 {gid&&kind==="Exams"&&user.role==="Student"&&<button type="button" disabled={busy} onClick={hallTicket}>{t("Download hall ticket")}</button>}
 {gid&&write&&<form className="record-form" onSubmit={save}>{["title","subject","day","details"].map(k=><label key={k}>{k}<input required={k!=="details"} type={k==="day"?"date":"text"} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<button disabled={busy}>Add {kind.toLowerCase()} record</button></form>}
 {gid&&<div className="table-scroll"><table><thead><tr><th>Title</th><th>Subject</th><th>Date</th><th>Details</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{x.title}</td><td>{x.subject}</td><td>{x.day}</td><td>{x.details}{kind!=="Timetable"&&<AcademicAssessment key={gid+":"+x.id} user={user} gid={gid} item={x} kind={kind}/>}</td></tr>)}</tbody></table>{!rows.length&&<p>No records available.</p>}</div>}{gid&&user.role==="Institution Admin"&&kind==="Exams"&&<ReportCards key={gid} gid={gid}/>}</section>
}
