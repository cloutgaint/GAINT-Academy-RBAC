import {t} from "../i18n.js";
import React,{useEffect,useState} from "react";
import {biometric,biometricMessages} from "../biometric.js";
import {captureDocument,decodeQRImageUrl,notificationPermission,scanQR} from "../native-tools.js";
const prompt=()=>({title:t("Enable fingerprint unlock"),subtitle:t("Confirm your fingerprint to continue"),cancelLabel:t("Cancel")});
function FingerprintUnlock(){
 const [status,setStatus]=useState(null),[enabled,setEnabled]=useState(biometric.isEnabled),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{let live=true;biometric.availability().then(s=>{if(live)setStatus(s)});return()=>{live=false}},[]);
 async function toggle(){
  setBusy(true);setMessage("");
  try{
   if(enabled){await biometric.disable();setEnabled(false);setMessage("Fingerprint unlock disabled");}
   else{const result=await biometric.enable(prompt());setEnabled(biometric.isEnabled());setMessage(result.ok?"Fingerprint unlock enabled":result.message);setStatus(await biometric.availability());}
  }catch{setMessage("Fingerprint unlock failed")}finally{setBusy(false)}
 }
 return <div><h4>{t("Fingerprint unlock")}</h4>
  <p>{status?t(biometricMessages[status.reason]||biometricMessages.unknown):t("Checking fingerprint availability...")}</p>
  <button disabled={busy||!status||(!enabled&&!status.available)} aria-pressed={enabled} onClick={toggle}>{enabled?t("Disable fingerprint unlock"):t("Enable fingerprint unlock")}</button>
  {message&&<p role="status">{t(message)}</p>}</div>
}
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
 <FingerprintUnlock/>
 {image&&<img src={image} alt="Local document preview" style={{maxWidth:"100%",maxHeight:300}}/>}{message&&<p role="status" style={{overflowWrap:"anywhere"}}>{message}</p>}</section>
}
