import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {NativeModules,Platform} from "react-native";

const metroHost=NativeModules.SourceCode?.scriptURL?.match(/^https?:\/\/([^/:]+)/)?.[1];
const localHost=metroHost||(Platform.OS==="android"?"10.0.2.2":"127.0.0.1");
export const API_URL=process.env.EXPO_PUBLIC_API_URL||`http://${localHost}:8000`;

const api=axios.create({baseURL:API_URL,timeout:15000});
api.interceptors.request.use(async config=>{
  const token=await AsyncStorage.getItem("gaint_token");
  if(token) config.headers.Authorization=`Bearer ${token}`;
  return config;
});
export default api;
