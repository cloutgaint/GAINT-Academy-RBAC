import * as SecureStore from "expo-secure-store";
import {Platform} from "react-native";
import {createSessionStore} from "./session-store.mjs";

const store=createSessionStore({
  persistent:Platform.OS!=="web",
  storage:{
    get:key=>SecureStore.getItemAsync(key),
    set:(key,value)=>SecureStore.setItemAsync(key,value,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY}),
    delete:key=>SecureStore.deleteItemAsync(key),
  },
});

export function getToken(){return store.getAccessToken();}
export function getRefreshToken(){return store.getRefreshToken();}
export function restoreToken(){return store.restore();}
export function setToken(value){
  const refresh=store.getRefreshToken();
  if(!refresh) return Promise.reject(new Error("Refresh token is required"));
  return store.setTokens(value,refresh);
}
export function setSessionTokens(access,refresh){return store.setTokens(access,refresh);}
export function clearToken(expected){return store.clear(expected);}
