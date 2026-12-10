import {test} from "node:test";
import assert from "node:assert/strict";
import {saveDownload} from "../src/downloads.js";
import {captureDocument,scanQR} from "../src/native-tools.js";
test("Android PDF save and print use native bridge",async()=>{
 const calls=[];const platform={isNativePlatform:()=>true,getPlatform:()=>"android",Plugins:{AcademyDownloads:{open:async x=>calls.push(x)}}};
 for(const action of ["save","print"])await saveDownload(new Blob(["%PDF-1.4"],{type:"application/pdf"}),"ticket.pdf",{platform,action,getToken:()=>"token"});
 assert.deepEqual(calls.map(x=>x.action),["save","print"]);
});
test("denied camera permission does not launch capture",async()=>{
 const platform={isNativePlatform:()=>true,Plugins:{Camera:{requestPermissions:async()=>({camera:"denied"}),getPhoto:async()=>assert.fail()}}};
 await assert.rejects(captureDocument(platform),/permission denied/);
});
test("Android does not silently fall back to WebView QR decoding",async()=>{
 const platform={isNativePlatform:()=>true,getPlatform:()=>"android",Plugins:{Camera:{getPhoto:async()=>({webPath:"file"})}}};
 await assert.rejects(scanQR(platform),/Native QR decoding unavailable/);
});
