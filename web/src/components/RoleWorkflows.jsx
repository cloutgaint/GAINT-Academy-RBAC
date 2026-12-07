import React,{useEffect,useMemo,useState} from "react";
import {api} from "../api";
import {saveDownload} from "../downloads.js";

const CONFIG={
  Events:{kind:"EVENT",label:"Event",creators:["Institution Admin","Teacher"]},
  Grievance:{kind:"GRIEVANCE",label:"Grievance",creators:["Student","Parent / Guardian"]},
  Hostel:{kind:"HOSTEL",label:"Hostel allocation",creators:["Institution Admin"],subject:true,data:true},
  "Inventory & Assets":{kind:"ASSET",label:"Asset",creators:["Institution Admin"],data:true},
  Visitors:{kind:"VISITOR",label:"Visitor",creators:["Institution Admin"],data:true},
  Health:{kind:"HEALTH",label:"Student health record",creators:["Institution Admin"],subject:true,data:true},
  "Learning / LMS":{kind:"MATERIAL",label:"Learning material",creators:["Institution Admin","Teacher"],group:true,data:true},
  "Learning Materials":{kind:"MATERIAL",label:"Learning material",creators:["Teacher"],group:true,data:true},
  "Teacher Notes":{kind:"TEACHER_NOTE",label:"Private teacher note",creators:["Teacher"],subject:true},
  Communication:{kind:"MESSAGE",label:"Message",creators:["Institution Admin","Teacher"],recipient:true},
  Messages:{kind:"MESSAGE",label:"Message",creators:["Parent / Guardian"],recipient:true},
  "Parent-Teacher Meetings":{kind:"PTM",label:"Parent-teacher meeting",creators:["Teacher","Parent / Guardian"],recipient:true},
  Notifications:{kind:"NOTIFICATION",label:"Notification",creators:["Institution Admin"],recipient:true},
  Transport:{kind:"TRANSPORT",label:"Transport route/update",creators:["Institution Admin"],data:true},
  "Online Exams":{kind:"ONLINE_EXAM",label:"Online examination",creators:["Teacher","Institution Admin"],group:true,exam:true},
};

function Profile(){
 const [form,setForm]=useState(null),[message,setMessage]=useState(""),[saving,setSaving]=useState(false);
 useEffect(()=>{api.get("/api/v1/profile/me").then(r=>setForm(r.data)).catch(()=>setMessage("Unable to load profile"))},[]);
 if(!form)return <section className="panel"><h1>My profile</h1><p>{message||"Loading…"}</p></section>;
 const keys=[["phone","Phone","tel"],["date_of_birth","Date of birth","date"],["address","Address","text"],["emergency_contact","Emergency contact","text"],["blood_group","Blood group","text"]];
 async function save(event){
  event.preventDefault();if(saving)return;setSaving(true);setMessage("");
  try{const {data}=await api.put("/api/v1/profile/me",Object.fromEntries(keys.map(([key])=>[key,form[key]||""])));setForm(data);setMessage("Profile saved")}
  catch(error){setMessage(typeof error.response?.data?.detail==="string"?error.response.data.detail:"Unable to save profile")}
  finally{setSaving(false)}
 }
 return <section className="panel"><h1>My profile</h1><p>{form.name} · {form.email}</p><form className="record-form" aria-busy={saving} onSubmit={save}>{keys.map(([k,l,t])=><label key={k}>{l}<input disabled={saving} type={t} maxLength={k==="address"?2000:180} value={form[k]||""} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<button disabled={saving}>Save profile</button></form><p role="status">{message}</p></section>;
}

function Reports(){
 const [data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{api.get("/api/v1/institution-reports/summary").then(r=>setData(r.data)).catch(e=>setError(e.response?.data?.detail||"Unable to generate report"))},[]);
 async function download(){try{const rows=[["Report","Category","Count"],...Object.entries(data||{}).flatMap(([report,values])=>Object.entries(values).map(([category,count])=>[report,category,count]))];const csv=rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(",")).join("\n");await saveDownload(new Blob([csv],{type:"text/csv"}),"institution-report.csv")}catch(error){setError(error.message||"Unable to export report")}}
 return <section className="panel"><h1>Advanced institutional reports</h1>{error&&<p role="alert">{error}</p>}{data&&<button onClick={download}>Export report CSV</button>}{data&&Object.entries(data).map(([name,values])=><div key={name}><h3>{name.replaceAll("_"," ")}</h3><div className="table-scroll"><table><thead><tr><th>Category</th><th>Count</th></tr></thead><tbody>{Object.entries(values).map(([k,v])=><tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table></div></div>)}</section>;
}

export default function RoleWorkflows({title,user}){
 if(title==="My Profile")return <Profile/>;
 if(title==="Reports")return <Reports/>;
 const cfg=CONFIG[title];
 const [rows,setRows]=useState([]),[groups,setGroups]=useState([]),[recipients,setRecipients]=useState([]),[form,setForm]=useState({title:"",details:"",status:"Active",group_id:"",assigned_to:"",subject_user_id:"",starts_at:"",ends_at:"",data:""}),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [materialFile,setMaterialFile]=useState(null);
 const [report,setReport]=useState(null),[history,setHistory]=useState([]);
 async function loadReport(row){setBusy(true);setReport(null);try{const {data}=await api.get(`/api/v1/online-exams/${row.id}/results`);setReport(data)}catch(e){setMessage(e.response?.data?.detail||"Unable to load exam report")}finally{setBusy(false)}}
 const [editingExam,setEditingExam]=useState(null);
 const [questions,setQuestions]=useState([{prompt:"",choices:["",""],correct:0}]);
 const changeQuestion=(i,fn)=>setQuestions(old=>old.map((q,n)=>n===i?fn(q):q));
 const [attempt,setAttempt]=useState(null),[answers,setAnswers]=useState({}),[now,setNow]=useState(Date.now()),[result,setResult]=useState(null);
 const deadline=attempt?.ends_at?Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(attempt.ends_at)?attempt.ends_at:attempt.ends_at+"+05:30"):null;
 const remaining=deadline===null?null:Math.max(0,Math.ceil((deadline-now)/1000));
 useEffect(()=>{if(!attempt)return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(timer)},[attempt]);
 const canCreate=cfg?.creators.includes(user.role);
 async function load(){
   const [{data}]=await Promise.all([api.get(`/api/v1/workflows/${cfg.kind}`)]);setRows(data);
   if(cfg.kind==="ONLINE_EXAM"&&user.role==="Student"){const response=await api.get("/api/v1/workflows/EXAM_ATTEMPT");setHistory(response.data);}
   if(cfg.group)api.get("/api/v1/academic/groups").then(r=>setGroups(r.data)).catch(()=>{});
   if(cfg.recipient||cfg.subject)api.get("/api/v1/workflow-recipients").then(r=>setRecipients(r.data)).catch(()=>{});
 }
 useEffect(()=>{if(cfg)load().catch(e=>setMessage(e.response?.data?.detail||"Unable to load workflow"))},[title,user.role]);
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 async function submit(e){e.preventDefault();if(busy)return;setBusy(true);setMessage("");try{
   let data={};if(cfg.exam){if(questions.some(q=>!q.prompt.trim()||q.choices.some(c=>!c.trim())||new Set(q.choices.map(c=>c.trim())).size!==q.choices.length))throw new Error("Enter a question and distinct nonempty choices");data={questions:questions.map(q=>({prompt:q.prompt.trim(),choices:q.choices.map(c=>c.trim()),correct_answer:q.choices[q.correct].trim()}))};}else if(form.data.trim())data=JSON.parse(form.data);
   const payload={title:form.title,details:form.details,status:cfg.exam?"Draft":form.status,group_id:form.group_id?Number(form.group_id):null,assigned_to:form.assigned_to?Number(form.assigned_to):null,subject_user_id:form.subject_user_id?Number(form.subject_user_id):null,starts_at:form.starts_at,ends_at:form.ends_at,data};
   const created=editingExam?await api.put(`/api/v1/workflows/ONLINE_EXAM/${editingExam}`,payload):await api.post(`/api/v1/workflows/${cfg.kind}`,payload);
   if(cfg.kind==="MATERIAL"&&materialFile){const upload=new FormData();upload.append("upload",materialFile);await api.post(`/api/v1/workflows/MATERIAL/${created.data.id}/attachment`,upload)}
   setEditingExam(null);setMaterialFile(null);setQuestions([{prompt:"",choices:["",""],correct:0}]);
   setForm({title:"",details:"",status:"Active",group_id:"",assigned_to:"",subject_user_id:"",starts_at:"",ends_at:"",data:""});setMessage(`${cfg.label} saved`);await load();
 }catch(x){setMessage(x instanceof SyntaxError?"Additional data must be valid JSON":x.response?.data?.detail||x.message||"Request failed")}finally{setBusy(false)}}
 async function transition(row,status){setBusy(true);setMessage("");try{await api.put(`/api/v1/workflows/${cfg.kind}/${row.id}`,{status});await load()}catch(x){setMessage(x.response?.data?.detail||"Update failed")}finally{setBusy(false)}}
 async function remove(row){if(!confirm(`Delete ${row.title}?`))return;try{await api.delete(`/api/v1/workflows/${cfg.kind}/${row.id}`);await load()}catch(x){setMessage(x.response?.data?.detail||"Delete failed")}}
 async function submitExam(e){e.preventDefault();if(busy||!attempt)return;if(deadline!==null&&Date.now()>=deadline){setMessage("Examination time has expired");return;}const questions=attempt.data?.questions||[];if(!questions.length||questions.some((_,i)=>answers[i]===undefined)){setMessage("Answer every question before submitting");return;}setBusy(true);try{const response=await api.post("/api/v1/workflows/EXAM_ATTEMPT",{title:attempt.title,data:{exam_id:attempt.id,answers:questions.map((_,i)=>answers[i])}});setResult(response.data);setHistory(old=>[response.data,...old.filter(x=>x.id!==response.data.id)]);setAttempt(null);setAnswers({});setMessage("Online exam submitted")}catch(x){setMessage(x.response?.data?.detail||"Unable to submit online exam")}finally{setBusy(false)}}
 async function downloadAttachment(row,a){try{const response=await api.get(`/api/v1/workflows/MATERIAL/${row.id}/attachment/${a.id}`,{responseType:"blob"});await saveDownload(response.data,a.filename,{expectedToken:response.config?.headers?.Authorization?.replace(/^Bearer /,"")})}catch(x){setMessage(x.response?.data?.detail||x.message||"Download failed")}}
 if(!cfg)return null;
 return <section className="panel"><h1>{title}</h1><p>Dedicated, tenant-scoped {cfg.label.toLowerCase()} workflow.</p>{message&&<p role="status">{typeof message==="string"?message:JSON.stringify(message)}</p>}
 {title==="Notifications"&&user.role!=="Institution Admin"&&<button onClick={async()=>{const token=prompt("Enter the device push token supplied by the mobile app");if(!token)return;try{await api.post("/api/v1/push-subscriptions",{platform:"web",device_token:token});setMessage("Notification device registered")}catch(x){setMessage(x.response?.data?.detail||"Registration failed")}}}>Register notification device</button>}
 {report&&<section><h2>{report.title} — Performance report</h2><p>Submissions: {report.attempt_count} · Average: {report.average_percentage===null?"Not available":report.average_percentage+"%"}</p><div className="table-scroll"><table><thead><tr><th>Student</th><th>Score</th><th>Submitted</th></tr></thead><tbody>{report.rows.map(row=><tr key={row.id}><td>{row.student_name||row.student_id}</td><td>{row.score} / {row.total}</td><td>{row.submitted_at}</td></tr>)}</tbody></table></div><button type="button" onClick={()=>setReport(null)}>Close report</button></section>}
 {cfg.kind==="ONLINE_EXAM"&&user.role==="Student"&&<section><h2>Previous results</h2>{history.length?history.map(row=><p key={row.id}>{row.title}: {row.data?.score} / {row.data?.total}</p>):<p>No submitted examinations.</p>}</section>}
 {result&&<section><h2>Examination result</h2><p>{result.title}: {result.data?.score} / {result.data?.total}</p></section>}
 {attempt&&<form className="record-form" onSubmit={submitExam}><h2>{attempt.title}</h2>{remaining!==null&&<p role="timer">Time remaining: {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")}</p>}{(attempt.data?.questions||[]).map((q,i)=><fieldset key={i} disabled={busy||remaining===0}><legend>{i+1}. {q.prompt}</legend>{q.choices.map((choice,j)=><label key={j}><input type="radio" name={`exam-${i}`} required checked={answers[i]===choice} onChange={()=>setAnswers(old=>({...old,[i]:choice}))}/>{String(choice)}</label>)}</fieldset>)}<button disabled={busy||remaining===0||!(attempt.data?.questions?.length)}>Submit exam</button><button type="button" disabled={busy} onClick={()=>{setAttempt(null);setAnswers({})}}>Cancel</button></form>}
 {canCreate&&<form className="record-form" onSubmit={submit}><label>Title<input required maxLength="180" value={form.title} onChange={e=>set("title",e.target.value)}/></label><label>Details<textarea maxLength="20000" value={form.details} onChange={e=>set("details",e.target.value)}/></label>{cfg.group&&<label>Academic group<select required value={form.group_id} onChange={e=>set("group_id",e.target.value)}><option value="">Select group</option>{groups.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}{cfg.recipient&&<label>Recipient<select required value={form.assigned_to} onChange={e=>set("assigned_to",e.target.value)}><option value="">Select recipient</option>{recipients.map(x=><option key={x.id} value={x.id}>{x.name} · {x.role}</option>)}</select></label>}{cfg.subject&&<label>Student / subject account<select required value={form.subject_user_id} onChange={e=>set("subject_user_id",e.target.value)}><option value="">Select account</option>{recipients.filter(x=>x.role==="Student").map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}<label>Starts<input type="datetime-local" value={form.starts_at} onChange={e=>set("starts_at",e.target.value)}/></label><label>Ends<input type="datetime-local" value={form.ends_at} onChange={e=>set("ends_at",e.target.value)}/></label>{cfg.exam&&<section><h3>Exam questions</h3>{questions.map((q,i)=><fieldset key={i} disabled={busy}><legend>Question {i+1}</legend><label>Question<input required value={q.prompt} onChange={e=>changeQuestion(i,q=>({...q,prompt:e.target.value}))}/></label>{q.choices.map((c,j)=><div key={j}><label>Option {j+1}<input required value={c} onChange={e=>changeQuestion(i,q=>({...q,choices:q.choices.map((v,n)=>n===j?e.target.value:v)}))}/></label><label><input type="radio" name={`correct-${i}`} checked={q.correct===j} onChange={()=>changeQuestion(i,q=>({...q,correct:j}))}/>Correct answer</label></div>)}<button type="button" onClick={()=>changeQuestion(i,q=>({...q,choices:[...q.choices,""]}))}>Add option</button><button type="button" disabled={q.choices.length<=2} onClick={()=>changeQuestion(i,q=>({...q,choices:q.choices.slice(0,-1),correct:Math.min(q.correct,q.choices.length-2)}))}>Remove last option</button><button type="button" disabled={questions.length===1} onClick={()=>setQuestions(old=>old.filter((_,n)=>n!==i))}>Remove question</button></fieldset>)}<button type="button" disabled={busy} onClick={()=>setQuestions(old=>[...old,{prompt:"",choices:["",""],correct:0}])}>Add question</button></section>}{cfg.data&&<label>Structured details JSON<textarea value={form.data} onChange={e=>set("data",e.target.value)}/></label>}{cfg.kind==="MATERIAL"&&<label>Material file (PDF, MP4, MP3, PNG, JPEG or text; max 10 MB)<input type="file" accept=".pdf,.mp4,.mp3,.png,.jpg,.jpeg,.txt" onChange={e=>setMaterialFile(e.target.files?.[0]||null)}/></label>}<button disabled={busy}>{editingExam?"Save examination":`Create ${cfg.label}`}</button>{editingExam&&<button type="button" disabled={busy} onClick={()=>{setEditingExam(null);setQuestions([{prompt:"",choices:["",""],correct:0}]);setForm({title:"",details:"",status:"Active",group_id:"",assigned_to:"",subject_user_id:"",starts_at:"",ends_at:"",data:""})}}>Cancel editing</button>}</form>}
 <div className="table-scroll"><table><thead><tr><th>Title</th><th>Details</th><th>Status</th><th>Schedule</th><th>Actions</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{row.title}</td><td>{row.details}{row.data?.score!==undefined&&<div>Score: {row.data.score}/{row.data.total}</div>}{row.data?.attachments?.map(a=><div key={a.id}><button type="button" onClick={()=>downloadAttachment(row,a)}>{a.filename}</button></div>)}</td><td>{row.status}</td><td>{row.starts_at}{row.ends_at&&` – ${row.ends_at}`}</td><td>{cfg.kind==="ONLINE_EXAM"&&row.status==="Draft"&&(user.role==="Institution Admin"||(user.role==="Teacher"&&row.created_by===user.id))&&<button disabled={busy} onClick={()=>{setEditingExam(row.id);setForm({title:row.title,details:row.details,status:"Draft",group_id:String(row.group_id||""),assigned_to:"",subject_user_id:"",starts_at:row.starts_at||"",ends_at:row.ends_at||"",data:""});setQuestions(row.data.questions.map(q=>({prompt:q.prompt,choices:q.choices,correct:q.choices.indexOf(q.correct_answer)})))}}>Edit draft</button>}{cfg.kind==="ONLINE_EXAM"&&(user.role==="Institution Admin"||(user.role==="Teacher"&&row.created_by===user.id))&&<button disabled={busy} onClick={()=>loadReport(row)}>Performance report</button>}{(user.role==="Institution Admin"||(cfg.kind==="ONLINE_EXAM"&&user.role==="Teacher"&&row.created_by===user.id))&&["Pending","Proposed","Active","Draft"].includes(row.status)&&<><button disabled={busy} onClick={()=>transition(row,cfg.kind==="GRIEVANCE"?"Resolved":cfg.kind==="ONLINE_EXAM"?"Published":"Approved")}>{cfg.kind==="GRIEVANCE"?"Resolve":cfg.kind==="ONLINE_EXAM"?"Publish":"Approve"}</button> </>}{user.role==="Student"&&cfg.kind==="ONLINE_EXAM"&&row.status==="Published"&&!history.some(x=>x.data?.exam_id===row.id)&&<button disabled={busy} onClick={()=>{setAttempt(row);setAnswers({});setMessage("")}}>Take exam</button>}{(row.created_by===user.id||user.role==="Institution Admin")&&["Draft","Pending","Proposed"].includes(row.status)&&<button onClick={()=>remove(row)}>Delete</button>}</td></tr>)}</tbody></table>{!rows.length&&<p>No {cfg.label.toLowerCase()} records yet.</p>}</div>
 </section>;
}
