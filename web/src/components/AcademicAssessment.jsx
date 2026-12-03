import React,{useState} from "react";
import {api} from "../api";
export default function AcademicAssessment({user,gid,item,kind}){
 const [open,setOpen]=useState(false),[rows,setRows]=useState([]),[students,setStudents]=useState([]),[answer,setAnswer]=useState(""),[sid,setSid]=useState(""),[marks,setMarks]=useState(""),[feedback,setFeedback]=useState(""),[msg,setMsg]=useState(""),[busy,setBusy]=useState(false);
 const staff=["Institution Admin","Teacher"].includes(user.role),url="/api/v1/academic/groups/"+gid+"/items/"+item.id;
 async function load(){setRows((await api.get(url+"/submissions")).data);if(staff)setStudents((await api.get("/api/v1/academic/groups/"+gid+"/students")).data)}
 async function run(fn){setBusy(true);setMsg("");try{await fn();await load();setMsg("Updated")}catch(e){setMsg(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Request failed")}finally{setBusy(false)}}
 return <div><button disabled={busy} onClick={()=>{setOpen(!open);if(!open)run(async()=>{})}}> {open?"Close":"Submissions and grades"}</button>{open&&<div><p role="status">{msg}</p>
 {user.role==="Student"&&kind!=="Exams"&&!rows.length&&<form onSubmit={e=>{e.preventDefault();run(()=>api.post(url+"/submission",{answer}))}}><label>Answer<textarea required maxLength={20000} value={answer} onChange={e=>setAnswer(e.target.value)}/></label><button disabled={busy}>Submit</button></form>}
 {staff&&<form onSubmit={e=>{e.preventDefault();run(()=>api.put(url+"/grade",{student_id:Number(sid),marks:Number(marks),feedback}))}}><label>Student<select required value={sid} onChange={e=>setSid(e.target.value)}><option value="">Select</option>{students.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Marks out of 100<input required type="number" min="0" max="100" value={marks} onChange={e=>setMarks(e.target.value)}/></label><label>Feedback<textarea value={feedback} onChange={e=>setFeedback(e.target.value)}/></label><button disabled={busy}>Save grade</button></form>}
 {user.role==="Institution Admin"&&<button disabled={busy} onClick={()=>{if(window.confirm("Publish all graded results?"))run(()=>api.post(url+"/publish"))}}>Publish grades</button>}
 {rows.map(r=><div key={r.student_id}><b>Student {r.student_id}</b><p>{r.answer}</p><p>Marks: {r.marks??"Not available"} {r.published?"(Published)":""}</p><p>{r.feedback}</p></div>)}</div>}</div>
}
