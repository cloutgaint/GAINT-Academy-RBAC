// Offline access is a short, read-limited continuation of a server-verified session.
// It never extends the server-issued access-token expiry or grants a new role/scope.
export const DEFAULT_OFFLINE_MINUTES = 15;
export const MAX_OFFLINE_MINUTES = 60;
export function offlineDurationMs(value = DEFAULT_OFFLINE_MINUTES) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_OFFLINE_MINUTES)
    return DEFAULT_OFFLINE_MINUTES * 60_000;
  return n * 60_000;
}
function jwtClaims(token) {
  try {
    if (typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[2]) return null;
    const part = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const value = JSON.parse(atob(part));
    if (!value || !Number.isSafeInteger(value.exp) || value.exp <= 0 ||
        !Number.isSafeInteger(Number(value.sub)) || Number(value.sub) < 1 ||
        !Number.isSafeInteger(Number(value.tenant)) || Number(value.tenant) < 1 ||
        typeof value.role !== "string" || !value.role) return null;
    return value;
  } catch { return null; }
}
function identityMatches(user, claims) {
  return user && claims && Number(user.id) === Number(claims.sub) &&
    Number(user.tenant_id) === Number(claims.tenant) &&
    String(user.campus_id ?? "") === String(claims.campus ?? "") &&
    user.role === claims.role;
}
async function fingerprint(token) {
  const bytes = new TextEncoder().encode(token);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}
export async function createOfflineGrant(user, token, {now = Date.now(), durationMs = offlineDurationMs()} = {}) {
  const claims = jwtClaims(token);
  if (!identityMatches(user, claims) || !Number.isFinite(now) ||
      !Number.isInteger(durationMs) || durationMs < 60_000 || durationMs > 3_600_000 ||
      claims.exp * 1000 <= now) throw new Error("Online verification required before offline access");
  return {
    version: 1,
    user: {id: user.id, name: user.name, email: user.email, role: user.role,
      tenant_id: user.tenant_id, campus_id: user.campus_id ?? null},
    verifiedAt: now,
    expiresAt: Math.min(now + durationMs, claims.exp * 1000),
    fingerprint: await fingerprint(token),
  };
}
export async function verifyOfflineGrant(grant, token, {now = Date.now(), durationMs = offlineDurationMs()} = {}) {
  const claims = jwtClaims(token);
  if (!grant || grant.version !== 1 || !identityMatches(grant.user, claims) ||
      !Number.isSafeInteger(grant.verifiedAt) || !Number.isSafeInteger(grant.expiresAt) ||
      !Number.isFinite(now) || !Number.isInteger(durationMs) || durationMs < 60_000 ||
      durationMs > 3_600_000 || grant.verifiedAt > now || now >= grant.expiresAt ||
      grant.expiresAt > grant.verifiedAt + durationMs || grant.expiresAt > claims.exp * 1000 ||
      typeof grant.fingerprint !== "string" || grant.fingerprint.length !== 64 ||
      (await fingerprint(token)) !== grant.fingerprint) return null;
  return {user: grant.user, expiresAt: grant.expiresAt};
}
export const OFFLINE_MODULES = Object.freeze({
  read: ["Dashboard", "Notices", "Academic groups", "Attendance history", "Previously viewed records", "Institution details", "Inbox"],
  write: ["Attendance with an existing server baseline", "Existing supported assignment submissions"],
  onlineOnly: ["Payments and refunds", "Live location and safety", "Account and role administration",
    "Approvals", "New admissions", "Institution switching", "Uncached content"],
});
export function offlineUnavailableMessage(module = "This feature") {
  return `${module} is unavailable offline. Reconnect to verify permissions and load current data.`;
}
