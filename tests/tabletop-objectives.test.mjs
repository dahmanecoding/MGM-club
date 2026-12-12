import test from "node:test";
import assert from "node:assert/strict";
import { gloryLocations } from "../src/glory-path.js";
import { blightedPlan, usesTablePoints } from "../src/blighted-objectives.js";
import { parseTableRoute, normalizeTableDraft, readTableDraft, saveTableDraft, totalTableScores } from "../src/tabletop-match.js";
import { currentObjectives, currentPresetObjectives, getBattleplan, hasObjectiveResult, normalizeObjectives, objectivePlayers, objectivesForReport, parseGloryPlaceRoute } from "../src/tabletop-objectives.js";

test("each of the actual campaign pins resolves in the map and tabletop routes", () => {
  for (const { id, name } of gloryLocations) {
    assert.equal(parseGloryPlaceRoute("glory/"+id),id);
    assert.deepEqual(parseTableRoute("table/glory/"+id),{placeId:id});
    assert.equal(getBattleplan(id).name,name);
  }
  for(const id of ["fake","constructor","__proto__","treasures/evil"]) {
    assert.equal(parseGloryPlaceRoute("glory/"+id),null);
    assert.equal(parseTableRoute("table/glory/"+id),null);
  }
});

test("objectives are bounded and sanitize malformed rows without corrupting scores", () => {
  const d=normalizeTableDraft({glory:true,placeId:"treasures",rounds:[{a:5,b:3}],objectives:{
    treasures:[{text:"  Controllare il ponte  ",a:true,b:"yes"},{text:"  "},{text:"x".repeat(300),b:true}],
    free:[null,6], unexpected:[{text:"ignore"}]
  }});
  assert.deepEqual(Object.keys(d.objectives),["treasures"]);
  assert.deepEqual(currentObjectives(d),[{text:"Controllare il ponte",a:true,b:false},{text:"x".repeat(280),a:false,b:true}]);
  assert.deepEqual(totalTableScores({...d,glory:false}),{a:5,b:3});
  assert.equal(normalizeObjectives({free:Array.from({length:28},()=>({text:"x"}))}).free.length,24);
});

test("normal and campaign draft data survive mode changes and plan changes", () => {
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const first=saveTableDraft("member",{placeId:"treasures",glory:true,rounds:[{a:6}],
    objectives:{treasures:[{text:"Proteggi il druido",a:true}],forest_fortress:[{text:"Apri il varco",b:true}]}},storage).draft;
  saveTableDraft("member",{...first,placeId:"forest_fortress",glory:false},storage);
  const resumed=readTableDraft("member",storage);
  assert.equal(currentObjectives(resumed)[0].b,true);
  assert.equal(currentObjectives({...resumed,placeId:"treasures"})[0].a,true);
  assert.deepEqual(totalTableScores(resumed),{a:6,b:0});
  assert.equal(readTableDraft("other",storage).placeId,null);
});

test("report handoff labels both players and escapes private objective text", () => {
  const text=objectivesForReport({placeId:"treasures",objectives:{treasures:[{text:"<img src=x>",a:true,b:true}]}});
  assert.match(text,/Tesori di Thyria/);
  assert.match(text,/&lt;img src=x&gt; · Entrambi/);
  assert.doesNotMatch(text,/<img/);
  assert.equal(objectivePlayers({a:false,b:false}),"Non completato");
  assert.equal(hasObjectiveResult({points_a:null,points_b:null}),true);
  assert.equal(hasObjectiveResult({points_a:0,points_b:0}),false);
  assert.equal(hasObjectiveResult(null),false);
});

test("every map location has reference notes and only the four reference VP plans use campaign scores", () => {
  for (const { id } of gloryLocations) {
    const plan = blightedPlan(id);
    assert.ok(plan?.outcome && plan?.setup && plan?.goals.length, id);
  }
  assert.deepEqual(gloryLocations.filter(place=>usesTablePoints({glory:true,placeId:place.id})).map(place=>place.id),
    ["maze","sacrifice","creeping_roots","purity_or_decay"]);
  assert.equal(usesTablePoints({glory:true,placeId:null}),false);
  assert.equal(usesTablePoints({glory:false,placeId:"treasures"}),true);
});

test("normal, VP campaign and objective-only plans never share scores or completed presets implicitly", () => {
  const d=normalizeTableDraft({glory:true,placeId:"maze",rounds:[{a:20,b:22}],
    campaignRounds:{maze:[{a:4,b:2}],sacrifice:[{a:2,b:5}],treasures:[{a:99}]},
    presetTicks:{maze:[{a:true,b:true},{a:"not true"},{a:true}],bogus:[{a:true}]}
  });
  assert.deepEqual(totalTableScores(d),{a:4,b:2});
  assert.deepEqual(totalTableScores({...d,placeId:"sacrifice"}),{a:2,b:5});
  assert.deepEqual(totalTableScores({...d,placeId:"treasures"}),{a:0,b:0});
  assert.deepEqual(totalTableScores({...d,glory:false}),{a:20,b:22});
  assert.deepEqual(Object.keys(d.presetTicks),["maze"]);
  assert.deepEqual(currentPresetObjectives(d).map(({a,b})=>[a,b]),[[true,true],[false,false]]);
  assert.match(objectivesForReport(d),/Entrambi/);
  assert.equal(currentPresetObjectives({...d,placeId:"treasures"})[0].a,false);
});
