import test from "node:test";
import assert from "node:assert/strict";
import { composeCamera, sceneScale, canvasPoint, worldFromCanvas, canvasFromWorld } from "../game/src/camera.js";
import { WORLD, LANDMARKS, SHARDS, inWater } from "../game/src/world.js";

const screen = { w: 1280, h: 800 };
const village = LANDMARKS.find(p => p.id === "village");
const harbor = LANDMARKS.find(p => p.id === "harbor");
const spawn = { x: 430, y: 2020 };

test("opening camera frames actual courier, first shard and harbor without moving the player", () => {
  assert.equal(inWater(spawn.x, spawn.y), false);
  const cam = composeCamera(spawn, village, screen, WORLD);
  const hero = canvasFromWorld(spawn, cam);
  const shard = SHARDS[21];
  for (const point of [spawn, shard, harbor, LANDMARKS.find(p => p.id === "tower")]) {
    const p = canvasFromWorld(point, cam);
    assert.ok(p.x >= 0 && p.x <= screen.w && p.y >= 0 && p.y <= screen.h, JSON.stringify({ point, p }));
  }
  assert.ok(hero.y > screen.h * 0.55 && hero.y < screen.h * 0.72);
  assert.ok(cam.scale < 1);
  assert.equal(cam.x, 0);
  assert.ok(cam.y + cam.h >= 2280);
});

test("village capture shows the northern roofs and courier, not clipped by the old centered frame", () => {
  const hero = { x: 1420, y: 1420 };
  const nearest = { x: 1366, y: 1214 };
  const cam = composeCamera(hero, nearest, screen, WORLD);
  const northernRoof = canvasFromWorld({ x: 1420, y: 990 }, cam);
  const h = canvasFromWorld(hero, cam);
  assert.ok(northernRoof.y > 100 && northernRoof.y < 300);
  assert.ok(h.y > 460 && h.y < 600);
});

test("camera bounds and world/screen inverse across desktop and small windows", () => {
  for (const viewport of [screen, { w: 1600, h: 1000 }, { w: 820, h: 500 }, { w: 1024, h: 768 }]) {
    for (const hero of [{ x: 40, y: 40 }, spawn, { x: 4960, y: 2560 }, village]) {
      const cam = composeCamera(hero, village, viewport, WORLD);
      assert.ok(cam.x >= 0 && cam.y >= 0);
      assert.ok(cam.x + cam.w <= WORLD.w && cam.y + cam.h <= WORLD.h);
      assert.ok(cam.w <= 1600 && cam.h <= 1000);
      const p = canvasFromWorld(hero, cam);
      assert.ok(Math.abs(worldFromCanvas(p, cam).x - hero.x) < 0.00001);
      assert.ok(Math.abs(worldFromCanvas(p, cam).y - hero.y) < 0.00001);
    }
  }
  assert.equal(sceneScale({ w: 820, h: 500 }), 1);
});

test("route target changes ease the anchor but the camera follows the hero immediately", () => {
  const hero = { x: 2400, y: 1100 };
  const cam = composeCamera(hero, { x: 3000, y: 1000 }, screen, WORLD);
  const eased = composeCamera(hero, { x: 1800, y: 1400 }, screen, WORLD, cam, 16);
  const final = composeCamera(hero, { x: 1800, y: 1400 }, screen, WORLD);
  assert.ok(eased.anchorX > cam.anchorX && eased.anchorX < final.anchorX);
  assert.ok(Math.abs(eased.anchorX - cam.anchorX) < 0.02);
  const teleport = { x: 3600, y: 2000 };
  const next = composeCamera(teleport, village, screen, WORLD, eased, 16);
  const p = canvasFromWorld(teleport, next);
  assert.ok(p.x > 0 && p.x < screen.w && p.y > 0 && p.y < screen.h);
});

test("mouse mapping remains correct with canvas CSS scaling and zoom", () => {
  const capped = { w: 1600, h: 1000 };
  const rect = { left: 10, top: 20, width: 1920, height: 1080 };
  const p = canvasPoint(10 + 960, 20 + 540, rect, capped);
  assert.deepEqual(p, { x: 800, y: 500 });
  const cam = composeCamera(village, harbor, screen, WORLD);
  const target = { x: village.x + 100, y: village.y - 100 };
  const px = canvasFromWorld(target, cam);
  const roundtrip = worldFromCanvas(px, cam);
  assert.ok(Math.abs(roundtrip.x - target.x) < 0.00001 && Math.abs(roundtrip.y - target.y) < 0.00001);
});
