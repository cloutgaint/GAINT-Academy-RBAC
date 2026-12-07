import test from "node:test";
import assert from "node:assert/strict";
import {startAutomaticSync} from "../src/automatic-sync.js";
test("page restoration retries and cleanup removes the listener",async()=>{const events=new EventTarget();let calls=0;const stop=startAutomaticSync({events,document:new EventTarget(),sync:async()=>{calls++},interval:()=>1,cancel:()=>{}});await Promise.resolve();events.dispatchEvent(new Event("pageshow"));await Promise.resolve();assert.equal(calls,2);stop();events.dispatchEvent(new Event("pageshow"));assert.equal(calls,2);});
