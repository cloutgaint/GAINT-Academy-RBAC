import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {captureDocument,decodeQR,decodeQRFile,notificationPermission,scanQR} from "../src/native-tools.js";
test("camera requires native plugin",async()=>assert.rejects(captureDocument({isNativePlatform:()=>false}),/unavailable/));
test("camera returns local preview",async()=>assert.equal(await captureDocument({isNativePlatform:()=>true,Plugins:{Camera:{getPhoto:async o=>{assert.equal(o.saveToGallery,false);return {webPath:"local-preview"}}}}}),"local-preview"));
test("QR data returned as text",async()=>assert.deepEqual(await decodeQR({},class{async detect(){return [{rawValue:"https://example.com"}]}}),["https://example.com"]));
test("notification denial respected",async()=>assert.equal(await notificationPermission({isNativePlatform:()=>true,Plugins:{PushNotifications:{requestPermissions:async()=>({receive:"denied"})}}}),false));

function qrImage(){
 const fixture=JSON.parse(readFileSync(new URL("./fixtures/qr-fallback.json",import.meta.url),"utf8"));
 const scale=4,width=(fixture.rows.length+8)*scale,data=new Uint8ClampedArray(width*width*4).fill(255);
 fixture.rows.forEach((row,y)=>[...row].forEach((cell,x)=>{if(cell!=="1")return;for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const i=(((y+4)*scale+dy)*width+(x+4)*scale+dx)*4;data[i]=data[i+1]=data[i+2]=0;}}));
 return {fixture,source:{width,height:width,data}};
}
test("missing BarcodeDetector decodes an actual independently encoded QR image",async()=>{
 const {fixture,source}=qrImage();assert.deepEqual(await decodeQR(source,null),[fixture.payload]);
});
test("unsupported BarcodeDetector falls back to actual local QR decoding",async()=>{
 const {fixture,source}=qrImage();
 assert.deepEqual(await decodeQR(source,class{async detect(){const error=new Error("format unsupported");error.name="NotSupportedError";throw error}}),[fixture.payload]);
});
test("fallback returns no code for an image without QR data",async()=>{
 assert.deepEqual(await decodeQR({width:64,height:64,data:new Uint8ClampedArray(64*64*4).fill(255)},null),[]);
});
function platform(scanner,camera){return {isNativePlatform:()=>true,getPlatform:()=>"android",Plugins:{BarcodeScanner:scanner,Camera:camera}};}
test("missing Google scan module uses native camera and bundled ML Kit image reader",async()=>{
 let scanned=false,captured=false,read=false;
 const scanner={requestPermissions:async()=>({camera:"granted"}),isGoogleBarcodeScannerModuleAvailable:async()=>({available:false}),scan:async()=>{scanned=true},readBarcodesFromImage:async options=>{read=true;assert.deepEqual(options,{path:"file:///private/qr.jpg",formats:["QR_CODE"]});return {barcodes:[{rawValue:"verified-code"}]}}};
 const camera={getPhoto:async options=>{captured=true;assert.equal(options.saveToGallery,false);return {path:"file:///private/qr.jpg"}}};
 assert.deepEqual(await scanQR(platform(scanner,camera)),["verified-code"]);assert.equal(scanned,false);assert.equal(captured,true);assert.equal(read,true);
});
test("native scan availability errors fall back without requiring BarcodeDetector",async()=>{
 const scanner={requestPermissions:async()=>({camera:"granted"}),scan:async()=>{throw Error("Google Play Services unavailable")},readBarcodesFromImage:async()=>({barcodes:[{displayValue:"native-fallback"}]})};
 assert.deepEqual(await scanQR(platform(scanner,{getPhoto:async()=>({path:"content://camera/photo"})})),["native-fallback"]);
});
test("native scan cancellation never opens a second camera",async()=>{
 let captured=false;
 const scanner={requestPermissions:async()=>({camera:"granted"}),scan:async()=>{throw Error("scan canceled.")}};
 await assert.rejects(scanQR(platform(scanner,{getPhoto:async()=>{captured=true}})),/canceled/);assert.equal(captured,false);
});
test("native camera denial stops scanning and fallback",async()=>{
 let scanned=false,captured=false;
 const scanner={requestPermissions:async()=>({camera:"denied"}),scan:async()=>{scanned=true}};
 await assert.rejects(scanQR(platform(scanner,{getPhoto:async()=>{captured=true}})),/permission denied/);assert.equal(scanned,false);assert.equal(captured,false);
});

test("QR file bitmap is closed after real QR decoding",async()=>{
 const {fixture,source}=qrImage();let closed=false;
 const codes=await decodeQRFile({}, {bitmapDecoder:async()=>({...source,close:()=>{closed=true}}),Detector:null});
 assert.deepEqual(codes,[fixture.payload]);assert.equal(closed,true);
});
test("QR bitmap resources are closed on decoding failure",async()=>{
 let closed=false;
 await assert.rejects(decodeQRFile({}, {bitmapDecoder:async()=>({width:0,height:0,close:()=>{closed=true}}),Detector:null}),/readable QR image/);
 assert.equal(closed,true);
});
test("old WebView image loading needs neither createImageBitmap nor Image.decode and revokes its URL",async()=>{
 const {fixture,source}=qrImage();const revoked=[];
 class LegacyImage{constructor(){Object.assign(this,source)}set src(value){assert.equal(value,"blob:qr-local");queueMicrotask(()=>this.onload?.())}}
 const codes=await decodeQRFile({}, {bitmapDecoder:null,ImageClass:LegacyImage,urlApi:{createObjectURL:()=>"blob:qr-local",revokeObjectURL:value=>revoked.push(value)},Detector:null});
 assert.deepEqual(codes,[fixture.payload]);assert.deepEqual(revoked,["blob:qr-local"]);
});
test("unsupported bitmap creation falls back to Image load events",async()=>{
 const {fixture,source}=qrImage();let revoked=false;
 class LegacyImage{constructor(){Object.assign(this,source)}set src(value){queueMicrotask(()=>this.onload?.())}}
 const codes=await decodeQRFile({}, {bitmapDecoder:async()=>{throw Error("Bitmap unavailable")},ImageClass:LegacyImage,urlApi:{createObjectURL:()=>"blob:local",revokeObjectURL:()=>{revoked=true}},Detector:null});
 assert.deepEqual(codes,[fixture.payload]);assert.equal(revoked,true);
});
test("failed Image load revokes the local file URL",async()=>{
 let revoked=false;
 class BrokenImage{set src(value){queueMicrotask(()=>this.onerror?.())}}
 await assert.rejects(decodeQRFile({}, {bitmapDecoder:null,ImageClass:BrokenImage,urlApi:{createObjectURL:()=>"blob:broken",revokeObjectURL:()=>{revoked=true}},Detector:null}),/Unable to read/);
 assert.equal(revoked,true);
});

test("iOS QR camera cancellation never invokes Google scanner",async()=>{
 let captures=0;
 const ios={isNativePlatform:()=>true,getPlatform:()=>"ios",Plugins:{
  BarcodeScanner:{requestPermissions:async()=>assert.fail("Unexpected scanner permission"),scan:async()=>assert.fail("Unexpected scanner")},
  Camera:{getPhoto:async options=>{captures++;assert.equal(options.saveToGallery,false);throw new Error("User cancelled");}}
 }};
 await assert.rejects(scanQR(ios),/cancelled/);
 assert.equal(captures,1);
});
test("iOS QR camera rejects missing local preview",async()=>{
 const ios={isNativePlatform:()=>true,getPlatform:()=>"ios",Plugins:{Camera:{getPhoto:async()=>({})}}};
 await assert.rejects(scanQR(ios),/No readable camera image/);
});
