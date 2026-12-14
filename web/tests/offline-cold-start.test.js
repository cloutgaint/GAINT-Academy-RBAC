import {test} from "node:test";
import assert from "node:assert/strict";
import {createOfflineGrant, verifyOfflineGrant, offlineDurationMs, OFFLINE_MODULES} from "../src/offline-access.js";
const now = 1_800_000_000_000;
const user = {id: 7, tenant_id: 3, campus_id: 2, role: "Teacher", name: "Teacher", email: "teacher@example.test"};
function token(profile = {}, expiresAt = now + 20 * 60_000) {
  const claims = {...{sub: "7", tenant: 3, campus: 2, role: "Teacher", exp: Math.floor(expiresAt / 1000)}, ...profile};
  const enc = value => btoa(JSON.stringify(value)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${enc({alg: "HS256", typ: "JWT"})}.${enc(claims)}.${enc("signature")}`;
}
test("process restart and airplane mode accept only a saved server-verified identity", async () => {
  const value = token();
  const grant = await createOfflineGrant(user, value, {now});
  const restored = structuredClone(grant);
  assert.deepEqual((await verifyOfflineGrant(restored, value, {now: now + 5000})).user, grant.user);
  assert.equal(restored.expiresAt, now + 15 * 60_000);
});
test("JWT expiry always wins over configured offline duration", async () => {
  const value = token({}, now + 2 * 60_000);
  const grant = await createOfflineGrant(user, value, {now, durationMs: 60 * 60_000});
  assert.equal(grant.expiresAt, now + 2 * 60_000);
  assert.equal(await verifyOfflineGrant(grant, value, {now: now + 2 * 60_000, durationMs: 60 * 60_000}), null);
});
test("offline scope and token change fail closed on a different account, tenant or role", async () => {
  const value = token();
  const grant = await createOfflineGrant(user, value, {now});
  for (const changed of [{sub:"8"}, {tenant: 9}, {campus: 4}, {role: "Student"}]) {
    assert.equal(await verifyOfflineGrant(grant, token(changed), {now: now + 1000}), null);
  }
  assert.equal(await verifyOfflineGrant(grant, token({}, now + 19 * 60_000), {now: now + 1000}), null);
});
test("corrupt or incomplete grants are denied without throwing", async () => {
  const value = token();
  const grant = await createOfflineGrant(user, value, {now});
  for (const invalid of [null, {}, {...grant, user: null}, {...grant, fingerprint: "x"},
    {...grant, verifiedAt: now + 10_000}, {...grant, expiresAt: now + 86_400_000},
    {...grant, version: 2}]) assert.equal(await verifyOfflineGrant(invalid, value, {now: now + 2000}), null);
  assert.equal(await verifyOfflineGrant(grant, "corrupt-token", {now: now + 2000}), null);
});
test("clock rollback and expired leases deny offline access", async () => {
  const value = token(); const grant = await createOfflineGrant(user, value, {now});
  assert.equal(await verifyOfflineGrant(grant, value, {now: now - 1}), null);
  assert.equal(await verifyOfflineGrant(grant, value, {now: now + 15 * 60_000}), null);
});
test("policy duration is bounded and modules are explicitly classified", () => {
  assert.equal(offlineDurationMs(45), 45 * 60_000);
  assert.equal(offlineDurationMs(1000), 15 * 60_000);
  assert.ok(OFFLINE_MODULES.write.some(x => x.includes("Attendance")));
  assert.ok(OFFLINE_MODULES.onlineOnly.some(x => x.includes("Payments")));
});
