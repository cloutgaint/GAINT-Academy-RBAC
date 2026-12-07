import {t} from "../i18n.js";
import React,{useState} from "react";
import {captureDocument,decodeQRImageUrl,notificationPermission,scanQR} from "../native-tools.js";
export default function NativeTools(){
 const [image,setImage]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 if(!globalThis.Capacitor?.isNativePlatform?.())return null;
 async function run(fn){setBusy(true);setMessage("");try{await fn()}catch(e){setMessage(e.message||"Operation failed")}finally{setBusy(false)}}
 return <section className="panel"><h3>{t("Device tools")}</h3><p>{t("Camera, QR scanner and notification permission diagnostics for this device.")}</p>
 <button disabled={busy} onClick={()=>run(async()=>setImage(await captureDocument()))}>{t("Capture document")}</button>{" "}
 <button disabled={busy||!image} onClick={()=>run(async()=>{const codes=await decodeQRImageUrl(image);setMessage(codes.length?codes.join(" | "):"No QR code found")})}>{t("Read QR")}</button>{" "}
 <button disabled={busy} onClick={()=>run(async()=>{const codes=await scanQR();setMessage(codes.length?codes.join(" | "):"No QR code found")})}>{t("Scan QR with camera")}</button>{" "}
 <button disabled={busy} onClick={()=>{setImage("");setMessage("")}}>{t("Clear preview")}</button>{" "}
 <button disabled={busy} onClick={()=>run(async()=>setMessage(await notificationPermission()?"Notification permission granted; delivery not configured":"Notification permission denied"))}>{t("Enable notification permission")}</button>
 {image&&<img src={image} alt="Local document preview" style={{maxWidth:"100%",maxHeight:300}}/>}{message&&<p role="status" style={{overflowWrap:"anywhere"}}>{message}</p>}</section>
}
