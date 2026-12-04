export async function captureDocument(platform=globalThis.Capacitor){
 const camera=platform?.Plugins?.Camera;
 if(!platform?.isNativePlatform?.()||!camera)throw new Error("Native camera unavailable");
 const result=await camera.getPhoto({quality:80,resultType:"uri",source:"CAMERA",saveToGallery:false,correctOrientation:true});
 if(!result.webPath)throw new Error("No image returned");
 return result.webPath;
}
export async function decodeQR(source, Detector=globalThis.BarcodeDetector){
 if(!Detector)throw new Error("QR decoding is not supported on this device");
 const detector=new Detector({formats:["qr_code"]});
 const codes=await detector.detect(source);
 return codes.map(c=>String(c.rawValue)).filter(Boolean);
}
export async function scanQR(platform=globalThis.Capacitor){
 const scanner=platform?.Plugins?.BarcodeScanner;
 if(!platform?.isNativePlatform?.()||!scanner)throw new Error("Native QR scanner unavailable");
 const permission=await scanner.requestPermissions();
 if(!["granted","limited"].includes(permission.camera))throw new Error("Camera permission denied");
 const result=await scanner.scan({formats:["QR_CODE"]});
 return (result.barcodes||[]).map(x=>String(x.rawValue||x.displayValue||"")).filter(Boolean);
}
export async function notificationPermission(platform=globalThis.Capacitor){
 const plugin=platform?.Plugins?.PushNotifications;
 if(!platform?.isNativePlatform?.()||!plugin)throw new Error("Native notifications unavailable");
 const status=await plugin.requestPermissions();
 return status.receive==="granted";
}
