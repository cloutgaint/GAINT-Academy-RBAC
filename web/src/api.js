import axios from "axios";
import { getLanguage } from "./i18n.js";
import { session } from "./session.js";
import { cacheResponse, cachedResponse, canQueue, queueRequest, syncOffline, refreshOfflineToken } from "./offline.js";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

const refreshFlights = new Map();
function refreshOnce(expected, refreshToken) {
  if (refreshFlights.has(expected)) return refreshFlights.get(expected);
  const flight = (async () => {
    const {data}=await axios.post(`${api.defaults.baseURL}/api/v1/auth/refresh`,{refresh_token:refreshToken},{timeout:15000,headers:{"Accept-Language":getLanguage()}});
    if (session.getToken() !== expected) throw new Error("Session changed during refresh");
    await session.setTokens(data.access_token,data.refresh_token);
    refreshOfflineToken(expected,data.access_token);
    return data.access_token;
  })();
  refreshFlights.set(expected,flight);
  flight.finally(()=>{if(refreshFlights.get(expected)===flight)refreshFlights.delete(expected);}).catch(()=>{});
  return flight;
}

api.interceptors.request.use((config) => {
  config._offlineGuard?.();
  config.headers["Accept-Language"] = getLanguage();
  const token = session.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    delete config.headers.Authorization;
  }
  if (canQueue(config) && !config._offlineReplay && config.url.endsWith("/attendance") && !config.headers["Idempotency-Key"]) config.headers["Idempotency-Key"] = crypto.randomUUID();
  if (!navigator.onLine && !config._offlineReplay && canQueue(config)) config.adapter = async () => ({data: {offline_queued: true, sync_id: await queueRequest(config)}, status: 202, statusText: "Queued offline", headers: {}, config});
  return config;
});

api.interceptors.response.use(
  (response) => { cacheResponse(response.config, response.data).catch(() => {}); return response; },
  async (error) => {
    const request=error.config;
    if (!error?.response && request && !request._offlineReplay && error.code !== "ERR_CANCELED") {
      const cached = await cachedResponse(request).catch(() => null);
      if (cached) return { data: cached.data, status: 200, statusText: "Offline cache", headers: { "x-gaint-offline": "true", "x-gaint-cached-at": String(cached.savedAt) }, config: request };
      if (canQueue(request)) {
        const id = await queueRequest(request);
        return { data: { offline_queued: true, sync_id: id }, status: 202, statusText: "Queued offline", headers: {}, config: request };
      }
    }
    if (error?.response?.status === 401 && session.getToken() && !request?._retry && request?.headers?.Authorization === `Bearer ${session.getToken()}`) {
      const expected=session.getToken();
      request._retry=true;
      const refreshToken=session.getRefreshToken?.();
      if(refreshToken){
        try{
          const access=await refreshOnce(expected,refreshToken);
          if(session.getToken()!==access) throw new Error("Session changed after refresh");
          request._offlineGuard?.();
          request.headers.Authorization=`Bearer ${access}`;
          return api(request);
        }catch{}
      }
      try { if(await session.clearToken(expected)) window.dispatchEvent(new Event("gaint:session-expired")); }
      catch { window.dispatchEvent(new Event("gaint:session-storage-error")); }
    }
    return Promise.reject(error);
  }
);
