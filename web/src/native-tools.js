export async function captureDocument(platform=globalThis.Capacitor){
 const camera=platform?.Plugins?.Camera;
 if(!platform?.isNativePlatform?.()||!camera)throw new Error("Native camera unavailable");
 if(camera.requestPermissions){const p=await camera.requestPermissions({permissions:["camera"]});if(p.camera!=="granted")throw new Error("Camera permission denied");}
 const result=await camera.getPhoto({quality:80,resultType:"uri",source:"CAMERA",saveToGallery:false,correctOrientation:true});
 if(!result.webPath)throw new Error("No image returned");
 return result.webPath;
}
export async function decodeQR(source, Detector=globalThis.BarcodeDetector){
 if(Detector){
  try{
   const detector=new Detector({formats:["qr_code"]});
   const codes=await detector.detect(source);
   return codes.map(c=>String(c.rawValue??"")).filter(Boolean);
  }catch(error){
   if(!/not supported|unsupported|not implemented/i.test(error?.message||"")&&error?.name!=="NotSupportedError")throw error;
  }
 }
 const width=Number(source?.naturalWidth||source?.videoWidth||source?.width),height=Number(source?.naturalHeight||source?.videoHeight||source?.height);
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0)throw new Error("A readable QR image is required");
 let pixels,w=width,h=height;
 if(source?.data&&source.data.length===width*height*4&&width*height<=2048*2048)pixels=source.data;
 else{
  const scale=Math.min(1,2048/Math.max(width,height));w=Math.max(1,Math.round(width*scale));h=Math.max(1,Math.round(height*scale));
  const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(w,h):globalThis.document?.createElement("canvas");
  if(!canvas)throw new Error("Image decoding is unavailable on this device");
  canvas.width=w;canvas.height=h;
  const context=canvas.getContext("2d",{willReadFrequently:true});
  if(!context)throw new Error("Image decoding is unavailable on this device");
  context.drawImage(source,0,0,w,h);pixels=context.getImageData(0,0,w,h).data;
 }
 const {default:jsQR}=await import("jsqr");
 const code=jsQR(pixels,w,h,{inversionAttempts:"attemptBoth"});
 return code?.data?[code.data]:[];
}

function loadQRImage(source,ImageClass=globalThis.Image){
 if(typeof ImageClass!=="function")return Promise.reject(new Error("Image decoding is unavailable on this device"));
 return new Promise((resolve,reject)=>{
  const image=new ImageClass();
  const finish=(error)=>{image.onload=null;image.onerror=null;error?reject(error):resolve(image)};
  image.onload=()=>finish();image.onerror=()=>finish(new Error("Unable to read the selected QR image"));
  image.src=source;
 });
}

export async function decodeQRImageUrl(source,Detector=globalThis.BarcodeDetector,ImageClass=globalThis.Image){
 return decodeQR(await loadQRImage(source,ImageClass),Detector);
}

export async function decodeQRFile(file,{bitmapDecoder=globalThis.createImageBitmap,ImageClass=globalThis.Image,urlApi=globalThis.URL,Detector=globalThis.BarcodeDetector}={}){
 if(typeof bitmapDecoder==="function"){
  let bitmap;
  try{bitmap=await bitmapDecoder(file)}catch(error){if(typeof ImageClass!=="function")throw error;}
  if(bitmap){try{return await decodeQR(bitmap,Detector)}finally{bitmap.close?.()}}
 }
 if(typeof urlApi?.createObjectURL!=="function")throw new Error("Image decoding is unavailable on this device");
 const url=urlApi.createObjectURL(file);
 try{return await decodeQRImageUrl(url,Detector,ImageClass)}finally{urlApi.revokeObjectURL(url)}
}

function cameraRefusal(error){return /cancel|denied|permission/i.test(String(error?.message||error?.code||""));}
function unavailableScanner(error){return /not available|unavailable|not supported|unsupported|not implemented|unimplemented|google play services|module.*missing|service_missing|service_invalid|service_version_update_required/i.test(String(error?.message||error?.code||""));}
function qrValues(result){return (result?.barcodes||[]).map(code=>String(code?.rawValue??code?.displayValue??"")).filter(Boolean);}
async function scanCapturedQR(platform,scanner){
 const camera=platform.Plugins?.Camera;
 if(!camera?.getPhoto)throw new Error("Native camera fallback unavailable");
 const photo=await camera.getPhoto({quality:100,width:2048,height:2048,resultType:"uri",source:"CAMERA",saveToGallery:false,correctOrientation:true});
 if(photo.path&&scanner?.readBarcodesFromImage){
  try{return qrValues(await scanner.readBarcodesFromImage({path:photo.path,formats:["QR_CODE"]}));}
  catch(error){if(cameraRefusal(error))throw error;}
 }
 if(platform.getPlatform?.()==="android")throw new Error("Native QR decoding unavailable. Update the scanner and try again.");
 if(!photo.webPath)throw new Error("No readable camera image returned");
 return decodeQRImageUrl(photo.webPath);
}
export async function scanQR(platform=globalThis.Capacitor){
 const scanner=platform?.Plugins?.BarcodeScanner;
 if(!platform?.isNativePlatform?.())throw new Error("Native QR scanner unavailable");
 // iOS uses the system camera and local QR decoder, independent of Google scanner services.
 if(platform.getPlatform?.()==="ios")return scanCapturedQR(platform,null);
 if(scanner?.requestPermissions){
  const permission=await scanner.requestPermissions();
  if(!["granted","limited"].includes(permission.camera))throw new Error("Camera permission denied");
 }
 let nativeInterface=typeof scanner?.scan==="function";
 if(nativeInterface&&platform.getPlatform?.()==="android"&&scanner.isGoogleBarcodeScannerModuleAvailable){
  try{nativeInterface=(await scanner.isGoogleBarcodeScannerModuleAvailable()).available===true;}
  catch(error){if(cameraRefusal(error)||!unavailableScanner(error))throw error;nativeInterface=false;}
 }
 if(nativeInterface){
  try{return qrValues(await scanner.scan({formats:["QR_CODE"]}));}
  catch(error){if(cameraRefusal(error)||!unavailableScanner(error))throw error;}
 }
 return scanCapturedQR(platform,scanner);
}
export async function notificationPermission(platform=globalThis.Capacitor){
 const plugin=platform?.Plugins?.PushNotifications;
 if(!platform?.isNativePlatform?.()||!plugin)throw new Error("Native notifications unavailable");
 const status=await plugin.requestPermissions();
 return status.receive==="granted";
}

export async function pickDocument(platform=globalThis.Capacitor){
 const plugin=platform?.Plugins?.AcademyDownloads;
 if(platform?.getPlatform?.()!=="android"||!plugin?.pick)throw new Error("Native document picker unavailable");
 const result=await plugin.pick();
 if(result.cancelled)return null;
 const bytes=Uint8Array.from(atob(result.base64),c=>c.charCodeAt(0));
 return new File([bytes],result.filename,{type:result.mimeType});
}
