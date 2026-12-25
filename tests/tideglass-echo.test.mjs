import assert from "node:assert/strict";
import test from "node:test";
import { SHARDS, LANDMARKS, inWater } from "../game/src/world.js";
import { FIRST_SHARD_ID } from "../game/src/onboarding.js";
import { newTravel } from "../game/src/travel-motion.js";
import { registerCheckpointPart, snapshot, restore } from "../game/src/travel-checkpoint.js";
import {
  ECHO_LANTERN, ECHO_WAYPOINTS, ECHO_REWARD, ECHO_START_RADIUS, ECHO_STEP_RADIUS,
  newEcho, echoAvailable, echoComplete, echoTarget, invokeEcho, advanceEcho,
  encodeEcho, decodeEcho, applyEcho,
} from "../game/src/tideglass-echo.js";
import { queueEchoVista } from "../game/src/echo-art.js";

const initial = () => ({
  player: { x: ECHO_LANTERN.x, y: ECHO_LANTERN.y, hp: 78, maxHp: 100, stamina: 34, coins: 7, facing: 1, inBoat: false, inVehicle: false },
  cart: { x: 2820, y: 1740, angle: 0 },
  boat: { x: 620, y: 2340, angle: 0 },
  questIndex: 0,
  dayPhase: .22,
  shards: SHARDS.map((shard) => ({ ...shard })),
  enemies: [],
  collected: 0,
  discovered: new Set(["harbor"]),
  travel: newTravel(),
  tideglassEcho: newEcho(),
});

function findShard(state) {
  state.shards.find((shard) => shard.id === FIRST_SHARD_ID).taken = true;
  state.collected = 1;
}

function walk(state, target) {
  state.player.x = target.x;
  state.player.y = target.y;
}

test("memory trail starts near a real shard and follows an entirely dry northbound walk", () => {
  const path = [ECHO_LANTERN, ...ECHO_WAYPOINTS];
  const shard = SHARDS.find((entry) => entry.id === FIRST_SHARD_ID);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(dist(ECHO_LANTERN, shard) + 52 <= ECHO_START_RADIUS);
  const village = LANDMARKS.find((entry) => entry.id === "village");
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], d = dist(a, b);
    assert.ok(d > ECHO_STEP_RADIUS * 2, "distinct, nonoverlapping rings");
    assert.ok(dist(b, village) < dist(a, village), "gradually goes toward the village");
    total += d;
    for (let j = 0; j <= 100; j++) {
      assert.equal(inWater(a.x + (b.x - a.x) * j / 100, a.y + (b.y - a.y) * j / 100), false);
    }
  }
  assert.ok(total / (3.4 / .016) < 5, "short optional excursion, normal walk");
});

test("H is proximity- and shard-gated, and blocked in riding/overlay states", () => {
  const s = initial();
  assert.equal(echoAvailable(s), false);
  assert.match(invokeEcho(s), /needs the light/);
  assert.equal(s.tideglassEcho.stage, 0);
  findShard(s);
  assert.equal(echoAvailable(s), true);
  walk(s, ECHO_WAYPOINTS[2]);
  assert.match(invokeEcho(s), /Saltshore/);
  walk(s, ECHO_LANTERN);
  for (const field of ["inBoat", "inVehicle"]) {
    s.player[field] = true;
    assert.equal(invokeEcho(s), null);
    s.player[field] = false;
  }
  for (const field of ["showMap", "showQuests"]) {
    s[field] = true;
    assert.equal(invokeEcho(s), null);
    s[field] = false;
  }
  s.travel.flight = {};
  assert.equal(invokeEcho(s), null);
  s.travel.flight = null;
  assert.match(invokeEcho(s), /revealed/);
  assert.equal(s.tideglassEcho.stage, 1);
});

test("ordered physical traversal reconstructs the memory and pays only once", () => {
  const s = initial();
  findShard(s);
  invokeEcho(s);
  walk(s, ECHO_WAYPOINTS[2]);
  assert.equal(advanceEcho(s), null, "cannot skip directly to the final lantern");
  for (let i = 0; i < 3; i++) {
    assert.equal(echoTarget(s), ECHO_WAYPOINTS[i]);
    walk(s, ECHO_WAYPOINTS[i]);
    s.player.inVehicle = true;
    assert.equal(advanceEcho(s), null, "riding cannot activate a ring");
    s.player.inVehicle = false;
    assert.ok(advanceEcho(s));
  }
  assert.ok(echoComplete(s));
  assert.equal(s.player.coins, 7 + ECHO_REWARD);
  assert.equal(s.player.stamina, 100);
  assert.equal(s.questIndex, 0);
  assert.equal(s.collected, 1);
  assert.equal(s.shards.length, 24);
  assert.equal(advanceEcho(s), null);
  assert.match(invokeEcho(s), /restored/);
  assert.equal(s.player.coins, 7 + ECHO_REWARD, "no repeated rewards");
});

test("optional save part migrates an old checkpoint, persists progress and rejects corruption atomically", () => {
  registerCheckpointPart("tideglass-echo", encodeEcho, decodeEcho, applyEcho, true);
  const source = initial();
  findShard(source);
  invokeEcho(source);
  walk(source, ECHO_WAYPOINTS[0]);
  advanceEcho(source);
  assert.equal(source.tideglassEcho.stage, 2);
  const saved = snapshot(source);
  const target = initial();
  restore(target, saved);
  assert.equal(echoTarget(target), ECHO_WAYPOINTS[1]);
  assert.deepEqual(snapshot(target), saved);
  for (const invalid of [null, { stage: -1 }, { stage: 5 }, { stage: 1.5 }, { stage: 2, bonus: 100 }]) {
    const corrupt = structuredClone(saved);
    corrupt.parts["tideglass-echo"] = invalid;
    corrupt.p.coins = 900;
    assert.throws(() => restore(target, corrupt));
    assert.deepEqual(snapshot(target), saved, "restore must not mutate the accepted state");
  }
  const legacy = structuredClone(saved);
  delete legacy.parts["tideglass-echo"];
  restore(target, legacy);
  assert.equal(target.tideglassEcho.stage, 0);
  assert.equal(target.collected, 1);
  assert.equal(target.player.coins, source.player.coins);
  // Reconstruct a legitimate completed checkpoint and confirm the reward is still one-time after loading.
  walk(target, ECHO_LANTERN); invokeEcho(target);
  for (const point of ECHO_WAYPOINTS) { walk(target, point); advanceEcho(target); }
  const completed = snapshot(target);
  restore(source, completed);
  assert.equal(echoComplete(source), true);
  advanceEcho(source); invokeEcho(source);
  assert.equal(source.player.coins, completed.p.coins);
});

test("perspective geometry represents the same live stage without mutating saves", () => {
  const s = initial();
  const commands = [];
  const scene = Object.fromEntries(["poly", "line", "box", "cone", "label"].map((key) => [key, (...args) => commands.push([key, ...args])]));
  queueEchoVista(scene, null, s, 1000);
  assert.equal(commands.length, 0, "fresh opening remains uncluttered before real shard");
  findShard(s);
  invokeEcho(s);
  const before = structuredClone(s.tideglassEcho);
  queueEchoVista(scene, null, s, 1000);
  assert.ok(commands.some((c) => c[0] === "box" && c[1] === ECHO_LANTERN.x && c[2] === ECHO_LANTERN.y));
  assert.ok(commands.some((c) => c[0] === "box" && c[1] === ECHO_WAYPOINTS[0].x && c[2] === ECHO_WAYPOINTS[0].y));
  assert.ok(commands.some((c) => c[0] === "label" && /ECHO 1\/3/.test(c[1])));
  assert.ok(!commands.some((c) => c[0] === "box" && c[1] === ECHO_WAYPOINTS[2].x), "future lantern is not yet revealed");
  assert.deepEqual(s.tideglassEcho, before);
});
