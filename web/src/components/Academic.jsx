import React, { useEffect, useRef, useState } from "react";
import { t } from "../i18n.js";
import { api } from "../api";
import {pendingAttendance, discardOfflineEntry} from "../offline.js";
import {validateAttendancePayload} from "../attendance-input.js";
export default function Academic({ user, title , collegeWeb=false}) {
  const admin = user.role === "Institution Admin",
    write = admin || user.role === "Teacher",
    roster = write || user.role === "Campus Admin",
    showAttendance = title === "Attendance" || title === "Campus Attendance";
  const [groups, setGroups] = useState([]),
    [gid, setGid] = useState(""),
    [users, setUsers] = useState([]),
    [students, setStudents] = useState([]),
    [rows, setRows] = useState([]),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const [pending, setPending] = useState([]), [baselineReady, setBaselineReady] = useState(false);
  const [review,setReview] = useState(null);
  const [observed,setObserved] = useState(null);
  const selectedGroup = useRef(gid);
  selectedGroup.current = gid;
  const [form, setForm] = useState({
      name: "",
      code: "",
      academic_year: "",
      campus_id: user.campus_id,
    }),
    [uid, setUid] = useState(""),
    [student, setStudent] = useState(""),
    [day, setDay] = useState(""),
    [status, setStatus] = useState("Present");
  async function load() {
    setGroups((await api.get("/api/v1/academic/groups")).data);
    if (admin) setUsers((await api.get("/api/v1/users")).data);
  }
  async function detail(id) {
    if (!id) return;
    const attendance = (await api.get("/api/v1/academic/groups/" + id + "/attendance")).data;
    const queued = await pendingAttendance(id);
    const members = roster ? (await api.get("/api/v1/academic/groups/" + id + "/students")).data : [];
    if (selectedGroup.current !== id) return;
    setRows(attendance);
    setObserved(null);
    setBaselineReady(true);
    setPending(queued);
    if (roster) setStudents(members);
  }
  useEffect(() => {
    load().catch(() => setMsg("Unable to load academic groups"));
  }, []);
  useEffect(() => {
    setRows([]);
    setReview(null);
    setPending([]);
    setBaselineReady(false);
    setStudents([]);
    setStudent("");
    detail(gid).catch(() => setMsg("Unable to load group"));
  }, [gid]);
  useEffect(() => {
    let active = true;
    const refresh = () => { if (gid) pendingAttendance(gid).then(items => {if(active)setPending(items)}).catch(() => {}); };
    const synced = event => { if (event.detail.url === `/api/v1/academic/groups/${gid}/attendance`) detail(gid).then(() => {if(active)setMsg("Attendance synchronized with the server")}).catch(() => {if(active)setMsg("Synchronized; refresh to view server records")}); };
    window.addEventListener("gaint:offline-status", refresh);
    window.addEventListener("gaint:offline-synced", synced);
    refresh();
    return () => {active = false; window.removeEventListener("gaint:offline-status", refresh); window.removeEventListener("gaint:offline-synced", synced);};
  }, [gid]);
  useEffect(() => {
    let active=true;
    setObserved(null);
    if (!gid || !student || !day || !write || !showAttendance) return;
    api.get(`/api/v1/academic/groups/${gid}/attendance`,{params:{student_id:Number(student),day}}).then(({data})=>{
      if(active)setObserved({gid,student,day,status:data.find(row=>row.student_id===Number(student)&&row.day===day)?.status??null,revision:data.find(row=>row.student_id===Number(student)&&row.day===day)?.revision??null});
    }).catch(()=>{});
    return ()=>{active=false;};
  },[gid,student,day,write,showAttendance,rows]);
  const exactBaseline=observed?.gid===gid&&observed?.student===student&&observed?.day===day;
  const listedBaseline=rows.find(row=>row.student_id===Number(student)&&row.day===day);
  const canMark=baselineReady&&(exactBaseline||Boolean(listedBaseline));
  async function reviewConflict(item) {
    setBusy(true); setReview(null); setMsg("");
    try {
      const groupId=gid;
      const response=await api.get("/api/v1/academic/groups/"+groupId+"/attendance",{params:{student_id:item.student_id,day:item.day}});
      if(response.headers?.["x-gaint-offline"] || !navigator.onLine) throw new Error("Online server review required");
      if(selectedGroup.current!==groupId)return;
      const record=response.data.find(row=>row.student_id===item.student_id&&row.day===item.day);
      setReview({item,groupId,expected:record?.status??null,revision:record?.revision??null,requestKey:crypto.randomUUID()});
    } catch(e){setMsg(e.message||"Request failed");} finally{setBusy(false);}
  }
  async function submitReview(){
    if(!review || review.groupId!==gid || !navigator.onLine)return;
    setBusy(true);
    try{
      const {item,expected,revision,requestKey}=review;
      const current=await pendingAttendance(gid);
      if(!current.some(row=>row.id===item.id&&row.sync_status==="Conflict")) {setReview(null);throw new Error("Pending conflict no longer exists");}
      const response=await api.post("/api/v1/academic/groups/"+gid+"/attendance",validateAttendancePayload({student_id:item.student_id,day:item.day,status:item.status,expected_status:expected,expected_revision:revision}),{headers:{"Idempotency-Key":requestKey},_offlineReplay:true});
      if(response.data?.offline_queued)throw new Error("Online server confirmation required");
      await discardOfflineEntry(item.id);
      setReview(null); await detail(gid);setMsg("Saved successfully");
    }catch(e){if(e.response?.status===409||e.response?.status===403||e.response?.status===404)setReview(null);setMsg(typeof e.response?.data?.detail==="string"?e.response.data.detail:e.message||"Request failed");}finally{setBusy(false);}
  }
  async function run(fn) {
    setBusy(true);
    setMsg("");
    try {
      const response = await fn();
      if (response?.data?.offline_queued) {
        setPending(await pendingAttendance(gid));
        setMsg("Attendance saved on this device. Pending synchronization; keep the app open when connection returns.");
        return;
      }
      if (!showAttendance) await load();
      await detail(gid);
      setMsg("Saved successfully");
    } catch (e) {
      setMsg(
        typeof e.response?.data?.detail === "string"
          ? e.response.data.detail
          : e.message || "Request failed",
      );
    } finally {
      setBusy(false);
    }
  }
 const [rosterQuery,setRosterQuery]=useState(""),[rosterPage,setRosterPage]=useState(0),[rosterSize,setRosterSize]=useState(10);
 useEffect(()=>{setRosterQuery("");setRosterPage(0)},[gid]);
 useEffect(()=>{setRosterPage(0)},[rosterQuery,rosterSize]);
 const filteredRoster=collegeWeb?students.filter(s=>String(s.name||"").toLowerCase().includes(rosterQuery.trim().toLowerCase())):students;
 const rosterPages=Math.max(1,Math.ceil(filteredRoster.length/rosterSize)),rosterIndex=Math.min(rosterPage,rosterPages-1);
 const visibleRoster=collegeWeb?filteredRoster.slice(rosterIndex*rosterSize,(rosterIndex+1)*rosterSize):students;
 const [recordPage,setRecordPage]=useState(0),[recordSize,setRecordSize]=useState(10);
 useEffect(()=>{setRecordPage(0)},[gid,recordSize]);
 const recordPages=Math.max(1,Math.ceil(rows.length/recordSize)),recordIndex=Math.min(recordPage,recordPages-1);
 const pageRows=collegeWeb?rows.slice(recordIndex*recordSize,(recordIndex+1)*recordSize):rows;
  return (
    <section className={`panel academic-group-workspace${showAttendance ? " college-attendance-workspace" : ""}`}>
      <style>{` .college-web .academic-group-workspace{display:grid;gap:16px;padding:clamp(16px,2vw,24px)} .college-web .college-attendance-workspace .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));align-items:end;gap:12px;padding:16px;border:1px solid var(--c-border);border-radius:12px;background:var(--c-bg)} .college-web .college-attendance-workspace .record-form label{display:grid;gap:6px;font-weight:600} .college-web .college-attendance-workspace .record-form input,.college-web .college-attendance-workspace .record-form select{width:100%;min-height:44px;border-radius:9px} .college-web .college-attendance-workspace .record-form button{min-height:44px;border-radius:9px} .college-web .college-attendance-workspace .record-form p{grid-column:1/-1;margin:0;color:var(--c-muted)} .college-web .college-attendance-workspace .table-scroll{overflow:auto;border:1px solid var(--c-border);border-radius:12px} .college-web .college-attendance-workspace th,.college-web .college-attendance-workspace td{padding:12px;text-align:left} .college-web .college-attendance-workspace .table-scroll>p{padding:12px;margin:0;color:var(--c-muted)} .college-web .attendance-state{display:inline-block;padding:4px 10px;border-radius:20px;font-weight:600;background:var(--c-soft);color:var(--c-text)} .college-web .attendance-state[data-state=Present]{background:#dcfce7;color:#166534} .college-web .attendance-state[data-state=Absent]{background:#fee2e2;color:#991b1b} .college-web .attendance-state[data-state=Late]{background:#fef3c7;color:#92400e} .college-web .academic-group-workspace h1{font-size:26px;font-weight:700;margin:0} .college-web .academic-group-workspace .academic-group-picker{display:grid;gap:8px;max-width:440px;width:100%;font-weight:600} .college-web .academic-group-picker select{min-height:44px;width:100%;border-radius:9px} .college-web .academic-group-workspace>p[role=status]:empty{display:none} .academic-group-hint{display:none} .college-web .academic-group-hint{display:block;background:var(--c-bg);border:1px dashed var(--c-border);border-radius:12px;padding:16px;color:var(--c-muted);margin:0} .college-web .academic-group-workspace .plain-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr));gap:10px;padding:0;list-style:none} .college-web .academic-group-workspace .plain-list li{padding:12px;border:1px solid var(--c-border);border-radius:10px;background:var(--c-bg)} @media(max-width:600px){.college-web .academic-group-workspace h1{font-size:22px}} `}</style>
      <h1>{t(title)}</h1>
      <p role="status">{t(msg)}</p>
      {admin && title === "Academics" && (
        <form
          className="record-form grid! grid-cols-1! sm:grid-cols-[minmax(0,18rem)_minmax(0,10rem)]! xl:grid-cols-[minmax(0,18rem)_minmax(0,10rem)_minmax(0,12rem)_minmax(0,8rem)]! justify-start! gap-3! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>label:has(textarea)]:col-span-full! [&>button]:w-auto! [&>button]:justify-self-start!"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              api.post("/api/v1/academic/groups", {
                ...form,
                campus_id: Number(form.campus_id),
              }),
            );
          }}
        >
          {Object.keys(form).map((k) => (
            <label key={k}>
              {t(({name:"Name",code:"Code",academic_year:"Academic year",campus_id:"Campus ID"})[k] || k.replaceAll("_", " "))}
              <input
                required
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              />
            </label>
          ))}
          <button disabled={busy}>{t("Create academic group")}</button>
        </form>
      )}
      <label className="academic-group-picker">
        {t("Academic group")}
        <select value={gid} onChange={(e) => setGid(e.target.value)}>
          <option value="">{t("Select group")}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} — {g.academic_year}
            </option>
          ))}
        </select>
      </label>
      {!gid && <p className="academic-group-hint">{t("Select an academic group to view records.")}</p>}
      {gid && admin && title === "Academics" && (
        <form
          className="academic-allocation-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              api.post("/api/v1/academic/groups/" + gid + "/allocations", {
                user_id: Number(uid),
              }),
            );
          }}
        >
          <label>
            {t("Allocate teacher or student")}
            <select
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
            >
              <option value="">{t("Select account")}</option>
              {users
                .filter(
                  (u) => u.is_active && ["Teacher", "Student"].includes(u.role),
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {t(u.role)}
                  </option>
                ))}
            </select>
          </label>
          <button disabled={busy}>{t("Allocate")}</button>
        </form>
      )}
      {gid && admin && title === "Academics" && <GroupPlacement gid={gid} />}
      {gid && roster && (
        <>
          <h3>{t("Enrolled students")}</h3>{collegeWeb&&<label className="academic-group-picker">{t("Search students")}<input value={rosterQuery} onChange={e=>setRosterQuery(e.target.value)} type="search"/></label>}
          {students.length ? (
            <ul className="plain-list">
              {visibleRoster.map((s) => (
                <li key={s.id}>{s.name}</li>
              ))}
            </ul>
          ) : (
            <p>{t("No students enrolled.")}</p>
          )}{collegeWeb&&students.length>0&&<div className="academic-roster-pagination" style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center"}}><span>{filteredRoster.length?t("Showing")+" "+(rosterIndex*rosterSize+1)+"–"+Math.min((rosterIndex+1)*rosterSize,filteredRoster.length)+" / "+filteredRoster.length:t("No matching students")}</span><label>{t("Rows per page")}<select value={rosterSize} onChange={e=>setRosterSize(Number(e.target.value))}>{[10,25,50].map(n=><option key={n}>{n}</option>)}</select></label><button type="button" disabled={!rosterIndex} onClick={()=>setRosterPage(rosterIndex-1)}>{t("Previous")}</button><span aria-live="polite">{rosterIndex+1} / {rosterPages}</span><button type="button" disabled={rosterIndex+1>=rosterPages} onClick={()=>setRosterPage(rosterIndex+1)}>{t("Next")}</button></div>}
        </>
      )}
      {gid && write && title === "Attendance" && (
        <form
          className="record-form grid! grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),18rem))]! justify-start! gap-3! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>label:has(textarea)]:col-span-full! [&>button]:w-auto! [&>button]:justify-self-start!"
          onSubmit={(e) => {
            e.preventDefault();
            if(!canMark)return;
            run(() =>
              api.post("/api/v1/academic/groups/" + gid + "/attendance", validateAttendancePayload({
                student_id: Number(student),
                day,
                status,
                expected_status: exactBaseline ? observed.status : listedBaseline.status,
                expected_revision: exactBaseline ? observed.revision : listedBaseline.revision,
              }), {headers: {"Idempotency-Key": crypto.randomUUID()}}),
            );
          }}
        >
          <label>
            {t("Student")}
            <select
              required
              value={student}
              onChange={(e) => setStudent(e.target.value)}
            >
              <option value="">{t("Select student")}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Date")}
            <input
              required
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <label>
            {t("Status")}
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["Present", "Absent", "Late", "Excused"].map((s) => (
                <option key={s} value={s}>{t(s)}</option>
              ))}
            </select>
          </label>
          <button disabled={busy || !canMark || pending.some(item => item.student_id === Number(student) && item.day === day)}>{t("Save attendance")}</button>
          {!canMark && <p>{t("Open this group's attendance while connected before recording offline.")}</p>}
          {pending.some(item => item.student_id === Number(student) && item.day === day) && <p>{t("This mark is pending. Synchronize or review it before entering another change.")}</p>}
        </form>
      )}
      {gid && pending.length > 0 && <section aria-label={t("Pending attendance")}><h3>{t("Attendance awaiting synchronization")}</h3><p>{t("These marks are stored on this device and are not yet confirmed by the server. Conflicts require reviewing the latest server record. Removing a local copy does not undo a mark that may already have reached the server.")}</p><ul>{pending.map(item => <li key={item.id}>{students.find(s => s.id === item.student_id)?.name || `${t("Student")} ${item.student_id}`} · {item.day} · {t(item.status)} — {t(item.sync_status)}{item.sync_status==="Conflict"&&<button disabled={busy} onClick={()=>reviewConflict(item)}>{t("Review server record")}</button>}<button disabled={busy} onClick={async()=>{if(!window.confirm(t("Remove local copy")+"?"))return;try{await discardOfflineEntry(item.id);setReview(null);setPending(await pendingAttendance(gid));}catch(e){setMsg(e.message);}}}>{t("Remove local copy")}</button></li>)}</ul>{review&&<div role="group"><p>{t("Server status")}: {t(review.expected??"Not recorded")} · {t(review.item.status)}</p><button disabled={busy} onClick={submitReview}>{t("Submit reviewed change")}</button><button disabled={busy} onClick={async()=>{try{await discardOfflineEntry(review.item.id);setReview(null);await detail(gid);}catch(e){setMsg(e.message);}}}>{t("Keep server record")}</button></div>}</section>}
      {gid && showAttendance && (
        <div className="table-scroll min-w-0 overflow-x-auto max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
          <table>
            <caption className="sr-only">{t("Attendance records")}</caption>
            <thead>
              <tr>
                <th>{t("Student")}</th>
                <th>{t("Date")}</th>
                <th>{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((a) => (
                <tr key={a.student_id + ":" + a.day}>
                  <td>
                    {students.find((s) => s.id === a.student_id)?.name ||
                      (a.student_id === user.id
                        ? user.name
                        : t("Student") + " " + a.student_id)}
                  </td>
                  <td>{a.day}</td>
                  <td><span className="attendance-state" data-state={a.status}>{t(a.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>{collegeWeb&&rows.length>0&&<div className="academic-record-pagination" style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:10,padding:12}}><span>{recordIndex*recordSize+1}–{Math.min((recordIndex+1)*recordSize,rows.length)} / {rows.length}</span><label>{t("Rows per page")}<select value={recordSize} onChange={e=>setRecordSize(Number(e.target.value))}>{[10,25,50].map(n=><option key={n}>{n}</option>)}</select></label><button type="button" disabled={!recordIndex} onClick={()=>setRecordPage(recordIndex-1)}>{t("Previous")}</button><span aria-live="polite">{recordIndex+1} / {recordPages}</span><button type="button" disabled={recordIndex+1>=recordPages} onClick={()=>setRecordPage(recordIndex+1)}>{t("Next")}</button></div>}{!rows.length && <p>{t("No attendance recorded yet.")}</p>}
        </div>
      )}
    </section>
  );
}

function GroupPlacement({ gid }) {
  const [h, setH] = useState(null),
    [node, setNode] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const r = await api.get("/api/v1/hierarchy");
    setH(r.data);
    setNode(
      String(
        r.data.placements.find((p) => String(p.group_id) === String(gid))
          ?.node_id || "",
      ),
    );
  }
  useEffect(() => {
    load().catch(() => {});
  }, [gid]);
  if (!h || !h.levels.length) return null;
  const leaf = h.levels.at(-1),
    byId = Object.fromEntries(h.nodes.map((n) => [n.id, n]));
  const path = (n) => {
    const parts = [];
    while (n) {
      parts.unshift(n.name);
      n = byId[n.parent_id];
    }
    return parts.join(" › ");
  };
  return (
    <form
      className="record-form form-grid grid! grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),18rem))]! justify-start! gap-3! items-end! [&>label]:min-w-0! [&>label]:grid! [&>label]:gap-2! [&>label:has(textarea)]:col-span-full! [&>button]:w-auto! [&>button]:justify-self-start!"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        setMsg("");
        api
          .put("/api/v1/academic/groups/" + gid + "/placement", {
            node_id: node ? Number(node) : null,
          })
          .then(() => setMsg("Placement saved"))
          .catch((e) =>
            setMsg(
              typeof e.response?.data?.detail === "string"
                ? e.response.data.detail
                : "Request failed",
            ),
          )
          .finally(() => setBusy(false));
      }}
    >
      <label>
        {t(leaf)} {t("in hierarchy")}
        <select value={node} onChange={(e) => setNode(e.target.value)}>
          <option value="">{t("Not placed")}</option>
          {h.nodes
            .filter((n) => n.level === leaf)
            .map((n) => (
              <option key={n.id} value={n.id}>
                {path(n)}
              </option>
            ))}
        </select>
      </label>
      <div className="form-actions col-span-full! flex! flex-wrap! justify-end! gap-2!">
        <button disabled={busy}>{t("Save placement")}</button>
      </div>
      {msg && <p role="status">{t(msg)}</p>}
    </form>
  );
}
