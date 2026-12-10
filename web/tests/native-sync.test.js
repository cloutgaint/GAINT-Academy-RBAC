import {test} from "node:test";
import assert from "node:assert/strict";
import {nativeAttendanceRequest, scheduleNativeAttendance, nativeSyncStatus, cancelNativeSync} from "../src/native-sync.js";
const ctx={id:"v2:3:7:2:Teacher",role:"Teacher"};
const payload={url:"/api/v1/academic/groups/4/attendance",data:{student_id:8,day:"2026-12-01",status:"Present",expected_status:null},
 headers:{"Idempotency-Key":"fixed-key-1234"}};
const id=ctx.id+":fixed-key-1234";
function fixture() {
  const calls=[];
  const plugin={enqueue:async request=>{calls.push(request)},status:async()=>({entries:[],lastSuccess:1000}),cancel:async()=>{calls.push("cancel")}};
  return {calls,platform:{isNativePlatform:()=>true,getPlatform:()=>"android",Plugins:{AcademySync:plugin}}};
}
test("native queue preserves server idempotency and precise tenant identity",()=>{
  assert.deepEqual(nativeAttendanceRequest(id,ctx,payload),{
    id,url:payload.url,idempotency:"fixed-key-1234",data:payload.data,tenant:"3",userId:"7",campus:"2",role:"Teacher"});
});
test("only approved attendance writes are eligible for background replay",async()=>{
  for(const url of ["/api/v1/finance/pay","/api/v1/academic/groups/4/items/3/submission","https://evil.test/api/v1/academic/groups/4/attendance"]){
    await assert.rejects(scheduleNativeAttendance(id,ctx,{...payload,url},fixture().platform));
  }
  await assert.rejects(scheduleNativeAttendance("v2:9:7:2:Teacher:x",ctx,payload,fixture().platform));
  await assert.rejects(scheduleNativeAttendance(id,{...ctx,role:"Student"},payload,fixture().platform));
});
test("Android bridge schedules, reports and cancels actual native work",async()=>{
  const {calls,platform}=fixture();
  assert.equal(await scheduleNativeAttendance(id,ctx,payload,platform),true);
  assert.equal(calls.length,1);
  assert.deepEqual(await nativeSyncStatus(platform),{entries:[],lastSuccess:1000});
  await cancelNativeSync(platform);assert.equal(calls[1],"cancel");
});
test("browser and iOS never use the Android background queue",async()=>{
  const web={isNativePlatform:()=>false,getPlatform:()=>"web",Plugins:{}};
  assert.equal(await scheduleNativeAttendance(id,ctx,payload,web),false);
  assert.equal(await nativeSyncStatus(web),null);
});

test("failed native entries can be retried explicitly, never silently re-posting conflicts",async()=>{
  const retried=[];
  const platform={getPlatform:()=>"android",isNativePlatform:()=>true,Plugins:{AcademySync:{
    status:async()=>({entries:[{id:"failed",status:"Failed"},{id:"blocked",status:"AuthRequired"},{id:"conflict",status:"Conflict"},{id:"synced",status:"Synced"}]}),
    retry:async ({id})=>retried.push(id)
  }}};
  const {retryNativeFailed}=await import("../src/native-sync.js");
  assert.equal(await retryNativeFailed(platform),2);
  assert.deepEqual(retried,["failed","blocked"]);
});
