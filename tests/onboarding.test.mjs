import assert from "node:assert/strict";
import test from "node:test";
import { LANDMARKS, SHARDS, inWater } from "../game/src/world.js";
import { newTravel } from "../game/src/travel-motion.js";
import { travelInput } from "../game/src/travel.js";
import { CHECKPOINT_KEY, snapshot } from "../game/src/travel-checkpoint.js";
import {
  HARBOR_START, FIRST_SHARD_ID, newOpening, dismissOpening, advanceOpening,
  openingGuidance, guidanceTarget,
} from "../game/src/onboarding.js";

const village = LANDMARKS.find((place) => place.id === "village");
const state = () => ({
  player: { ...HARBOR_START, hp: 100, maxHp: 100, stamina: 100, coins: 0, facing: 1, inBoat: false, inVehicle: false },
  cart: { x: 2820, y: 1740, angle: 0 },
  boat: { x: 620, y: 2340, angle: 0 },
  questIndex: 0,
  dayPhase: .22,
  shards: SHARDS.map((shard) => ({ ...shard })),
  enemies: [],
  collected: 0,
  discovered: new Set(["harbor"]),
  travel: newTravel(),
  opening: newOpening(),
  objective: village,
});

test("first opening waypoint is a real dry shard reachable without sprinting", () => {
  const s = state();
  const marker = openingGuidance(s);
  const shard = SHARDS.find((entry) => entry.id === FIRST_SHARD_ID);
  assert.ok(shard && !shard.taken);
  assert.equal(marker.target.x, shard.x);
  assert.equal(marker.target.y, shard.y);
  const dist = Math.hypot(shard.x - s.player.x, shard.y - s.player.y);
  // Default walk pace 3.4 world pixels every 16 ms. Entire path is on dry land.
  assert.ok(dist / (3.4 / .016) < 3);
  for (let i = 0; i <= 100; i++) {
    assert.ok(!inWater(
      s.player.x + (shard.x - s.player.x) * i / 100,
      s.player.y + (shard.y - s.player.y) * i / 100,
    ));
  }
  assert.equal(guidanceTarget(s, marker, null), marker.target);
  assert.equal(s.objective, village, "story destination must not change");
  assert.equal(s.questIndex, 0);
});

test("the opening route hands off to Lanternwick after a real collection, or can be skipped", () => {
  const found = state();
  found.shards.find((shard) => shard.id === FIRST_SHARD_ID).taken = true;
  found.collected = 1;
  advanceOpening(found);
  assert.equal(openingGuidance(found), null);
  assert.equal(guidanceTarget(found, null, null), village);
  assert.equal(found.questIndex, 0);
  assert.equal(found.player.coins, 0, "tutorial doesn't mint a duplicate reward");

  const skipped = state();
  skipped.player.x = HARBOR_START.x + 700;
  advanceOpening(skipped);
  assert.equal(openingGuidance(skipped), null);
  skipped.player.x = HARBOR_START.x;
  advanceOpening(skipped);
  assert.equal(openingGuidance(skipped), null, "does not reappear after leaving the harbor");

  const advanced = state();
  advanced.questIndex = 1;
  advanceOpening(advanced);
  assert.equal(openingGuidance(advanced), null);
});

test("vehicle goal leads to actual sail-cart until boarded, with relay precedence", () => {
  const s = state();
  s.questIndex = 4;
  s.objective = LANDMARKS.find((place) => place.id === "market");
  advanceOpening(s);
  assert.deepEqual(guidanceTarget(s, null, null), { x: s.cart.x, y: s.cart.y, name: "Pip's sail-cart" });
  s.player.inVehicle = true;
  assert.equal(guidanceTarget(s, null, null), s.objective);
  const relay = { target: { x: 4000, y: 980 } };
  assert.equal(guidanceTarget(s, null, relay), relay.target);
});

test("opening is ephemeral and a restored legacy journey never relaunches it", () => {
  const old = state();
  old.player.coins = 17;
  const oldSnapshot = snapshot(old);
  assert.ok(!("opening" in oldSnapshot));
  assert.ok(!("opening" in oldSnapshot.parts));
  const target = state();
  target.travel.open = true;
  globalThis.window = {
    localStorage: {
      getItem(key) {
        return key === CHECKPOINT_KEY ? JSON.stringify(oldSnapshot) : null;
      },
    },
  };
  try {
    const consumed = travelInput(target, { key: "l", repeat: false }, () => dismissOpening(target));
    assert.equal(consumed, true);
    assert.equal(target.travel.note, "Journey restored.");
    assert.equal(target.player.coins, 17);
    assert.equal(openingGuidance(target), null);
    assert.deepEqual(snapshot(target), oldSnapshot);
  } finally {
    delete globalThis.window;
  }
});
