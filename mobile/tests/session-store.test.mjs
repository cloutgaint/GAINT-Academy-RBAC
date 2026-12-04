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
