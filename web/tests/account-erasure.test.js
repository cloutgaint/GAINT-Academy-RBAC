import {test} from "node:test";
import assert from "node:assert/strict";
import {erasureEligible, erasurePayload, ERASURE_CONFIRMATION} from "../src/account-erasure.js";

test("only completed, not yet erased reviews are eligible", () => {
  assert.equal(erasureEligible({review_decision: "review_complete", status: "review_recorded"}), true);
  assert.equal(erasureEligible({review_decision: "retain_pending", status: "review_recorded"}), false);
  assert.equal(erasureEligible({review_decision: null, status: "pending_retention_review"}), false);
  assert.equal(erasureEligible({review_decision: "review_complete", status: "erasure_anonymized"}), false);
  assert.equal(erasureEligible({review_decision: "review_complete", status: "erasure_completed"}), false);
  assert.equal(erasureEligible(undefined), false);
});

test("erasure payload is validated and normalized", () => {
  assert.deepEqual(erasurePayload({retention_days: " 30 ", policy_reference: "  POL-1 ", confirmation: ERASURE_CONFIRMATION}),
    {confirmation: ERASURE_CONFIRMATION, policy_reference: "POL-1", retention_days: 30});
  assert.equal(erasurePayload({retention_days: "0", policy_reference: "POL", confirmation: ERASURE_CONFIRMATION}).retention_days, 0);
  for (const days of ["", "-1", "1.5", "3651", "1e3", "abc"])
    assert.throws(() => erasurePayload({retention_days: days, policy_reference: "POL", confirmation: ERASURE_CONFIRMATION}), /Retention period/);
  assert.throws(() => erasurePayload({retention_days: "1", policy_reference: " a ", confirmation: ERASURE_CONFIRMATION}), /Policy reference/);
  assert.throws(() => erasurePayload({retention_days: "1", policy_reference: "POL", confirmation: "erase account data"}), /confirm/);
});

test("retention review and erasure text has Telugu and Hindi translations", async () => {
  const {accountRetentionTranslations, accountRetentionStatusLabels} = await import("../src/i18n.js");
  const keys = new Set(accountRetentionTranslations.map(([en]) => en));
  for (const message of ["Retention period must be 0 to 3650 days", "Policy reference must be 3 to 180 characters", "Type ERASE ACCOUNT DATA to confirm"]) assert.ok(keys.has(message), message);
  for (const [, te, hi] of accountRetentionTranslations) { assert.match(te, /[ఀ-౿]/); assert.match(hi, /[ऀ-ॿ]/); }
  assert.deepEqual(accountRetentionStatusLabels.map(([key]) => key), ["pending_retention_review", "review_recorded", "erasure_anonymized", "erasure_completed"]);
});
