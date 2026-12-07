import {test} from "node:test";import assert from "node:assert/strict";import {createSession,withSecurePersistence} from "../src/session.js";
const storage=()=>({getItem:()=>null,removeItem:()=>{}});
test("secure persistence restores and clears token",async()=>{let saved;const p={save:async({token})=>{saved=token},restore:async()=>({token:saved}),clear:async()=>{saved=null}};const make=()=>withSecurePersistence(createSession({native:true,storage:storage()}),p);const a=make();await a.setToken("abc");const b=make();assert.equal(await b.restore(),"abc");await b.clearToken();assert.equal(await make().restore(),null)});
test("failed secure save does not authenticate",async()=>{const a=withSecurePersistence(createSession({native:true,storage:storage()}),{save:async()=>{throw Error("failed")}});await assert.rejects(a.setToken("abc"));assert.equal(a.getToken(),null)});
test("stale secure clear preserves newer token",async()=>{let cleared=false;const a=withSecurePersistence(createSession({native:true,storage:storage()}),{save:async()=>{},clear:async()=>{cleared=true}});await a.setToken("new");assert.equal(await a.clearToken("old"),false);assert.equal(cleared,false)});

test("native startup removes legacy refresh credentials",()=>{
 const values=new Map([["gaint_token","old"],["gaint_refresh_token","old-refresh"],["gaint_user","old-user"]]);
 const a=createSession({native:true,storage:{removeItem:k=>values.delete(k)}});
 assert.equal(values.size,0);assert.equal(a.getRefreshToken(),null);
});
test("access-only replacement drops previous refresh credential",async()=>{
 let saved;const p={save:async v=>{saved=v},restore:async()=>saved,clear:async()=>{saved={}}};
 const a=withSecurePersistence(createSession({native:true,storage:storage()}),p);
 await a.setTokens("old","old-refresh");await a.setToken("new");
 assert.equal(a.getToken(),"new");assert.equal(a.getRefreshToken(),null);
 await a.restore();assert.equal(a.getRefreshToken(),null);
});
test("malformed restored credentials clear the session",async()=>{
 let cleared=false;const p={save:async()=>{},restore:async()=>({token:"new",refreshToken:42}),clear:async()=>{cleared=true}};
 const a=withSecurePersistence(createSession({native:true,storage:storage()}),p);
 await a.setTokens("old","refresh");assert.equal(await a.restore(),null);
 assert.equal(a.getRefreshToken(),null);assert.equal(cleared,true);
});
test("failed native restoration clears in-memory credentials",async()=>{
 const a=withSecurePersistence(createSession({native:true,storage:storage()}),{save:async()=>{},restore:async()=>{throw Error("unavailable")}});
 await a.setTokens("old","refresh");await assert.rejects(a.restore());
 assert.equal(a.getToken(),null);assert.equal(a.getRefreshToken(),null);
});
