// Deliberately memory-only until native secure storage is validated.
let accessToken=null;
export function getToken(){return accessToken;}
export function setToken(value){
  if(typeof value!=="string" || !value) throw new Error("Invalid access token");
  accessToken=value;
}
export function clearToken(){accessToken=null;}
