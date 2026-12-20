import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diceMean, estimateDamage } from '../src/tabletop-damage.js';
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-10, `${a} vs ${b}`);

test('reference screenshots: 10 attacks, 3+/3+, Rend 1, damage 1 vs save 4+', () => {
  const r = estimateDamage();
  near(r.hits,20/3);
  near(r.failedSaves,80/27);
  near(r.average,80/27);
});
test('dice inputs accept random characteristic plus flat modifier', () => {
  for (const [value,mean] of [['0',0],['D3',2],['2d6 + 1',8],['4D3+2',10],['0D3',null],['D9',null],['',null],['-1',null]]) {
    assert.equal(diceMean(value),mean);
  }
  assert.equal(estimateDamage({damage:"?"}),null);
});
test('auto-wounds still allow saves; two hits both roll wounds', () => {
  const profile = {attacks:"6",hit:6,wound:4,rend:0,save:4};
  near(estimateDamage({...profile,crit:"auto"}).average,1/2);
  near(estimateDamage({...profile,crit:"double"}).average,1/2);
  near(estimateDamage({...profile,crit:"none"}).average,1/4);
});
test('mortals skip saves, and Ward applies to normal and mortal damage', () => {
  near(estimateDamage({attacks:"6",damage:"2",hit:6,crit:"mortal",save:2,ward:4}).average,1);
  near(estimateDamage({ward:4}).average,40/27);
});
test('reroll only natural ones once, including fresh sixes', () => {
  near(estimateDamage({rerollHit:true,rerollWound:true}).average,80/27*(7/6)**2);
  near(estimateDamage({attacks:"6",hit:6,crit:"mortal",rerollHit:true,rerollWound:true}).average,7/6);
});
test('save beyond six fails, no-save and zero-damage profiles', () => {
  near(estimateDamage({save:6,rend:1}).average,estimateDamage({save:0}).average);
  near(estimateDamage({damage:"0"}).average,0);
});
