import axios from "axios";
import {getToken,getRefreshToken,setSessionTokens,clearToken} from "./session";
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
let refreshPromise=null;
async function renewSession(){
  const refreshToken=getRefreshToken();
  if(!refreshToken) throw new Error("No refresh token");
  if(!refreshPromise){
    refreshPromise=axios.post(`${API_URL}/api/v1/auth/refresh`,{refresh_token:refreshToken},{timeout:15000})
      .then(async({data})=>{await setSessionTokens(data.access_token,data.refresh_token);return data.access_token;})
      .finally(()=>{refreshPromise=null;});
  }
  return refreshPromise;
}
api.interceptors.response.use(response=>response,async error=>{
  const token=getToken();
  const request=error.config;
  if(error.response?.status===401 && token && !request?._retry && request?.headers?.Authorization===`Bearer ${token}`){
    request._retry=true;
    try{
      const renewed=await renewSession();
      request.headers.Authorization=`Bearer ${renewed}`;
      return api(request);
    }catch{}
    try{
      if(await clearToken(token)) expiredHandler?.();
    }catch{
      expiredHandler?.();
    }
  }
  return Promise.reject(error);
});
export default api;
