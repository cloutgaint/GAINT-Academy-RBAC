import assert from "node:assert/strict";
import test from "node:test";
import {createSessionStore} from "../src/session-store.mjs";

function memoryStorage({failSet=false}={}){
  const values=new Map();
  return {
    values,
    get:async key=>values.get(key)??null,
    set:async(key,value)=>{if(failSet)throw new Error("storage failed");values.set(key,value);},
    delete:async key=>{values.delete(key);},
  };
}

test("persists and restores both session tokens",async()=>{
  const storage=memoryStorage();
  const first=createSessionStore({storage});
  await first.setTokens("access","refresh");
  const restored=createSessionStore({storage});
  assert.equal(await restored.restore(),"access");
  assert.equal(restored.getRefreshToken(),"refresh");
});

test("clear removes both tokens and expected-token guard prevents stale logout",async()=>{
  const storage=memoryStorage();
  const store=createSessionStore({storage});
  await store.setTokens("new-access","new-refresh");
  assert.equal(await store.clear("old-access"),false);
  assert.equal(store.getAccessToken(),"new-access");
  assert.equal(await store.clear("new-access"),true);
  assert.equal(storage.values.size,0);
});

test("partial secure-storage failure fails closed",async()=>{
  const storage=memoryStorage({failSet:true});
  const store=createSessionStore({storage});
  await assert.rejects(store.setTokens("access","refresh"),/storage failed/);
  assert.equal(store.getAccessToken(),null);
  assert.equal(store.getRefreshToken(),null);
  assert.equal(storage.values.size,0);
});

test("failed restore clears an existing in-memory session",async()=>{
 const storage=memoryStorage();const store=createSessionStore({storage});
 await store.setTokens("access","refresh");
 storage.get=async()=>{throw Error("read failed")};
 await assert.rejects(store.restore(),/read failed/);
 assert.equal(store.getAccessToken(),null);assert.equal(store.getRefreshToken(),null);
});
test("failed deletion immediately clears in-memory credentials",async()=>{
 const storage=memoryStorage();const store=createSessionStore({storage});
 await store.setTokens("access","refresh");
 storage.delete=async()=>{throw Error("delete failed")};
 await assert.rejects(store.clear(),/delete failed/);
 assert.equal(store.getAccessToken(),null);assert.equal(store.getRefreshToken(),null);
});
test("malformed persisted token pair is rejected",async()=>{
 const storage=memoryStorage();storage.values.set("gaint_access_token",123);
 storage.values.set("gaint_refresh_token","refresh");
 const store=createSessionStore({storage});assert.equal(await store.restore(),null);
 assert.equal(store.getRefreshToken(),null);
});
