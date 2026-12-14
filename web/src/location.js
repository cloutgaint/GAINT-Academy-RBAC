export async function currentLocation(platform=globalThis.Capacitor, browser=globalThis.navigator){
  let coords;
  if(platform?.isNativePlatform?.()){
    const plugin=platform.Plugins?.Geolocation;
    if(!plugin)throw new Error("Native location service unavailable");
    const permission=await plugin.requestPermissions();
    if(!["granted"].includes(permission.location)&&permission.coarseLocation!=="granted")throw new Error("Location permission denied");
    ({coords}=await plugin.getCurrentPosition({enableHighAccuracy:permission.location==="granted",timeout:15000,maximumAge:0}));
  }else{
    if(!browser?.geolocation)throw new Error("Location service unavailable");
    ({coords}=await new Promise((resolve,reject)=>browser.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:15000,maximumAge:0})));
  }
  const {latitude,longitude,accuracy}=coords;
  if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||!Number.isFinite(accuracy)||accuracy<0)throw new Error("Invalid location");
  return {latitude,longitude,accuracy};
}
