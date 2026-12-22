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

import { fameCharacterKey, famePayload, fameBalance } from "../src/hero-diary-data.js";
test("character identities are stable for saved heroes and recurring manual characters",()=>{
  assert.equal(fameCharacterKey(hero.toUpperCase(),"New Name"),"hero:"+hero);
  assert.equal(fameCharacterKey(null,"  Lord of Blights "),"name:lord of blights");
  assert.notEqual(fameCharacterKey(hero,"Lord"),fameCharacterKey(null,"Lord"));
});
test("fame records gained points and each purchase independently, including prior savings",()=>{
  const values={characterKey:fameCharacterKey(hero,"Lord"),characterName:" Lord ",earned:"2",spending:[{points:"4",target:" New ability "},{points:"1",target:" Companion "}]};
  const {entry}=famePayload(values,{matchId:match});
  assert.deepEqual(entry,{match_id:match,character_key:"hero:"+hero,character_name:"Lord",earned:2,spending:[{points:4,target:"New ability"},{points:1,target:"Companion"}]});
  assert.equal(fameBalance({earned:12,spent:5}),7);
  assert.equal(fameBalance({earned:2,spent:5}),-3);
});
test("zero earned and no purchases is a valid participation record",()=>{
  const {entry}=famePayload({characterKey:"name:lord",characterName:"Lord",earned:"0",spending:[]},{matchId:match});
  assert.equal(entry.earned,0);assert.deepEqual(entry.spending,[]);
});
test("fame declines malformed character, match, points, and unnamed purchases",()=>{
  const valid={characterKey:"name:lord",characterName:"Lord",earned:"2",spending:[]};
  for(const earned of ["-1","1.5","1e2","10000",""])assert.ok(famePayload({...valid,earned},{matchId:match}).error);
  for(const points of ["0","-1","1.5","1e2","10000",""])assert.ok(famePayload({...valid,spending:[{points,target:"Skill"}]},{matchId:match}).error);
  assert.ok(famePayload({...valid,spending:[{points:"1",target:" "}]},{matchId:match}).error);
  assert.ok(famePayload({...valid,characterKey:"hero:bad"},{matchId:match}).error);
  assert.ok(famePayload(valid,{matchId:"bogus"}).error);
});

import { fameRank } from "../src/hero-diary-data.js";
test("fame rank promotes at the exact user-provided thresholds",()=>{
  for(const [earned,label,next] of [[0,"Senza rango",5],[4,"Senza rango",5],[5,"Aspiring",15],[14,"Aspiring",15],[15,"Elite",30],[29,"Elite",30],[30,"Possente",45],[44,"Possente",45],[45,"Legendary",null],[99,"Legendary",null]]){
    assert.deepEqual(fameRank(earned),{label,next,remaining:next===null?0:next-earned});
  }
  assert.equal(fameRank("15").label,"Elite");
  const totals={earned:30,spent:29};
  assert.equal(fameBalance(totals),1);
  assert.equal(fameRank(totals.earned).label,"Possente");
});
