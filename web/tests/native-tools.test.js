import {test} from "node:test";import assert from "node:assert/strict";import {captureDocument,decodeQR,notificationPermission} from "../src/native-tools.js";
test("camera requires native plugin",async()=>assert.rejects(captureDocument({isNativePlatform:()=>false}),/unavailable/));
test("camera returns local preview",async()=>assert.equal(await captureDocument({isNativePlatform:()=>true,Plugins:{Camera:{getPhoto:async o=>{assert.equal(o.saveToGallery,false);return {webPath:"local-preview"}}}}}),"local-preview"));
test("QR data returned as text",async()=>assert.deepEqual(await decodeQR({},class{async detect(){return [{rawValue:"https://example.com"}]}}),["https://example.com"]));
test("notification denial respected",async()=>assert.equal(await notificationPermission({isNativePlatform:()=>true,Plugins:{PushNotifications:{requestPermissions:async()=>({receive:"denied"})}}}),false));
