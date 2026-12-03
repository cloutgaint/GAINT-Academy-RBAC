import React,{useEffect,useState} from "react";
import {api} from "../api";
export default function InstitutionSettings({institution,onChange}){
 const [form,setForm]=useState({name:"",kind:"School",academic_year:"",address:""}),[campuses,setCampuses]=useState([]),[code,setCode]=useState(""),[name,setName]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{if(institution)setForm({name:institution.name,kind:institution.kind||"School",academic_year:institution.academic_year||"",address:institution.address||""})},[institution]);
 async function load(){const r=await api.get("/api/v1/campuses");setCampuses(r.data)}
 useEffect(()=>{load().catch(()=>setError("Unable to load campuses"))},[]);
 async function run(fn){setBusy(true);setError("");setNotice("");try{await fn()}catch(e){setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Request failed")}finally{setBusy(false)}}
 return <section className="panel"><h3>Institution settings</h3>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <form className="record-form" onSubmit={e=>{e.preventDefault();run(async()=>{const r=await api.put("/api/v1/institutions/current",form);onChange(r.data);setNotice("Institution saved")})}}>
 {["name","academic_year","address"].map(k=><label key={k}>{({name:"Institution name",academic_year:"Academic year",address:"Address"})[k]}<input required={k==="name"} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
 <label>Institution type<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}>{["School","College","University"].map(k=><option key={k}>{k}</option>)}</select></label><button disabled={busy}>Save institution</button></form>
 <h3>Campus master</h3>{campuses.map(c=><p key={c.campus_code}>{c.campus_code} — {c.name}</p>)}
 <form className="record-form" onSubmit={e=>{e.preventDefault();run(async()=>{await api.post("/api/v1/campuses",{campus_code:Number(code),name});setCode("");setName("");await load();setNotice("Campus created")})}}><label>Campus code<input type="number" min="1" required value={code} onChange={e=>setCode(e.target.value)}/></label><label>Campus name<input required value={name} onChange={e=>setName(e.target.value)}/></label><button disabled={busy}>Add campus</button></form></section>
}
