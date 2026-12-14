import {test, beforeEach} from "node:test";
import assert from "node:assert/strict";
import {indexedDB} from "fake-indexeddb";
import * as offline from "../src/offline.js";
globalThis.indexedDB = indexedDB;
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, "navigator", {value: {onLine: true}, configurable: true});
const user = {id: 7, tenant_id: 3, campus_id: 2, role: "Teacher"};
let token;
const get = () => token;
const config = (url = "/api/v1/dashboard", method = "get") => ({url, method, headers: {Authorization: `Bearer ${token}`}});
const mutation = () => ({...config("/api/v1/academic/groups/4/attendance", "post"), data: {student_id: 7, day: "2026-12-01", status: "Present", expected_status: null}});
async function rows(store) {
  const db = await new Promise((resolve, reject) => { const r = indexedDB.open("gaint-academy-offline-v1", 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  return new Promise((resolve, reject) => {const tx = db.transaction(store), r = tx.objectStore(store).getAll(); tx.oncomplete = () => {db.close(); resolve(r.result)}; tx.onerror = () => reject(tx.error)});
}
beforeEach(async () => {
  await offline.clearOfflineScope();
  token = "secret-bearer";
  delete globalThis.Capacitor;
  // A scope-switch test can leave the original user's queue outside the active scope.
  offline.configureOffline(user, get);
  await offline.clearOfflineScope();
  offline.configureOffline(user, get);
});
test("concurrent encryption uses one nonexportable key and never stores plaintext", async () => {
  await Promise.all(Array.from({length: 8}, (_, n) => offline.cacheResponse(config(`/api/v1/notices?n=${n}`), {private: `student-${n}`})));
  for (let n = 0; n < 8; n++) assert.deepEqual((await offline.cachedResponse(config(`/api/v1/notices?n=${n}`))).data, {private: `student-${n}`});
  const keys = (await rows("keys")).filter(row => row.id.startsWith("v2:"));
  assert.equal(keys.length, 1); assert.equal(keys[0].key.extractable, false);
  assert.doesNotMatch(JSON.stringify(await rows("cache")), /student-|secret-bearer/);
});
test("tenant, user, campus and role are isolated", async () => {
  await offline.cacheResponse(config(), {private: true});
  for (const change of [{tenant_id: 4}, {id: 8}, {campus_id: 8}, {role: "Student"}]) {
    offline.configureOffline({...user, ...change}, get); assert.equal(await offline.cachedResponse(config()), null);
  }
  offline.configureOffline(user, get); assert.equal((await offline.cachedResponse(config())).data.private, true);
});
test("old credentials and unapproved endpoints cannot cache or queue", async () => {
  assert.equal(offline.canCache({...config(), headers: {Authorization: "Bearer stale"}}), false);
  assert.equal(offline.canCache(config("/api/v1/dashboardEvil")), false);
  assert.equal(offline.canQueue(config("/api/v1/finance/pay", "post")), false);
  await assert.rejects(offline.queueRequest(config("/api/v1/finance/pay", "post")));
});
test("logout invalidates pending encryption and clears stored keys", async () => {
  const write = offline.cacheResponse(config(), {private: true});
  const clear = offline.clearOfflineScope();
  await assert.rejects(write, /session changed/); await clear;
  offline.configureOffline(user, get); assert.equal(await offline.cachedResponse(config()), null);
});
test("replay is single flight and excludes bearer credentials", async () => {
  await offline.queueRequest({...mutation(), data: {...mutation().data, status: "Late"}});
  let calls = 0;
  const send = async request => { calls++; assert.equal(request.headers.Authorization, undefined); request._offlineGuard(); await new Promise(resolve => setTimeout(resolve, 5)); };
  await Promise.all([offline.syncOffline(send), offline.syncOffline(send)]);
  assert.equal(calls, 1); assert.equal((await offline.offlineStatus()).pending, 0);
});
test("queued replay cannot acquire credentials after account switch", async () => {
  await offline.queueRequest(mutation());
  await assert.rejects(offline.syncOffline(async request => { offline.configureOffline({...user, tenant_id: 9}, get); request._offlineGuard(); }), /session changed/);
});
test("authentication and permission failures stop replay and retain writes for authorized retry", async () => {
  for (const status of [401, 403]) {
    await offline.queueRequest(mutation()); await offline.queueRequest(mutation());
    let calls = 0;
    await offline.syncOffline(async () => {calls++; throw {response: {status}}});
    assert.equal(calls, 1);
    assert.equal((await offline.offlineStatus()).pending, 2);
    assert.equal((await offline.offlineStatus()).conflicts, 0);
    assert.equal((await offline.pendingAttendance(4)).filter(row => row.sync_status === "Failed").length, 1);
    // No queue entry disappears until a subsequent authorized server response succeeds.
    await offline.syncOffline(async request => {request._offlineGuard(); calls++});
    assert.equal(calls, 3);
    assert.equal((await offline.offlineStatus()).pending, 0);
  }
  await assert.rejects(offline.resolveOfflineConflicts("invalid"));
});
test("native builds fail closed if Keystore bridge is unavailable", async () => {
  globalThis.Capacitor = {isNativePlatform: () => true, Plugins: {}};
  await assert.rejects(offline.cacheResponse(config(), {private: true}), /secure storage unavailable/);
});
test("native encrypted records use Keystore bridge and no IndexedDB keys", async () => {
  const saved = new Map();
  globalThis.Capacitor = {isNativePlatform: () => true, Plugins: {AcademySession: {
    encryptOffline: async ({value, record}) => {saved.set(record, value); return {data: "native-cipher"}},
    decryptOffline: async ({record}) => ({value: saved.get(record)}),
  }}};
  await offline.cacheResponse(config(), {secret: 42});
  assert.deepEqual((await offline.cachedResponse(config())).data, {secret: 42});
  assert.equal((await rows("keys")).length, 0);
});

test("token changes in another tab disable old scope storage", async () => {
  await offline.cacheResponse(config(), {private: true});
  token = "new-account-token";
  assert.equal(await offline.cachedResponse(config()), null);
  assert.equal(offline.canQueue(mutation()), false);
});
test("authenticated refresh preserves the offline scope", async () => {
  await offline.cacheResponse(config(), {private: true});
  const expected = token; token = "refreshed-token";
  offline.refreshOfflineToken(expected, token);
  assert.deepEqual((await offline.cachedResponse(config())).data, {private: true});
});
test("modified ciphertext is rejected by AES-GCM", async () => {
  await offline.cacheResponse(config(), {private: true});
  const record = (await rows("cache")).find(row => row.id.endsWith(":/api/v1/dashboard"));
  record.cipher.data[0] ^= 1;
  const db = await new Promise(resolve => {const r = indexedDB.open("gaint-academy-offline-v1", 1); r.onsuccess = () => resolve(r.result)});
  await new Promise((resolve, reject) => {const tx = db.transaction("cache", "readwrite"); tx.objectStore("cache").put(record); tx.oncomplete = () => {db.close(); resolve()}; tx.onerror = () => reject(tx.error)});
  await assert.rejects(offline.cachedResponse(config()));
});

test("logout clears the user's other campus and role partitions", async () => {
  await offline.cacheResponse(config(), {private: true});
  offline.configureOffline({...user, campus_id: 8, role: "Teacher"}, get);
  await offline.cacheResponse(config(), {private: "other campus"});
  await offline.clearOfflineScope();
  offline.configureOffline(user, get);
  assert.equal(await offline.cachedResponse(config()), null);
  assert.equal((await rows("keys")).length, 0);
});

test("attendance keeps the original request key after an uncertain network result", async () => {
  const request = {...mutation(), headers: {...mutation().headers, "Idempotency-Key": "original-server-attempt"}};
  await offline.queueRequest(request);
  const queued = await offline.pendingAttendance(4);
  assert.equal(queued.length, 1); assert.equal(queued[0].status, "Present");
  await offline.syncOffline(async sent => assert.equal(sent.headers["Idempotency-Key"], "original-server-attempt"));
  assert.equal((await offline.pendingAttendance(4)).length, 0);
});
test("offline attendance validates real dates and requires a server baseline", async () => {
  for (const data of [{...mutation().data, day: "2026-02-30"}, {...mutation().data, day: "2099-01-01"}, {student_id: 7, day: "2026-12-01", status: "Present"}]) await assert.rejects(offline.queueRequest({...mutation(), data}), /Attendance requires/);
});
test("read-only roles cannot queue attendance", async () => {
  for (const role of ["Student", "Parent / Guardian", "Campus Admin", "Accounts", "HR", "Auditor"]) {
    offline.configureOffline({...user, role}, get);
    assert.equal(offline.canQueue(mutation()), false);
    await assert.rejects(offline.queueRequest(mutation()));
  }
});
test("pending attendance and discard are isolated to the active account scope", async () => {
  const id = await offline.queueRequest(mutation());
  assert.equal((await offline.pendingAttendance(5)).length, 0);
  offline.configureOffline({...user, tenant_id: 9}, get);
  await assert.rejects(offline.discardOfflineEntry(id));
  offline.configureOffline(user, get); await offline.discardOfflineEntry(id);
  assert.equal((await offline.pendingAttendance(4)).length, 0);
});
test("temporary server failures retain the first item and defer later writes", async () => {
  await offline.queueRequest(mutation()); await offline.queueRequest({...mutation(), data: {...mutation().data, student_id: 8}});
  let calls = 0; await offline.syncOffline(async () => {calls++; throw {response: {status: 503}}});
  assert.equal(calls, 1); assert.equal((await offline.offlineStatus()).pending, 2);
  await offline.syncOffline(async () => {}); assert.equal((await offline.offlineStatus()).pending, 0);
});
test("conflicted attendance blocks later marks for the same student and date", async () => {
  await offline.queueRequest(mutation()); await offline.queueRequest({...mutation(), data: {...mutation().data, status: "Late"}});
  let calls = 0; await offline.syncOffline(async () => {calls++; throw {response: {status: 409}}});
  assert.equal(calls, 1); assert.equal((await offline.offlineStatus()).conflicts, 1); assert.equal((await offline.offlineStatus()).pending, 1);
});
test("native network signal can synchronize despite a stale browser offline flag", async () => {
  await offline.queueRequest(mutation()); navigator.onLine = false;
  try { let calls = 0; await offline.syncOffline(async () => {calls++}, {online: true}); assert.equal(calls, 1); }
  finally { navigator.onLine = true; }
});
