import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
  const token=await AsyncStorage.getItem("gaint_token");
  if(token) config.headers.Authorization=`Bearer ${token}`;
  return config;
});
api.interceptors.response.use(response=>response,async error=>{
  const token=await AsyncStorage.getItem("gaint_token");
  if(error.response?.status===401 && token && error.config?.headers?.Authorization===`Bearer ${token}`){
    await AsyncStorage.multiRemove(["gaint_token","gaint_user"]);
    expiredHandler?.();
  }
  return Promise.reject(error);
});
export default api;
