import {t} from "../i18n.js";
import React,{useEffect,useState} from "react";
import {api} from "../api";
export default function LiveSafetyMap(){
  const [rows,setRows]=useState([]);
  const [error,setError]=useState("");
  useEffect(()=>{let live=true,controller;const refresh=async()=>{controller?.abort();const request=new AbortController();controller=request;try{const r=await api.get("/api/v1/admin/live-locations",{signal:request.signal});if(live&&!request.signal.aborted){setRows(r.data);setError("");}}catch(e){if(live&&!request.signal.aborted){setRows([]);setError(e?.response?.data?.detail||e.message);}}};refresh();const timer=setInterval(refresh,15000);return()=>{live=false;clearInterval(timer);controller?.abort();};},[]);
  return <>
    <div className="page-title"><div><h1>{t("Live Safety Map")}</h1><p>{t("Authorized campus/transport monitoring.")}</p></div></div>
    {error && <div className="error">{error}</div>}
    <section className="panel">
      <div className="map-placeholder large">{t("AUTHORIZED LIVE LOCATION MAP")}</div>
      <table><thead><tr><th>{t("Student")}</th><th>{t("Status")}</th><th>{t("Context")}</th><th>{t("Latitude")}</th><th>{t("Longitude")}</th><th>Accuracy (m)</th><th>Last recorded</th></tr></thead>
      <tbody>{rows.map(x=><tr key={x.student_id}><td>{x.name}</td><td>{x.status}</td><td>{x.tracking_context}</td><td>{x.latitude}</td><td>{x.longitude}</td><td>{Number.isFinite(x.accuracy)?Math.round(x.accuracy):"Unknown"}</td><td>{x.recorded_at||"Unknown"}</td></tr>)}</tbody></table>
    </section>
  </>
}
