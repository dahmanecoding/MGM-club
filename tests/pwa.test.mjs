import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const manifest=JSON.parse(await readFile('public/manifest.webmanifest','utf8'));
const source=await readFile('dist/sw.js','utf8');
test('installed launch and offline shell include the built application',async()=>{
 assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/?app=1#home');
 const handlers={};let precache;
 const context={self:{location:{origin:'https://mgm.example'},addEventListener:(name,handler)=>handlers[name]=handler},caches:{open:async()=>({addAll:async files=>{precache=files;}})}};
 vm.runInNewContext(source,context);
 let pending;handlers.install({waitUntil:p=>pending=p});await pending;
 assert.ok(precache.some(p=>p.startsWith('/assets/')&&p.endsWith('.js')));
 assert.ok(precache.includes('/mgm-realm-map.webp'));
 assert.ok(precache.some(p=>p.endsWith('.ttf')));
});
test('service worker leaves Supabase requests and writes on the network',()=>{
 const handlers={};vm.runInNewContext(source,{self:{location:{origin:'https://mgm.example'},addEventListener:(n,h)=>handlers[n]=h},URL});
 let intercepted=false;const respondWith=()=>intercepted=true;
 handlers.fetch({request:{url:'https://project.supabase.co/rest/v1/game_days',method:'GET'},respondWith});
 handlers.fetch({request:{url:'https://mgm.example/api/anything',method:'POST'},respondWith});
 assert.equal(intercepted,false);
});
test('offline navigation falls back to cached shell',async()=>{
 const handlers={};const shell={ok:true};
 vm.runInNewContext(source,{self:{location:{origin:'https://mgm.example'},addEventListener:(n,h)=>handlers[n]=h},URL,fetch:async()=>{throw Error('offline')},caches:{match:async key=>key==='/'?shell:null},Response});
 let response;handlers.fetch({request:{url:'https://mgm.example/?app=1',method:'GET',mode:'navigate'},respondWith:p=>response=p});assert.equal(await response,shell);
});
