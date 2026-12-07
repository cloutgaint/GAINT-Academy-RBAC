import {test, beforeEach} from "node:test";
import assert from "node:assert/strict";
import {indexedDB} from "fake-indexeddb";
import * as offline from "../src/offline.js";
globalThis.indexedDB = indexedDB;
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, "navigator", {value: {onLine: true}, configurable: true});
const user = {id: 7, tenant_id: 3, campus_id: 2, role: "Student"};
let token;
const get = () => token;
const config = (url = "/api/v1/dashboard", method = "get") => ({url, method, headers: {Authorization: `Bearer ${token}`}});
const mutation = () => config("/api/v1/academic/groups/4/attendance", "post");
async function rows(store) {
  const db = await new Promise((resolve, reject) => { const r = indexedDB.open("gaint-academy-offline-v1", 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  return new Promise((resolve, reject) => {const tx = db.transaction(store), r = tx.objectStore(store).getAll(); tx.oncomplete = () => {db.close(); resolve(r.result)}; tx.onerror = () => reject(tx.error)});
}
beforeEach(async () => {await offline.clearOfflineScope(); token = "secret-bearer"; delete globalThis.Capacitor; offline.configureOffline(user, get)});
test("concurrent encryption uses one nonexportable key and never stores plaintext", async () => {
  await Promise.all(Array.from({length: 8}, (_, n) => offline.cacheResponse(config(`/api/v1/notices?n=${n}`), {private: `student-${n}`})));
  for (let n = 0; n < 8; n++) assert.deepEqual((await offline.cachedResponse(config(`/api/v1/notices?n=${n}`))).data, {private: `student-${n}`});
  const keys = (await rows("keys")).filter(row => row.id.startsWith("v2:"));
  assert.equal(keys.length, 1); assert.equal(keys[0].key.extractable, false);
  assert.doesNotMatch(JSON.stringify(await rows("cache")), /student-|secret-bearer/);
});
test("tenant, user, campus and role are isolated", async () => {
  await offline.cacheResponse(config(), {private: true});
  for (const change of [{tenant_id: 4}, {id: 8}, {campus_id: 8}, {role: "Teacher"}]) {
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
  await offline.queueRequest({...mutation(), data: {present: true}});
  let calls = 0;
  const send = async request => { calls++; assert.equal(request.headers.Authorization, undefined); request._offlineGuard(); await new Promise(resolve => setTimeout(resolve, 5)); };
  await Promise.all([offline.syncOffline(send), offline.syncOffline(send)]);
  assert.equal(calls, 1); assert.equal((await offline.offlineStatus()).pending, 0);
});
test("queued replay cannot acquire credentials after account switch", async () => {
  await offline.queueRequest(mutation());
  await assert.rejects(offline.syncOffline(async request => { offline.configureOffline({...user, tenant_id: 9}, get); request._offlineGuard(); }), /session changed/);
});
test("permission denial stops replay and requires conflict resolution", async () => {
  await offline.queueRequest(mutation()); await offline.queueRequest(mutation());
  let calls = 0;
  await offline.syncOffline(async () => {calls++; throw {response: {status: 403}}});
  assert.equal(calls, 1); assert.equal((await offline.offlineStatus()).conflicts, 1);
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
