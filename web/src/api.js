import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("gaint_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && localStorage.getItem("gaint_token") && error.config?.headers?.Authorization === `Bearer ${localStorage.getItem("gaint_token")}`) {
      localStorage.removeItem("gaint_token");
      localStorage.removeItem("gaint_user");
      window.dispatchEvent(new Event("gaint:session-expired"));
    }
    return Promise.reject(error);
  }
);
