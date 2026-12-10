// Administrator erasure of a reviewed account deletion request.
export const ERASURE_CONFIRMATION = "ERASE ACCOUNT DATA";
export const MAX_RETENTION_DAYS = 3650;

export function erasureEligible(row) {
  return row?.review_decision === "review_complete" && !String(row?.status || "").startsWith("erasure_");
}

export function erasurePayload(values) {
  const raw = String(values?.retention_days ?? "").trim();
  const days = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(days) || days > MAX_RETENTION_DAYS) throw new Error("Retention period must be 0 to 3650 days");
  const policy = String(values?.policy_reference ?? "").trim();
  if (policy.length < 3 || policy.length > 180) throw new Error("Policy reference must be 3 to 180 characters");
  if (values?.confirmation !== ERASURE_CONFIRMATION) throw new Error("Type ERASE ACCOUNT DATA to confirm");
  return {confirmation: ERASURE_CONFIRMATION, policy_reference: policy, retention_days: days};
}
