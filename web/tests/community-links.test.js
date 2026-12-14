import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resourceURL,openResource} from '../src/community-links.js';
test('resource links reject executable, credential-bearing and local-device URLs',()=>{
 for(const url of ['javascript:alert(1)','file:///secret','http://example.org','https://user:pass@example.org','https://localhost.','https://127.0.0.1','https://10.2.1.1','https://192.168.1.2','https://172.16.1.2','https://[::1]','https://example.org:8000'])assert.throws(()=>resourceURL(url));
 assert.equal(resourceURL('https://example.org/lesson?topic=math'),'https://example.org/lesson?topic=math');
});
test('native links open only through the browser plugin and never receive credentials',async()=>{
 let payload;
 const platform={isNativePlatform:()=>true,Plugins:{Browser:{open:async value=>{payload=value;return {opened:true}}}}};
 assert.equal((await openResource('https://example.org',{platform,getToken:()=> 'session',expectedToken:'session'})).opened,true);
 assert.deepEqual(payload,{url:'https://example.org/'});
 await assert.rejects(openResource('https://example.org',{platform,getToken:()=> 'new',expectedToken:'old'}),/Session changed/);
});
test('missing native Browser never falls back into a privileged WebView',async()=>{
 await assert.rejects(openResource('https://example.org',{platform:{isNativePlatform:()=>true,Plugins:{}},getToken:()=> 'session',expectedToken:'session'}),/Update the app/);
});
