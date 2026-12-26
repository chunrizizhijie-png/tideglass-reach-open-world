// Actor geometry for the perspective vista, built in real world coordinates.
// Everything here only reads the running simulation: positions, timers,
// collisions, rewards, encounters and checkpoints are left untouched.
import { CREATURES as CREATURE_INFO } from "./combat.js";
import { POSTS as WINDPOSTS } from "./travel-motion.js";
import { TRADE_STOPS as TRADE_PLACES, tradeInstruction as tradePrompt } from "./activities.js";
import { CHIME_STOPS as CHIME_PLACES, CHIME_ORDER as CHIME_SEQUENCE } from "./marsh-chimes.js";
import { EAST_SITES as EAST_PLACES, relayPrompt as relayText } from "./eastreach.js";
import { encounterSite as siteForEvent, eventTargets as targetsForEvent } from "./encounters.js";
import { routeReading as routeInfo } from "./quest-guidance.js";
import { drawCourierArt, jointedTube } from "./vista-courier-art.js";
import { drawStoneWarden } from "./vista-warden-art.js";
import { skyAt } from "./atmosphere.js";

const FULL_TURN = Math.PI * 2;
const TIMBER = "#885838";
const DARK_METAL = "#344a50";
const GLOW_GOLD = "#ffe3a3";
const GLOW_MINT = "#a3fff1";

// Per-actor pose memory (heading/stride) lives outside the saved state.
const poseMemory = new WeakMap();
// Cache of pre-multiplied hex colours so frames stay cheap.
const toneCache = new Map();

function bound(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Multiply a #rrggbb colour by a light factor, quantised to hundredths
// (finer steps are invisible at this scale) and memoised.
function tintBy(hex, factor) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const rounded = Math.round(factor * 100) / 100;
  const cacheKey = `${hex}:${rounded}`;
  const cached = toneCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const channels = [1, 3, 5].map((offset) =>
    bound(Math.round(parseInt(hex.slice(offset, offset + 2), 16) * rounded), 0, 255));
  const tinted = "#" + channels.map((c) => c.toString(16).padStart(2, "0")).join("");
  if (toneCache.size > 4096) toneCache.clear();
  toneCache.set(cacheKey, tinted);
  return tinted;
}

// A local frame: given right/forward/up offsets it returns world [x, y, z].
function makeFrame(originX, originY, heading = 0, baseHeight = 0, scale = 1) {
  const forwardX = Math.cos(heading);
  const forwardY = Math.sin(heading);
  return (right, forward, up) => [
    originX + scale * (forward * forwardX - right * forwardY),
    originY + scale * (right * forwardX + forward * forwardY),
    baseHeight + up * scale,
  ];
}

function emitFace(scene, frame, localPoints, fill, stroke = null) {
  scene.poly(localPoints.map((p) => frame(p[0], p[1], p[2])), fill, stroke);
}

function emitStroke(scene, frame, localPoints, colour, width = 1.8) {
  scene.line(localPoints.map((p) => frame(p[0], p[1], p[2])), colour, width);
}

// Points of an ellipse lying in a horizontal plane of the local frame.
function ringPoints(centreR, centreF, height, radiusR, radiusF, sides = 12, phase = 0) {
  const points = [];
  for (let i = 0; i < sides; i++) {
    const angle = phase + (FULL_TURN * i) / sides;
    points.push([centreR + Math.cos(angle) * radiusR, centreF + Math.sin(angle) * radiusF, height]);
  }
  return points;
}

// Lambert-ish factor from a fixed sun direction, resolved in world space so
// turning the camera never relights a surface.
function sunFactor(frame, localAngle) {
  const origin = frame(0, 0, 0);
  const probe = frame(Math.cos(localAngle), Math.sin(localAngle), 0);
  const dirX = probe[0] - origin[0];
  const dirY = probe[1] - origin[1];
  const facing = (-dirX * 0.63 - dirY * 0.77) / (Math.hypot(dirX, dirY) || 1);
  return 0.79 + 0.25 * bound(facing, -1, 1);
}

// Stack of elliptical rings skinned with quads: tapered or bevelled solids
// (bodies, posts, bells) as genuine projected panels, no sprites anywhere.
function stackedRings(scene, frame, rings, colour, sides = 8, phase = Math.PI / 8) {
  const rows = rings.map((r) => ringPoints(r[0], r[1], r[2], r[3], r[4], sides, phase));
  emitFace(scene, frame, [...rows[0]].reverse(), tintBy(colour, 0.54));
  for (let band = 0; band + 1 < rows.length; band++) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const angle = phase + (FULL_TURN * (i + 0.5)) / sides;
      const lit = tintBy(colour, sunFactor(frame, angle) + (band % 2) * 0.05);
      emitFace(scene, frame,
        [rows[band][i], rows[band][next], rows[band + 1][next], rows[band + 1][i]], lit);
    }
  }
  emitFace(scene, frame, rows[rows.length - 1], tintBy(colour, 1.18));
}

// Axis-aligned box in the local frame, sides sun-shaded, top brightened.
function boxSolid(scene, frame, centreR, centreF, baseZ, width, length, height, colour) {
  const halfW = width / 2;
  const halfL = length / 2;
  const foot = [
    [centreR - halfW, centreF - halfL, baseZ],
    [centreR + halfW, centreF - halfL, baseZ],
    [centreR + halfW, centreF + halfL, baseZ],
    [centreR - halfW, centreF + halfL, baseZ],
  ];
  const lid = foot.map(([r, f, z]) => [r, f, z + height]);
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    const lit = tintBy(colour, sunFactor(frame, (i - 1) * Math.PI / 2));
    emitFace(scene, frame, [foot[i], foot[next], lid[next], lid[i]], lit);
  }
  emitFace(scene, frame, lid, tintBy(colour, 1.15));
}

// Faceted gem: a belt ring with a point above and below.
function gemSolid(scene, frame, centreR, centreF, baseZ, width, height, colour, sides = 5) {
  const belt = ringPoints(centreR, centreF, baseZ + height * 0.43, width, width * 0.78, sides);
  const apex = [centreR, centreF, baseZ + height];
  const root = [centreR, centreF, baseZ];
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const light = sunFactor(frame, (FULL_TURN * (i + 0.5)) / sides);
    emitFace(scene, frame, [belt[i], belt[next], apex], tintBy(colour, light + 0.38));
    emitFace(scene, frame, [belt[next], belt[i], root], tintBy(colour, light - 0.05));
  }
}

function shadowOval(scene, frame, radiusR, radiusF, colour = "rgba(22,40,42,.20)", height = 0.72) {
  emitFace(scene, frame, ringPoints(0, 0, height, radiusR, radiusF, 14), colour);
}

// The same world-space sunlight as the scenery throws a soft, tapered
// cast shadow; the separate oval under each foot is the contact patch.
function castActorShadow(scene, actor, radius, height, sky) {
  const length=height*(.30+.82*sky.gold)*(1-sky.night*.85);
  const dx=Math.cos(.69), dy=Math.sin(.69);
  const pt=(u,v)=>[actor.x+dx*u-dy*v,actor.y+dy*u+dx*v,.65];
  const points=[pt(-radius*.6,-radius*.45),pt(radius*.22,-radius*.66),pt(length*.56,-radius*.84),
    pt(length*.88,-radius*.42),pt(length,-radius*.2),pt(length,radius*.2),pt(length*.88,radius*.42),
    pt(length*.56,radius*.84),pt(radius*.22,radius*.66),pt(-radius*.6,radius*.45)];
  scene.poly(points,`rgba(30,49,44,${(.08+.13*(1-sky.night)).toFixed(2)})`);
}

// Flat ring outline; portion < 1 draws an arc (cast progress).
function drawRing(scene, frame, radius, colour, width = 2, height = 1.4, portion = 1) {
  const steps = Math.max(3, Math.ceil(32 * portion));
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (FULL_TURN * i * portion) / steps;
    points.push([radius * Math.cos(angle), radius * Math.sin(angle), height]);
  }
  emitStroke(scene, frame, points, colour, width);
}

// Cheap culling: far away, behind the camera, or off-screen actors skip.
function inView(cam, x, y, z = 0, radius = 100) {
  if (Math.hypot(x - cam.x, y - cam.y) > 2400 + radius) return false;
  if (typeof cam.cameraPoint === "function") {
    const camSpace = cam.cameraPoint(x, y, z);
    if (camSpace.z < -radius || camSpace.z > 2400 + radius) return false;
  }
  const projected = cam.project?.(x, y, z);
  if (projected) {
    const margin = 180 + Math.min(600, (radius * (cam.focal || 550)) / Math.max(30, projected.depth));
    return projected.x >= -margin && projected.x <= cam.w + margin
      && projected.y >= -margin && projected.y <= cam.h + margin;
  }
  return Math.hypot(x - cam.x, y - cam.y) < 250 + radius;
}

// Visual-only camera cutaway. Anything ahead of the courier, off to the side
// of the view corridor, or right next to the hero stays fully opaque; only
// figures standing between camera and courier fade, orbit included.
export function actorCutawayOpacity(cam, hero, actor, radius = 20) {
  const toHeroX = hero.x - cam.x;
  const toHeroY = hero.y - cam.y;
  const span = Math.hypot(toHeroX, toHeroY);
  if (span < 50) return 1;
  const unitX = toHeroX / span;
  const unitY = toHeroY / span;
  const relX = actor.x - cam.x;
  const relY = actor.y - cam.y;
  const along = relX * unitX + relY * unitY;
  if (along >= span - 22 || along < -radius) return 1;
  const sideways = Math.abs(relY * unitX - relX * unitY);
  const mounted = hero.inVehicle || hero.inBoat;
  const corridor = radius + (mounted ? 57 : 40) * bound(along / span, 0.15, 1) + 18;
  const sideFade = bound((corridor + 27 - sideways) / 27, 0, 1);
  const nearFade = bound((span - along - 22) / (span * 0.49), 0, 1);
  return 1 - 0.86 * sideFade * nearFade;
}

// Scale the alpha of a hex or rgba() colour; anything else passes through.
function withOpacity(colour, opacity) {
  if (colour === null || colour === undefined) return colour;
  if (/^#[0-9a-f]{6}$/i.test(colour)) {
    const rgb = [1, 3, 5].map((offset) => parseInt(colour.slice(offset, offset + 2), 16));
    return `rgba(${rgb.join(",")},${opacity.toFixed(2)})`;
  }
  const match = /^rgba\(([^,]+),([^,]+),([^,]+),([^\)]+)\)$/.exec(colour);
  if (!match) return colour;
  return `rgba(${match[1]},${match[2]},${match[3]},${(Number(match[4]) * opacity).toFixed(2)})`;
}

// Wrap the scene so one actor renders translucent; labels can be suppressed.
function fadedScene(scene, opacity, showLabels) {
  if (opacity >= 0.995) return scene;
  return {
    poly(points, fill, stroke) {
      scene.poly(points, withOpacity(fill, opacity), withOpacity(stroke, opacity));
    },
    line(points, colour, width) {
      scene.line(points, withOpacity(colour, opacity), width);
    },
    label(text, x, y, z, colour) {
      if (showLabels) scene.label(text, x, y, z, colour);
    },
  };
}

// Infer facing and stride from how far the actor moved since last frame.
function trackPose(actor, now, fallbackHeading) {
  const previous = poseMemory.get(actor);
  let heading = previous?.heading ?? fallbackHeading;
  let pace = 0;
  if (previous) {
    const stepX = actor.x - previous.x;
    const stepY = actor.y - previous.y;
    const elapsed = bound(now - previous.t, 1, 100);
    const moved = Math.hypot(stepX, stepY);
    if (moved > 0.04 && moved < 180) {
      heading = Math.atan2(stepY, stepX);
      pace = bound(moved / elapsed / 0.22, 0, 1);
    }
  }
  poseMemory.set(actor, { x: actor.x, y: actor.y, t: now, heading });
  return { heading, stride: Math.sin(now / 86) * pace * 7, walking: pace };
}

function hangLantern(scene, frame, r, f, z, glow = GLOW_GOLD) {
  stackedRings(scene, frame, [[r, f, z, 4, 4], [r, f, z + 3, 5, 5]], DARK_METAL, 5);
  gemSolid(scene, frame, r, f, z + 3, 3.6, 9, glow, 5);
  stackedRings(scene, frame, [[r, f, z + 12, 5, 5], [r, f, z + 16, 2.5, 2.5]], "#bfa86c", 5);
  for (let i = 0; i < 5; i++) {
    const angle = (FULL_TURN * i) / 5;
    const edgeR = r + 4 * Math.cos(angle);
    const edgeF = f + 4 * Math.sin(angle);
    emitStroke(scene, frame, [[edgeR, edgeF, z + 3], [edgeR, edgeF, z + 12]], "#a88855", 1);
  }
}

// Adapter for local-coordinate character modules; no scene invariants change.
function characterMesh(scene, frame, night = 0) {
  const mesh = {
    face: (points, fill, stroke = null) => emitFace(scene, frame, points, fill, stroke),
    stroke: (points, color, width = 1.8) => emitStroke(scene, frame, points, color, width),
    rings: (rings, color, sides) => stackedRings(scene, frame, rings, color, sides),
    box: (r, f, z, w, l, h, color) => boxSolid(scene, frame, r, f, z, w, l, h, color),
    gem: (r, f, z, w, h, color, sides) => gemSolid(scene, frame, r, f, z, w, h, color, sides),
    lantern: (r, f, z, color) => hangLantern(scene, frame, r, f, z, color),
    tint: tintBy,
    // Broad, soft, crossed translucent light sheets around the real gem.
    // Keep the character's solid colour readable; the glow is a separate
    // world-space effect that only strengthens at dusk and night.
    glow(r,f,z,radius,colour) {
      if (!(night > .03)) return;
      const rgb=[1,3,5].map(offset=>parseInt(colour.slice(offset,offset+2),16)).join(",");
      for (const k of [1,.65]) {
        const q=radius*k;
        const tint=`rgba(${rgb},${(.045+night*.085/k).toFixed(2)})`;
        emitFace(scene,frame,[[r-q,f,z],[r-q*.72,f,z+q*.72],[r,f,z+q],[r+q*.72,f,z+q*.72],[r+q,f,z],[r+q*.72,f,z-q*.72],[r,f,z-q],[r-q*.72,f,z-q*.72]],tint);
        emitFace(scene,frame,[[r,f-q,z],[r,f-q*.72,z+q*.72],[r,f,z+q],[r,f+q*.72,z+q*.72],[r,f+q,z],[r,f+q*.72,z-q*.72],[r,f,z-q],[r,f-q*.72,z-q*.72]],tint);
      }
    },
  };
  mesh.tube = (a,b,r1,r2,color,sides) => jointedTube(mesh,a,b,r1,r2,color,sides);
  return mesh;
}

// The courier / villager figure: tattered cloak, hood, packet and lantern
// staff as layered cloth surfaces, so front and back both read properly
// whichever way the camera or the figure turns.
function drawFigure(scene, x, y, heading, now, opts = {}) {
  const isHero = opts.hero === true;
  const stride = opts.stride || 0;
  const baseHeight = opts.height || 0;
  const frame = makeFrame(x, y, heading, baseHeight, opts.scale || 1);
  const cloak = isHero ? "#c85b43" : opts.color || "#527f89";
  const trim = isHero ? "#f3c789" : "#c8bc98";
  const bob = Math.max(0, Math.sin(now / 130)) * Math.min(2, Math.abs(stride) * 0.22);
  if (!baseHeight) shadowOval(scene, frame, isHero ? 21 : 17, isHero ? 17 : 13);
  if (isHero) {
    const mesh = characterMesh(scene, frame, opts.night || 0);
    drawCourierArt(mesh, now, {...opts, mounted: Boolean(baseHeight)});
    return;
  }

  for (const side of [-1, 1]) {
    const step = side * stride;
    stackedRings(scene, frame, [
      [side * 5.4, step, 1, 4.8, 6.8],
      [side * 5.4, step, 9 + bob, 4.3, 5.1],
      [side * 5.4, step * 0.52, 20 + bob, 3.8, 4.2],
    ], "#443e3b", 6);
    stackedRings(scene, frame, [
      [side * 5.4, step * 0.52, 11 + bob, 4, 4.1],
      [side * 5.4, 0, 29 + bob, 4.6, 4.6],
    ], "#364c56", 6);
  }

  // Cloak body flares over the legs; separate layers catch light apart.
  stackedRings(scene, frame, [
    [0, -1.5, 15 + bob, 15.8, 9.4],
    [0, 0, 34 + bob, 11.6, 7.5],
    [0, 0, 46 + bob, 14, 7.8],
    [0, 0, 51 + bob, 9.2, 5.8],
  ], cloak, 8);
  stackedRings(scene, frame, [
    [0, 0, 30 + bob, 12, 7.8],
    [0, 0, 34 + bob, 12, 7.8],
  ], "#725135", 8);
  emitFace(scene, frame, [
    [-12, -7.2, 19 + bob], [-8, -9.1, 44 + bob], [8, -9.1, 44 + bob],
    [12, -7.2, 19 + bob], [0, -11, 15 + bob],
  ], tintBy(cloak, 0.78));
  emitStroke(scene, frame,
    [[-11, -8.2, 19 + bob], [0, -11.2, 15 + bob], [11, -8.2, 19 + bob]], trim, 1.6);

  for (const side of [-1, 1]) {
    const armSwing = -side * stride * 0.4;
    stackedRings(scene, frame, [
      [side * 14, armSwing, 31 + bob, 3.8, 4],
      [side * 13, armSwing * 0.25, 44 + bob, 5.8, 5],
      [side * 10, 0, 51 + bob, 4.8, 4.5],
    ], tintBy(cloak, 0.92), 6);
    stackedRings(scene, frame, [
      [side * 14, armSwing, 27 + bob, 3.1, 3.1],
      [side * 14, armSwing, 32 + bob, 3.4, 3.4],
    ], "#c4a076", 6);
  }

  stackedRings(scene, frame, [
    [0, 0, 49 + bob, 6, 5],
    [0, 0, 54 + bob, 6, 5],
  ], "#b89169", 7);
  // Hood with a sloping crown.
  stackedRings(scene, frame, [
    [0, -0.7, 52 + bob, 9.4, 7.5],
    [0, -1.5, 63 + bob, 11.3, 9],
    [0, -2.2, 71 + bob, 8.1, 6.8],
    [0, -3.2, 75 + bob, 2.5, 2.7],
  ], tintBy(cloak, 0.83), 8);
  // Inset face toward the direction of travel, not a billboard.
  emitFace(scene, frame, [
    [-6.2, 6.5, 54 + bob], [6.2, 6.5, 54 + bob], [7.5, 6.9, 62 + bob],
    [3.8, 6.5, 67 + bob], [-3.8, 6.5, 67 + bob], [-7.5, 6.9, 62 + bob],
  ], "#d8ae83");
  for (const side of [-1, 1]) {
    emitFace(scene, frame, [
      [side * 3 - 1.3, 7.2, 62 + bob], [side * 3 + 1.3, 7.2, 62 + bob],
      [side * 3 + 1.3, 7.2, 60.5 + bob], [side * 3 - 1.3, 7.2, 60.5 + bob],
    ], "#463a36");
  }
  // Hood seam as a raised strip following the mesh.
  emitStroke(scene, frame, [
    [-8, 3.7, 55 + bob], [-9, 2.3, 63 + bob], [-6, 1, 70 + bob], [0, -2.8, 75 + bob],
    [6, 1, 70 + bob], [9, 2.3, 63 + bob], [8, 3.7, 55 + bob],
  ], trim, 1.3);


}

function drawWheel(scene, frame, lateral, forward, radius = 14, rotation = 0) {
  const axleHeight = radius + 0.65;
  const innerRim = [];
  const outerRim = [];
  for (let i = 0; i < 12; i++) {
    const angle = (FULL_TURN * i) / 12;
    const rimF = forward + Math.cos(angle) * radius;
    const rimZ = axleHeight + Math.sin(angle) * radius;
    innerRim.push([lateral - 2.6, rimF, rimZ]);
    outerRim.push([lateral + 2.6, rimF, rimZ]);
  }
  emitFace(scene, frame, innerRim, "#554335");
  emitFace(scene, frame, outerRim, "#5a4735");
  for (let i = 0; i < innerRim.length; i++) {
    const next = (i + 1) % innerRim.length;
    emitFace(scene, frame,
      [innerRim[i], innerRim[next], outerRim[next], outerRim[i]],
      i % 3 ? "#382f2c" : "#55473b");
  }
  for (const side of [-1, 1]) {
    const faceR = lateral + side * 2.9;
    for (let i = 0; i < 6; i++) {
      const angle = (FULL_TURN * i) / 6 + rotation;
      emitStroke(scene, frame, [
        [faceR, forward, axleHeight],
        [faceR, forward + Math.cos(angle) * radius * 0.83,
          axleHeight + Math.sin(angle) * radius * 0.83],
      ], "#d5ad76", 1.6);
    }
    const hub = [];
    for (let i = 0; i < 8; i++) {
      hub.push([faceR,
        forward + Math.cos((i * FULL_TURN) / 8) * 3.5,
        axleHeight + Math.sin((i * FULL_TURN) / 8) * 3.5]);
    }
    emitFace(scene, frame, hub, "#c99455");
  }
}

// Mast, split curved sail panels with a contrasting band, rope stays and a
// pennant; the sail reads from either side.
function drawSail(scene, frame, height, width, now, cloth = "#f0deb8") {
  stackedRings(scene, frame, [[0, 0, 8, 2.3, 2.3], [0, 0, height + 10, 1.6, 1.6]], TIMBER, 8);
  const breeze = Math.sin(now / 530) * 2.3;
  // The sail is a billowing triangular fabric surface split into real
  // horizontal gores. A Tideglass wave band gives the sea-cart/skiff the
  // same design language as the courier's teal gear.
  const clothPoint = (u, v, offset=0) => {
    const edge = width * (1-v);
    const r = u * edge;
    const z = 24 + (height-24)*v - 5*u*(1-v);
    const f = -r*.32 + 9*Math.sin(Math.PI*u)*(1-v) + breeze*u*(1-v) + offset;
    return [r,f,z];
  };
  const rows=[0,.12,.24,.35,.51,.67,.82,1], columns=[0,.24,.51,.76,1];
  for(let j=0;j<rows.length-1;j++){
    const a=rows[j], b=rows[j+1];
    for(let i=0;i<columns.length-1;i++){
      const l=columns[i],r=columns[i+1];
      const palette=j===2||j===3 ? ["#3a817f","#49948d","#579b94","#356d70"] : null;
      const color=palette?palette[i]:tintBy(cloth,[1.06,.98,.92,.83][i]);
      emitFace(scene,frame,[clothPoint(l,a),clothPoint(r,a),clothPoint(r,b),clothPoint(l,b)],color);
    }
  }
  // Stitching follows the volume rather than crossing the sail as a flat
  // overlay, and is visible from both sides by design.
  for(const off of [-.28,.28]){
    for(const v of [.12,.35,.51,.67,.82])emitStroke(scene,frame,columns.map(u=>clothPoint(u,v,off)),v===.24||v===.51?"#e6bf81":"#bba179",v===.51?1.6:.85);
    for(const u of [.24,.76])emitStroke(scene,frame,rows.map(v=>clothPoint(u,v,off)),"#c5b48e",.8);
    // A pale diamond emblem, bounded entirely by the open canvas panel.
    emitFace(scene,frame,[clothPoint(.30,.44,off*2),clothPoint(.48,.55,off*2),clothPoint(.67,.44,off*2),clothPoint(.48,.33,off*2)],"#f7e5b6");
    emitFace(scene,frame,[clothPoint(.48,.37,off*3),clothPoint(.55,.44,off*3),clothPoint(.48,.51,off*3),clothPoint(.40,.44,off*3)],"#327776");
  }
  emitStroke(scene,frame,[...rows.map(v=>clothPoint(1,v)),clothPoint(0,0),clothPoint(1,0)],"#ab8357",1.75);
  emitStroke(scene,frame,[clothPoint(0,0),clothPoint(1,0)],"#7b6249",3.3);
  emitStroke(scene, frame, [[0, 0, height + 7], [-25, 24, 12]], "#b59f78", 1.15);
  emitStroke(scene, frame, [[0, 0, height + 7], [24, -24, 12]], "#c3a980", 1.15);
  emitFace(scene, frame,
    [[0,0,height+9],[21,-4+breeze,height+6],[16,-3+breeze,height+2],[21,-3+breeze,height-2],[0,0,height-1]],"#bd5a3e");
}

function drawCart(scene, cart, now, ridden = false, night = 0) {
  const heading = cart.angle || 0;
  const frame = makeFrame(cart.x, cart.y, heading);
  shadowOval(scene, frame, 34, 42);
  for (const side of [-1, 1]) {
    boxSolid(scene, frame, side * 17, 0, 14, 5, 79, 5, "#634d38");
    const rotation = Math.hypot(cart.x,cart.y)/14 * (cart.angle<0?-1:1);
    for (const wheelF of [-26, 25]) drawWheel(scene, frame, side * 24, wheelF, 14, rotation);
  }
  boxSolid(scene, frame, 0, 0, 17, 43, 78, 7, "#b17b46");
  boxSolid(scene, frame, 0, -21, 24, 38, 28, 12, "#75553b");
  // Rear dispatch chest: painted wood panels, bronze framing, corner
  // braces, bedroll and crest sit on the traveling cart geometry itself.
  boxSolid(scene, frame, 0, -20, 35, 40, 28, 8, "#477d7b");
  boxSolid(scene, frame, 0, -33.7, 24, 38, 4, 18, "#366368");
  boxSolid(scene, frame, 0, -36.2, 25, 38, 1.4, 2, "#d3a06a");
  boxSolid(scene, frame, 0, -36.2, 40, 38, 1.4, 2.5, "#d3a06a");
  for (const r of [-16,16]) {
    boxSolid(scene,frame,r,-36.4,24,2.5,1.3,19,"#d3a06a");
    boxSolid(scene,frame,r*.47,-35.7,42,2.5,27.5,1.8,"#b88752");
  }
  emitFace(scene,frame,[[-5,-36.5,33],[0,-37.0,39],[5,-36.5,33],[0,-37,27]],"#f0d198");
  emitFace(scene,frame,[[-2.5,-37.2,33],[0,-37.3,36],[2.5,-37.2,33],[0,-37.3,30]],"#8edbd1");
  characterMesh(scene,frame).tube([-14,-21,46],[14,-21,46],4.3,4.3,"#d3bc91",8);
  for (const r of [-8,8]) characterMesh(scene,frame).tube([r-1.4,-21,46],[r+1.4,-21,46],4.6,4.6,"#6b4c3d",8);
  for (const side of [-1, 1]) {
    boxSolid(scene, frame, side * 19, 1, 24, 3, 42, 10, "#88613d");
    boxSolid(scene, frame, side * 19, 25, 24, 3, 4, 11, "#d7a675");
  }
  boxSolid(scene, frame, 0, 24, 25, 30, 8, 8, "#6f5037");
  drawSail(scene, frame, 93, 49, now);
  hangLantern(scene, frame, -21, -32, 27);
  hangLantern(scene, frame, 21, -32, 27);
  if (ridden) {
    const seat = frame(-7, 23, 29);
    drawFigure(scene, seat[0], seat[1], heading, now,
      { hero: true, height: seat[2], scale: 0.58, night });
  }
}

function drawSkiff(scene, boat, now, ridden = false, night = 0) {
  const heading = boat.angle || 0;
  const frame = makeFrame(boat.x, boat.y, heading);
  const hullFoot = [
    [-3, 52, 6], [14, 30, 6], [19, -29, 6], [7, -48, 6],
    [-7, -48, 6], [-19, -29, 6], [-14, 30, 6],
  ];
  const gunwale = hullFoot.map(([r, f]) => [r * 1.24, f * 1.07, 22 + Math.abs(f) / 14]);
  for (let i = 0; i < hullFoot.length; i++) {
    const next = (i + 1) % hullFoot.length;
    emitFace(scene, frame,
      [hullFoot[i], hullFoot[next], gunwale[next], gunwale[i]],
      i % 3 ? "#80583c" : "#bb8b59");
  }
  emitFace(scene, frame, gunwale.map(([r, f]) => [r * 0.9, f * 0.92, 19]), "#d0ab73");
  for (let plankF = -32; plankF < 35; plankF += 16) {
    emitStroke(scene, frame, [[-16, plankF, 19.4], [16, plankF, 19.4]], "#a27a50", 1.4);
  }
  emitStroke(scene, frame, [...gunwale, gunwale[0]], "#f2d7a4", 2.2);
  // Painted sheer band follows the hull taper, not a screen-space icon.
  for(let i=0;i<hullFoot.length;i++) {
    const j=(i+1)%hullFoot.length;
    const band=(k,t)=>hullFoot[k].map((v,m)=>v+(gunwale[k][m]-v)*t + (m===0?Math.sign(v)*.7:0));
    emitFace(scene,frame,[band(i,.55),band(j,.55),band(j,.83),band(i,.83)],"#367d7b");
  }
  for(const side of [-1,1])for(const f of [-23,19]) {
    const r=side*16;
    emitStroke(scene,frame,[[r-2,f,20],[r,f,25],[r+2,f,20]],"#d7b180",2);
  }
  drawRing(scene,frame,23,"rgba(239,253,230,.38)",1.2,1.3,.4);
  boxSolid(scene, frame, 0, -28, 21, 35, 6, 4, "#91653c");
  boxSolid(scene, frame, 0, 13, 20, 35, 8, 5, "#8f633f");
  drawSail(scene, frame, 106, 48, now, "#e5ede2");
  hangLantern(scene, frame, 4, -42, 26);
  if (ridden) {
    const seat = frame(0, -24, 25);
    drawFigure(scene, seat[0], seat[1], heading, now,
      { hero: true, height: seat[2], scale: 0.64, night });
  }
}

function drawFlight(scene, player, flight, now, night=0) {
  const altitude = flight.height + 12;
  const heading = flight.heading || 0;
  const ship = makeFrame(player.x, player.y, heading, altitude);
  shadowOval(scene, makeFrame(player.x, player.y, heading), 37, 20, "rgba(18,37,42,.13)");
  for (const side of [-1, 1]) {
    const wingOutline = [
      [0, 15, 53], [side * 43, -4, 48], [side * 67, -16, 38],
      [side * 24, -23, 42], [0, -28, 47],
    ];
    emitFace(scene, ship, wingOutline, side === 1 ? "#efdcb3" : "#d6be8f");
    emitFace(scene, ship,
      [[side * 43, -4, 48], [side * 67, -16, 38], [side * 24, -23, 42]], "#458986");
    emitStroke(scene, ship,
      [wingOutline[0], wingOutline[1], wingOutline[2], wingOutline[3], wingOutline[4]],
      "#9c7f56", 1.4);
    emitStroke(scene, ship, [[side * 44, -9, 42], [side * 7, 0, 10]], "#d8b78b", 1.5);
  }
  emitStroke(scene, ship, [[0, -24, 47], [0, 15, 53]], "#734f31", 2.8);
  drawFigure(scene, player.x, player.y, heading, now,
    { hero: true, scale: 0.55, height: altitude, night });
}

// Combat warning footprint. The hollow ring is joined quads with no central
// fan, leaving exactly the safe centre that combat.contains() reports.
function drawWarningZone(scene, zone, progress, isEcho = false) {
  const frame = makeFrame(zone.x, zone.y, zone.angle || 0);
  const fill = isEcho ? "rgba(255,231,174,.15)" : "rgba(194,62,43,.34)";
  const edge = isEcho ? "#d4c4a0" : "#ff9a69";
  if (zone.shape === "disk") {
    const segments = 32;
    const outer = zone.r;
    const inner = zone.inner || 0;
    for (let i = 0; i < segments; i++) {
      const a = (FULL_TURN * i) / segments;
      const b = (FULL_TURN * (i + 1)) / segments;
      emitFace(scene, frame, [
        [outer * Math.cos(a), outer * Math.sin(a), 1.5],
        [outer * Math.cos(b), outer * Math.sin(b), 1.5],
        [inner * Math.cos(b), inner * Math.sin(b), 1.5],
        [inner * Math.cos(a), inner * Math.sin(a), 1.5],
      ], fill);
    }
    drawRing(scene, frame, zone.r, edge, 2, 2);
    if (zone.inner) drawRing(scene, frame, zone.inner, edge, 2, 2);
    drawRing(scene, frame, zone.r - 3, GLOW_GOLD, 3, 2.5, Math.max(0.01, progress));
  } else {
    const halfWidth = zone.width / 2;
    const length = zone.length;
    emitFace(scene, frame, [
      [-halfWidth, 0, 1.5], [halfWidth, 0, 1.5],
      [halfWidth, length, 1.5], [-halfWidth, length, 1.5],
    ], fill, edge);
    for (let f = 12; f < length * progress; f += 24) {
      emitStroke(scene, frame, [[-7, f, 2.5], [0, f + 7, 2.5], [7, f, 2.5]], GLOW_GOLD, 2);
    }
  }
}

function drawGlop(scene, frame, now, seed) {
  const sway = Math.sin(now / 240 + seed) * 1.8;
  stackedRings(scene, frame, [
    [0, 0, 2, 17, 14], [0, 0, 8, 22, 18], [sway, 0, 21, 17, 14],
    [sway, 0, 30, 11, 9], [sway, 0, 33, 4, 3],
  ], "#6ab48b", 9);
  for (const side of [-1, 1]) {
    stackedRings(scene, frame, [
      [side * 5, -1, 30, 3.6, 3.4], [side * 8, 1, 38, 2.1, 2],
      [side * 13, 1, 45, 0.3, 0.3],
    ], side > 0 ? "#a8d994" : "#8ce5ba", 5);
    gemSolid(scene, frame, side * 6, 12, 15, 2.8, 5, "#172e32", 5);
    gemSolid(scene, frame, side * 6, 13, 17, 1.1, 2.1, "#e9fff3", 4);
  }
}

function drawMoth(scene, frame, now, seed) {
  const hover = 46 + Math.sin(now / 360 + seed) * 5;
  const flap = Math.sin(now / 130 + seed) * 15;
  stackedRings(scene, frame, [
    [0, 0, hover - 13, 3.5, 11], [0, 0, hover + 4, 5, 15], [0, 3, hover + 11, 4, 8],
  ], "#5c657d", 6);
  gemSolid(scene, frame, 0, 10, hover + 2, 5, 14, "#f4d89c");
  for (const side of [-1, 1]) {
    const notch = [side * 14, -10, hover - 4 + flap * 0.3];
    emitFace(scene, frame, [
      [0, 2, hover], [side * 14, 14, hover + 10], [side * 36, 20, hover + flap],
      [side * 33, -6, hover + flap * 0.6], notch, [0, -9, hover - 2],
    ], "#7fcac8", "#405f6c");
    emitFace(scene, frame, [
      [side * 6, 7, hover + 3], [side * 17, 17, hover + 9],
      [side * 27, 10, hover + flap * 0.7], [side * 19, -1, hover + 2],
    ], "#ceeed8");
    emitFace(scene, frame, [
      [0, -7, hover - 2], notch, [side * 25, -20, hover - 7 + flap * 0.3],
      [side * 13, -26, hover - 10], [side * 5, -14, hover - 8],
    ], "#b69bce", "#596e81");
  }
}

function drawSkipper(scene, frame, now, seed) {
  const hop = Math.max(0, Math.sin(now / 400 + seed)) * 7;
  for (const side of [-1, 1]) {
    for (const legF of [-8, 6, 16]) {
      emitStroke(scene, frame, [
        [side * 10, legF, 13 + hop], [side * 26, legF + 3, 9 + hop],
        [side * 33, legF - 4, 2 + hop],
      ], "#aa8069", 3.5);
    }
    emitStroke(scene, frame,
      [[side * 12, 12, 15 + hop], [side * 24, 27, 24 + hop]], "#a65d4c", 4);
    stackedRings(scene, frame, [
      [side * 25, 26, 20 + hop, 6, 9], [side * 25, 28, 29 + hop, 8, 10],
      [side * 25, 29, 34 + hop, 5, 6],
    ], "#d68b66", 6);
    emitFace(scene, frame, [
      [side * 25, 29, 30 + hop], [side * 33, 41, 32 + hop], [side * 24, 35, 30 + hop],
    ], "#efbc92");
    emitFace(scene, frame, [
      [side * 25, 29, 30 + hop], [side * 19, 42, 32 + hop], [side * 23, 36, 30 + hop],
    ], "#f3cf9f");
  }
  stackedRings(scene, frame, [
    [0, 0, 4 + hop, 13, 11], [0, 0, 13 + hop, 19, 17],
    [0, -4, 28 + hop, 14, 14], [0, -5, 33 + hop, 7, 6],
  ], "#bc7257", 8);
  for (const side of [-1, 1]) {
    gemSolid(scene, frame, side * 7, 14, 19 + hop, 3.4, 6, "#1f343e", 5);
  }
}

function drawWarden(scene, frame, foe, now, night=0, distant=false) {
  if (!distant) {
    drawStoneWarden(characterMesh(scene, frame, night), foe, now);
    return;
  }
  // A distant 45px-tall guardian still reads with the same distinctive
  // crest, stone mask and tideglass heart, without paying for tiny fingers
  // and etched ribs that a pixel cannot resolve.
  const glow=foe.hp<foe.maxHp*.5?"#ffd087":"#a8fbf0";
  for (const side of [-1,1]) {
    stackedRings(scene,frame,[[side*12,3,1,10,12],[side*12,0,29,9,9],[side*10,0,45,9,8]],"#496569",5);
    stackedRings(scene,frame,[[side*34,8,34,10,9],[side*30,1,70,12,12],[side*25,-2,86,9,9]],"#8b9e91",5);
    gemSolid(scene,frame,side*29,-6,84,4,13,glow,4);
  }
  stackedRings(scene,frame,[[0,0,41,15,10],[0,0,65,25,14],[0,0,78,13,9]],"#759089",6);
  stackedRings(scene,frame,[[0,-2,79,10,9],[0,-3,99,13,10],[0,-4,109,5,5]],"#39565d",6);
  boxSolid(scene,frame,0,8.8,91,20,2.6,4,glow);
  gemSolid(scene,frame,0,15,53,8,22,glow,5);
}

function drawFoe(scene, foe, hero, now, night=0, distant=false) {
  const facing = Math.atan2(hero.y - foe.y, hero.x - foe.x);
  const frame = makeFrame(foe.x, foe.y, facing);
  const isBoss = foe.kind === "warden";
  shadowOval(scene, frame, isBoss ? 35 : 22, isBoss ? 25 : 15);
  if (foe.kind === "wisp") drawMoth(scene, frame, now, foe.seed || 0);
  else if (foe.kind === "skipper") drawSkipper(scene, frame, now, foe.seed || 0);
  else if (isBoss) drawWarden(scene, frame, foe, now, night, distant);
  else drawGlop(scene, frame, now, foe.seed || 0);
  if (foe.tell || isBoss || foe.hp < foe.maxHp) {
    const name = foe.tell?.label || CREATURE_INFO[foe.kind]?.name || "Foe";
    const labelHeight = isBoss ? 119 : foe.kind === "wisp" ? 92 : 62;
    scene.label(`${name} · ${Math.ceil(foe.hp)}/${foe.maxHp}`,
      foe.x, foe.y, labelHeight, foe.tell ? GLOW_GOLD : "#d8efe8");
  }
}

function drawCombatFx(scene, effect) {
  const age = bound(1 - effect.left / effect.total, 0, 1);
  const frame = makeFrame(effect.x, effect.y, effect.angle || 0);
  if (effect.type === "echo") {
    for (const zone of effect.zones) drawWarningZone(scene, zone, 1, true);
    return;
  }
  const radius = effect.r * (0.45 + 0.55 * age);
  if (effect.type === "mote") {
    for (let i = 0; i < 6; i++) {
      const angle = (i * FULL_TURN) / 6;
      gemSolid(scene, frame, Math.cos(angle) * radius, Math.sin(angle) * radius,
        5 + age * 30, 3, 8, GLOW_GOLD, 4);
    }
  } else if (effect.type === "dodge") {
    for (const lane of [-1, 0, 1]) {
      emitStroke(scene, frame,
        [[lane * 7, -5, 9], [lane * 7, -20 - age * 17, 5]], GLOW_MINT, 3);
    }
  } else {
    const ringColour = effect.type === "swing" ? GLOW_GOLD
      : effect.type === "hurt" ? "#ffb59c" : GLOW_MINT;
    drawRing(scene, frame, radius, ringColour, effect.type === "swing" ? 4 : 2.5, 2.1);
  }
}

function drawShard(scene, shard, state, now) {
  const isTarget = state.objective?.id === shard.id;
  const frame = makeFrame(shard.x, shard.y, now / 3100 + shard.id * 0.53);
  const bob = 6 + Math.sin(now / 370 + shard.id) * 4;
  shadowOval(scene, frame, 13, 12, "rgba(65,233,219,.20)");
  drawRing(scene, frame, isTarget ? 25 : 15,
    isTarget ? "#ffdf9a" : "#89d2c5", isTarget ? 2.8 : 1.4, 1.2);
  gemSolid(scene, frame, 0, 0, 12 + bob, 8, isTarget ? 40 : 30, "#8ed9d6", 5);
  gemSolid(scene, frame, -11, 2, 16 + bob, 2.7, 10, "#bdf6e4", 4);
  gemSolid(scene, frame, 9, -5, 27 + bob, 1.8, 7, "#d8f7dc", 4);
  if (isTarget) {
    const reading = routeInfo(state.player, shard);
    const title = state.openingGuide ? "FIRST SHARD" : "TIDEGLASS";
    scene.label(`${title} · ${reading?.metres ?? 0} m`, shard.x, shard.y, 66, GLOW_GOLD);
  }
}

function drawWindpost(scene, post, state, now) {
  const frame = makeFrame(post.x, post.y, 0.44);
  const visited = state.travel.seen.has(post.id);
  shadowOval(scene, frame, 14, 13);
  stackedRings(scene, frame, [[0, 0, 0, 3.4, 3.4], [0, 0, 62, 2.2, 2.2]], TIMBER, 6);
  for (const side of [-1, 1]) {
    emitStroke(scene, frame, [[0, 0, 45], [side * 22, -3, 2]], "#a8794c", 2);
  }
  emitFace(scene, frame, [
    [0, 0, 60], [24, 4 + Math.sin(now / 280) * 3, 56], [20, 3, 49], [0, 0, 48],
  ], visited ? "#75bdb4" : "#e3bc78");
  gemSolid(scene, frame, 0, 0, 62, 4, 11, visited ? GLOW_MINT : GLOW_GOLD);
  const dist = distanceBetween(post, state.player);
  if (dist < 350) {
    scene.label(dist <= 110 ? "T · Windpost" : "Windpost",
      post.x, post.y, 81, visited ? GLOW_MINT : GLOW_GOLD);
  }
}

function drawCrate(scene, frame, height = 17, colour = "#af8152") {
  boxSolid(scene, frame, 0, 0, 1, 23, 22, height, colour);
  boxSolid(scene, frame, 0, 0, height + 1, 25, 24, 3, "#c79c69");
  for (const r of [-8, 8]) {
    emitStroke(scene, frame, [[r, -11, height + 4], [r, 12, height + 4]], "#85643d", 1.4);
  }
  boxSolid(scene, frame, 0, -11.5, height - 5, 4, 2, 5, "#e6c080");
}

function drawTradeSpot(scene, stop, now, hero) {
  const frame = makeFrame(stop.x, stop.y, 1.05);
  shadowOval(scene, frame, 25, 20);
  switch (stop.id) {
    case "net": {
      boxSolid(scene, frame, -17, 0, 0, 4, 4, 39, TIMBER);
      boxSolid(scene, frame, 17, 0, 0, 4, 4, 39, TIMBER);
      emitStroke(scene, frame, [[-17, 0, 34], [17, 0, 34]], "#c2a77b", 2.1);
      for (let r = -15; r < 18; r += 7) {
        emitStroke(scene, frame, [[r, 0, 35], [r, 6, 8]], "#abbcb1", 1);
      }
      for (let z = 10; z <= 33; z += 7) {
        emitStroke(scene, frame, [[-16, 5, z], [16, 5, z]], "#abbcb1", 1);
      }
      hangLantern(scene, frame, 0, 1, 35);
      break;
    }
    case "hearth": {
      for (let i = 0; i < 8; i++) {
        const angle = (FULL_TURN * i) / 8;
        const stoneR = 16 * Math.cos(angle);
        const stoneF = 16 * Math.sin(angle);
        stackedRings(scene, frame,
          [[stoneR, stoneF, 0, 7.5, 6], [stoneR, stoneF, 8, 5, 5]], "#929487", 5);
      }
      const flicker = Math.sin(now / 115) * 3;
      gemSolid(scene, frame, 0, 0, 2, 7, 23 + flicker, "#e8a450", 5);
      gemSolid(scene, frame, -5, 2, 2, 3.4, 14, "#f8ca75", 4);
      for (const side of [-1, 1]) {
        boxSolid(scene, frame, side * 18, -4, 1, 3, 3, 37, "#805639");
      }
      emitStroke(scene, frame, [[-18, -4, 37], [18, -4, 37]], "#d1b98f", 2);
      break;
    }
    case "lode": {
      for (let i = 0; i < 5; i++) {
        const angle = (i * FULL_TURN) / 5;
        gemSolid(scene, frame, Math.cos(angle) * 13, Math.sin(angle) * 10, 1,
          9, 20 + (i % 3) * 7, i % 2 ? "#a8a1aa" : "#b39bbf");
      }
      emitStroke(scene, frame, [[16, -13, 2], [-10, 10, 27]], TIMBER, 2.5);
      emitStroke(scene, frame, [[-19, 11, 23], [-10, 10, 27], [-8, 11, 34]], DARK_METAL, 3);
      break;
    }
    default: {
      drawCrate(scene, frame, 19, "#a6764c");
      boxSolid(scene, frame, 0, -18, 0, 36, 12, 32, TIMBER);
      boxSolid(scene, frame, 0, -18, 31, 40, 16, 4, "#d6ae70");
      boxSolid(scene, frame, -14, -22, 35, 4, 4, 28, TIMBER);
      boxSolid(scene, frame, 14, -22, 35, 4, 4, 28, TIMBER);
      emitFace(scene, frame, [
        [-20, -28, 64], [20, -28, 64], [20, -3, 58], [-20, -3, 58],
      ], "#cd9b62");
      break;
    }
  }
  const dist = distanceBetween(stop, hero);
  if (dist < 320) {
    scene.label(dist <= 108 ? tradePrompt(stop) : stop.name,
      stop.x, stop.y, stop.id === "stall" ? 76 : 52, stop.color);
  }
}

function drawChimeSpot(scene, stop, state) {
  const frame = makeFrame(stop.x, stop.y, -0.3);
  const stage = state.marshChimes?.stage || 0;
  const lit = stop.id === "post"
    ? stage > 0
    : stage > CHIME_SEQUENCE.indexOf(stop.id) + 1;
  shadowOval(scene, frame, 18, 15);
  if (stop.id === "post") {
    boxSolid(scene, frame, 0, 0, 0, 5, 5, 24, TIMBER);
    boxSolid(scene, frame, 0, 0, 23, 28, 17, 23, "#aa754d");
    emitFace(scene, frame,
      [[-19, -12, 44], [19, -12, 44], [14, 0, 51], [-14, 0, 51]], "#d8b179");
    boxSolid(scene, frame, 0, -8.7, 31, 18, 0.6, 7.5, "#dcc8a0");
    emitStroke(scene, frame,
      [[-8.5, -9.4, 38], [0, -9.4, 33], [8.5, -9.4, 38]], "#9a7949", 1.5);
  } else {
    for (const side of [-1, 1]) {
      boxSolid(scene, frame, side * 15, 0, 1, 10, 12, 55, "#807d70");
      boxSolid(scene, frame, side * 15, 0, 53, 12, 14, 4, "#b4aa8a");
    }
    boxSolid(scene, frame, 0, 0, 53, 42, 16, 8, "#a69e8a");
    stackedRings(scene, frame, [
      [0, 0, 26, 9, 9], [0, 0, 30, 10, 10], [0, 0, 42, 6.5, 6.5], [0, 0, 47, 2.4, 2.5],
    ], lit ? stop.color : "#b49359", 8);
    gemSolid(scene, frame, 0, 0, 22, 3, 10, lit ? stop.color : "#b08a58", 5);
  }
  const dist = distanceBetween(stop, state.player);
  if (dist < 320) {
    let text;
    if (dist <= 65) {
      text = stop.id === "post" ? "E · Read old waybill" : `E · Ring ${stop.name}`;
    } else {
      text = stop.id === "post" ? "Lost waybill" : stop.name;
    }
    scene.label(text, stop.x, stop.y, stop.id === "post" ? 63 : 74,
      lit ? stop.color : "#eddeb9");
  }
}

function drawEncounterActors(scene, state, now, cam) {
  const active = state.encounters?.active;
  const site = siteForEvent(active);
  if (!site) return;
  for (const target of targetsForEvent(active)) {
    if (!inView(cam, target.x, target.y, 24, 130)) continue;
    const frame = makeFrame(target.x, target.y, 0.48);
    const dist = distanceBetween(target, state.player);
    if (site.kind === "salvage") {
      if (!target.open) continue;
      drawCrate(scene, frame, 19, "#779381");
      drawRing(scene, frame, 23, "#9ce0d8", 2.2, 1.3);
      if (dist < 240) {
        scene.label(dist <= 64 ? "G · Recover crate" : "Tide crate",
          target.x, target.y, 36, "#bdf5df");
      }
    } else if (site.kind === "escort") {
      const heading = Math.atan2(site.dy, site.dx);
      const cartFrame = makeFrame(target.x, target.y, heading);
      boxSolid(scene, cartFrame, 0, 0, 11, 32, 53, 9, "#927247");
      for (const r of [-20, 20]) {
        for (const f of [-14, 14]) drawWheel(scene, cartFrame, r, f, 11);
      }
      drawCrate(scene, makeFrame(target.x, target.y, heading, 20), 19, "#c2a674");
      hangLantern(scene, cartFrame, 0, -22, 26);
      drawRing(scene, cartFrame, 118, "rgba(212,238,177,.86)", 1.8, 1.5);
      if (dist < 280) {
        scene.label(active.started ? "Stay beside the cart" : "G · Start caravan",
          target.x, target.y, 58, "#e8eaa9");
      }
    } else {
      gemSolid(scene, frame, 0, 0, 4, 15, 35, "#a7c984", 5);
      drawRing(scene, frame, 32, "#d4e6ad", 2.4, 1.5);
      scene.label(active.started ? "Stay in the ring" : "G · Read the star",
        target.x, target.y, 54, "#d8edaa");
    }
  }
}

export function queueVistaActors(scene, cam, state, now) {
  const hero = state.player;
  const sky=skyAt(Number.isFinite(state.dayPhase)?state.dayPhase:.24);

  // Warning footprints go down before bodies so they stay readable at their
  // exact simulation coordinates; the renderer depth-sorts afterwards.
  for (const foe of state.enemies) {
    if (foe.hp <= 0 || !foe.tell) continue;
    for (const zone of foe.tell.zones) {
      if (inView(cam, zone.x, zone.y, 0, 250)) {
        drawWarningZone(scene, zone, 1 - foe.tell.left / foe.tell.total);
      }
    }
  }
  for (const effect of state.combat?.effects || []) {
    if (inView(cam, effect.x, effect.y, 0, 190)) drawCombatFx(scene, effect);
  }
  for (const shard of state.shards) {
    if (!shard.taken && inView(cam, shard.x, shard.y, 25, 35)) {
      drawShard(scene, shard, state, now);
    }
  }
  for (const stop of TRADE_PLACES) {
    if (inView(cam, stop.x, stop.y, 18, 55)) drawTradeSpot(scene, stop, now, hero);
  }
  for (const stop of CHIME_PLACES) {
    if (inView(cam, stop.x, stop.y, 30, 60)) drawChimeSpot(scene, stop, state);
  }
  for (const post of WINDPOSTS) {
    if (inView(cam, post.x, post.y, 40, 55)) drawWindpost(scene, post, state, now);
  }
  for (const site of EAST_PLACES) {
    if (distanceBetween(hero, site) < 300 && inView(cam, site.x, site.y, 80, 130)) {
      scene.label(relayText(site.id, state.eastRelay), site.x, site.y, 118, "#e8d9a7");
    }
  }
  drawEncounterActors(scene, state, now, cam);

  for (const npc of state.npcs) {
    if (!inView(cam, npc.x, npc.y, 40, 60)) continue;
    const towardHero = Math.atan2(hero.y - npc.y, hero.x - npc.x);
    const pose = trackPose(npc, now, towardHero);
    const dist = distanceBetween(hero, npc);
    const opacity = actorCutawayOpacity(cam, hero, npc, 20);
    // A near-camera NPC outside talk range is incidental scenery: if it
    // would cover the courier almost completely, skip it this frame.
    if (opacity > 0.22 || dist < 95) {
      castActorShadow(fadedScene(scene,opacity,false),npc,16,66,sky);
      drawFigure(fadedScene(scene, opacity, true), npc.x, npc.y,
        dist < 110 ? towardHero : pose.heading, now,
        { color: npc.color, stride: pose.stride, scale: 0.87 });
    }
    if (dist < 300 && (opacity > 0.65 || dist < 95)) {
      scene.label((dist < 95 ? "E · " : "") + npc.name, npc.x, npc.y, 73, "#f7dfb6");
    }
  }

  for (const foe of state.enemies) {
    if (foe.hp > 0 && inView(cam, foe.x, foe.y, 45, 110)) {
      const fade = actorCutawayOpacity(cam, hero, foe, foe.kind === "warden" ? 42 : 28);
      // Keep a visible silhouette and the full attack footprint even inside
      // the camera's blind zone; threats in front stay solid.
      const opacity = Math.max(foe.tell ? 0.38 : 0.25, fade);
      const showLabels = opacity > 0.65 || Boolean(foe.tell);
      castActorShadow(fadedScene(scene,opacity,false),foe,foe.kind==="warden"?39:20,foe.kind==="warden"?110:42,sky);
      drawFoe(fadedScene(scene, opacity, showLabels), foe, hero, now, sky.night,
        distanceBetween(foe,hero)>1000 && !foe.tell);
    }
  }

  if (hero.inVehicle || inView(cam, state.cart.x, state.cart.y, 40, 112)) {
    castActorShadow(scene,state.cart,33,92,sky);
    drawCart(scene, state.cart, now, hero.inVehicle, sky.night);
    if (!hero.inVehicle && distanceBetween(hero, state.cart) < 360) {
      const prompt = distanceBetween(hero, state.cart) < 110
        ? "E · Drive the sail-cart" : "Sail-cart";
      scene.label(prompt, state.cart.x, state.cart.y, 112, GLOW_GOLD);
    }
  }
  if (hero.inBoat || inView(cam, state.boat.x, state.boat.y, 45, 120)) {
    drawSkiff(scene, state.boat, now, hero.inBoat, sky.night);
    if (!hero.inBoat && distanceBetween(hero, state.boat) < 360) {
      const prompt = distanceBetween(hero, state.boat) < 150
        ? "E · Sail the ferry" : "Ferry skiff";
      scene.label(prompt, state.boat.x, state.boat.y, 124, GLOW_GOLD);
    }
  }

  if (state.travel?.flight) {
    drawFlight(scene, hero, state.travel.flight, now, sky.night);
  } else if (!hero.inVehicle && !hero.inBoat) {
    const combat = state.combat;
    // A freshly spawned idle courier looks along the camera's route rather
    // than the combat input's eastward reset default. An actual swing uses
    // the authoritative combat aim; an active threat draws the idle eye.
    let fallback = cam.yaw || 0;
    const threat = combat?.danger ? state.enemies.filter(f=>f.hp>0 && f.tell)
      .sort((a,b)=>distanceBetween(a,hero)-distanceBetween(b,hero))[0] : null;
    if (threat && distanceBetween(threat,hero)<260) fallback=Math.atan2(threat.y-hero.y,threat.x-hero.x);
    const pose = trackPose(hero, now, fallback);
    const heading = combat?.swing > 0 ? Math.atan2(combat.aimY, combat.aimX) :
      threat && pose.walking < .08 ? fallback : pose.heading;
    castActorShadow(scene,hero,20,79,sky);
    drawFigure(scene, hero.x, hero.y, heading, now,
      { hero: true, stride: pose.stride, pace: pose.walking, gear: combat?.level,
      swing: combat?.swing, dash: combat?.roll, danger: combat?.danger, night: sky.night });
    if (combat?.danger) {
      scene.label(`Z Dodge · X Pulse ${combat.pips}/3`, hero.x, hero.y, 92, "#eaf7d5");
    }
  }
}
