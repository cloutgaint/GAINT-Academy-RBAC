import {test} from "node:test";
import assert from "node:assert/strict";
import {startAutomaticSync} from "../src/automatic-sync.js";
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture(sync, extra = {}) {
  const events = new EventTarget(), document = new EventTarget(); document.hidden = false;
  let callback, canceled = false;
  const stop = startAutomaticSync({events, document, sync, interval: fn => {callback = fn; return 3}, cancel: id => {assert.equal(id, 3); canceled = true}, ...extra});
  return {events, document, stop, timer: () => callback(), canceled: () => canceled};
}
test("automatically syncs at start, reconnect, focus, visibility and periodic retry", async () => {
  let calls = 0; const f = fixture(async () => {calls++}); await tick();
  f.events.dispatchEvent(new Event("online")); await tick();
  f.events.dispatchEvent(new Event("focus")); await tick();
  f.document.dispatchEvent(new Event("visibilitychange")); await tick();
  f.timer(); await tick(); assert.equal(calls, 5); f.stop(); assert.equal(f.canceled(), true);
});
test("automatic triggers never overlap a running synchronization", async () => {
  let resolve, calls = 0; const f = fixture(() => {calls++; return new Promise(r => {resolve = r})});
  f.events.dispatchEvent(new Event("online")); f.timer(); assert.equal(calls, 1); resolve(); await tick(); f.stop();
});
test("hidden documents pause periodic retries and resume when visible", async () => {
  let calls = 0; const f = fixture(async () => {calls++}); await tick();
  f.document.hidden = true; f.timer(); await tick(); assert.equal(calls, 1);
  f.document.hidden = false; f.document.dispatchEvent(new Event("visibilitychange")); await tick(); assert.equal(calls, 2); f.stop();
});
test("stopping removes event listeners and prevents later timer work", async () => {
  let calls = 0; const f = fixture(async () => {calls++}); await tick(); f.stop();
  f.events.dispatchEvent(new Event("online")); f.document.dispatchEvent(new Event("visibilitychange")); f.timer(); await tick(); assert.equal(calls, 1);
});
test("temporary failure is reported and a later automatic retry remains possible", async () => {
  let calls = 0, errors = 0; const f = fixture(async () => {calls++; if(calls === 1) throw new Error("temporary")}, {onError: () => errors++});
  await tick(); f.timer(); await tick(); assert.equal(errors, 1); assert.equal(calls, 2); f.stop();
});
test("native reconnect can override a stale WebView offline flag and listener is removed", async () => {
  let listener, removed = false; const options = [];
  const f = fixture(async option => options.push(option), {network: {addListener: async (_, fn) => {listener = fn; return {remove: async () => {removed = true}}}}});
  await tick(); listener({connected: true}); await tick(); assert.deepEqual(options.at(-1), {online: true}); f.stop(); await tick(); assert.equal(removed, true);
});

test("synchronous native registration failure does not disable periodic retries", async () => {
  let calls=0, errors=0;
  const f=fixture(async()=>{calls++},{network:{addListener(){throw new Error("unavailable")}},onError:()=>errors++});
  await tick(); assert.equal(errors,1); f.timer(); await tick(); assert.equal(calls,2); f.stop();
});
test("stopping before native registration prevents registration", async () => {
  let registrations=0;
  const f=fixture(async()=>{}, {network:{addListener(){registrations++;return {remove(){}}}}});
  f.stop(); await tick(); assert.equal(registrations,0);
});
test("late native registration is removed and callbacks after stop are ignored", async () => {
  let finish, listener, removed=0, calls=0;
  const f=fixture(async()=>{calls++},{network:{addListener(_,fn){listener=fn;return new Promise(resolve=>{finish=resolve})}}});
  await tick(); f.stop(); listener({connected:true}); finish({remove(){removed++}}); await tick();
  assert.equal(calls,1); assert.equal(removed,1);
});
