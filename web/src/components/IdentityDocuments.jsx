import React,{useEffect,useState} from "react";
import {api} from "../api";
export default function IdentityDocuments({user}){
 const root="/api/v1/identity-documents", [docs,D]=useState([]),[token,T]=useState(""),[scan,S]=useState(""),[result,R]=useState(""),[error,E]=useState(""),[busy,B]=useState(false);
 const admin=user.role==="Institution Admin",verify=["Institution Admin","Campus Admin","Teacher","HR"].includes(user.role);
 async function run(fn){B(true);E("");try{await fn()}catch(e){E(String(e.response?.data?.detail||e.message))}finally{B(false)}}
 async function load(){D((await api.get(root+"/documents")).data)}
 useEffect(()=>{run(load)},[]);
 useEffect(()=>{if(!token)return;const timer=setTimeout(()=>T(""),120000);return()=>clearTimeout(timer)},[token]);
 return <section className="panel"><h2>Identity &amp; Documents</h2>{error&&<p role="alert">{error}</p>}
 <button disabled={busy} onClick={()=>run(async()=>T((await api.post(root+"/credential")).data.token))}>Generate temporary identity code</button>{token&&<p className="break-all">{token} — expires in two minutes</p>}
 {verify&&<form onSubmit={e=>{e.preventDefault();run(async()=>{const r=(await api.post(root+"/verify",{token:scan})).data;R(r.name+" — "+r.role)})}}><label>Identity code<input value={scan} onChange={e=>S(e.target.value)} required/></label><button disabled={busy}>Verify identity</button><p>{result}</p></form>}
 {user.role!=="Auditor"&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{await api.post(root+"/documents",f);await load()})}}><label>PDF document<input type="file" name="upload" accept="application/pdf" required/></label><button disabled={busy}>Upload document</button></form>}
 {docs.map(d=><article key={d.id}><p>Document {d.id} — {d.status}</p><button disabled={busy} onClick={()=>run(async()=>{const r=await api.get(root+"/documents/"+d.id+"/download",{responseType:"blob"});const url=URL.createObjectURL(r.data);const a=document.createElement("a");a.href=url;a.download="document-"+d.id+".pdf";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})}>Download</button>{admin&&d.owner_id!==user.id&&d.status==="Pending"&&["Approved","Rejected"].map(status=><button key={status} disabled={busy} onClick={()=>run(async()=>{await api.put(root+"/documents/"+d.id+"/review",{status});await load()})}>{status}</button>)}{d.owner_id===user.id&&d.status!=="Approved"&&user.role!=="Auditor"&&<button disabled={busy} onClick={()=>run(async()=>{await api.delete(root+"/documents/"+d.id);await load()})}>Delete</button>}</article>)}</section>
}
