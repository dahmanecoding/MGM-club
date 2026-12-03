import test from "node:test";
import assert from "node:assert/strict";
import { parseHeroDiaryRoute, heroDiaryPayload, escapeDiary } from "../src/hero-diary-data.js";

const hero="d9ea1634-15c7-4197-9fc6-6875038b614e", match="941c4f86-ab07-46c1-8eb1-8431894c2b64";
test("diary routes distinguish hero and match and reject malformed paths",()=>{
  assert.deepEqual(parseHeroDiaryRoute("hero-diary/"+hero.toUpperCase()),{mode:"hero",id:hero});
  assert.deepEqual(parseHeroDiaryRoute("hero-diary/match/"+match),{mode:"match",id:match});
  for(const path of ["hero-diary","hero-diary/match","hero-diary/match/"+match+"/edit","hero-diary/"+hero.replaceAll("-","")])assert.equal(parseHeroDiaryRoute(path),null);
});
test("notes can record signed renown deltas and optional manual details",()=>{
  const {entry}=heroDiaryPayload({campaign:" Terre Morenti ",renown_change:"-3",ability:" Pugno ",battle_scar:" Ferita ",notes:" Una nota "},{heroId:hero,matchId:match});
  assert.deepEqual(entry,{hero_id:hero,match_id:match,campaign:"Terre Morenti",renown_change:-3,ability:"Pugno",battle_scar:"Ferita",notes:"Una nota"});
  assert.equal(heroDiaryPayload({campaign:"Campagna",notes:"Senza partita"},{heroId:hero}).entry.match_id,null);
  assert.equal(heroDiaryPayload({campaign:"Campagna",renown_change:"0"},{heroId:hero}).entry.renown_change,0);
});
test("diary payload declines blank content, bogus links, fractional and overflowing numbers",()=>{
  assert.match(heroDiaryPayload({campaign:"Campagna"},{heroId:hero}).error,/almeno/);
  assert.match(heroDiaryPayload({campaign:" ",notes:"testo"},{heroId:hero}).error,/campagna/);
  assert.match(heroDiaryPayload({campaign:"Campagna",notes:"testo"},{heroId:hero,matchId:"bogus"}).error,/validi/);
  for(const number of ["1.5","1e2","-1000","Infinity"])assert.match(heroDiaryPayload({campaign:"Campagna",renown_change:number},{heroId:hero}).error,/Renown/);
});
test("private diary text is safe when placed on the page",()=>{
  assert.equal(escapeDiary('<img onerror="x">'),'&lt;img onerror=&quot;x&quot;&gt;');
});
