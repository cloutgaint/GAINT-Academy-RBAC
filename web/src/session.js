// Native prototype sessions deliberately never persist bearer tokens.
export function createSession({native, storage}) {
  let token = null;
  if (native) {
    storage?.removeItem("gaint_token");
    storage?.removeItem("gaint_user");
  }
  const getToken = () => native ? token : storage.getItem("gaint_token");
  return {
    getToken,
    setToken(value) {
      if (typeof value !== "string" || !value) throw new Error("Invalid access token");
      if (native) token = value;
      else storage.setItem("gaint_token", value);
    },
    clearToken(expected) {
      if (expected !== undefined && getToken() !== expected) return false;
      token = null;
      storage?.removeItem("gaint_token");
      storage?.removeItem("gaint_user");
      return true;
    }
  };
}
const native = import.meta.env?.VITE_NATIVE_POC === "true" || globalThis.Capacitor?.isNativePlatform?.() === true;
export function withSecurePersistence(base, plugin) {
  let queue=Promise.resolve();
  const run=fn=>{const next=queue.then(fn);queue=next.catch(()=>{});return next;};
  return {
    getToken:base.getToken,
    restore:()=>run(async()=>{const result=await plugin.restore();if(result.token)base.setToken(result.token);return base.getToken();}),
    setToken:value=>run(async()=>{await plugin.save({token:value});base.setToken(value);}),
    clearToken:expected=>run(async()=>{if(!base.clearToken(expected))return false;await plugin.clear();return true;})
  };
}
const base=typeof window !== "undefined" ? createSession({native,storage:window.localStorage}) : null;
const plugin=globalThis.Capacitor?.Plugins?.AcademySession;
export const session=base && native && plugin ? withSecurePersistence(base,plugin) : base;
