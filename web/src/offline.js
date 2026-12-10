import {scheduleNativeAttendance, nativeSyncStatus, nativeSyncPlugin} from "./native-sync.js";
import {validateAttendancePayload} from "./attendance-input.js";
const DB_NAME = "gaint-academy-offline-v1";
let context = null;
const CACHEABLE = /^\/api\/v1\/(?:dashboard|navigation|notices|institutions|academic\/groups|records|communication\/inbox)(?:\/|\?|$)/;
const QUEUEABLE = /^\/api\/v1\/academic\/groups\/\d+\/(?:attendance|items\/\d+\/submission)$/;
const encoder = new TextEncoder();
function nativeCipher() {
  const nativeBuild = import.meta.env?.VITE_NATIVE_APP === "true" || import.meta.env?.VITE_NATIVE_POC === "true";
  if (!nativeBuild && !globalThis.Capacitor?.isNativePlatform?.()) return null;
  const plugin = globalThis.Capacitor?.Plugins?.AcademySession;
  if (!plugin?.encryptOffline || !plugin?.decryptOffline) throw new Error("Native offline secure storage unavailable");
  return plugin;
}
const live = ctx => ctx && context === ctx && Boolean(ctx.token) && ctx.token === ctx.getToken();
function requireLive(ctx) { if (!live(ctx)) throw new Error("Offline session changed"); }
function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      for (const name of ["cache", "queue", "keys"]) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, {keyPath: "id"});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function transact(store, mode, action, ctx) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      if (ctx) requireLive(ctx);
      tx = db.transaction(store, mode);
      const request = action(tx.objectStore(store));
      tx.oncomplete = () => { db.close(); resolve(request?.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || new Error("Offline transaction aborted")); };
    } catch (error) { db.close(); reject(error); }
  });
}
async function key(ctx) {
  requireLive(ctx);
  if (!ctx.key) ctx.key = (async () => {
    const existing = await transact("keys", "readonly", s => s.get(ctx.id), ctx);
    if (existing) return existing.key;
    const generated = await crypto.subtle.generateKey({name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]);
    // A readwrite transaction also serializes key creation across app tabs.
    const db = await openDb();
    return new Promise((resolve, reject) => {
      try {
        requireLive(ctx);
        const tx = db.transaction("keys", "readwrite"), store = tx.objectStore("keys"), request = store.get(ctx.id);
        let result;
        request.onsuccess = () => { result = request.result?.key || generated; if (!request.result) store.put({id: ctx.id, key: result}); };
        tx.oncomplete = () => { db.close(); resolve(result); };
        tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || new Error("Offline key transaction aborted")); };
      } catch (error) { db.close(); reject(error); }
    });
  })().catch(error => { ctx.key = null; throw error; });
  return ctx.key;
}
async function encrypt(ctx, value, id) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = encoder.encode(JSON.stringify(value));
  if (bytes.length > 2 * 1024 * 1024) throw new Error("Offline item exceeds storage limit");
  const native = nativeCipher();
  if (native) {
    requireLive(ctx);
    const cipher = await native.encryptOffline({value: JSON.stringify(value), record: id});
    requireLive(ctx);
    return {native: true, data: cipher.data};
  }
  const data = await crypto.subtle.encrypt({name: "AES-GCM", iv, additionalData: encoder.encode(id)}, await key(ctx), bytes);
  requireLive(ctx);
  return {iv: Array.from(iv), data: Array.from(new Uint8Array(data))};
}
async function decrypt(ctx, cipher, id) {
  const native = nativeCipher();
  if (native) {
    if (!cipher.native) throw new Error("Untrusted native offline record");
    const result = await native.decryptOffline({data: cipher.data, record: id});
    requireLive(ctx);
    return JSON.parse(result.value);
  }
  if (cipher.native) throw new Error("Native offline record requires secure storage");
  const bytes = await crypto.subtle.decrypt({name: "AES-GCM", iv: new Uint8Array(cipher.iv), additionalData: encoder.encode(id)}, await key(ctx), new Uint8Array(cipher.data));
  requireLive(ctx);
  return JSON.parse(new TextDecoder().decode(bytes));
}
function urlOf(config) {
  const params = new URLSearchParams(config.params || {}).toString();
  return `${config.url || ""}${params ? `?${params}` : ""}`;
}
export function configureOffline(user, getToken) {
  const id = user ? `v2:${user.tenant_id}:${user.id}:${user.campus_id ?? ""}:${user.role}` : null;
  if (context?.id !== id || context?.token !== getToken?.()) context = id ? {id, role: user.role, getToken, token: getToken(), key: null, syncing: null} : null;
  emitStatus().catch(() => {});
}
export function refreshOfflineToken(expected, next) {
  if (context?.token === expected && context.getToken() === next) context.token = next;
}
function authorized(config) {
  return live(context) && config.headers?.Authorization === `Bearer ${context.getToken()}`;
}
export function canCache(config) {
  return authorized(config) && String(config.method || "get").toLowerCase() === "get" && CACHEABLE.test(config.url || "");
}
export async function cacheResponse(config, data) {
  if (!canCache(config)) return;
  const ctx = context, id = `${ctx.id}:${urlOf(config)}`;
  const cipher = await encrypt(ctx, data, id);
  await transact("cache", "readwrite", s => s.put({id, scope: ctx.id, savedAt: Date.now(), cipher}), ctx);
}
export async function cachedResponse(config) {
  if (!canCache(config)) return null;
  const ctx = context, id = `${ctx.id}:${urlOf(config)}`;
  const row = await transact("cache", "readonly", s => s.get(id), ctx);
  if (!row || row.scope !== ctx.id || Date.now() - row.savedAt > 86400000) return null;
  return {data: await decrypt(ctx, row.cipher, id), savedAt: row.savedAt};
}
export function canQueue(config) {
  return authorized(config) && String(config.method || "").toLowerCase() === "post" && QUEUEABLE.test(config.url || "") && (!config.url.endsWith("/attendance") || ["Teacher", "Institution Admin"].includes(context.role));
}
export async function queueRequest(config) {
  if (!canQueue(config)) throw new Error("Request cannot be queued in this session");
  const ctx = context, requestKey = config.headers?.["Idempotency-Key"] || crypto.randomUUID(), id = `${ctx.id}:${requestKey}`;
  let data = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
  if (config.url.endsWith("/attendance")) {
    data = validateAttendancePayload(data);
  }
  const payload = {method: "post", url: config.url, data, headers: {"Idempotency-Key": requestKey}, createdAt: Date.now(), attempts: 0};
  const cipher = await encrypt(ctx, payload, id);
  try { await transact("queue", "readwrite", s => s.add({id, scope: ctx.id, status: "Pending", cipher}), ctx); }
  catch(error) {
    const existing = await transact("queue", "readonly", s => s.get(id), ctx);
    if (!existing) throw error;
    const previous = await queuedRequest(ctx, existing);
    if (previous.url !== payload.url || JSON.stringify(previous.data) !== JSON.stringify(payload.data)) throw new Error("Offline request key already used for different data");
  }
  // Android WorkManager owns a second, Keystore-encrypted journal. The existing
  // encrypted IndexedDB queue remains authoritative for foreground fallback.
  if (config.url.endsWith("/attendance")) {
    try { await scheduleNativeAttendance(id, ctx, payload); }
    catch { /* Foreground queue remains durable; native failures are visible in diagnostics. */ }
  }
  await emitStatus();
  return id;
}
async function queueRows(ctx = context) {
  if (!live(ctx)) return [];
  const rows = await transact("queue", "readonly", s => s.getAll(), ctx);
  requireLive(ctx);
  return rows.filter(row => row.scope === ctx.id);
}
async function queuedRequest(ctx, row) {
  const request = await decrypt(ctx, row.cipher, row.id);
  if (typeof request.data === "string") request.data = JSON.parse(request.data);
  return request;
}
export async function reconcileNativeSync() {
  const ctx = context;
  if (!live(ctx)) return null;
  const plugin = nativeSyncPlugin();
  if (!plugin) return null;
  const state = await nativeSyncStatus();
  for (const entry of state?.entries || []) {
    requireLive(ctx);
    if (!entry?.id?.startsWith(ctx.id + ":") || entry.status !== "Synced") continue;
    const row = await transact("queue", "readonly", s => s.get(entry.id), ctx);
    if (row && row.scope === ctx.id) {
      const request = await queuedRequest(ctx, row);
      if (request.headers?.["Idempotency-Key"] !== entry.idempotency ||
          request.url !== entry.url) continue;
      await transact("queue", "readwrite", s => s.delete(entry.id), ctx);
    }
    await plugin.acknowledge({id: entry.id});
    window.dispatchEvent(new CustomEvent("gaint:offline-synced", {detail: {url: entry.url}}));
  }
  await emitStatus();
  return state;
}
export async function syncOffline(send, {online = navigator.onLine} = {}) {
  const ctx = context;
  if (!live(ctx) || !online) return;
  if (ctx.syncing) return ctx.syncing;
  const replay = async () => {
    await reconcileNativeSync().catch(() => {});
    const blocked = new Set();
    const entries = await Promise.all((await queueRows(ctx)).map(async row => ({row, request: await queuedRequest(ctx, row)})));
    entries.sort((a, b) => a.request.createdAt - b.request.createdAt);
    for (const {row, request} of entries) {
      requireLive(ctx);
      const latest = await transact("queue", "readonly", s => s.get(row.id), ctx);
      if (!latest || latest.status !== row.status) continue;
      const entity = request.url.endsWith("/attendance") ? `${request.url}:${request.data.student_id}:${request.data.day}` : row.id;
      if (row.status === "Conflict") { blocked.add(entity); continue; }
      if (blocked.has(entity)) continue;
      if (Date.now() - request.createdAt > 7 * 86400000) {
        blocked.add(entity);
        await transact("queue", "readwrite", s => s.put({...row, status: "Conflict"}), ctx);
        continue;
      }
      try {
        requireLive(ctx);
        // The API interceptor verifies this guard immediately before attaching credentials.
        await send({...request, _offlineReplay: true, _offlineGuard: () => requireLive(ctx)});
        await transact("queue", "readwrite", s => s.delete(row.id), ctx);
        window.dispatchEvent(new CustomEvent("gaint:offline-synced", {detail: {url: request.url}}));
      } catch (error) {
        requireLive(ctx);
        const status = error?.response?.status;
        const conflict = [400, 404, 409, 410, 422].includes(status);
        if (conflict) blocked.add(entity);
        request.attempts++;
        const cipher = await encrypt(ctx, request, row.id);
        await transact("queue", "readwrite", s => s.put({...row, status: conflict ? "Conflict" : "Failed", cipher}), ctx);
        if (!conflict || status === 401 || status === 403) break;
      }
    }
  };
  // Web Locks serialize replay across tabs sharing the same encrypted queue.
  ctx.syncing = navigator.locks?.request ? navigator.locks.request(`gaint-offline:${ctx.id}`, {ifAvailable:true}, lock => lock && live(ctx) ? replay() : undefined) : replay();
  try { await ctx.syncing; } finally { ctx.syncing = null; if (live(ctx)) await emitStatus().catch(() => {}); }
}
export async function clearOfflineScope() {
  const ctx = context;
  context = null; // Invalidate pending crypto/replay operations before any await.
  if (!ctx) return;
  const userPrefix = ctx.id.split(":").slice(0, 3).join(":") + ":";
  const legacyScope = ctx.id.split(":").slice(1, 3).join(":");
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(["cache", "queue", "keys"], "readwrite");
    for (const name of ["cache", "queue"]) {
      const store = tx.objectStore(name), cursor = store.openCursor();
      cursor.onsuccess = () => { const item = cursor.result; if (item) { if (item.value.scope?.startsWith(userPrefix) || item.value.scope === legacyScope) item.delete(); item.continue(); } };
    }
    const keys = tx.objectStore("keys").openCursor();
    keys.onsuccess = () => { const item = keys.result; if (item) { if (item.key.startsWith(userPrefix) || item.key === legacyScope) item.delete(); item.continue(); } };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || new Error("Offline clear failed")); };
  });
  await emitStatus();
}
export async function resolveOfflineConflicts(strategy = "server") {
  if (!["server", "retry"].includes(strategy)) throw new Error("Invalid conflict strategy");
  const ctx = context;
  if (ctx?.syncing) await ctx.syncing;
  requireLive(ctx);
  for (const row of (await queueRows(ctx)).filter(row => row.status === "Conflict")) {
    await transact("queue", "readwrite", s => strategy === "retry" ? s.put({...row, status: "Pending"}) : s.delete(row.id), ctx);
  }
  await emitStatus();
}
export async function pendingAttendance(groupId) {
  const ctx = context, url = `/api/v1/academic/groups/${Number(groupId)}/attendance`, result = [];
  for (const row of await queueRows(ctx)) {
    const request = await queuedRequest(ctx, row);
    if (request.url === url) result.push({id: row.id, sync_status: row.status, ...request.data});
  }
  return result;
}
export async function discardOfflineEntry(id) {
  const ctx = context;
  const row = (await queueRows(ctx)).find(item => item.id === id);
  if (!row) throw new Error("Pending record not found in this session");
  await transact("queue", "readwrite", s => s.delete(id), ctx);
  await emitStatus();
}
export async function offlineStatus() {
  const rows = await queueRows();
  const native = await nativeSyncStatus().catch(() => null);
  return {online: navigator.onLine, pending: rows.filter(row => row.status !== "Conflict").length, conflicts: rows.filter(row => row.status === "Conflict").length,
    lastSuccessfulSync: native?.lastSuccess || null,
    nativeFailed: native?.entries?.filter(row => row.status === "Failed" || row.status === "AuthRequired").length || 0};
}
export async function emitStatus() {
  window.dispatchEvent(new CustomEvent("gaint:offline-status", {detail: await offlineStatus()}));
}
