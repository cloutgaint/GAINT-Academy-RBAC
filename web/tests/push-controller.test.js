import {test} from "node:test";
import assert from "node:assert/strict";
import {createPushController} from "../src/push-controller.js";
const user = {id: 7, tenant_id: 3, campus_id: 2, role: "Student"};
function fixture(options = {}) {
  const listeners = {}, posts = [], opened = []; let saved, count = 0;
  const plugin = {
    addListener: async (name, fn) => {listeners[name] = fn; return {remove: async () => delete listeners[name]}},
    requestPermissions: async () => ({receive: options.denied ? "denied" : "granted"}),
    register: async () => {count++; if (!options.silent) listeners.registration({value: "token-12345678901234567890"})},
    unregister: async () => {},
  };
  const push = createPushController({plugin: () => plugin, getToken: () => "bearer", navigate: () => opened.push(true),
    post: async (path, data, guard) => {guard?.(); posts.push({path, data})}, timeoutMs: 15,
    storage: {read: async () => saved, save: async value => {saved = value}, clear: async () => {saved = undefined}},
  });
  return {push, listeners, posts, opened, count: () => count};
}
test("push requires an authenticated identity", async () => {await assert.rejects(fixture().push.start(), /Sign in/)});
test("concurrent registration is single flight and stop revokes the token", async () => {
  const f = fixture(); f.push.configure(user); await Promise.all([f.push.start(), f.push.start()]);
  assert.equal(f.count(), 1); await f.push.stop(); assert.match(f.posts.at(-1).path, /revoke$/);
});
test("denied permissions never register device", async () => {
  const f = fixture({denied: true}); f.push.configure(user); await assert.rejects(f.push.start(), /permission denied/); assert.equal(f.count(), 0);
});
test("registration timeout rejects and ignores late token", async () => {
  const f = fixture({silent: true}); f.push.configure(user); await assert.rejects(f.push.start(), /timed out/);
  f.listeners.registration({value: "token-12345678901234567890"}); await new Promise(resolve => setTimeout(resolve, 1)); assert.equal(f.posts.length, 0);
});
test("cold start action waits for matching sign in", async () => {
  const f = fixture(); await f.push.initialize();
  f.listeners.pushNotificationActionPerformed({notification: {data: {target: "inbox", tenant_id: "3", user_id: "7"}}});
  assert.equal(f.opened.length, 0); f.push.configure(user); assert.equal(f.opened.length, 1);
});
test("foreign identities and arbitrary URL payloads cannot navigate", async () => {
  const f = fixture(); f.push.configure(user); await f.push.initialize();
  for (const data of [{target: "https://evil.test", tenant_id: "3", user_id: "7"}, {target: "inbox", tenant_id: "8", user_id: "7"}, {target: "inbox", tenant_id: "3", user_id: "8"}]) f.listeners.pushNotificationActionPerformed({notification: {data}});
  assert.equal(f.opened.length, 0);
});
test("logout discards a pending cold start action", async () => {
  const f = fixture(); await f.push.initialize(); f.listeners.pushNotificationActionPerformed({notification: {data: {target: "inbox", tenant_id: "3", user_id: "7"}}});
  await f.push.stop(); f.push.configure(user); assert.equal(f.opened.length, 0);
});
test("token rotation registers replacement and revokes retired token", async () => {
  const f = fixture(); f.push.configure(user); await f.push.start();
  f.listeners.registration({value: "replacement-12345678901234567890"}); await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(f.posts.length, 3); assert.match(f.posts.at(-1).path, /revoke$/);
});

test("changing account cancels pending registration before late provider callback", async () => {
  const f = fixture({silent: true}); f.push.configure(user);
  const operation = f.push.start();
  const rejected = assert.rejects(operation, /session changed/);
  await new Promise(resolve => setImmediate(resolve));
  f.push.configure({...user, tenant_id: 9});
  await rejected;
  f.listeners.registration({value: "late-token-12345678901234567890"});
  await new Promise(resolve => setImmediate(resolve)); assert.equal(f.posts.length, 0);
});
test("Firebase registration errors are surfaced", async () => {
  const f = fixture({silent: true}); f.push.configure(user);
  const operation = f.push.start(); const rejected = assert.rejects(operation, /Firebase registration failed/);
  await new Promise(resolve => setImmediate(resolve)); f.listeners.registrationError({error: "provider failed"}); await rejected;
});
test("persisted native token can be revoked after process restart", async () => {
  const posted = []; let cleared = false, unregistered = false;
  const push = createPushController({plugin: () => ({unregister: async () => {unregistered = true}}), getToken: () => "bearer", navigate: () => {},
    post: async (path, data) => posted.push({path, data}), storage: {read: async () => ({token: "previous-process-token"}), clear: async () => {cleared = true}},
  });
  await push.stop(); assert.match(posted[0].path, /revoke$/); assert.equal(posted[0].data.token, "previous-process-token"); assert.equal(cleared && unregistered, true);
});
