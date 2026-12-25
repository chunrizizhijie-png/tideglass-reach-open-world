import test from "node:test";
import assert from "node:assert/strict";
import { makePerspective, wrapYaw } from "../game/src/perspective-camera.js";

const close = (actual, expected, tolerance = 1e-7) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
const hero = { x: 570, y: 2090 };
const target = { x: 1420, y: 1240 };
const viewport = { w: 1280, h: 800 };

test("chase camera leaves sky, foreground and a substantial character silhouette", () => {
  const cam = makePerspective(hero, target, viewport);
  close(Math.hypot(cam.x - hero.x, cam.y - hero.y), 275);
  close(cam.z, 140);
  close(cam.horizon / cam.h, 0.32);
  close(cam.forwardX * cam.rightX + cam.forwardY * cam.rightY, 0);
  close(Math.hypot(cam.forwardX, cam.forwardY), 1);
  close(Math.hypot(cam.rightX, cam.rightY), 1);
  const feet = cam.project(hero.x, hero.y);
  const head = cam.project(hero.x, hero.y, 68);
  close(feet.x, cam.cx);
  assert.ok(feet.y > cam.h * 0.72 && feet.y < cam.h * 0.80);
  assert.ok(feet.y - head.y > 140 && feet.y - head.y < 230);
  assert.ok(cam.project(target.x, target.y).y < feet.y);
});

test("view transform inverts both ground and elevated world points across headings", () => {
  for (const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1],[-1,-1]]) {
    const cam = makePerspective(hero, { x: hero.x+600*dx, y: hero.y+600*dy }, viewport);
    for (const p of [[hero.x,hero.y,0],[400,2100,32],[900,1200,180],[1000,200,95]]) {
      const c = cam.cameraPoint(...p);
      const w = cam.fromCamera(c.x,c.y,c.z);
      close(w.x,p[0]); close(w.y,p[1]); close(w.z,p[2]);
    }
  }
});

test("projected ground unprojects exactly; cursor rays in the sky are rejected", () => {
  const cam = makePerspective(hero,target,viewport);
  for (const forward of [0,150,500,2000]) {
    for (const right of [-120,0,160]) {
      const wx = hero.x + cam.forwardX*forward + cam.rightX*right;
      const wy = hero.y + cam.forwardY*forward + cam.rightY*right;
      const s = cam.project(wx,wy);
      assert.ok(s);
      const w = cam.unprojectGround(s.x,s.y);
      assert.ok(w);
      close(w.x,wx); close(w.y,wy);
    }
  }
  assert.equal(cam.unprojectGround(cam.cx,cam.horizon),null);
  assert.equal(cam.unprojectGround(cam.cx,0),null);
  assert.equal(cam.unprojectGround(Infinity,cam.cy),null);
});

test("near plane rejects behind-camera points; positive view right is screen right", () => {
  const cam = makePerspective(hero,target,viewport);
  const behind = cam.fromCamera(0,0,-50);
  assert.equal(cam.project(behind.x,behind.y,behind.z),null);
  const near = cam.fromCamera(1,0,cam.near/2);
  assert.equal(cam.project(near.x,near.y,near.z),null);
  const left = cam.fromCamera(-40, 0, 200);
  const right = cam.fromCamera(40, 0, 200);
  assert.ok(cam.project(left.x,left.y,left.z).x < cam.cx);
  assert.ok(cam.project(right.x,right.y,right.z).x > cam.cx);
});

test("yaw eases across angle wrap, respects orbit and freezes heading near the target", () => {
  const a = makePerspective(hero,{x:hero.x-800,y:hero.y+2},viewport);
  const b = makePerspective(hero,{x:hero.x-800,y:hero.y-2},viewport,a,16,0.25);
  assert.ok(Math.abs(wrapYaw(b.baseYaw-a.baseYaw)) < 0.02);
  close(b.orbit,0.25);
  const c = makePerspective(hero,{x:hero.x+5,y:hero.y+5},viewport,b,100,0);
  close(c.baseYaw,b.baseYaw); close(c.orbit,b.orbit);
  close(wrapYaw(c.yaw-b.yaw),0);
  const different = makePerspective(hero,{x:hero.x+800,y:hero.y},viewport,c,16,0);
  const delta = Math.abs(wrapYaw(different.baseYaw-c.baseYaw));
  assert.ok(delta > 0 && delta < 0.058);
});

test("chase follows position instantly after walking, and resets base yaw after a warp", () => {
  let cam = makePerspective(hero,target,viewport);
  const walked = { x: hero.x+16, y: hero.y-9 };
  cam = makePerspective(walked,target,viewport,cam,16);
  close(cam.project(walked.x,walked.y).x,cam.cx);
  const warped = { x: 2500, y: 1100 };
  cam = makePerspective(warped,{x:warped.x+1000,y:warped.y},viewport,cam,16);
  close(cam.baseYaw,0);
  close(cam.project(warped.x,warped.y).x,cam.cx);
});

test("perspective fractions work for wide and compact viewports without canvas mutation", () => {
  for (const size of [{w:1600,h:1000},{w:960,h:540},{w:800,h:720}]) {
    const cam = makePerspective(hero,target,size);
    const feet = cam.project(hero.x,hero.y);
    close(feet.x/size.w,0.5);
    assert.ok(feet.y/size.h > 0.72 && feet.y/size.h < 0.8);
    close(cam.horizon/size.h,0.32);
    const ground = cam.unprojectGround(feet.x,feet.y);
    close(ground.x,hero.x); close(ground.y,hero.y);
  }
});
