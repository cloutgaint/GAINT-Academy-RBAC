import React,{useEffect,useState,useRef} from "react";
import {api} from "../api";
import {session} from "../session.js";
import {currentLocation} from "../location.js";
export default function StudentSafety(){
  const [loc,setLoc]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[consent,setConsent]=useState(false),[context,setContext]=useState("SCHOOL_HOURS");
  const mounted=useRef(false);
  const [history,setHistory]=useState([]);
  useEffect(()=>{mounted.current=true;api.get("/api/v1/location/me").then(r=>{if(mounted.current)setLoc(r.data)}).catch(()=>{if(mounted.current)setError("Unable to load location status")});return()=>{mounted.current=false}},[]);
  async function share(sos=false){
    if(busy||!consent)return;
    if(sos&&!window.confirm("Send an SOS with your current location to your institution?"))return;
    const token=session.getToken();
    setBusy(true);setError("");setNotice("");
    try{
      const position=await currentLocation();
      if(!mounted.current||!token||session.getToken()!==token)return;
      if(sos)await api.post("/api/v1/sos",{latitude:position.latitude,longitude:position.longitude,message:"Student requested assistance"});
      else {const me=(await api.get("/api/v1/auth/me")).data;await api.put("/api/v1/transport/students/"+me.id+"/consent",{enabled:true});await api.post("/api/v1/location/update",{...position,source:"MOBILE",tracking_context:context,status:"ACTIVE"});}
      if(!mounted.current)return;
      setNotice(sos?"SOS recorded. This does not guarantee emergency response.":"Location shared successfully.");
      setConsent(false);
      const r=await api.get("/api/v1/location/me");if(mounted.current)setLoc(r.data);
    }catch(e){if(mounted.current)setError(typeof e?.response?.data?.detail==="string"?e.response.data.detail:e.message||"Location request failed")}
    finally{if(mounted.current)setBusy(false)}
  }
  return <><div className="page-title"><div><h1>My Safety</h1><p>Share your current location only when needed.</p></div></div>
  {error&&<div role="alert" className="error">{error}</div>}{notice&&<p role="status">{notice}</p>}
  <section className="panel"><h3>Location Sharing</h3><p><b>Last reported status:</b> {loc?.available?loc.status:"Unavailable"}</p>
  {loc?.available&&<><p>Context: {loc.tracking_context}</p><p>Recorded: {loc.recorded_at||"Unknown"}</p></>}
  <p>One-time location sharing sends your coordinates to the institution and authorized linked guardians. No background tracking is enabled.</p>
  <label>Tracking context <select disabled={busy} value={context} onChange={e=>setContext(e.target.value)}><option value="SCHOOL_HOURS">School hours</option><option value="TRANSPORT">Transport</option><option value="FIELD_TRIP">Field trip</option></select></label>
  <p><label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> I agree to share my current location for this request.</label></p>
  <button type="button" disabled={!consent||busy} onClick={()=>share(false)}>Share current location</button>{" "}
  <button type="button" disabled={!consent||busy} onClick={()=>share(true)}>Send SOS</button>
  <button onClick={async()=>{try{const me=(await api.get("/api/v1/auth/me")).data;await api.put("/api/v1/transport/students/"+me.id+"/consent",{enabled:false});setConsent(false);setNotice("Tracking consent revoked")}catch(e){setError("Unable to revoke consent")}}}>Revoke tracking consent</button><p>For immediate danger, contact local emergency services directly.</p><button onClick={async()=>{try{const me=(await api.get("/api/v1/auth/me")).data;setHistory((await api.get("/api/v1/transport/students/"+me.id+"/history")).data)}catch(e){setError("Unable to load location history")}}}>Load my location history</button>{history.map((p,i)=><p key={i}>{p.recorded_at}: {p.latitude}, {p.longitude}</p>)}</section></>
}
