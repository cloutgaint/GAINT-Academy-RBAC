import {test} from "node:test";
import assert from "node:assert/strict";
import {createSession} from "../src/session.js";
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
test("native token never persists and old tokens are removed",()=>{const s=storage();s.setItem("gaint_token","old");const a=createSession({native:true,storage:s});assert.equal(a.getToken(),null);a.setToken("new");assert.equal(s.getItem("gaint_token"),null);assert.equal(a.getToken(),"new");assert.equal(createSession({native:true,storage:s}).getToken(),null)});
test("browser session persists and stale expiry cannot clear newer token",()=>{const s=storage();const a=createSession({native:false,storage:s});a.setToken("first");a.setToken("second");assert.equal(a.clearToken("first"),false);assert.equal(createSession({native:false,storage:s}).getToken(),"second");assert.equal(a.clearToken(),true);assert.equal(a.getToken(),null)});
