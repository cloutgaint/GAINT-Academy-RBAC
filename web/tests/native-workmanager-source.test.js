import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const worker=readFileSync(new URL("../../native-poc/android/AcademySyncWorker.java",import.meta.url),"utf8");
const bridge=readFileSync(new URL("../../native-poc/android/AcademySyncPlugin.java",import.meta.url),"utf8");
const store=readFileSync(new URL("../../native-poc/android/AcademySyncStore.java",import.meta.url),"utf8");
const session=readFileSync(new URL("../../native-poc/android/AcademySessionPlugin.java",import.meta.url),"utf8");
const script=readFileSync(new URL("../../scripts/phase03-05-native.sh",import.meta.url),"utf8");
test("generated Android build copies WorkManager and registered native bridge",()=>{
  assert.match(script,/work-runtime:2\.10\.5/);
  assert.match(bridge,/@CapacitorPlugin\(name="AcademySync"\)/);
});
test("persistent WorkManager jobs are network constrained, periodic and exponential retry",()=>{
  for(const pattern of [/NetworkType\.CONNECTED/,/enqueueUniqueWork/,/enqueueUniquePeriodicWork/,/BackoffPolicy\.EXPONENTIAL/,/Result\.retry\(\)/])
    assert.match(worker,pattern);
});
test("native background journal is encrypted and scoped and logout erases the work",()=>{
  assert.match(store,/AcademySessionPlugin\.sealForWorker/);
  assert.match(store,/AcademySessionPlugin\.openForWorker/);
  assert.match(bridge,/Scope mismatch/);
  assert.match(session,/AcademySyncWorker\.cancel\(getContext\(\)\)/);
  assert.match(session,/AcademySyncStore\.wipe\(getContext\(\)\)/);
});
test("background worker verifies online identity before replay and securely refreshes tokens",()=>{
  for(const pattern of [/\/api\/v1\/auth\/me/,/\/api\/v1\/auth\/refresh/,/rotateForWorker/,/Idempotency-Key/,/AuthRequired/,/Conflict/])
    assert.match(worker,pattern);
});
test("biometric key migration preserves push and offline authorization data",()=>{
  assert.match(session,/String plainPush=push==null\?null:decrypt\(push,!enabled\)/);
  assert.match(session,/String plainGrant=grant==null\?null:decrypt\(grant,!enabled\)/);
  assert.match(session,/putString\("push_ciphertext",nextPush\)/);
  assert.match(session,/putString\("offline_grant_ciphertext",nextGrant\)/);
  assert.match(session,/remove\("push_ciphertext"\)/);
});
test("native status, retry and acknowledge are restricted to current token scope",()=>{
 assert.match(bridge,/private String activeScope/);
 assert.match(bridge,/if\(inScope\(row\.optString/);
 assert.match(bridge,/!inScope\(id\)/);
});
