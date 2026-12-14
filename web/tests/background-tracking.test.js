import {test} from "node:test";
import assert from "node:assert/strict";
import {createBackgroundTracking} from "../src/background-tracking.js";

const user={id:7,tenant_id:3,role:"Student"};
function native(plugin){return {isNativePlatform:()=>true,getPlatform:()=>"android",Plugins:{AcademyTracking:plugin}};}
test("browser and native apps without a tracking bridge cannot fall back to browser GPS",async()=>{
  for(const platform of [undefined,{isNativePlatform:()=>true,getPlatform:()=>"ios",Plugins:{}}]){
    const tracking=createBackgroundTracking(platform);
    assert.equal(tracking.available(),false);
    await assert.rejects(tracking.start({user,token:"secret",context:"TRANSPORT",consent:true}),/requires the GAINT native app/);
    assert.equal((await tracking.status()).active,false);
  }
});
test("consent, student identity and context are checked before native collection",async()=>{
  let calls=0;
  const tracking=createBackgroundTracking(native({start:()=>{calls++}}));
  for(const options of [{consent:false},{user:{...user,role:"Teacher"}},{context:"SOS"},{token:null}]){
    await assert.rejects(tracking.start({user,token:"secret",context:"TRANSPORT",consent:true,...options}));
  }
  assert.equal(calls,0);
});
test("native service receives bounded identity inputs and exposes stop/status",async()=>{
  let payload,stopped=false;
  const tracking=createBackgroundTracking(native({start:async p=>{payload=p;return {state:"authorizing"}},stop:async()=>{stopped=true},status:async()=>({active:!stopped,state:stopped?"stopped":"sharing"})}));
  assert.equal((await tracking.start({user,token:"secret",context:"FIELD_TRIP",consent:true})).state,"authorizing");
  assert.deepEqual(payload,{token:"secret",studentId:7,tenantId:3,context:"FIELD_TRIP",consent:true});
  assert.equal((await tracking.status()).active,true);
  await tracking.stop();assert.equal((await tracking.status()).active,false);
});
test("permission and native start failures are surfaced",async()=>{
  const tracking=createBackgroundTracking(native({start:async()=>{throw new Error("Location permission denied")}}));
  await assert.rejects(tracking.start({user,token:"secret",context:"TRANSPORT",consent:true}),/permission denied/);
});

test("continuous bus tracking requires explicit operator authorization and exact vehicle",async()=>{
  let payload;
  const tracking=createBackgroundTracking(native({start:async value=>{payload=value;return {state:"authorizing"}}}));
  for(const change of [{consent:false},{user},{vehicleId:0},{user:{...user,role:"Teacher"}}])await assert.rejects(tracking.startVehicle({token:"token",user:{...user,role:"Campus Admin"},vehicleId:12,consent:true,...change}));
  await tracking.startVehicle({token:"token",user:{...user,role:"Campus Admin"},vehicleId:12,consent:true});
  assert.deepEqual(payload,{token:"token",operatorId:7,tenantId:3,vehicleId:12,context:"TRANSPORT",consent:true});
});
