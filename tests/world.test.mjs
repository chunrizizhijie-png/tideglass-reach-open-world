// Node tests for the world data: run `node tests/world.test.mjs`.
import assert from "node:assert";
import { WORLD, LANDMARKS, QUESTS, SHARDS, ROAD, inWater, biomeAt } from "../game/src/world.js";

assert.ok(LANDMARKS.length >= 10, "the original ten named landmarks are retained");
for(const id of ["harbor","village","lighthouse","windmill","ruins","shrine","cave","bridge","market","tower"]) assert.ok(LANDMARKS.some(l=>l.id===id),id);
assert.equal(QUESTS.length, 8, "eight-quest chain");
assert.equal(SHARDS.length, 24, "24 tideglass shards");
for (const lm of LANDMARKS) {
  assert.ok(lm.x > 0 && lm.x < WORLD.w && lm.y > 0 && lm.y < WORLD.h, lm.name + " inside world");
}
for (const q of QUESTS) {
  if (q.target) assert.ok(LANDMARKS.some((l) => l.id === q.target), q.id + " target exists");
  assert.ok(q.reward > 0, q.id + " pays coins");
}
for (const s of SHARDS) assert.ok(!inWater(s.x, s.y), "shards on land");
assert.ok(ROAD.length >= 8, "Lantern Road has many waypoints");
assert.equal(biomeAt(1800, 200).id, "snow");
assert.equal(biomeAt(1800, 2400).id, "shore");
console.log("world.test.mjs: all assertions passed");
