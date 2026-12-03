import React,{useEffect,useState} from "react";
import {api} from "../api";
const roles=["Teacher","Student","Parent / Guardian","Accounts","HR","Campus Admin","Auditor"];
export default function AccountAdmin({user}){
 const [rows,setRows]=useState([]),[form,setForm]=useState({name:"",email:"",password:"",role:"Student",campus_id:user.campus_id}),[parent,setParent]=useState(""),[student,setStudent]=useState(""),[msg,setMsg]=useState(""),[busy,setBusy]=useState(false);
 async function load(){setRows((await api.get("/api/v1/users")).data)}
 useEffect(()=>{load().catch(()=>setMsg("Unable to load accounts"))},[]);
 async function run(fn){setBusy(true);setMsg("");try{await fn();await load();setMsg("Saved successfully")}catch(e){setMsg(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Request failed")}finally{setBusy(false)}}
 return <section className="panel"><h1>Users & roles</h1><p role="status">{msg}</p><form className="record-form" onSubmit={e=>{e.preventDefault();run(async()=>{await api.post("/api/v1/admin/accounts",{...form,campus_id:Number(form.campus_id)});setForm({...form,name:"",email:"",password:""})})}}>
 {["name","email","password","campus_id"].map(k=><label key={k}>{k.replace("_"," ")}<input required type={k==="password"?"password":k==="email"?"email":k==="campus_id"?"number":"text"} minLength={k==="password"?12:undefined} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
 <label>Role<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{roles.map(r=><option key={r}>{r}</option>)}</select></label><button className="primary" disabled={busy}>Create account</button></form>
 <h3>Link guardian and student</h3><form className="record-form" onSubmit={e=>{e.preventDefault();run(()=>api.post("/api/v1/admin/guardian-links",{parent_id:Number(parent),student_id:Number(student)}))}}>
 {[[parent,setParent,"Parent / Guardian"],[student,setStudent,"Student"]].map(([v,set,role])=><label key={role}>{role}<select required value={v} onChange={e=>set(e.target.value)}><option value="">Select account</option>{rows.filter(r=>r.role===role&&r.is_active).map(r=><option key={r.id} value={r.id}>{r.name} ({r.email})</option>)}</select></label>)}<button disabled={busy}>Link accounts</button></form>
 <div className="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.email}</td><td>{r.role}</td><td>{r.is_active?"Active":"Inactive"}</td><td>{r.role!=="Institution Admin"&&<button disabled={busy} onClick={()=>{if(window.confirm(`${r.is_active?"Deactivate":"Activate"} ${r.name}?`))run(()=>api.patch(`/api/v1/admin/accounts/${r.id}/status`,{is_active:!r.is_active}))}}>{r.is_active?"Deactivate":"Activate"}</button>}</td></tr>)}</tbody></table></div></section>
}
