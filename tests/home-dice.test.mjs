import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rollDie, homeDiceMarkup, bindHomeDice } from "../src/home-dice.js";

test("D3 and D6 allow every face, including boundaries", () => {
  for (const sides of [3,6]) {
    assert.equal(rollDie(sides, () => 0), 1);
    assert.equal(rollDie(sides, () => 1-Number.EPSILON), sides);
    for(let i=0;i<sides;i++) assert.equal(rollDie(sides, () => (i+.5)/sides), i+1);
    for(let i=0;i<2000;i++) assert.ok([1,2,3,4,5,6].slice(0,sides).includes(rollDie(sides)));
  }
  assert.throws(()=>rollDie(20), RangeError);
});
test("home dice toggles, shows a random result, and resets on changing dice",()=>{
  function fakeButton(die) { return {dataset:{die}, attrs:{}, setAttribute(k,v){this.attrs[k]=v}, addEventListener(_,fn){this.click=fn}} }
  const d3=fakeButton("3"), d6=fakeButton("6"), roll=fakeButton();
  const label={}, result={};
  const items={"[data-dice-label]":label,"[data-dice-result]":result,"[data-roll-die]":roll};
  const panel={querySelector:s=>items[s],querySelectorAll:()=>[d3,d6]};
  bindHomeDice({querySelector:()=>panel},()=>0.99);
  assert.match(homeDiceMarkup(), /aria-pressed="true">D6/);
  roll.click(); assert.equal(result.textContent,"6"); assert.equal(label.textContent,"Risultato D6");
  d3.click(); assert.equal(d3.attrs["aria-pressed"],"true"); assert.equal(d6.attrs["aria-pressed"],"false");
  assert.equal(result.textContent,"—"); assert.equal(label.textContent,"D3 · Pronto");
  roll.click(); assert.equal(result.textContent,"3");
  assert.match(homeDiceMarkup(), /data-dice-result>3<\/output>/);
  d6.click(); assert.equal(result.textContent,"—");
});
test("roller lives in the app home and binds before loading game-day data",()=>{
  const text=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
  const home=text.slice(text.indexOf('<section class="app-home">'));
  assert.ok(home.indexOf("homeDiceMarkup()")>=0);
  assert.ok(home.indexOf("bindHomeDice(main)")<home.indexOf("await appEvents()"));
});
