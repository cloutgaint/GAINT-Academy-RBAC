const DB_NAME = "gaint-academy-offline-v1";
const DB_VERSION = 1;
let scope = null;

const CACHEABLE = [
  /^\/api\/v1\/(dashboard|navigation|notices|institutions(?:\/|$)|academic\/groups(?:\/|$)|records(?:\?|$)|communication\/inbox)/,
];
const QUEUEABLE = [
  /^\/api\/v1\/academic\/groups\/\d+\/attendance$/,
  /^\/api\/v1\/academic\/groups\/\d+\/items\/\d+\/submission$/,
];

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("cache")) db.createObjectStore("cache", { keyPath: "id" });
      if (!db.objectStoreNames.contains("queue")) db.createObjectStore("queue", { keyPath: "id" });
      if (!db.objectStoreNames.contains("keys")) db.createObjectStore("keys", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact(store, mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const result = action(tx.objectStore(store));
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function key() {
  if (!scope) throw new Error("Offline scope is unavailable");
  const existing = await new Promise(async (resolve, reject) => {
    try { const db = await openDb(); const request = db.transaction("keys").objectStore("keys").get(scope); request.onsuccess = () => { db.close(); resolve(request.result?.key); }; request.onerror = () => reject(request.error); } catch (e) { reject(e); }
  });
  if (existing) return existing;
  const generated = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await transact("keys", "readwrite", (s) => s.put({ id: scope, key: generated }));
  return generated;
}

async function encrypt(value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), new TextEncoder().encode(JSON.stringify(value)));
  return { iv: Array.from(iv), data: Array.from(new Uint8Array(bytes)) };
}

async function decrypt(value) {
  const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(value.iv) }, await key(), new Uint8Array(value.data));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function urlOf(config) {
  const params = new URLSearchParams(config.params || {}).toString();
  return `${config.url || ""}${params ? `?${params}` : ""}`;
}

export function configureOffline(user, getToken) {
  scope = user ? `${user.tenant_id}:${user.id}` : null;
  emitStatus();
}

export function canCache(config) {
  return scope && String(config.method || "get").toLowerCase() === "get" && CACHEABLE.some((r) => r.test(config.url || ""));
}

export async function cacheResponse(config, data) {
  if (!canCache(config)) return;
  const id = `${scope}:${urlOf(config)}`;
  const cipher = await encrypt(data);
  await transact("cache", "readwrite", (s) => s.put({ id, scope, savedAt: Date.now(), cipher }));
}

export async function cachedResponse(config) {
  if (!canCache(config)) return null;
  const id = `${scope}:${urlOf(config)}`;
  const row = await new Promise(async (resolve, reject) => {
    try {
      const db = await openDb();
      const request = db.transaction("cache").objectStore("cache").get(id);
      request.onsuccess = () => { db.close(); resolve(request.result); };
      request.onerror = () => { db.close(); reject(request.error); };
    } catch (e) { reject(e); }
  });
  if (!row || row.scope !== scope) return null;
  return { data: await decrypt(row.cipher), savedAt: row.savedAt };
}

export function canQueue(config) {
  return scope && String(config.method || "").toLowerCase() === "post" && QUEUEABLE.some((r) => r.test(config.url || ""));
}

export async function queueRequest(config) {
  if (!canQueue(config)) return null;
  const id = `${scope}:${crypto.randomUUID()}`;
  const payload = {
    method: String(config.method).toLowerCase(), url: config.url, data: config.data,
    headers: { "Idempotency-Key": id }, createdAt: Date.now(), attempts: 0,
  };
  const cipher = await encrypt(payload);
  await transact("queue", "readwrite", (s) => s.put({ id, scope, status: "Pending", cipher }));
  await emitStatus();
  return id;
}

async function queueRows() {
  if (!scope) return [];
  const rows = await new Promise(async (resolve, reject) => {
    try {
      const db = await openDb();
      const request = db.transaction("queue").objectStore("queue").getAll();
      request.onsuccess = () => { db.close(); resolve(request.result || []); };
      request.onerror = () => { db.close(); reject(request.error); };
    } catch (e) { reject(e); }
  });
  return rows.filter((x) => x.scope === scope);
}

export async function syncOffline(send) {
  if (!scope || !navigator.onLine) return;
  for (const row of await queueRows()) {
    if (row.status === "Conflict") continue;
    try {
      const request = await decrypt(row.cipher);
      await send({ ...request, _offlineReplay: true });
      await transact("queue", "readwrite", (s) => s.delete(row.id));
    } catch (error) {
      const conflict = error?.response?.status === 409 || error?.response?.status === 422;
      let request;
      try { request = await decrypt(row.cipher); } catch { request = {}; }
      request.attempts = (request.attempts || 0) + 1;
      const cipher = await encrypt(request);
      await transact("queue", "readwrite", (s) => s.put({ ...row, status: conflict ? "Conflict" : "Failed", cipher }));
      if (!error?.response) break;
    }
  }
  await emitStatus();
}

export async function clearOfflineScope() {
  if (!scope) return;
  for (const store of ["cache", "queue"]) {
    const rows = store === "queue" ? await queueRows() : await new Promise(async (resolve, reject) => {
      try {
        const db = await openDb(); const request = db.transaction(store).objectStore(store).getAll();
        request.onsuccess = () => { db.close(); resolve(request.result || []); }; request.onerror = () => reject(request.error);
      } catch (e) { reject(e); }
    });
    await transact(store, "readwrite", (s) => rows.filter((x) => x.scope === scope).forEach((x) => s.delete(x.id)));
  }
  await transact("keys", "readwrite", (s) => s.delete(scope));
  scope = null;
  await emitStatus();
}

export async function resolveOfflineConflicts(strategy = "server") {
  const rows = await queueRows();
  for (const row of rows.filter((x) => x.status === "Conflict")) {
    if (strategy === "retry") await transact("queue", "readwrite", (s) => s.put({ ...row, status: "Pending" }));
    else await transact("queue", "readwrite", (s) => s.delete(row.id));
  }
  await emitStatus();
}

export async function offlineStatus() {
  const rows = await queueRows().catch(() => []);
  return { online: navigator.onLine, pending: rows.filter((x) => x.status !== "Conflict").length, conflicts: rows.filter((x) => x.status === "Conflict").length };
}

export async function emitStatus() {
  window.dispatchEvent(new CustomEvent("gaint:offline-status", { detail: await offlineStatus() }));
}
