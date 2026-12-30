import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rollDie, rollDice, normalizeDiceCount, homeDiceMarkup, bindHomeDice } from "../src/home-dice.js";

test("D3 and D6 allow every face, including boundaries", () => {
  for (const sides of [3,6]) {
    assert.equal(rollDie(sides, () => 0), 1);
    assert.equal(rollDie(sides, () => 1-Number.EPSILON), sides);
    for(let i=0;i<sides;i++) assert.equal(rollDie(sides, () => (i+.5)/sides), i+1);
    for(let i=0;i<2000;i++) assert.ok([1,2,3,4,5,6].slice(0,sides).includes(rollDie(sides)));
  }
  assert.throws(()=>rollDie(20), RangeError);
});
test("rolls 1–50 dice, sampling each independently within bounds", () => {
  for(const sides of [3,6]) for(const count of [1,2,25,50]) {
    let calls=0;
    const values=rollDice(sides,count,()=>((calls++%sides)+.5)/sides);
    assert.equal(calls,count); assert.equal(values.length,count);
    assert.deepEqual(values,Array.from({length:count},(_,i)=>i%sides+1));
  }
  for(const invalid of [0,51,-1,1.5,NaN]) assert.throws(()=>rollDice(6,invalid),RangeError);
  assert.throws(()=>rollDice(20,1),RangeError);
  assert.equal(rollDice(6,50,()=>.99).reduce((a,b)=>a+b),300);
  assert.equal(rollDice(3,50,()=>0).reduce((a,b)=>a+b),50);
});
test("quantity normalizes blank, invalid, decimal and out-of-range input",()=>{
  for(const [input,expected] of [["",1],["abc",1],[-1,1],[0,1],[1,1],[12.9,12],[50,50],[1000,50],[Infinity,1]]) {
    assert.equal(normalizeDiceCount(input),expected);
  }
});
test("home dice toggles, selects quantity, displays every result and resets on changes",()=>{
  function fakeButton(dataset={}) { return {dataset,attrs:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(_,fn){this.click=fn}} }
  const d3=fakeButton({die:"3"}),d6=fakeButton({die:"6"}),roll=fakeButton(),minus=fakeButton({diceStep:"-1"}),plus=fakeButton({diceStep:"1"});
  const count={value:"1",addEventListener(_,fn){this.change=fn}}, label={},result={},caption={},breakdown={},results={};
  const items={"[data-dice-label]":label,"[data-dice-result]":result,"[data-roll-die]":roll,"[data-dice-count]":count,"[data-dice-roll-caption]":caption,"[data-dice-breakdown]":breakdown,"[data-dice-results]":results};
  const panel={querySelector:s=>items[s],querySelectorAll:s=>s==="[data-die]"?[d3,d6]:[minus,plus]};
  bindHomeDice({querySelector:()=>panel},()=>0.99);
  assert.match(homeDiceMarkup(),/aria-pressed="true">D6/);
  assert.equal(minus.disabled,true);
  roll.click(); assert.equal(result.textContent,"6"); assert.equal(label.textContent,"Risultato D6");assert.equal(breakdown.hidden,true);
  plus.click();assert.equal(count.value,"2");assert.equal(caption.textContent,"Tira 2 dadi");assert.equal(result.textContent,"—");
  roll.click();assert.equal(result.textContent,"12");assert.equal(label.textContent,"Totale 2 D6");assert.equal(results.innerHTML,"<li>6</li><li>6</li>");assert.equal(breakdown.hidden,false);
  d3.click();assert.equal(d3.attrs["aria-pressed"],"true");assert.equal(d6.attrs["aria-pressed"],"false");assert.equal(result.textContent,"—");assert.equal(breakdown.hidden,true);
  count.value="99";count.change();assert.equal(count.value,"50");assert.equal(plus.disabled,true);
  roll.click();assert.equal(result.textContent,"150");assert.equal((results.innerHTML.match(/<li>3<\/li>/g)||[]).length,50);
  assert.match(homeDiceMarkup(), /value="50"/);assert.match(homeDiceMarkup(), /data-dice-result>150<\/output>/);
  count.value="0";roll.click();assert.equal(count.value,"1");assert.equal(result.textContent,"3");assert.equal(breakdown.hidden,true);
  d6.click(); assert.equal(result.textContent,"—");
});
test("roller lives in the app home and binds before loading game-day data",()=>{
  const text=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
  const home=text.slice(text.indexOf('<section class="app-home">'));
  assert.ok(home.indexOf("homeDiceMarkup()")>=0);
  assert.ok(home.indexOf("bindHomeDice(main)")<home.indexOf("await appEvents()"));
});
