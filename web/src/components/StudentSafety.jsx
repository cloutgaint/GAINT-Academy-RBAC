import {t} from "../i18n.js";
import React,{useEffect,useState,useRef} from "react";
import {api} from "../api";
import {session} from "../session.js";
import {currentLocation} from "../location.js";
import {backgroundTracking} from "../background-tracking.js";
export default function StudentSafety(){
  const [loc,setLoc]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[consent,setConsent]=useState(false),[context,setContext]=useState("SCHOOL_HOURS");
  const mounted=useRef(false);
  const [history,setHistory]=useState([]);
  const [backgroundConsent,setBackgroundConsent]=useState(false),[tracking,setTracking]=useState({active:false,state:"stopped"});
  useEffect(()=>{if(!tracking.active)setBackgroundConsent(false)},[tracking.active]);
  useEffect(()=>{
    let live=true;
    const update=()=>backgroundTracking.status().then(value=>{if(live)setTracking(value)}).catch(()=>{if(live)setError("Unable to read background sharing status")});
    update();const timer=setInterval(update,3000);
    return()=>{live=false;clearInterval(timer)};
  },[]);
  async function startBackground(){
    if(busy||!backgroundConsent)return;
    const token=session.getToken();
    const valid=()=>mounted.current&&token&&session.getToken()===token;
    setBusy(true);setError("");setNotice("");
    try{
      const me=(await api.get("/api/v1/auth/me")).data;
      if(!valid())return;
      await api.put(`/api/v1/transport/students/${me.id}/consent`,{enabled:true});
      if(!valid())return;
      await api.get("/api/v1/location/tracking-policy");
      if(!valid())return;
      const result=await backgroundTracking.start({token,user:me,context,consent:backgroundConsent});
      if(!valid())return;
      setTracking({active:true,state:result.state||"authorizing"});
      setNotice("Background sharing requested. Check the device tracking controls for its status.");
    }catch(e){if(mounted.current)setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:e.message||"Unable to start background sharing")}
    finally{if(mounted.current)setBusy(false)}
  }
  async function stopBackground(){
    try{await backgroundTracking.stop();setTracking(await backgroundTracking.status());setNotice("Background sharing stopped on this device.")}
    catch{setError("Unable to stop sharing. Use the native device tracking controls.")}
  }
  async function revokeConsent(){
    if(busy)return;
    const token=session.getToken();
    setBusy(true);setError("");
    try{
      await backgroundTracking.stop();setTracking(await backgroundTracking.status());
      const me=(await api.get("/api/v1/auth/me")).data;
      if(!mounted.current||!token||session.getToken()!==token)return;
      await api.put(`/api/v1/transport/students/${me.id}/consent`,{enabled:false});
      setConsent(false);setBackgroundConsent(false);setNotice("Tracking consent revoked and device sharing stopped.");
    }catch{setError("Device sharing was stopped where available; consent revocation could not be confirmed. Retry.")}
    finally{if(mounted.current)setBusy(false)}
  }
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
      else {const me=(await api.get("/api/v1/auth/me")).data;if(!mounted.current||session.getToken()!==token)return;await api.put("/api/v1/transport/students/"+me.id+"/consent",{enabled:true});if(!mounted.current||session.getToken()!==token)return;await api.post("/api/v1/location/update",{...position,source:"MOBILE",tracking_context:context,status:"ACTIVE"});}
      if(!mounted.current)return;
      setNotice(sos?"SOS recorded. This does not guarantee emergency response.":"Location shared successfully.");
      setConsent(false);
      const r=await api.get("/api/v1/location/me");if(mounted.current)setLoc(r.data);
    }catch(e){if(mounted.current)setError(typeof e?.response?.data?.detail==="string"?e.response.data.detail:e.message||"Location request failed")}
    finally{if(mounted.current)setBusy(false)}
  }
  return <><div className="page-title"><div><h1>{t("My Safety")}</h1><p>{t("Share your current location only when needed.")}</p></div></div>
  {error&&<div role="alert" className="error">{error}</div>}{notice&&<p role="status">{notice}</p>}
  <section className="panel"><h3>{t("Location Sharing")}</h3><p><b>{t("Last reported status:")}</b> {loc?.available?loc.status:"Unavailable"}</p>
  {loc?.available&&<><p>Context: {loc.tracking_context}</p><p>Recorded: {loc.recorded_at||"Unknown"}</p></>}
  <p>One-time location sharing sends your coordinates to the institution and authorized linked guardians. Continuous sharing starts only with the separate consent below.</p>
  <label>{t("Tracking context")}<select disabled={busy||tracking.active} value={context} onChange={e=>setContext(e.target.value)}><option value="SCHOOL_HOURS">{t("School hours")}</option><option value="TRANSPORT">{t("Transport")}</option><option value="FIELD_TRIP">{t("Field trip")}</option></select></label>
  <p><label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> I agree to share my current location for this request.</label></p>
  <button type="button" disabled={!consent||busy} onClick={()=>share(false)}>{t("Share current location")}</button>{" "}
  <button type="button" disabled={!consent||busy} onClick={()=>share(true)}>{t("Send SOS")}</button>
  <button disabled={busy} onClick={revokeConsent}>{t("Revoke tracking consent")}</button><p>{t("For immediate danger, contact local emergency services directly.")}</p><button onClick={async()=>{try{const me=(await api.get("/api/v1/auth/me")).data;setHistory((await api.get("/api/v1/transport/students/"+me.id+"/history")).data)}catch(e){setError("Unable to load location history")}}}>{t("Load my location history")}</button>{history.map((p,i)=><p key={i}>{p.recorded_at}: {p.latitude}, {p.longitude}</p>)}</section>
  <section className="panel"><h2>{t("Background location sharing")}</h2>
  <p>On Android, sharing can continue while the screen is locked or another app is open, for up to one hour. An ongoing notification includes Stop sharing. Start while this app is open. Student consent and any linked guardian consent must remain active.</p>
  <p>Sharing stops on sign-out, scope or session changes, closing the app task, expiry, denied permissions or rejected authorization. Temporary network failures pause collection until live authorization succeeds. Locations are not queued offline and sharing does not restart after reboot. Device power settings can delay GPS updates.</p>
  <p role="status">Status: {tracking.state}{tracking.reason?` — ${tracking.reason}`:""}{tracking.lastSentAt>0?` — Last upload: ${new Date(tracking.lastSentAt).toLocaleString()} — Accuracy: ${Math.round(tracking.accuracy)} m`:""}</p>
  {backgroundTracking.available()?<><label><input type="checkbox" checked={backgroundConsent} disabled={busy||tracking.active} onChange={e=>setBackgroundConsent(e.target.checked)}/> I agree to continuous location sharing with my institution and authorized guardians for this session.</label><div className="actions"><button disabled={busy||tracking.active||!backgroundConsent} onClick={startBackground}>{t("Start background sharing")}</button><button onClick={stopBackground}>{t("Stop background sharing")}</button></div></>:<p>Background sharing requires a supported GAINT mobile app. You can still share a one-time location here.</p>}
  </section></>
}
