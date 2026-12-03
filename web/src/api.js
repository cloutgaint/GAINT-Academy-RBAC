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
    if (error?.response?.status === 401 && session.getToken() && error.config?.headers?.Authorization === `Bearer ${session.getToken()}`) {
      const expected=session.getToken();
      try { if(await session.clearToken(expected)) window.dispatchEvent(new Event("gaint:session-expired")); }
      catch { window.dispatchEvent(new Event("gaint:session-storage-error")); }
    }
    return Promise.reject(error);
  }
);
