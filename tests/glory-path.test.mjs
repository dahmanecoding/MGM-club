import test from "node:test";
import assert from "node:assert/strict";
import { gloryLocations, gloryState } from "../src/glory-path.js";

const status = (choices, id) => gloryState(gloryLocations, choices).find(place => place.id === id).status;
const chosen = (...ids) => ids.map(location_id => ({ location_id }));

test("only the two starting locations open before a win", () => {
  assert.equal(status([], "treasures"), "available");
  assert.equal(status([], "forest_fortress"), "available");
  assert.equal(status([], "cursed_seed"), "locked");
});

test("a chosen parent opens only its connected children on the next tier", () => {
  const path = chosen("treasures");
  assert.equal(status(path, "maze"), "available");
  assert.equal(status(path, "cursed_seed"), "available");
  assert.equal(status(path, "spring"), "locked");
  assert.equal(status(path, "tainted_vessels"), "locked");
  assert.equal(status(path, "forest_fortress"), "locked");
});

test("routes continue down one tier and merge at a shared child", () => {
  const path = chosen("forest_fortress", "cursed_seed", "treacherous_crossing", "sacrifice", "creeping_roots");
  assert.equal(status(path, "purity_or_decay"), "available");
  assert.equal(status(path, "life_alignment"), "locked");
  assert.equal(status(path, "creeping_roots"), "chosen");
});
