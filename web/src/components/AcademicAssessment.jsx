import {t} from "../i18n.js";
import React,{useState} from "react";
import {api} from "../api";
export default function AcademicAssessment({user,gid,item,kind}){
 const [open,setOpen]=useState(false),[rows,setRows]=useState([]),[students,setStudents]=useState([]),[answer,setAnswer]=useState(""),[sid,setSid]=useState(""),[marks,setMarks]=useState(""),[feedback,setFeedback]=useState(""),[msg,setMsg]=useState(""),[busy,setBusy]=useState(false);
 const staff=["Institution Admin","Teacher"].includes(user.role),url="/api/v1/academic/groups/"+gid+"/items/"+item.id;
 async function load(){setRows((await api.get(url+"/submissions")).data);if(staff)setStudents((await api.get("/api/v1/academic/groups/"+gid+"/students")).data)}
 async function run(fn){setBusy(true);setMsg("");try{await fn();await load();setMsg("Updated")}catch(e){setMsg(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Request failed")}finally{setBusy(false)}}
 return <div className="academic-assessment min-w-0"><button aria-expanded={open} disabled={busy} onClick={()=>{setOpen(!open);if(!open)run(async()=>{})}}> {t(open?"Close":"Submissions and grades")}</button>{open&&<div className="academic-assessment-body min-w-0"><p role="status">{t(msg)}</p>
 {user.role==="Student"&&kind!=="Exams"&&!rows.length&&<form className="academic-assessment-form min-w-0" onSubmit={e=>{e.preventDefault();run(()=>api.post(url+"/submission",{answer}))}}><label>{t("Answer")}<textarea required maxLength={20000} value={answer} onChange={e=>setAnswer(e.target.value)}/></label><button disabled={busy}>{t("Submit")}</button></form>}
 {staff&&<form className="academic-assessment-form min-w-0" onSubmit={e=>{e.preventDefault();run(()=>api.put(url+"/grade",{student_id:Number(sid),marks:Number(marks),feedback}))}}><label>{t("Student")}<select required value={sid} onChange={e=>setSid(e.target.value)}><option value="">{t("Select")}</option>{students.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>{t("Marks out of 100")}<input required type="number" min="0" max="100" value={marks} onChange={e=>setMarks(e.target.value)}/></label><label>{t("Feedback")}<textarea value={feedback} onChange={e=>setFeedback(e.target.value)}/></label><button disabled={busy}>{t("Save grade")}</button></form>}
 {user.role==="Institution Admin"&&<button disabled={busy} onClick={()=>{if(window.confirm(t("Publish all graded results?")))run(()=>api.post(url+"/publish"))}}>{t("Publish grades")}</button>}
 {rows.map(r=><div className="academic-assessment-response break-words" key={r.student_id}><b>{t("Student")} {r.student_id}</b><p>{r.answer}</p><p>{t("Marks")}: {r.marks??t("Not available")} {r.published?t("(Published)"):""}</p><p>{r.feedback}</p></div>)}</div>}</div>
}
