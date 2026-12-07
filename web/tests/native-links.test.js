import {test} from "node:test";
import assert from "node:assert/strict";
import {parseNativeLink,attachNativeLinks} from "../src/native-links.js";
test("only inbox links are accepted",()=>{
 assert.equal(parseNativeLink("gaintacademy://inbox"),"inbox");
 for(const link of ["https://example.com","gaintacademy://inbox?token=secret","gaintacademy://admin","gaintacademy://inbox#other","gaintacademy://user@inbox"]) assert.equal(parseNativeLink(link),null);
});
test("native navigation requires authorization and stops after disposal",async()=>{
 let listener, count=0, allowed=false;
 const stop=attachNativeLinks({plugin:{addListener:async(_,fn)=>{listener=fn;return {remove:async()=>{}}},getLaunchUrl:async()=>null},authorized:()=>allowed,open:()=>count++});
 await Promise.resolve();
 listener({url:"gaintacademy://inbox"});assert.equal(count,0);
 allowed=true;listener({url:"gaintacademy://inbox"});assert.equal(count,1);
 stop();listener({url:"gaintacademy://inbox"});assert.equal(count,1);
});
