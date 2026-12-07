import { test } from "node:test";
import assert from "node:assert/strict";
import { documentType, saveDownload } from "../src/downloads.js";

const pdf = () => new Blob(["%PDF-1.7\nfixture"], { type: "application/pdf" });
test("document filenames and MIME types reject paths, executable content and mismatches", () => {
  for (const filename of ["../report.pdf", "/report.pdf", "report\\x.pdf", "bad\n.pdf", "page.html", ".hidden.pdf"]) assert.throws(() => documentType(filename, "application/pdf"));
  assert.throws(() => documentType("report.pdf", "application/json"));
  assert.equal(documentType("report.pdf", "application/octet-stream"), "application/pdf");
  assert.equal(documentType("ప్రగతి.pdf", "application/pdf"), "application/pdf");
  assert.equal(documentType("Parent's report (final).pdf", "application/pdf"), "application/pdf");
  assert.equal(documentType("(Teacher’s notes).pdf", "application/pdf"), "application/pdf");
  assert.equal(documentType("a".repeat(160)+".pdf", "application/pdf"), "application/pdf");
});
test("native PDF handling passes bytes and type without URLs or credentials", async () => {
  let received;
  const platform = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { AcademyDownloads: { open: async payload => { received = payload; return { opened: true }; } } } };
  assert.equal((await saveDownload(pdf(), "report.pdf", { platform, getToken: () => "session" })).opened, true);
  assert.deepEqual(Object.keys(received).sort(), ["base64", "filename", "mimeType"]);
  assert.equal(atob(received.base64), "%PDF-1.7\nfixture");
});
test("native failures never fall back to an unsupported WebView anchor", async () => {
  for (const platform of [{ isNativePlatform: () => true, getPlatform: () => "ios" }, { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} }]) {
    await assert.rejects(saveDownload(pdf(), "report.pdf", { platform }), /unavailable/);
  }
});
test("invalid or oversized bytes cannot reach a native viewer", async () => {
  let calls = 0;
  const platform = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { AcademyDownloads: { open: () => { calls++; } } } };
  await assert.rejects(saveDownload(new Blob(["not PDF"], { type: "application/pdf" }), "report.pdf", { platform, getToken: () => "session" }), /content/);
  await assert.rejects(saveDownload({ size: 21 * 1024 * 1024, arrayBuffer: () => { throw new Error("must not read"); } }, "report.pdf", { platform, getToken: () => "session" }), /20 MB/);
  assert.equal(calls, 0);
});

test("stale API responses are refused on both native and browser platforms", async () => {
  for (const platform of [{ isNativePlatform: () => false }, { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { AcademyDownloads: { open: () => { throw new Error("must not open"); } } } }]) {
    await assert.rejects(saveDownload(pdf(), "report.pdf", { platform, expectedToken: "previous", getToken: () => "current" }), /Session changed/);
  }
});

test("logout during asynchronous blob conversion cannot open a document", async () => {
  let token = "current", calls = 0;
  const platform = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { AcademyDownloads: { open: () => { calls++; } } } };
  const bytes = new TextEncoder().encode("%PDF-1.7");
  const blob = { type: "application/pdf", size: bytes.length, arrayBuffer: async () => { token = null; return bytes.buffer; } };
  await assert.rejects(saveDownload(blob, "report.pdf", { platform, getToken: () => token }), /Session changed/);
  assert.equal(calls, 0);
});
test("browser downloads use a temporary Blob URL and revoke it after clicking", async () => {
  let clicked = false, removed = false, revoked;
  const anchor = { click: () => { clicked = true; }, remove: () => { removed = true; } };
  const URL = { createObjectURL: () => "blob:private", revokeObjectURL: value => { revoked = value; } };
  const result = await saveDownload(pdf(), "report.pdf", { platform: { isNativePlatform: () => false }, document: { body: { appendChild() {} }, createElement: () => anchor }, URL, schedule: callback => callback() });
  assert.equal(result.downloaded, true); assert.equal(clicked, true); assert.equal(removed, true); assert.equal(revoked, "blob:private");
  assert.equal(anchor.download, "report.pdf");
});

test("learning material MP4 and MP3 files retain native support with signature checks", async () => {
  const opened=[];
  const platform={isNativePlatform:()=>true,getPlatform:()=>"android",Plugins:{AcademyDownloads:{open:async payload=>{opened.push(payload);return {opened:true}}}}};
  for(const [filename,type,bytes] of [
    ["Lesson (1).mp4","video/mp4",[0,0,0,20,102,116,121,112,105,115,111,109]],
    ["Teacher's narration.mp3","audio/mpeg",[73,68,51,4,0,0,0,0,0,0]],
    ["Narration frame.mp3","audio/mpeg",[255,251,144,0]],
  ])assert.equal((await saveDownload(new Blob([new Uint8Array(bytes)],{type}),filename,{platform,getToken:()=>"session"})).opened,true);
  assert.deepEqual(opened.map(item=>item.mimeType),["video/mp4","audio/mpeg","audio/mpeg"]);
  await assert.rejects(saveDownload(new Blob(["not video"],{type:"video/mp4"}),"Lesson.mp4",{platform,getToken:()=>"session"}),/content/);
  await assert.rejects(saveDownload(new Blob([new Uint8Array([255,255,255,255])],{type:"audio/mpeg"}),"Lesson.mp3",{platform,getToken:()=>"session"}),/content/);
});

test("native sharing forwards validated bytes and explicit action only", async () => {
  let payload;
  const platform = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { AcademyDownloads: { open: async value => { payload = value; return { shared: true }; } } } };
  assert.equal((await saveDownload(pdf(), "report.pdf", { platform, action: "share", getToken: () => "session" })).shared, true);
  assert.deepEqual(Object.keys(payload).sort(), ["action", "base64", "filename", "mimeType"]);
  assert.equal(payload.action, "share");
  await assert.rejects(saveDownload(pdf(), "report.pdf", { platform, action: "share", expectedToken: "old", getToken: () => "new" }), /Session changed/);
  assert.equal((await saveDownload(pdf(), "report.pdf", { platform: {...platform, getPlatform: () => "android"}, action: "share", getToken: () => "session" })).shared, true);
});

test("native certificate ZIP uses the secure share sheet on both platforms", async () => {
  const bytes=Uint8Array.from(atob("UEsDBBQAAAAIAO+Ih12e+c4IFAAAABIAAAARAAAAY2VydGlmaWNhdGUtMS5wZGZTDXBx0zXUM+cqzcssUShJLS4BAFBLAQIUABQAAAAIAO+Ih12e+c4IFAAAABIAAAARAAAAAAAAAAAAAACAAQAAAABjZXJ0aWZpY2F0ZS0xLnBkZlBLBQYAAAAAAQABAD8AAABDAAAAAAA="),c=>c.charCodeAt(0));
  for(const os of ["android","ios"]){
    let payload;
    const platform={isNativePlatform:()=>true,getPlatform:()=>os,Plugins:{AcademyDownloads:{open:async value=>{payload=value;return {opened:true}}}}};
    assert.equal((await saveDownload(new Blob([bytes],{type:"application/zip"}),"certificates.zip",{platform,getToken:()=>"session"})).opened,true);
    assert.equal(payload.action,"share");assert.equal(payload.mimeType,"application/zip");
    assert.deepEqual(Object.keys(payload).sort(),["action","base64","filename","mimeType"]);
    await assert.rejects(saveDownload(new Blob(["not a ZIP"],{type:"application/zip"}),"certificates.zip",{platform,getToken:()=>"session"}),/content/);
  }
});
