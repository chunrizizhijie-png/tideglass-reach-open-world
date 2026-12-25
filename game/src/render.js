// Canvas painting for Tideglass Reach. Every visual is a path, gradient or
// arc produced at runtime, so the game needs no image/font downloads.
import {
  WORLD, BIOMES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST,
  LANDMARKS, HOUSES, TREES, ROCKS, FLOWERS, GRASS, biomeAt,
} from "./world.js";
import {
  paintGround, paintWater, paintSettlement, paintAir,
  paintConifer, paintStones, paintRoadMarks,
} from "./atmosphere.js";
import { paintFoe, paintCombat } from "./combat-art.js";
import { drawTradeStations } from "./trade-render.js";
import { drawEncounterWorld, markEncounterMap } from "./encounter-art.js";
import { EAST_ROADS } from "./eastreach.js";
import { drawEastGround, drawEastBridge, drawEastChart, drawEastSite } from "./east-art.js";
import { drawChimeWorld } from "./marsh-chimes.js";
import { guidancePath } from "./quest-guidance.js";

// HOUSES is re-exported indirectly through settlement painting; referencing it
// here keeps the world module surface this renderer was built against.
void HOUSES;

const TAU = Math.PI * 2;
const INK = {
  meadow: "#79b657",
  timber: "#6b4a2f",
  post: "#5a4230",
  parchment: "#f7f3e8",
  ember: "#e4572e",
  gold: "#ffd166",
  lamp: "#ffd98a",
  slate: "#33415c",
  shadow: "rgba(0,0,0,.25)",
};
const WEST_ROADS = [[ROAD, 34], [ROAD_NORTH, 26], [ROAD_WEST, 26]];
const EAST_ROAD_WIDTH = 19;
const PETALS = ["#ffd166", "#ef6f9c", "#ffffff", "#b388ff"];

/* ---------- tiny path helpers (screen-space, caller sets the style) ---- */

function disc(ctx, cx, cy, radius) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.fill();
}

function oval(ctx, cx, cy, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rotation, 0, TAU);
  ctx.fill();
}

function polygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
}

function block(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

function softBox(ctx, x, y, w, h, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function gradientStops(gradient, stops) {
  for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
  return gradient;
}

function visible(x, y, cam, view, pad = 120) {
  const right = cam.x + view.w + pad;
  const bottom = cam.y + view.h + pad;
  return x > cam.x - pad && x < right && y > cam.y - pad && y < bottom;
}

/* ---------- world composition ------------------------------------------- */

export function drawWorld(ctx, cam, view, state, t) {
  const viewport = { w: view.w, h: view.h };
  paintBaseGround(ctx, cam, viewport);
  paintGround(ctx, cam, viewport, t);
  paintSeaAndLakes(ctx, cam, viewport, t);
  paintWater(ctx, cam, viewport, t, state.dayPhase);

  drawEastGround(ctx, cam, viewport, t);
  const eastInFrame = cam.x + viewport.w > 2880;
  if (eastInFrame) {
    for (const route of EAST_ROADS) strokeRoad(ctx, cam, route, EAST_ROAD_WIDTH);
  }
  for (const [route, width] of WEST_ROADS) strokeRoad(ctx, cam, route, width);
  const markedRoutes = [...WEST_ROADS, ...EAST_ROADS.map((route) => [route, EAST_ROAD_WIDTH])];
  for (const [route, width] of markedRoutes) paintRoadMarks(ctx, cam, viewport, route, width);

  scatterFloraAndStone(ctx, cam, viewport, t);
  paintSettlement(ctx, cam, viewport, t);
  if (cam.x + viewport.w > 4000) drawEastBridge(ctx, cam);
  for (const place of LANDMARKS) paintLandmark(ctx, place, cam, t, state);
  drawChimeWorld(ctx, cam, viewport, state, t);
  paintAir(ctx, cam, viewport, state, t);
  drawTradeStations(ctx, cam, viewport, state, t);
  drawEncounterWorld(ctx, cam, viewport, state, t);

  for (const shard of state.shards) {
    if (!shard.taken) drawShard(ctx, shard.x - cam.x, shard.y - cam.y, t);
  }
  for (const foe of state.enemies) paintFoe(ctx, foe, cam, t);
  for (const person of state.npcs) {
    drawPerson(ctx, person.x - cam.x, person.y - cam.y, person.color, person.name, t, false);
  }
  paintSailCart(ctx, state.cart, cam);
  paintSkiff(ctx, state.boat, cam, t);

  const hero = state.player;
  const flying = Boolean(state.travel?.flight);
  if (!hero.inVehicle && !hero.inBoat && !flying) {
    drawPerson(ctx, hero.x - cam.x, hero.y - cam.y, INK.ember, "You · Courier", t, true, hero.facing);
  }
  if (!flying) paintCombat(ctx, cam, state, t);
  paintObjectiveRoute(ctx, cam, state, t);
  shadeEdges(ctx, viewport);
}

/* ---------- terrain ------------------------------------------------------ */

function paintBaseGround(ctx, cam, view) {
  block(ctx, 0, 0, view.w, view.h, INK.meadow);

  for (const region of BIOMES) {
    const left = region.x - cam.x;
    const top = region.y - cam.y;
    const offscreen = left + region.w < 0 || top + region.h < 0 || left > view.w || top > view.h;
    if (offscreen) continue;
    const wash = gradientStops(ctx.createLinearGradient(left, top, left, top + region.h), [
      [0, region.ground],
      [1, region.accent],
    ]);
    softBox(ctx, left, top, region.w, region.h, 90, wash);
  }

  // Pale/dark meadow blotches, sampled sparsely, keep big fields from
  // reading as one flat colour.
  ctx.globalAlpha = 0.10;
  GRASS.forEach(([gx, gy, seed], index) => {
    if (index % 6 !== 0 || !visible(gx, gy, cam, view, 160)) return;
    ctx.fillStyle = index % 12 ? "#ffffff" : "#1d4d2b";
    oval(ctx, gx - cam.x, gy - cam.y, 60 + seed * 90, 26 + seed * 40, seed * 3);
  });
  ctx.globalAlpha = 1;
}

function paintSeaAndLakes(ctx, cam, view, t) {
  const shoreline = SEA.y - cam.y;
  const seaWash = gradientStops(ctx.createLinearGradient(0, shoreline, 0, shoreline + 420), [
    [0, "#3fa7c4"],
    [0.5, "#22779e"],
    [1, "#14506e"],
  ]);
  ctx.fillStyle = seaWash;
  if (shoreline < view.h) {
    const top = Math.max(0, shoreline);
    ctx.fillRect(0, top, view.w, view.h - top + 4);
  }

  // Animated foam line where sea meets shore.
  ctx.strokeStyle = "rgba(255,255,255,.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let sx = 0; sx <= view.w; sx += 24) {
    const sy = shoreline + Math.sin((sx + cam.x) / 90 + t / 600) * 5;
    if (sx === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  for (const lake of LAKES) {
    if (!visible(lake.x, lake.y, cam, view, 520)) continue;
    const cx = lake.x - cam.x;
    const cy = lake.y - cam.y;
    const depth = gradientStops(ctx.createRadialGradient(cx, cy, 20, cx, cy, lake.rx), [
      [0, "#7fd4e8"],
      [0.75, "#3d9dc4"],
      [1, "#2a7ba3"],
    ]);
    ctx.fillStyle = depth;
    oval(ctx, cx, cy, lake.rx, lake.ry);

    ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.lineWidth = 2.5;
    for (let ring = 0; ring < 5; ring++) {
      const start = t / 1400 + ring * 1.27;
      const scale = 0.35 + ring * 0.13;
      ctx.beginPath();
      ctx.ellipse(cx, cy, lake.rx * scale, lake.ry * scale, 0, start, start + 1.4);
      ctx.stroke();
    }
    label(ctx, lake.name, cx, cy - lake.ry - 14, "#eaf7ff", 15);
  }
}

/* ---------- roads -------------------------------------------------------- */

function strokeRoad(ctx, cam, points, width) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const passes = [
    [width + 10, "rgba(120,86,50,.55)"],
    [width, "#d9b77c"],
    [1.2, "rgba(245,218,175,.38)"],
  ];
  for (const [lineWidth, style] of passes) {
    ctx.strokeStyle = style;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    points.forEach(([px, py], index) => {
      const sx = px - cam.x;
      const sy = py - cam.y;
      if (index === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
  }
  plantRoadLanterns(ctx, cam, points);
}

// Lanterns spaced along each segment make routes legible at a glance.
function plantRoadLanterns(ctx, cam, points) {
  for (let seg = 0; seg < points.length - 1; seg++) {
    const [x1, y1] = points[seg];
    const [x2, y2] = points[seg + 1];
    const count = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 190);
    for (let step = 1; step <= count; step++) {
      const fraction = step / (count + 1);
      const lx = x1 + (x2 - x1) * fraction - cam.x;
      const ly = y1 + (y2 - y1) * fraction - cam.y - 26;
      block(ctx, lx - 2, ly, 4, 26, INK.post);
      const halo = gradientStops(ctx.createRadialGradient(lx, ly - 4, 1, lx, ly - 4, 20), [
        [0, "rgba(255,214,120,.95)"],
        [1, "rgba(255,214,120,0)"],
      ]);
      ctx.fillStyle = halo;
      disc(ctx, lx, ly - 4, 20);
    }
  }
  ctx.fillStyle = INK.post;
}

/* ---------- scatter ------------------------------------------------------ */

function scatterFloraAndStone(ctx, cam, view, t) {
  for (const [fx, fy, seed] of FLOWERS) {
    if (!visible(fx, fy, cam, view, 30)) continue;
    ctx.fillStyle = PETALS[Math.floor(seed * 4)];
    disc(ctx, fx - cam.x, fy - cam.y, 3.2);
  }
  for (const [rx, ry, seed] of ROCKS) {
    if (!visible(rx, ry, cam, view, 60)) continue;
    paintStones(ctx, rx - cam.x, ry - cam.y, 10 + seed * 22, seed);
  }
  // Painter's order: northern trees first so southern ones overlap them.
  const grove = TREES
    .filter(([tx, ty]) => visible(tx, ty, cam, view, 90))
    .sort((a, b) => a[1] - b[1]);
  for (const [tx, ty, seed] of grove) {
    drawTree(ctx, tx - cam.x, ty - cam.y, seed, biomeAt(tx, ty).id, t);
  }
}

export function drawTree(ctx, x, y, r, biome, t) {
  paintConifer(ctx, x, y, r, biome, t);
}

export function drawHouse(ctx, x, y, roof) {
  ctx.fillStyle = "rgba(0,0,0,.20)";
  oval(ctx, x + 6, y + 30, 52, 14);
  block(ctx, x - 42, y - 8, 84, 44, "#f3e5cf");
  block(ctx, x - 42, y + 24, 84, 12, "#e2cfae");

  ctx.fillStyle = roof;
  polygon(ctx, [[x - 54, y - 6], [x, y - 52], [x + 54, y - 6]]);
  ctx.fillStyle = "rgba(255,255,255,.25)";
  polygon(ctx, [[x, y - 52], [x + 54, y - 6], [x + 8, y - 6]]);

  block(ctx, x - 9, y + 8, 18, 28, INK.timber);
  for (const windowX of [x - 32, x + 18]) {
    block(ctx, windowX, y + 6, 14, 14, INK.lamp);
    ctx.strokeStyle = INK.timber;
    ctx.lineWidth = 2;
    ctx.strokeRect(windowX, y + 6, 14, 14);
  }
}

/* ---------- landmarks ---------------------------------------------------- */

function paintLandmark(ctx, place, cam, t, state) {
  const sx = place.x - cam.x;
  const sy = place.y - cam.y;
  if (sx < -260 || sy < -320 || sx > 1600 || sy > 1200) return;

  const painters = {
    lighthouse: () => paintLighthouse(ctx, t, state.lit),
    windmill: () => paintWindmill(ctx, t),
    ruins: () => paintRuins(ctx, t),
    shrine: () => paintShrine(ctx, t),
    cave: () => paintCave(ctx, t),
    bridge: () => paintBridge(ctx),
    tower: () => paintTower(ctx, t),
    harbor: () => paintHarbor(ctx, t),
    market: () => paintMarket(ctx),
    village: () => paintWell(ctx),
  };

  ctx.save();
  ctx.translate(sx, sy);
  const paint = painters[place.kind];
  if (paint) paint();
  else drawEastSite(ctx, place, t, state);
  ctx.restore();

  label(ctx, `${place.icon} ${place.name}`, sx, sy - landmarkLabelLift(place), "#ffffff", 17, true);
}

function landmarkLabelLift(place) {
  if (place.id === "semaphore") return 166;
  if (place.id === "glassward") return 129;
  if (place.kind === "village") return 148;
  return 96;
}

function paintLighthouse(ctx, t, lit) {
  if (lit) {
    const sweep = Math.sin(t / 1600) * 0.7;
    const beam = gradientStops(ctx.createRadialGradient(0, -150, 6, 0, -150, 340), [
      [0, "rgba(255,240,170,.85)"],
      [1, "rgba(255,240,170,0)"],
    ]);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -150);
    ctx.arc(0, -150, 340, Math.PI + sweep - 0.16, Math.PI + sweep + 0.16);
    ctx.closePath();
    ctx.fill();
  }
  for (let band = 0; band < 5; band++) {
    const bandWidth = 46 - band * 5;
    block(ctx, -bandWidth / 2, -band * 30 - 30, bandWidth, 30, band % 2 ? INK.ember : INK.parchment);
  }
  block(ctx, -17, -178, 34, 30, INK.slate);
  ctx.fillStyle = lit ? "#ffe98a" : "#7d8aa0";
  disc(ctx, 0, -163, 11);
  ctx.fillStyle = INK.ember;
  polygon(ctx, [[-24, -178], [0, -206], [24, -178]]);
}

function paintWindmill(ctx, t) {
  ctx.fillStyle = "#efe3cc";
  polygon(ctx, [[-30, 30], [-16, -90], [16, -90], [30, 30]]);
  ctx.fillStyle = "#b8543f";
  polygon(ctx, [[-22, -88], [0, -122], [22, -88]]);

  ctx.save();
  ctx.translate(0, -78);
  ctx.rotate(t / 2400);
  ctx.fillStyle = INK.parchment;
  ctx.strokeStyle = "#8a6a45";
  ctx.lineWidth = 2;
  for (let blade = 0; blade < 4; blade++) {
    ctx.save();
    ctx.rotate(blade * Math.PI / 2);
    ctx.beginPath();
    ctx.rect(6, -11, 74, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  block(ctx, -9, 2, 18, 28, INK.timber);
}

function paintRuins(ctx, t) {
  for (const offset of [-86, -44, 44, 86]) {
    const drop = Math.abs(offset) / 4;
    block(ctx, offset - 11, -96 + drop, 22, 110 - drop, "#aab4c0");
    block(ctx, offset - 16, -104 + drop, 32, 12, "#aab4c0");
  }
  block(ctx, -104, -118, 208, 18, "#aab4c0");
  block(ctx, -30, -46, 60, 62, "#8d99ae");
  ctx.fillStyle = INK.gold;
  disc(ctx, 0, -64, 13 + Math.sin(t / 500) * 2);
  label(ctx, "Warden plinth", 0, 44, "#ffe9b0", 15);
}

function paintShrine(ctx, t) {
  block(ctx, -70, 8, 140, 22, "#cfe0ee");
  block(ctx, -52, -14, 104, 24, "#9fc2d8");
  for (const [px, py, pw, ph] of [[-58, -92, 12, 84], [46, -92, 12, 84], [-72, -106, 144, 15]]) {
    block(ctx, px, py, pw, ph, "#7a4a35");
  }
  ctx.fillStyle = INK.gold;
  for (const offset of [-34, 0, 34]) {
    disc(ctx, offset, -66 + Math.sin(t / 700 + offset) * 3, 10);
  }
}

function paintCave(ctx, t) {
  const dome = (rx, ry, cy, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx, ry, 0, Math.PI, 0);
    ctx.fill();
  };
  dome(108, 74, -6, "#6e5a4e");
  dome(58, 58, 0, "#241a2e");

  for (let spike = 0; spike < 7; spike++) {
    const baseX = -72 + spike * 24;
    const height = 34 + (spike % 3) * 22;
    ctx.fillStyle = spike % 2 ? "#7fd4e8" : "#b388ff";
    ctx.globalAlpha = 0.75 + Math.sin(t / 600 + spike) * 0.25;
    polygon(ctx, [[baseX - 10, 16], [baseX, 16 - height], [baseX + 10, 16]]);
  }
  ctx.globalAlpha = 1;
}

function paintBridge(ctx) {
  ctx.fillStyle = "#8a6a45";
  for (let plank = -8; plank <= 8; plank++) {
    const arch = Math.cos(plank / 8 * Math.PI / 2) * 16;
    ctx.fillRect(plank * 26 - 11, -14 - arch, 22, 30);
  }
  ctx.strokeStyle = INK.timber;
  ctx.lineWidth = 5;
  for (const [edgeY, controlY] of [[-34, -74], [22, -14]]) {
    ctx.beginPath();
    ctx.moveTo(-220, edgeY);
    ctx.quadraticCurveTo(0, controlY, 220, edgeY);
    ctx.stroke();
  }
}

function paintTower(ctx, t) {
  block(ctx, -28, -120, 56, 150, "#9aa7b8");
  for (let course = 0; course < 5; course++) {
    block(ctx, -28, -120 + course * 30, 56, 4, "#7d8aa0");
  }
  ctx.fillStyle = "#b8543f";
  polygon(ctx, [[-42, -118], [0, -166], [42, -118]]);
  ctx.fillStyle = INK.gold;
  disc(ctx, Math.sin(t / 800) * 8, -96, 15);
}

function paintHarbor(ctx, t) {
  block(ctx, -150, 26, 320, 20, "#8a6a45");
  for (let pile = 0; pile < 7; pile++) block(ctx, -140 + pile * 48, 26, 8, 44, "#8a6a45");

  for (const mooring of [-90, 30, 130]) {
    const bob = Math.sin(t / 700 + mooring) * 4;
    ctx.fillStyle = "#7a4a35";
    polygon(ctx, [
      [mooring - 42, 66 + bob], [mooring + 42, 66 + bob],
      [mooring + 26, 88 + bob], [mooring - 26, 88 + bob],
    ]);
    ctx.strokeStyle = INK.post;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(mooring, 66 + bob);
    ctx.lineTo(mooring, 6 + bob);
    ctx.stroke();
    ctx.fillStyle = INK.parchment;
    polygon(ctx, [[mooring, 10 + bob], [mooring, 58 + bob], [mooring + 34, 58 + bob]]);
  }
}

function paintMarket(ctx) {
  const awnings = ["#e4572e", "#f2a541", "#2e8b8b", "#a03e5c"];
  awnings.forEach((colour, stall) => {
    const centre = -110 + stall * 72;
    ctx.fillStyle = colour;
    polygon(ctx, [[centre - 38, 26], [centre, -44], [centre + 38, 26]]);
    ctx.fillStyle = "rgba(255,255,255,.35)";
    polygon(ctx, [[centre, -44], [centre + 38, 26], [centre + 8, 26]]);
    block(ctx, centre - 16, 12, 32, 14, INK.lamp);
  });
}

function paintWell(ctx) {
  ctx.fillStyle = "#9aa7b8";
  oval(ctx, 0, 12, 42, 20);
  ctx.fillStyle = "#3d9dc4";
  oval(ctx, 0, 8, 32, 14);
  block(ctx, -38, -52, 7, 58, INK.timber);
  block(ctx, 31, -52, 7, 58, INK.timber);
  ctx.fillStyle = "#b8543f";
  polygon(ctx, [[-50, -50], [0, -82], [50, -50]]);
}

/* ---------- actors & pickups --------------------------------------------- */

export function drawShard(ctx, x, y, t) {
  const hover = Math.sin(t / 450 + x) * 5;
  const cy = y + hover;
  const glow = gradientStops(ctx.createRadialGradient(x, cy, 2, x, cy, 34), [
    [0, "rgba(127,212,232,.9)"],
    [1, "rgba(127,212,232,0)"],
  ]);
  ctx.fillStyle = glow;
  disc(ctx, x, cy, 34);

  ctx.fillStyle = "#aee9f7";
  polygon(ctx, [[x, y - 20 + hover], [x + 11, cy], [x, y + 20 + hover], [x - 11, cy]]);
  ctx.fillStyle = "#ffffff";
  polygon(ctx, [[x, y - 20 + hover], [x + 11, cy], [x, cy]]);
}

export function drawPerson(ctx, x, y, color, name, t, isPlayer, facing = 1) {
  const stepBob = Math.abs(Math.sin(t / 180 + x / 40)) * 3;
  const hipY = y + 4 - stepBob;

  ctx.fillStyle = INK.shadow;
  oval(ctx, x, y + 20, 17, 6);
  block(ctx, x - 10, hipY, 8, 16, INK.slate);
  block(ctx, x + 3, hipY, 8, 16, INK.slate);
  softBox(ctx, x - 14, y - 22 - stepBob, 28, 30, 9, color);

  ctx.fillStyle = "#f2c79b";
  disc(ctx, x, y - 34 - stepBob, 12);
  ctx.fillStyle = isPlayer ? INK.ember : INK.post;
  ctx.beginPath();
  ctx.arc(x, y - 40 - stepBob, 13, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(x - 16, y - 42 - stepBob, 32, 5);

  if (isPlayer) {
    block(ctx, x + facing * 14 - 3, y - 12 - stepBob, 7, 12, INK.gold);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y - 8, 30 + Math.sin(t / 400) * 3, 0, TAU);
    ctx.stroke();
  }
  if (name) {
    label(ctx, name, x, y - 58 - stepBob, isPlayer ? "#ffe9b0" : "#ffffff", 14, isPlayer);
  }
}

function paintSailCart(ctx, cart, cam) {
  const sx = cart.x - cam.x;
  const sy = cart.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(cart.angle);

  ctx.fillStyle = INK.shadow;
  oval(ctx, 4, 20, 52, 14);
  softBox(ctx, -46, -20, 92, 40, 12, "#a03e5c");
  softBox(ctx, -46, -20, 92, 16, 8, "#c9557c");

  for (const [wheelX, wheelY] of [[-30, -22], [30, -22], [-30, 22], [30, 22]]) {
    ctx.fillStyle = INK.slate;
    disc(ctx, wheelX, wheelY, 13);
    ctx.fillStyle = INK.gold;
    disc(ctx, wheelX, wheelY, 5);
  }
  ctx.fillStyle = INK.slate;
  // Mast at x=-6: cloth reaches to x=44, accent foot sits at y=-52.
  ctx.strokeStyle = INK.post;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-6, -86);
  ctx.stroke();
  ctx.fillStyle = INK.parchment;
  polygon(ctx, [[-6, -86], [-6, -16], [44, -16]]);
  ctx.fillStyle = INK.ember;
  polygon(ctx, [[-6, -86], [22, -52], [-6, -52]]);
  ctx.restore();

  label(ctx, "Sail-cart · E to drive", sx, sy - 104, "#ffe9b0", 15, true);
}

function paintSkiff(ctx, boat, cam, t) {
  const sx = boat.x - cam.x;
  const sy = boat.y - cam.y + Math.sin(t / 650) * 3;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(boat.angle);

  ctx.fillStyle = "#7a4a35";
  polygon(ctx, [[-58, -18], [58, -18], [36, 20], [-36, 20]]);
  block(ctx, -58, -24, 116, 10, "#a06a45");
  ctx.strokeStyle = INK.post;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, -96);
  ctx.stroke();
  ctx.fillStyle = INK.parchment;
  polygon(ctx, [[0, -96], [0, -26], [48, -26]]);
  ctx.fillStyle = "#3fa7c4";
  polygon(ctx, [[0, -96], [26, -62], [0, -62]]);
  ctx.restore();

  label(ctx, "Ferry skiff · E to sail", sx, sy - 116, "#dff4ff", 15, true);
}

/* ---------- guidance & framing ------------------------------------------- */

function paintObjectiveRoute(ctx, cam, state, t) {
  const goal = state.objective;
  if (!goal) return;
  const points = guidancePath(state.player, goal);
  const toX = goal.x - cam.x;
  const toY = goal.y - cam.y;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  points.forEach((p, i) => i === 0
    ? ctx.moveTo(p.x - cam.x, p.y - cam.y)
    : ctx.lineTo(p.x - cam.x, p.y - cam.y));
  // A dark keyline remains visible against pale sand/snow and moonlit water.
  ctx.strokeStyle = "rgba(43,37,20,.72)";
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,223,126,.98)";
  ctx.lineWidth = 4.2;
  ctx.setLineDash([12, 13]);
  ctx.lineDashOffset = -t / 35;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "rgba(255,216,106,.13)";
  ctx.strokeStyle = "#ffe39a";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(toX, toY, 15 + Math.sin(t / 320) * 3, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#342c1f";
  polygon(ctx, [[toX, toY - 28], [toX + 8, toY - 18], [toX, toY - 8], [toX - 8, toY - 18]]);
  ctx.fillStyle = "#ffe39a";
  polygon(ctx, [[toX, toY - 25], [toX + 5, toY - 18], [toX, toY - 11], [toX - 5, toY - 18]]);
  ctx.restore();
}

function shadeEdges(ctx, view) {
  const centreX = view.w / 2;
  const centreY = view.h / 2;
  const shade = gradientStops(
    ctx.createRadialGradient(centreX, centreY, view.h * 0.45, centreX, centreY, view.h * 0.95),
    [[0, "rgba(0,0,0,0)"], [1, "rgba(10,18,38,.28)"]],
  );
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, view.w, view.h);
}

export function label(ctx, text, x, y, color = "#fff", size = 15, bold = false) {
  ctx.font = `${bold ? "700 " : ""}${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const pillWidth = ctx.measureText(text).width + 16;
  softBox(ctx, x - pillWidth / 2, y - size - 5, pillWidth, size + 11, 8, "rgba(16,26,44,.62)");
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/* ---------- minimap ------------------------------------------------------- */

export function drawMinimap(ctx, x, y, w, h, state, t) {
  const scaleX = w / WORLD.w;
  const scaleY = h / WORLD.h;
  const mapX = (worldX) => x + worldX * scaleX;
  const mapY = (worldY) => y + worldY * scaleY;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.clip();

  block(ctx, x, y, w, h, INK.meadow);
  for (const region of BIOMES) {
    block(ctx, mapX(region.x), mapY(region.y), region.w * scaleX, region.h * scaleY, region.ground);
  }
  block(ctx, x, mapY(SEA.y), w, h, "#22779e");

  ctx.fillStyle = "#3d9dc4";
  for (const lake of LAKES) {
    oval(ctx, mapX(lake.x), mapY(lake.y), lake.rx * scaleX, lake.ry * scaleY);
  }

  ctx.strokeStyle = "#f3d9a0";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  for (const route of [ROAD, ROAD_NORTH, ROAD_WEST]) {
    ctx.beginPath();
    route.forEach(([px, py], index) => {
      if (index === 0) ctx.moveTo(mapX(px), mapY(py));
      else ctx.lineTo(mapX(px), mapY(py));
    });
    ctx.stroke();
  }
  drawEastChart(ctx, x, y, scaleX, scaleY);

  if (state.objective) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const points = guidancePath(state.player, state.objective);
    ctx.beginPath();
    points.forEach((p, i) => i === 0
      ? ctx.moveTo(mapX(p.x), mapY(p.y))
      : ctx.lineTo(mapX(p.x), mapY(p.y)));
    ctx.strokeStyle = "rgba(42,36,22,.8)";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = "#fff09c";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -t / 60;
    ctx.stroke();
    ctx.restore();
  }

  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const place of LANDMARKS) {
    ctx.fillText(place.icon, mapX(place.x), mapY(place.y) + 4);
  }
  markEncounterMap(ctx, x, y, w, h, state);

  if (state.objective) {
    const gx = mapX(state.objective.x), gy = mapY(state.objective.y);
    ctx.strokeStyle = "#3a3022";
    ctx.fillStyle = "#fff09c";
    ctx.lineWidth = 1.7;
    polygon(ctx, [[gx, gy - 7], [gx + 7, gy], [gx, gy + 7], [gx - 7, gy]]);
    ctx.stroke();
  }
  ctx.fillStyle = INK.ember;
  disc(ctx, mapX(state.player.x), mapY(state.player.y), 6);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = "rgba(255,224,157,.85)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.stroke();
  label(ctx, w > 170 ? "N ↑  ·  M  CHART" : "M  CHART", x + w / 2, y + 16, "#fff5d7", 11, true);
}
