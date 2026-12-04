import {api} from "./api";
let listener=null,errorListener=null,token=null;
export async function startPush(){
 const p=globalThis.Capacitor?.Plugins?.PushNotifications;
 if(!p||globalThis.Capacitor.getPlatform()!=="android")throw new Error("Android push unavailable");
 if((await p.requestPermissions()).receive!=="granted")throw new Error("Permission denied");
 if(listener)await listener.remove();
 if(errorListener)await errorListener.remove();
 await new Promise(async(resolve,reject)=>{
  const timeout=setTimeout(()=>reject(new Error("Push registration timed out")),20000);
  try{
   listener=await p.addListener("registration",async event=>{
    try{if(token&&token!==event.value)await api.post("/api/v1/communication/device/revoke",{token});
     await api.post("/api/v1/communication/device",{token:event.value});token=event.value;clearTimeout(timeout);resolve();
    }catch(e){clearTimeout(timeout);reject(e)}
   });
   errorListener=await p.addListener("registrationError",()=>{clearTimeout(timeout);reject(new Error("Firebase registration failed"))});
   await p.register();
  }catch(e){clearTimeout(timeout);reject(e)}
 });
}
export async function stopPush(){
 const p=globalThis.Capacitor?.Plugins?.PushNotifications;
 if(listener){await listener.remove();listener=null}
 if(errorListener){await errorListener.remove();errorListener=null}
 try{if(token)await api.post("/api/v1/communication/device/revoke",{token})}
 finally{token=null;if(p)await p.unregister()}
}
