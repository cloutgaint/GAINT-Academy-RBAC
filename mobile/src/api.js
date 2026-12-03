import axios from "axios";
import {getToken,clearToken} from "./session";
import {NativeModules,Platform} from "react-native";

const metroHost=NativeModules.SourceCode?.scriptURL?.match(/^https?:\/\/([^/:]+)/)?.[1];
const localHost=metroHost||(Platform.OS==="android"?"10.0.2.2":"127.0.0.1");
export const API_URL=process.env.EXPO_PUBLIC_API_URL||`http://${localHost}:8000`;

let expiredHandler=null;
export function onSessionExpired(handler){
  expiredHandler=handler;
  return ()=>{if(expiredHandler===handler) expiredHandler=null;};
}
const api=axios.create({baseURL:API_URL,timeout:15000});
api.interceptors.request.use(async config=>{
  const token=getToken();
  if(token && config.url!=="/api/v1/auth/login") config.headers.Authorization=`Bearer ${token}`;
  return config;
});
api.interceptors.response.use(response=>response,async error=>{
  const token=getToken();
  if(error.response?.status===401 && token && error.config?.headers?.Authorization===`Bearer ${token}`){
    try{
      if(await clearToken(token)) expiredHandler?.();
    }catch{
      expiredHandler?.();
    }
  }
  return Promise.reject(error);
});
export default api;
