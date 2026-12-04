import React,{useEffect,useState} from "react";
import {api} from "../api";
export default function Transport({user}){
 const root="/api/v1/transport",admin=["Institution Admin","Campus Admin"].includes(user.role);
 const [vehicles,V]=useState([]),[selected,S]=useState(""),[history,H]=useState([]),[events,E]=useState([]),[error,X]=useState(""),[busy,B]=useState(false);
 async function run(fn){B(true);X("");try{await fn()}catch(e){X(e.response?.data?.detail||e.message)}finally{B(false)}}
 async function load(){V((await api.get(root+"/vehicles")).data);if(admin)E((await api.get(root+"/sos")).data)}
 useEffect(()=>{run(load)},[]);
 async function refresh(id=selected){if(id)H((await api.get(root+"/vehicles/"+id+"/history")).data)}
 function form(e,path,method="post"){e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));for(const k of ["capacity","student_id","vehicle_id","latitude","longitude","radius"])if(k in body)body[k]=Number(body[k]);run(async()=>{await api[method](root+path,body);await load();await refresh()})}
 return <section className="panel"><h2>Transport and safety</h2>{error&&<p role="alert">{String(error)}</p>}
 {admin&&<><h3>Vehicle registration</h3><form onSubmit={e=>form(e,"/vehicles")}>{["registration","driver","route","capacity"].map(k=><label key={k}>{k}<input name={k} required type={k==="capacity"?"number":"text"}/></label>)}<button disabled={busy}>Add vehicle</button></form>
 <h3>Student allocation</h3><form onSubmit={e=>form(e,"/allocation","put")}><label>Student ID<input name="student_id" type="number" required/></label><label>Vehicle<select name="vehicle_id" required>{vehicles.map(v=><option key={v.id} value={v.id}>{v.registration}</option>)}</select></label><button disabled={busy}>Allocate</button></form>
 <h3>Geofence</h3><form onSubmit={e=>form(e,"/fences")}>{["name","latitude","longitude","radius"].map(k=><label key={k}>{k}<input name={k} required type={k==="name"?"text":"number"} step="any"/></label>)}<button disabled={busy}>Create boundary</button></form></>}
 <h3>Vehicles</h3><select value={selected} onChange={e=>{S(e.target.value);H([]);run(()=>refresh(e.target.value))}}><option value="">Select vehicle</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.registration} — {v.route}</option>)}</select><button disabled={busy||!selected} onClick={()=>run(()=>refresh())}>Refresh location</button>
 {admin&&selected&&<button disabled={busy} onClick={()=>run(async()=>{const p=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:15000}));await api.post(root+"/vehicles/"+selected+"/position",{latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy});await refresh()})}>Share current device as vehicle location</button>}
 {history.map((p,i)=><article key={i}><p>{p.latitude}, {p.longitude} — {p.stale?"Stale":"Recent"}</p><small>{p.recorded_at}</small></article>)}
 {admin&&<><h3>SOS incidents</h3>{events.map(e=><article key={e.id}><p>Student {e.student_id}: {e.message} — {e.status}</p>{e.status!=="RESOLVED"&&<button disabled={busy} onClick={()=>run(async()=>{await api.put(root+"/sos/"+e.id,{status:e.status==="OPEN"?"ACKNOWLEDGED":"RESOLVED"});await load()})}>{e.status==="OPEN"?"Acknowledge":"Resolve"}</button>}</article>)}</>}
 </section>
}
