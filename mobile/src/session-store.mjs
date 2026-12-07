export function createSessionStore({storage,persistent=true}){
  let accessToken=null;
  let refreshToken=null;
  let queue=Promise.resolve();
  const run=fn=>{
    const result=queue.then(fn);
    queue=result.catch(()=>{});
    return result;
  };
  return {
    getAccessToken:()=>accessToken,
    getRefreshToken:()=>refreshToken,
    restore:()=>run(async()=>{
      if(!persistent){accessToken=null;refreshToken=null;return null;}
      accessToken=null;refreshToken=null;
      const [access,refresh]=await Promise.all([
        storage.get("gaint_access_token"),
        storage.get("gaint_refresh_token"),
      ]);
      if(typeof access==="string"&&access&&typeof refresh==="string"&&refresh){accessToken=access;refreshToken=refresh;}
      return accessToken;
    }),
    setTokens:(access,refresh)=>run(async()=>{
      if(typeof access!=="string"||!access||typeof refresh!=="string"||!refresh) throw new Error("Invalid session tokens");
      try{
        if(persistent) await Promise.all([
          storage.set("gaint_access_token",access),
          storage.set("gaint_refresh_token",refresh),
        ]);
      }catch(error){
        if(persistent) await Promise.allSettled([
          storage.delete("gaint_access_token"),
          storage.delete("gaint_refresh_token"),
        ]);
        accessToken=null;refreshToken=null;
        throw error;
      }
      accessToken=access;refreshToken=refresh;
    }),
    clear:(expected)=>run(async()=>{
      if(expected!==undefined&&accessToken!==expected) return false;
      accessToken=null;refreshToken=null;
      if(persistent) await Promise.all([
        storage.delete("gaint_access_token"),
        storage.delete("gaint_refresh_token"),
      ]);
      return true;
    }),
  };
}
