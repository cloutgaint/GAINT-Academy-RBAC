// WebView and native WorkManager share idempotency keys, not plaintext token storage.
export function nativeSyncPlugin(platform = globalThis.Capacitor) {
  if (platform?.getPlatform?.() !== "android" || !platform?.isNativePlatform?.()) return null;
  return platform?.Plugins?.AcademySync ?? null;
}
export function nativeAttendanceRequest(id, ctx, payload) {
  if (!ctx?.id || !id.startsWith(ctx.id + ":") ||
      !/^\/api\/v1\/academic\/groups\/\d+\/attendance$/.test(payload.url) ||
      !["Teacher", "Institution Admin"].includes(ctx.role)) throw new Error("Unsupported native background request");
  const parts = ctx.id.split(":");
  const key = payload.headers?.["Idempotency-Key"];
  if (!key || !/^[a-zA-Z0-9_-]{8,128}$/.test(key)) throw new Error("Invalid synchronization idempotency key");
  return {id, url: payload.url, idempotency: key, data: payload.data,
    tenant: parts[1], userId: parts[2], campus: parts[3], role: parts.slice(4).join(":")};
}
export async function scheduleNativeAttendance(id, ctx, payload, platform = globalThis.Capacitor) {
  const plugin = nativeSyncPlugin(platform);
  if (!plugin) return false;
  await plugin.enqueue(nativeAttendanceRequest(id, ctx, payload));
  return true;
}
export async function nativeSyncStatus(platform = globalThis.Capacitor) {
  const plugin = nativeSyncPlugin(platform);
  return plugin ? plugin.status() : null;
}
export async function cancelNativeSync(platform = globalThis.Capacitor) {
  const plugin = nativeSyncPlugin(platform);
  if (plugin) await plugin.cancel();
}

export async function retryNativeFailed(platform = globalThis.Capacitor) {
  const plugin = nativeSyncPlugin(platform);
  if (!plugin) return 0;
  const state = await plugin.status();
  let count = 0;
  for (const item of state.entries || []) {
    if (!["Failed", "AuthRequired"].includes(item.status)) continue;
    await plugin.retry({id: item.id});
    count++;
  }
  return count;
}
