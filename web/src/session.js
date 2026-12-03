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
export const session = typeof window !== "undefined" ? createSession({native, storage: window.localStorage}) : null;
