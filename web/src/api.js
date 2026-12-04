import axios from "axios";
import { session } from "./session.js";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = session.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request=error.config;
    if (error?.response?.status === 401 && session.getToken() && !request?._retry && request?.headers?.Authorization === `Bearer ${session.getToken()}`) {
      const expected=session.getToken();
      request._retry=true;
      const refreshToken=session.getRefreshToken?.();
      if(refreshToken){
        try{
          const {data}=await axios.post(`${api.defaults.baseURL}/api/v1/auth/refresh`,{refresh_token:refreshToken},{timeout:15000});
          await session.setTokens(data.access_token,data.refresh_token);
          request.headers.Authorization=`Bearer ${data.access_token}`;
          return api(request);
        }catch{}
      }
      try { if(await session.clearToken(expected)) window.dispatchEvent(new Event("gaint:session-expired")); }
      catch { window.dispatchEvent(new Event("gaint:session-storage-error")); }
    }
    return Promise.reject(error);
  }
);
