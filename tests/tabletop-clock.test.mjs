import test from "node:test";
import assert from "node:assert/strict";
import { makeClock, normalizeClock, pressClock, stopClock, clockRemaining, clockText } from "../src/tabletop-clock.js";
import { readTableDraft, saveTableDraft, totalTableScores } from "../src/tabletop-match.js";

test("separate time budgets are validated and do not start until a player is tapped", () => {
  for (const invalid of [0, -1, 241, NaN, 30.5, "30"]) assert.equal(makeClock(invalid, 75), null);
  const c = makeClock(60, 75);
  assert.equal(c.deadline, null);
  assert.equal(clockRemaining(c, "a", 9e12), 3_600_000);
  assert.equal(clockRemaining(c, "b", 9e12), 4_500_000);
  assert.equal(normalizeClock({ left: { a: 10, b: Infinity } }), null);
  assert.equal(clockText(1_000), "0:01");
  assert.equal(clockText(1), "0:01");
});

test("hand over for a reaction and back without spending both clocks", () => {
  const c = pressClock(makeClock(75, 75), "a", 1000);
  assert.equal(pressClock(c, "b", 11_000), c);
  const reaction = pressClock(c, "a", 11_000);
  assert.equal(reaction.side, "b");
  assert.deepEqual(reaction.left, { a: 4_490_000, b: 4_500_000 });
  const returned = pressClock(reaction, "b", 15_000);
  assert.equal(returned.side, "a");
  assert.equal(clockRemaining(returned, "a", 18_000), 4_487_000);
  assert.equal(clockRemaining(returned, "b", 18_000), 4_496_000);
});

test("pause freezes time and resume keeps the remaining seconds", () => {
  const running = pressClock(makeClock(1, 2), "b", 1000);
  const paused = stopClock(running, 12_500);
  assert.equal(paused.deadline, null);
  assert.equal(clockRemaining(paused, "b", 1_000_000), 108_500);
  const resumed = pressClock(paused, "b", 1_000_000);
  assert.equal(resumed.deadline, 1_108_500);
  assert.equal(clockRemaining(resumed, "a", 1_108_000), 60_000);
});

test("timeout clamps to zero, does not auto-run the opponent, and cannot restart an expired clock", () => {
  const expired = stopClock(pressClock(makeClock(1, 1), "a", 1000), 90_000);
  assert.deepEqual(expired, { left: { a: 0, b: 60_000 }, side: null, deadline: null });
  assert.equal(pressClock(expired, "a", 91_000), expired);
  const c = pressClock(expired, "b", 100_000);
  const paused = pressClock(c, "b", 115_000);
  assert.deepEqual(paused, { left: { a: 0, b: 45_000 }, side: "b", deadline: null });
  assert.deepEqual(stopClock(c, 200_000), { left: { a: 0, b: 0 }, side: null, deadline: null });
});

test("warm reload applies elapsed real time without writing timer ticks or touching scores", () => {
  const data = new Map(), storage = { getItem: key => data.get(key), setItem: (key, v) => data.set(key, v) };
  const draft = saveTableDraft("alice", {
    rounds: [{ a: 5, b: 8 }], useCp: true, cp: { a: 3, b: 2 },
    clock: pressClock(makeClock(2, 2), "a", 1_000)
  }, storage).draft;
  const loaded = readTableDraft("alice", storage);
  assert.equal(clockRemaining(loaded.clock, "a", 13_250), 107_750);
  assert.deepEqual(totalTableScores(loaded), { a: 5, b: 8 });
  assert.equal(loaded.rev, draft.rev);
  assert.equal(readTableDraft("bob", storage).clock, null);
  const reset = saveTableDraft("alice", { ...loaded, clock: null }, storage).draft;
  assert.equal(reset.clock, null);
  assert.deepEqual(totalTableScores(reset), { a: 5, b: 8 });
});
