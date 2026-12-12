import test from "node:test";
import assert from "node:assert/strict";
import { parseTableRoute, normalizeTableDraft, totalTableScores, limitedAbilities, readTableDraft, saveTableDraft, tableReportDraft, clearReportedTableDraft } from "../src/tabletop-match.js";

const day="aaabbbcc-ef00-1111-2222-333344445555";
const hero="31aa0000-1111-2222-3333-444455556666";
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test("supports only valid match, game-day and hero routes",()=>{
  assert.deepEqual(parseTableRoute("table"),{});
  assert.deepEqual(parseTableRoute("table/day/"+day),{dayId:day});
  assert.deepEqual(parseTableRoute("table/hero/"+hero),{heroId:hero});
  for(const path of ["table/hero/no","table/edit/"+day,"table/day/"+day+"/edit","report/"+day])assert.equal(parseTableRoute(path),null);
});
test("scores aggregate across rounds, independent of the currently displayed round",()=>{
  const draft=normalizeTableDraft({round:9,rounds:[{a:5,b:10},{a:7,b:2},{a:2,b:5}],cp:{a:4,b:2}});
  assert.equal(draft.round,9);
  assert.deepEqual(totalTableScores(draft),{a:14,b:17});
  assert.deepEqual(draft.cp,{a:4,b:2});
});
test("invalid saved data cannot produce negative or infinite counters",()=>{
  assert.deepEqual(normalizeTableDraft({round:-1,dayId:"bad",cp:{a:Infinity,b:42.9},rounds:[{a:-900,b:100000}],spent:["one","one",4]}),{
    id:null,rev:0,round:1,dayId:null,heroId:null,cp:{a:0,b:42},rounds:[{a:0,b:9999},...Array.from({length:9},()=>({a:0,b:0}))],useCp:false,glory:false,clock:null,placeId:null,objectives:{},presetTicks:{},campaignRounds:{},spent:["one"]
  });
});
test("draft persistence is account-scoped and handoff is tied to the selected game day",()=>{
  const storage=mem();
  const {draft,durable}=saveTableDraft("alice",{dayId:day,heroId:hero,round:2,rounds:[{a:11,b:6}],useCp:true,spent:["Ability|Combattimento|1"]},storage);
  assert.equal(durable,true);
  assert.deepEqual(readTableDraft("alice",storage),draft);
  assert.equal(readTableDraft("bob",storage).id,null);
  assert.equal(tableReportDraft("alice",hero,storage),null);
  assert.deepEqual(tableReportDraft("alice",day,storage),draft);
});
test("only a successful report for the current draft revision clears its state",()=>{
  const storage=mem();
  const first=saveTableDraft("alice",{dayId:day},storage).draft;
  const second=saveTableDraft("alice",{...first,round:3},storage).draft;
  assert.equal(clearReportedTableDraft("alice",first,storage),false);
  assert.equal(tableReportDraft("alice",day,storage).round,3);
  assert.equal(clearReportedTableDraft("alice",second,storage),true);
  assert.equal(tableReportDraft("alice",day,storage),null);
});
test("clearly once-per-battle hero abilities get distinct checklist slots",()=>{
  const items=limitedAbilities({abilities:[{name:"Ruggito",usage:"Una volta per battaglia",phase:"Tiro"},{name:"Ruggito",usage:"Once per battle (Army)",phase:"Tiro"},{name:"Guardia",usage:"Una volta per turno"},{name:"Scatto",timing:"Once per round"},{name:"Slancio",timing:"Una volta a partita"}]});
  assert.deepEqual(items.map(x=>x.name),["Ruggito","Ruggito","Slancio"]);
  assert.equal(new Set(items.map(x=>x.key)).size,3);
});
