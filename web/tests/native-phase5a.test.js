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

import {parseNativeLink,attachNativeLinks} from "../src/native-links.js";
import {pickDocument} from "../src/native-tools.js";
test("only explicit application routes accepted",()=>{
 for(const route of ["inbox","documents","exams"])assert.equal(parseNativeLink("gaintacademy://"+route),route);
 for(const raw of ["gaintacademy://exams?token=x","https://example.com","gaintacademy://documents/123"])assert.equal(parseNativeLink(raw),null);
});
test("picker cancellation is not an upload",async()=>{
 assert.equal(await pickDocument({getPlatform:()=>"android",Plugins:{AcademyDownloads:{pick:async()=>({cancelled:true})}}}),null);
});
