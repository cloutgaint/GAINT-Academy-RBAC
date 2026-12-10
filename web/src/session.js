// Native prototype sessions deliberately never persist bearer tokens.
export function createSession({native, storage}) {
  let token = null;
  let refreshToken = null;
  if (native) {
    storage?.removeItem("gaint_token");
    storage?.removeItem("gaint_user");
    storage?.removeItem("gaint_refresh_token");
  }
  const getToken = () => native ? token : storage.getItem("gaint_token");
  const getRefreshToken = () => native ? refreshToken : storage.getItem("gaint_refresh_token");
  return {
    getToken,
    getRefreshToken,
    setToken(value) {
      if (typeof value !== "string" || !value) throw new Error("Invalid access token");
      if (native) { token = value; refreshToken = null; }
      else { storage.setItem("gaint_token", value); storage.removeItem("gaint_refresh_token"); }
    },
    setTokens(access, refresh) {
      if (typeof access !== "string" || !access || typeof refresh !== "string" || !refresh) throw new Error("Invalid session tokens");
      token = access;
      refreshToken = refresh;
      if (!native) {
        storage.setItem("gaint_token", access);
        storage.setItem("gaint_refresh_token", refresh);
      }
    },
    clearToken(expected) {
      if (expected !== undefined && getToken() !== expected) return false;
      token = null;
      refreshToken = null;
      storage?.removeItem("gaint_token");
      storage?.removeItem("gaint_user");
      storage?.removeItem("gaint_refresh_token");
      return true;
    }
  };
}
const native = import.meta.env?.VITE_NATIVE_APP === "true" || import.meta.env?.VITE_NATIVE_POC === "true" || globalThis.Capacitor?.isNativePlatform?.() === true;
export function withSecurePersistence(base, plugin) {
  let queue=Promise.resolve();
  const run=fn=>{const next=queue.then(fn);queue=next.catch(()=>{});return next;};
  return {
    getToken:base.getToken,
    getRefreshToken:base.getRefreshToken,
    // Worker may rotate the refresh token while WebView is suspended.
    reconcileWorkerCredentials:()=>run(async()=>{
      const previous=base.getToken();
      if(!previous)return false;
      const result=await plugin.restore();
      if(!result?.token || !result?.refreshToken)throw new Error("Native session unavailable");
      if(result.token===previous)return false;
      base.setTokens(result.token,result.refreshToken);
      return {previous,access:result.token};
    }),
    saveOfflineGrant:value=>run(async()=>{
      if(!base.getToken() || typeof plugin.saveOfflineGrant!=="function") throw new Error("Native offline grant storage unavailable");
      await plugin.saveOfflineGrant({value:JSON.stringify(value)});
    }),
    readOfflineGrant:()=>run(async()=>{
      if(typeof plugin.readOfflineGrant!=="function") throw new Error("Native offline grant storage unavailable");
      const result=await plugin.readOfflineGrant();
      if(result?.value==null)return null;
      try{return JSON.parse(result.value)}catch{return null}
    }),
    clearOfflineGrant:()=>run(async()=>{
      if(typeof plugin.clearOfflineGrant!=="function") throw new Error("Native offline grant storage unavailable");
      await plugin.clearOfflineGrant();
    }),
    restore:()=>run(async()=>{try { const result=await plugin.restore(); if(typeof result?.token==="string" && result.token && typeof result.refreshToken==="string" && result.refreshToken) base.setTokens(result.token,result.refreshToken); else if(typeof result?.token==="string" && result.token && result.refreshToken==null) base.setToken(result.token); else { base.clearToken(); await plugin.clear(); } return base.getToken(); } catch(error) { base.clearToken(); throw error; }}),
    setToken:value=>run(async()=>{if(typeof value!=="string"||!value)throw new Error("Invalid access token");await plugin.save({token:value});base.setToken(value);}),
    setTokens:(access,refresh)=>run(async()=>{if(typeof access!=="string"||!access||typeof refresh!=="string"||!refresh)throw new Error("Invalid session tokens");await plugin.save({token:access,refreshToken:refresh});base.setTokens(access,refresh);}),
    clearToken:expected=>run(async()=>{if(!base.clearToken(expected))return false;await plugin.clear();return true;})
  };
}
const base=typeof window !== "undefined" ? createSession({native,storage:window.localStorage}) : null;
const plugin=globalThis.Capacitor?.Plugins?.AcademySession;
const unavailable=()=>Promise.reject(new Error("Native secure storage unavailable"));
export const session=base && native ? withSecurePersistence(base,plugin||{restore:unavailable,save:unavailable,clear:unavailable}) : base;
