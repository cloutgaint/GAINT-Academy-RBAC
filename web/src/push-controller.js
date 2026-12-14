// Provider payloads may open the inbox, never URLs or other accounts.
export function createPushController({plugin, post, getToken, navigate, received = () => {}, storage, platform = () => "android", timeoutMs = 20000}) {
  let user = null, generation = 0, token = null, initializing, pending, registering, waiter, enabled = false;
  const handles = [];
  const identity = u => u ? `${u.tenant_id}:${u.id}:${u.campus_id ?? ""}:${u.role}` : "";
  function open(data) {
    if (!data || data.target !== "inbox" || !/^\d+$/.test(String(data.tenant_id)) || !/^\d+$/.test(String(data.user_id))) return;
    if (!user) { pending = data; return; }
    if (String(user.tenant_id) === String(data.tenant_id) && String(user.id) === String(data.user_id) && getToken()) navigate();
  }
  async function initialize() {
    const p = plugin();
    if (!p) return;
    if (!initializing) initializing = (async () => {
      handles.push(await p.addListener("pushNotificationActionPerformed", event => open(event.notification?.data)));
      handles.push(await p.addListener("pushNotificationReceived", event => {
        const data = event.data;
        if (user && getToken() && data?.target === "inbox" && String(data.tenant_id) === String(user.tenant_id) && String(data.user_id) === String(user.id)) received();
      }));
      handles.push(await p.addListener("registration", event => {
        if (!enabled || !user || !getToken()) return;
        const epoch = generation, owner = identity(user), waiting = waiter;
        const guard = () => { if (epoch !== generation || !enabled || !getToken()) throw new Error("Push session changed"); };
        (async () => {
          guard();
          if (typeof event.value !== "string" || event.value.length < 20 || event.value.length > 255) throw new Error("Invalid push token");
          const old = token || (await storage?.read())?.token;
          guard();
          await post("/api/v1/communication/device", {token: event.value, ...(platform() === "ios" ? {platform: "ios"} : {})}, guard);
          guard();
          token = event.value;
          await storage?.save({token, owner});
          guard();
          if (old && old !== token) await post("/api/v1/communication/device/revoke", {token: old}, guard);
          waiting?.resolve();
        })().catch(error => waiting?.reject(error));
      }));
      handles.push(await p.addListener("registrationError", () => waiter?.reject(new Error("Push registration failed"))));
    })().catch(async error => { await Promise.all(handles.splice(0).map(h => h.remove())); initializing = null; throw error; });
    return initializing;
  }
  function configure(next) {
    if (identity(next) !== identity(user)) {
      generation++; enabled = false; token = null;
      waiter?.reject(new Error("Push session changed")); registering = null;
    }
    user = next;
    if (user && pending) { const data = pending; pending = null; open(data); }
    const epoch = generation;
    if (user && storage) (async () => {
      const saved = await storage.read();
      const permission = saved?.owner === identity(user) ? await plugin()?.checkPermissions() : null;
      if (permission?.receive === "granted" && epoch === generation && saved?.owner === identity(user)) await start();
    })().catch(() => {});
  }
  async function start() {
    const p = plugin();
    if (!p) throw new Error("Native push unavailable");
    if (!user || !getToken()) throw new Error("Sign in before registering push");
    if (registering) return registering;
    const epoch = generation;
    registering = (async () => {
      await initialize();
      if ((await p.requestPermissions()).receive !== "granted") throw new Error("Notification permission denied");
      if (epoch !== generation || !getToken()) throw new Error("Push session changed");
      if (platform() === "android" && p.createChannel) {
        await p.createChannel({id:"academy_updates",name:"Academy updates",description:"Private academy notification reminders",importance:4,visibility:0});
      }
      if (epoch !== generation || !getToken()) throw new Error("Push session changed");
      enabled = true;
      let timer;
      try {
        await new Promise((resolve, reject) => {
          waiter = {resolve, reject};
          timer = setTimeout(() => reject(new Error("Push registration timed out")), timeoutMs);
          Promise.resolve().then(() => p.register()).catch(reject);
        });
      } catch (error) { if (epoch === generation) enabled = false; throw error; }
      finally { clearTimeout(timer); if (epoch === generation) waiter = null; }
    })();
    const operation = registering;
    try { await operation; } finally { if (registering === operation) registering = null; }
  }
  async function stop() {
    generation++; enabled = false; waiter?.reject(new Error("Push registration stopped")); waiter = null; registering = null; pending = null;
    const current = token; token = null;
    try {
      const old = current || (await storage?.read())?.token;
      if (old && getToken()) await post("/api/v1/communication/device/revoke", {token: old});
    }
    finally { try { await storage?.clear(); } finally { await plugin()?.unregister(); } }
  }
  return {initialize, configure, start, stop};
}
