import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const main = readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
const callback = main.slice(main.indexOf("supabase.auth.onAuthStateChange("),main.indexOf("\n\nconst appNav"));
const staffLookup = main.slice(main.indexOf("async function loadCurrentStaff()"),main.indexOf("\n\nfunction profilePanel()"));

function sessionHarness({hash="#profile",userId}={}) {
  const tasks=[], calls=[], render=[];
  let listener, resolveStaff;
  const db = {select:()=>db,eq:(_key,id)=>{calls.push(id);return db;},maybeSingle:()=>new Promise(resolve=>{resolveStaff=resolve;})};
  const globals = {
    currentUser:userId?{id:userId}:null,currentStaff:userId?{role:"admin"}:null,staffAccessError:null,
    staffSessionVersion:0,recoveryMemberId:null,authEventVersion:0,renderedView:"test",location:{hash},
    supabase:{auth:{onAuthStateChange:fn=>{listener=fn;}},from:()=>db},
    setTimeout:fn=>tasks.push(fn),renderForHash:()=>render.push(globals.location.hash),
    parseHeroRoute:()=>null,parseTableRoute:id=>id.startsWith("table"),parseGloryPlaceRoute:()=>null,
    parseBattlePhotoRoute:()=>null,parseHeroDiaryRoute:()=>null,
  };
  runInNewContext(staffLookup+"\n"+callback,globals);
  return {globals,tasks,calls,render,send:(event,id)=>listener(event,id?{user:{id}}:null),flush:()=>{while(tasks.length)tasks.shift()();},finishStaff:()=>resolveStaff({data:{role:"admin"},error:null})};
}

test("initial signed-in session defers all API calls and rendering to a later task",()=>{
  const h=sessionHarness();
  assert.equal(h.send("INITIAL_SESSION","alice"),undefined);
  assert.deepEqual(h.calls,[]);
  assert.deepEqual(h.render,[]);
  h.flush();
  assert.deepEqual(h.calls,["alice"]);
  assert.deepEqual(h.render,["#profile"]);
});
test("token renewal and same-user foreground events keep the current table draft mounted",()=>{
  const h=sessionHarness({hash:"#table",userId:"alice"});
  h.send("TOKEN_REFRESHED","alice");
  h.send("SIGNED_IN","alice");
  assert.equal(h.tasks.length,0);
  assert.deepEqual(h.calls,[]);
  assert.deepEqual(h.render,[]);
  assert.equal(h.globals.currentUser.id,"alice");
});
test("a real sign-out clears staff immediately and rerenders the protected route later",()=>{
  const h=sessionHarness({userId:"alice"});
  h.send("SIGNED_OUT");
  assert.equal(h.globals.currentStaff,null);
  assert.deepEqual(h.render,[]);
  h.flush();
  assert.deepEqual(h.calls,[]);
  assert.deepEqual(h.render,["#profile"]);
});
test("queued callbacks and in-flight staff responses cannot restore a previous session", async ()=>{
  const h=sessionHarness();
  h.send("SIGNED_IN","alice");
  h.flush();
  h.send("SIGNED_OUT");
  h.send("SIGNED_IN","alice");
  h.finishStaff();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(h.globals.currentStaff,null);
  h.flush();
  assert.deepEqual(h.calls,["alice","alice"]);
  assert.deepEqual(h.render,["#profile","#profile"]);
});
test("password recovery still routes to reset, outside the auth callback",()=>{
  const h=sessionHarness({hash:"#account"});
  h.send("PASSWORD_RECOVERY","alice");
  h.send("TOKEN_REFRESHED","alice");
  assert.equal(h.globals.location.hash,"#account");
  h.flush();
  assert.equal(h.globals.location.hash,"reset");
});

test("a null INITIAL_SESSION event is not treated as an explicit logout",()=>{
  const h=sessionHarness({userId:"alice"});
  h.send("INITIAL_SESSION");
  assert.equal(h.globals.currentUser.id,"alice");
  assert.equal(h.tasks.length,0);
});
