import * as SecureStore from "expo-secure-store";
import {Platform} from "react-native";
const KEY="gaint_access_token";
let accessToken=null;
let queue=Promise.resolve();
function serialize(fn){
  const result=queue.then(fn);
  queue=result.catch(()=>{});
  return result;
}
export function getToken(){return accessToken;}
export function restoreToken(){return serialize(async()=>{
  accessToken=Platform.OS==="web"?null:await SecureStore.getItemAsync(KEY);
  return accessToken;
});}
export function setToken(value){
  if(typeof value!=="string" || !value) return Promise.reject(new Error("Invalid access token"));
  return serialize(async()=>{
    if(Platform.OS!=="web") await SecureStore.setItemAsync(KEY,value,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
    accessToken=value;
  });
}
export function clearToken(expected){return serialize(async()=>{
  if(expected!==undefined && accessToken!==expected) return false;
  accessToken=null;
  if(Platform.OS!=="web") await SecureStore.deleteItemAsync(KEY);
  return true;
});}
