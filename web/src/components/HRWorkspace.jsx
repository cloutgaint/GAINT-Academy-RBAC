import {t} from "../i18n.js";
import React,{useEffect,useState} from "react";
import {api} from "../api";
import {saveDownload} from "../downloads.js";
const root="/api/v1/hr";
const f=(key,label,type="text",options)=>({key,label,type,options});
function Form({title,fields,submit,busy}){
 const [v,setV]=useState({});
 return <form className="record-form" onSubmit={async e=>{e.preventDefault();const p={};for(const x of fields){let val=v[x.key];if(x.type==="file"){if(!val)return;const bytes=new Uint8Array(await val.arrayBuffer());let str="";for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));p[x.key]=btoa(str)}else p[x.key]=x.type==="number"?Number(val):val??""}if(await submit(p))setV({})}}><h3>{title}</h3>{fields.map(x=><label key={x.key}>{x.label}{x.options?<select required value={v[x.key]??""} onChange={e=>setV({...v,[x.key]:e.target.value})}><option value="">{t("Select")}</option>{x.options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>:<input required={!x.key.endsWith("_time")&&!x.key.startsWith("check_")} type={x.type} accept={x.type==="file"?"application/pdf":undefined} {...(x.type==="file"?{}:{value:v[x.key]??""})} onChange={e=>setV({...v,[x.key]:x.type==="file"?e.target.files[0]:e.target.value})}/>}</label>)}<button disabled={busy}>{t("Save")}</button></form>
}
const opts=xs=>xs.map(x=>({id:x,name:x}));
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
function Table({rows,actions}){const keys=Object.keys(rows[0]||{});return <div className="table-scroll"><table><thead><tr>{keys.map(k=><th key={k}>{k.replaceAll("_"," ")}</th>)}{actions&&<th>{t("Actions")}</th>}</tr></thead><tbody>{rows.map(r=><tr key={r.id}>{keys.map(k=><td key={k}>{k.endsWith("_paise")?money(r[k]):String(r[k]??"")}</td>)}{actions&&<td>{actions(r)}</td>}</tr>)}</tbody></table>{!rows.length&&<p>{t("No records")}</p>}</div>}
export default function HRWorkspace({user,title}){
 const [data,setData]=useState({}),[msg,setMsg]=useState(""),[busy,setBusy]=useState(false);
 const paths=["masters","employees","staff-accounts","attendance","leave-allowances","salaries","payroll","documents","candidates","evaluations","reports"];
 async function load(){try{const r=await Promise.all(paths.map(p=>api.get(root+"/"+p)));setData(Object.fromEntries(paths.map((p,i)=>[p,r[i].data])))}catch(e){setMsg("Unable to load HR records")}}
 useEffect(()=>{load()},[user.id,user.tenant_id]);
 async function run(path,p,method="post"){setBusy(true);try{await api[method](root+"/"+path,p);await load();setMsg("Saved successfully");return true}catch(e){setMsg(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Unable to save");return false}finally{setBusy(false)}}
 async function download(path){try{const r=await api.get(root+"/"+path,{responseType:"blob"});await saveDownload(r.data,path.replaceAll("/","-")+".pdf",{expectedToken:r.config?.headers?.Authorization?.replace(/^Bearer /,"")})}catch(error){setMsg(error.message||"Download failed")}}
 const rows=k=>Array.isArray(data[k])?data[k]:[];
 const emp=f("employee_id","Employee","number",rows("employees").map(x=>({id:x.id,name:x.code+" — "+(rows("staff-accounts").find(a=>a.id===x.user_id)?.name||x.user_id)})));
 const master=k=>f(k.toLowerCase()+"_id",k,"number",rows("masters").filter(x=>x.kind===k));
 const form=(name,path,fields)=><Form title={name} fields={fields} busy={busy} submit={p=>run(path,p)}/>;
 return <section className="panel"><h1>{title==="Staff"?"Staff and HR masters":title}</h1><p role="status">{msg}</p>
 {title==="Staff"&&<>{["Department","Designation","Shift"].map(k=><Form key={k} title={k+" master"} busy={busy} fields={[f("code","Code"),f("name","Name"),...(k==="Shift"?[f("start_time","Start time","time"),f("end_time","End time","time")]:[])]} submit={p=>run("masters",{...p,kind:k})}/>)}<Table rows={rows("masters")}/>{form("Employee master","employees",[f("user_id","Existing staff account","number",rows("staff-accounts")),f("code","Employee code"),master("Department"),master("Designation"),master("Shift"),f("joined","Joining date","date")])}<Table rows={rows("employees")} actions={r=><button disabled={busy} onClick={()=>{const {id,...p}=r;run("employees/"+id,{...p,active:!r.active},"put")}}>{r.active?"Deactivate employee":"Activate employee"}</button>}/></>}
 {title==="Attendance"&&<>{form("Mark staff attendance","attendance",[emp,f("day","Date","date"),f("status","Status","text",opts(["Present","Absent","Leave","Holiday"])),f("check_in","Check in","time"),f("check_out","Check out","time")])}<Table rows={rows("attendance")}/></>}
 {title==="Leave"&&<>{form("Annual leave allowance","leave-allowances",[emp,f("year","Year","number"),f("days","Days","number")])}<Table rows={rows("leave-allowances")}/></>}
 {title==="Payroll"&&<>{form("Salary structure","salaries",[emp,f("effective_month","Effective month","month"),f("basic_paise","Basic salary (paise)","number"),f("allowance_paise","Allowances (paise)","number"),f("deduction_paise","Deductions (paise)","number")])}<Table rows={rows("salaries")}/>{form("Generate payroll draft","payroll",[emp,f("month","Month","month")])}<Table rows={rows("payroll")} actions={r=><>{user.role==="Institution Admin"&&r.status==="Draft"&&r.created_by!==user.id&&<button disabled={busy} onClick={()=>run("payroll/"+r.id,{status:"Approved"},"put")}>{t("Approve")}</button>}{user.role==="Institution Admin"&&r.status==="Approved"&&<button disabled={busy} onClick={()=>{const reference=window.prompt("Verified bank transfer reference");if(reference?.trim())run("payroll/"+r.id,{status:"Paid",reference},"put")}}>{t("Record payment")}</button>}{r.status!=="Draft"&&<button onClick={()=>download("payroll/"+r.id+"/payslip.pdf")}>{t("Payslip")}</button>}</>}/></>}
 {title==="Documents"&&<>{form("Upload employee PDF","documents",[emp,f("name","Document name"),f("content_base64","PDF (max 5 MB)","file")])}<Table rows={rows("documents")} actions={r=><button onClick={()=>download("documents/"+r.id+"/download")}>{t("Download")}</button>}/></>}
 {title==="Recruitment"&&<>{form("Register candidate","candidates",[f("name","Candidate"),f("email","Email","email"),f("position","Position")])}<Table rows={rows("candidates")} actions={r=><>{({Applied:["Interview","Rejected"],Interview:["Offered","Rejected"],Offered:["Hired","Rejected"]}[r.status]||[]).map(s=><button key={s} disabled={busy} onClick={()=>run("candidates/"+r.id,{status:s},"put")}>{s}</button>)}</>}/></>}
 {title==="Performance"&&<>{form("Employee evaluation","evaluations",[emp,f("period","Review period"),f("score","Score / 100","number"),f("feedback","Feedback")])}<Table rows={rows("evaluations")}/></>}
 {title==="HR Reports"&&<div className="grid grid-cols-2 gap-3">{Object.entries(data.reports||{}).map(([k,v])=><div key={k} className="rounded-xl bg-slate-100 p-4"><p>{k.replaceAll("_"," ")}</p><strong>{k.endsWith("_paise")?money(v):v}</strong></div>)}</div>}
 </section>
}
