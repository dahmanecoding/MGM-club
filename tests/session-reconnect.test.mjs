import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { inspectSession, needsSessionCheck } from "../src/session-reconnect.js";

const source = readFileSync(new URL("../src/main.js",import.meta.url), "utf8");
const bootstrap = source.slice(source.indexOf("async function checkInitialSession()"),source.indexOf("\nvoid checkInitialSession();"));

test("an interrupted /token refresh is distinct from a genuinely absent or revoked session", async () => {
  for (const error of [{name:"AuthRetryableFetchError",status:503},{status:429},{status:0}]) {
    assert.deepEqual(await inspectSession({getSession:async()=>({data:{session:null},error})}),{ready:false,user:null});
  }
  assert.deepEqual(await inspectSession({getSession:async()=>{throw Error("offline");}}),{ready:false,user:null});
  assert.deepEqual(await inspectSession({getSession:async()=>({data:{session:null},error:null})}),{ready:true,user:null});
  for (const error of [{name:"AuthSessionMissingError"},{code:"refresh_token_not_found"},{code:"session_expired"}]) {
    assert.deepEqual(await inspectSession({getSession:async()=>({data:{session:null},error})}),{ready:true,user:null});
  }
});

test("protected routes wait for initial session recovery, while public routes remain accessible", () => {
  for (const route of ["profile","dashboard","account","reset","table","table/day/id","my-heroes","my-heroes/new","hero-diary/match/id","glory/forest","report/id","admin"]) assert.equal(needsSessionCheck(route),true,route);
  for (const route of ["home","games","contact","heroes","privacy","archive"]) assert.equal(needsSessionCheck(route),false,route);
});

function harness({hash="#profile",hidden=false,online=true,results=[]}={}) {
  const timers=[], renders=[], calls=[];
  const globals={
    authReady:false,authCheckFailed:false,authCheckPending:false,authRetryTimer:null,
    authEventVersion:0,currentUser:null,renderedView:"",passwordRecoveryLanding:false,
    location:{hash},document:{hidden},navigator:{onLine:online},supabase:{auth:{
      getSession:async()=>{calls.push("getSession");const result=results.shift();return await result;}
    }},
    inspectSession,setTimeout:fn=>{timers.push(fn);return timers.length;},
    clearTimeout:()=>{},loadCurrentStaff:async()=>{},renderForHash:()=>{
      renders.push(globals.location.hash);
      globals.renderedView=globals.authReady?"rendered":"auth-reconnecting";
    }
  };
  runInNewContext(bootstrap,globals);
  return {globals,timers,renders,calls,check:()=>globals.checkInitialSession()};
}
const unavailable={data:{session:null},error:{name:"AuthRetryableFetchError",status:503}};
const member={data:{session:{user:{id:"member"}}},error:null};

test("a cold PWA launch with an expired token retries without leaving the intended route",async()=>{
  const h=harness({hash:"#table/day/123",results:[unavailable,member]});
  await h.check();
  assert.equal(h.globals.authReady,false);
  assert.equal(h.globals.authCheckFailed,true);
  assert.equal(h.globals.location.hash,"#table/day/123");
  assert.equal(h.timers.length,1);
  await h.check();
  assert.equal(h.globals.authReady,true);
  assert.equal(h.globals.currentUser.id,"member");
  assert.equal(h.globals.location.hash,"#table/day/123");
  await h.check();
  assert.equal(h.calls.length,2);
});
test("hidden/offline startup waits for a real return rather than polling in the background",async()=>{
  for (const opts of [{hidden:true},{online:false}]) {
    const h=harness({...opts,results:[unavailable,member]});
    await h.check();
    assert.equal(h.timers.length,0);
    h.globals.document.hidden=false; h.globals.navigator.onLine=true;
    await h.check();
    assert.equal(h.globals.currentUser.id,"member");
  }
});
test("overlapping foreground and online checks do not request two simultaneous refreshes",async()=>{
  let resolve;
  const h=harness({results:[new Promise(r=>resolve=r)]});
  const first=h.check(); await h.check(); assert.equal(h.calls.length,1);
  resolve(member); await first; assert.equal(h.globals.authReady,true);
});
test("an actual sign-out during an outstanding startup read is not undone by a stale session",async()=>{
  let resolve;
  const h=harness({results:[new Promise(r=>resolve=r)]});
  const first=h.check(); h.globals.authEventVersion++; h.globals.currentUser=null;
  resolve(member); await first;
  assert.equal(h.globals.authReady,true);
  assert.equal(h.globals.currentUser,null);
});
