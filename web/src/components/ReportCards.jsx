import React,{useEffect,useState} from "react";
import {api} from "../api";
import {saveDownload} from "../downloads.js";
export default function ReportCards({gid,termId}){
 return <ReportCardContent key={`${gid}:${termId??""}`} gid={gid} termId={termId}/>;
}
function ReportCardContent({gid,termId}){
 const [cards,setCards]=useState([]),[selected,setSelected]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(true),[downloading,setDownloading]=useState(false);
 useEffect(()=>{let live=true;const controller=new AbortController();api.get("/api/v1/academic/groups/"+gid+"/report-cards",{signal:controller.signal,params:{term_id:termId}}).then(r=>{if(live){setCards(r.data);setSelected(String(r.data[0]?.student_id||""))}}).catch(()=>{if(live)setError("Unable to load report cards")}).finally(()=>{if(live)setLoading(false)});return()=>{live=false;controller.abort()}},[gid,termId]);
 const c=cards.find(x=>String(x.student_id)===selected);
 async function download(){if(!c||downloading)return;setDownloading(true);setError("");try{const response=await api.get("/api/v1/academic/groups/"+gid+"/report-cards/"+c.student_id+"/pdf",{responseType:"blob",params:{term_id:termId}});await saveDownload(response.data,"report-card-"+c.student_id+".pdf",{expectedToken:response.config?.headers?.Authorization?.replace(/^Bearer /,"")})}catch(error){setError(error.message||"Unable to download report card")}finally{setDownloading(false)}}
 function print(){
  const node=document.getElementById("academy-report-card");
  const w=window.open("","_blank");
  if(!w){setError("Allow pop-ups to print the report card");return}
  w.opener=null;
  w.document.title="Academic report card";
  const style=w.document.createElement("style");style.textContent="body{font:14px Arial;padding:32px;color:#111}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:8px;text-align:left}h2{margin-bottom:8px}tr{break-inside:avoid}";w.document.head.appendChild(style);
  w.document.body.appendChild(w.document.importNode(node,true));w.focus();w.print();
 }
 return <section className="panel"><h2>Report cards</h2>{error&&<p role="alert">{error}</p>}{loading?<p>Loading report cards…</p>:!cards.length?<p>No published exam marks available.</p>:<><label>Student<select value={selected} onChange={e=>setSelected(e.target.value)}>{cards.map(x=><option key={x.student_id} value={x.student_id}>{x.student_name}</option>)}</select></label>{c&&<><div id="academy-report-card"><h2>{c.institution}</h2><h3>Academic report card — published exams</h3><p>{c.student_name} | Student ID: {c.student_id}</p><p>{c.group} | {c.academic_year} | {c.term}</p><div className="table-scroll"><table><thead><tr><th>Subject</th><th>Exam</th><th>Date</th><th>Marks / 100</th><th>Feedback</th></tr></thead><tbody>{c.rows.map((x,i)=><tr key={i}><td>{x.subject}</td><td>{x.exam}</td><td>{x.day}</td><td>{x.marks}</td><td>{x.feedback}</td></tr>)}</tbody></table></div><p>Total: {c.total} / {c.maximum} | Percentage: {c.percentage}% | Grade: {c.grade}</p><p>Based on published exams only. Equal weighting; provisional grading scale.</p></div><button onClick={print}>Print / Save as PDF</button><button disabled={downloading} onClick={download}>{downloading?"Downloading…":"Download PDF"}</button></>}</>}</section>
}
