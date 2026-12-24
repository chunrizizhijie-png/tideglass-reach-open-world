// Tideglass Reach — canvas renderer. Everything is drawn with paths and
// gradients at run time: no images, no fonts to load, no network requests.
import { WORLD, BIOMES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, LANDMARKS, HOUSES, TREES, ROCKS, FLOWERS, GRASS, biomeAt } from "./world.js";

import { EAST_ROADS } from "./eastreach.js";
import { drawEastGround, drawEastBridge, drawEastChart, drawEastSite } from "./east-art.js";

export function drawWorld(ctx, cam, view, state, t) {
  drawGround(ctx, cam, view);
  drawWater(ctx, cam, view, t);
  drawEastGround(ctx,cam,view,t);
  if(cam.x+view.w>2880) for(const road of EAST_ROADS) drawRoad(ctx,cam,road,19);
  drawRoad(ctx, cam, ROAD, 34);
  drawRoad(ctx, cam, ROAD_NORTH, 26);
  drawRoad(ctx, cam, ROAD_WEST, 26);
  drawScatter(ctx, cam, view, t);
  if(cam.x+view.w>4000) drawEastBridge(ctx,cam);
  for (const h of HOUSES) drawHouse(ctx, h[0] - cam.x, h[1] - cam.y, h[2]);
  for (const lm of LANDMARKS) drawLandmark(ctx, lm, cam, t, state);
  for (const s of state.shards) if (!s.taken) drawShard(ctx, s.x - cam.x, s.y - cam.y, t);
  for (const e of state.enemies) drawEnemy(ctx, e, cam, t);
  for (const n of state.npcs) drawPerson(ctx, n.x - cam.x, n.y - cam.y, n.color, n.name, t, false);
  drawVehicle(ctx, state.cart, cam, t);
  drawBoat(ctx, state.boat, cam, t);
  if (!state.player.inVehicle && !state.player.inBoat) {
    drawPerson(ctx, state.player.x - cam.x, state.player.y - cam.y, "#e4572e", "You · Courier", t, true, state.player.facing);
  }
  drawRouteToObjective(ctx, cam, state, t);
  drawDayTint(ctx, view, state.dayPhase);
}

function onScreen(x, y, cam, view, pad = 120) {
  return x > cam.x - pad && x < cam.x + view.w + pad && y > cam.y - pad && y < cam.y + view.h + pad;
}

function drawGround(ctx, cam, view) {
  ctx.fillStyle = "#79b657";
  ctx.fillRect(0, 0, view.w, view.h);
  for (const b of BIOMES) {
    const x = b.x - cam.x, y = b.y - cam.y;
    if (x + b.w < 0 || y + b.h < 0 || x > view.w || y > view.h) continue;
    const g = ctx.createLinearGradient(x, y, x, y + b.h);
    g.addColorStop(0, b.ground); g.addColorStop(1, b.accent);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, b.w, b.h, 90);
    ctx.fill();
  }
  // soft meadow mottling so large fields never look flat
  ctx.globalAlpha = 0.10;
  for (let i = 0; i < GRASS.length; i += 6) {
    const [x, y, r] = GRASS[i];
    if (!onScreen(x, y, cam, view, 160)) continue;
    ctx.fillStyle = i % 12 ? "#ffffff" : "#1d4d2b";
    ctx.beginPath();
    ctx.ellipse(x - cam.x, y - cam.y, 60 + r * 90, 26 + r * 40, r * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWater(ctx, cam, view, t) {
  const seaY = SEA.y - cam.y;
  const g = ctx.createLinearGradient(0, seaY, 0, seaY + 420);
  g.addColorStop(0, "#3fa7c4"); g.addColorStop(0.5, "#22779e"); g.addColorStop(1, "#14506e");
  ctx.fillStyle = g;
  ctx.fillRect(0, seaY, view.w, view.h - seaY + 4);
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= view.w; x += 24) {
    const y = seaY + Math.sin((x + cam.x) / 90 + t / 600) * 5;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (const l of LAKES) {
    if (!onScreen(l.x, l.y, cam, view, 520)) continue;
    const x = l.x - cam.x, y = l.y - cam.y;
    const lg = ctx.createRadialGradient(x, y, 20, x, y, l.rx);
    lg.addColorStop(0, "#7fd4e8"); lg.addColorStop(0.75, "#3d9dc4"); lg.addColorStop(1, "#2a7ba3");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(x, y, l.rx, l.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const a = t / 1400 + i * 1.27;
      ctx.beginPath();
      ctx.ellipse(x, y, l.rx * (0.35 + i * 0.13), l.ry * (0.35 + i * 0.13), 0, a, a + 1.4);
      ctx.stroke();
    }
    label(ctx, l.name, x, y - l.ry - 14, "#eaf7ff", 15);
  }
}

function drawRoad(ctx, cam, pts, width) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [w, style] of [[width + 10, "rgba(120,86,50,.55)"], [width, "#d9b77c"], [4, "rgba(255,244,214,.8)"]]) {
    ctx.strokeStyle = style; ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x - cam.x, y - cam.y) : ctx.lineTo(x - cam.x, y - cam.y));
    ctx.stroke();
  }
  // lantern posts along the road — the route reads at a glance in screenshots
  ctx.fillStyle = "#5a4230";
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const steps = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 190);
    for (let s = 1; s <= steps; s++) {
      const x = x1 + (x2 - x1) * s / (steps + 1) - cam.x;
      const y = y1 + (y2 - y1) * s / (steps + 1) - cam.y - 26;
      ctx.fillRect(x - 2, y, 4, 26);
      const glow = ctx.createRadialGradient(x, y - 4, 1, x, y - 4, 20);
      glow.addColorStop(0, "rgba(255,214,120,.95)"); glow.addColorStop(1, "rgba(255,214,120,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y - 4, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5a4230";
    }
  }
}

function drawScatter(ctx, cam, view, t) {
  for (const [x, y, r] of FLOWERS) {
    if (!onScreen(x, y, cam, view, 30)) continue;
    ctx.fillStyle = ["#ffd166", "#ef6f9c", "#ffffff", "#b388ff"][Math.floor(r * 4)];
    ctx.beginPath(); ctx.arc(x - cam.x, y - cam.y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const [x, y, r] of ROCKS) {
    if (!onScreen(x, y, cam, view, 60)) continue;
    const s = 10 + r * 22;
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.beginPath(); ctx.ellipse(x - cam.x + 4, y - cam.y + s * 0.55, s, s * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = r > 0.5 ? "#8d99ae" : "#77879c";
    ctx.beginPath();
    ctx.moveTo(x - cam.x - s, y - cam.y + s * 0.5);
    ctx.lineTo(x - cam.x - s * 0.3, y - cam.y - s * 0.7);
    ctx.lineTo(x - cam.x + s * 0.6, y - cam.y - s * 0.4);
    ctx.lineTo(x - cam.x + s, y - cam.y + s * 0.5);
    ctx.closePath(); ctx.fill();
  }
  const sorted = TREES.filter(([x, y]) => onScreen(x, y, cam, view, 90)).sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of sorted) drawTree(ctx, x - cam.x, y - cam.y, r, biomeAt(x, y).id, t);
}

export function drawTree(ctx, x, y, r, biome, t) {
  const s = 0.75 + r * 0.8;
  ctx.fillStyle = "rgba(0,0,0,.20)";
  ctx.beginPath(); ctx.ellipse(x + 8 * s, y + 4, 26 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(x - 3 * s, y - 16 * s, 6 * s, 18 * s);
  if (biome === "dunes") { // palm
    ctx.strokeStyle = "#2e8b57"; ctx.lineWidth = 4 * s; ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.sin(t / 900 + r * 9) * 0.05;
      ctx.beginPath(); ctx.moveTo(x, y - 18 * s);
      ctx.quadraticCurveTo(x + Math.cos(a) * 22 * s, y - 34 * s, x + Math.cos(a) * 36 * s, y - 20 * s + Math.sin(a) * 8 * s);
      ctx.stroke();
    }
    return;
  }
  const layers = biome === "snow" ? ["#dcecf5", "#bcd6e6", "#9fc2d8"] : ["#1f5c38", "#2b7347", "#379457"];
  layers.forEach((c, i) => {
    const w = (34 - i * 8) * s, top = y - (30 + i * 20) * s;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - w, y - 10 * s - i * 14 * s);
    ctx.lineTo(x, top);
    ctx.lineTo(x + w, y - 10 * s - i * 14 * s);
    ctx.closePath(); ctx.fill();
  });
}

export function drawHouse(ctx, x, y, roof) {
  ctx.fillStyle = "rgba(0,0,0,.20)";
  ctx.beginPath(); ctx.ellipse(x + 6, y + 30, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f3e5cf"; ctx.fillRect(x - 42, y - 8, 84, 44);
  ctx.fillStyle = "#e2cfae"; ctx.fillRect(x - 42, y + 24, 84, 12);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 54, y - 6); ctx.lineTo(x, y - 52); ctx.lineTo(x + 54, y - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.25)";
  ctx.beginPath(); ctx.moveTo(x, y - 52); ctx.lineTo(x + 54, y - 6); ctx.lineTo(x + 8, y - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(x - 9, y + 8, 18, 28);
  ctx.fillStyle = "#ffd98a";
  ctx.fillRect(x - 32, y + 6, 14, 14); ctx.fillRect(x + 18, y + 6, 14, 14);
  ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 2;
  ctx.strokeRect(x - 32, y + 6, 14, 14); ctx.strokeRect(x + 18, y + 6, 14, 14);
}

function drawLandmark(ctx, lm, cam, t, state) {
  const x = lm.x - cam.x, y = lm.y - cam.y;
  if (x < -260 || y < -320 || x > 1600 || y > 1200) return;
  ctx.save(); ctx.translate(x, y);
  if (lm.kind === "lighthouse") drawLighthouse(ctx, t, state.lit);
  else if (lm.kind === "windmill") drawWindmill(ctx, t);
  else if (lm.kind === "ruins") drawRuins(ctx, t);
  else if (lm.kind === "shrine") drawShrine(ctx, t);
  else if (lm.kind === "cave") drawCave(ctx, t);
  else if (lm.kind === "bridge") drawBridge(ctx);
  else if (lm.kind === "tower") drawTower(ctx, t);
  else if (lm.kind === "harbor") drawHarbor(ctx, t);
  else if (lm.kind === "market") drawMarket(ctx, t);
  else if (lm.kind === "village") drawWell(ctx, t);
  else drawEastSite(ctx,lm,t,state);
  ctx.restore();
  label(ctx, `${lm.icon} ${lm.name}`, x, y - (lm.id==="semaphore"?166:lm.id==="glassward"?129:96), "#ffffff", 17, true);
}

function drawLighthouse(ctx, t, lit) {
  if (lit) {
    const a = Math.sin(t / 1600) * 0.7;
    const g = ctx.createRadialGradient(0, -150, 6, 0, -150, 340);
    g.addColorStop(0, "rgba(255,240,170,.85)"); g.addColorStop(1, "rgba(255,240,170,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, -150);
    ctx.arc(0, -150, 340, Math.PI + a - 0.16, Math.PI + a + 0.16); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? "#e4572e" : "#f7f3e8";
    const w = 46 - i * 5;
    ctx.fillRect(-w / 2, -i * 30 - 30, w, 30);
  }
  ctx.fillStyle = "#33415c"; ctx.fillRect(-17, -178, 34, 30);
  ctx.fillStyle = lit ? "#ffe98a" : "#7d8aa0";
  ctx.beginPath(); ctx.arc(0, -163, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.moveTo(-24, -178); ctx.lineTo(0, -206); ctx.lineTo(24, -178); ctx.closePath(); ctx.fill();
}

function drawWindmill(ctx, t) {
  ctx.fillStyle = "#efe3cc";
  ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(-16, -90); ctx.lineTo(16, -90); ctx.lineTo(30, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b8543f";
  ctx.beginPath(); ctx.moveTo(-22, -88); ctx.lineTo(0, -122); ctx.lineTo(22, -88); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(0, -78); ctx.rotate(t / 2400);
  ctx.fillStyle = "#f7f3e8"; ctx.strokeStyle = "#8a6a45"; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate(i * Math.PI / 2);
    ctx.beginPath(); ctx.rect(6, -11, 74, 22); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(-9, 2, 18, 28);
}

function drawRuins(ctx, t) {
  ctx.fillStyle = "#aab4c0";
  for (const dx of [-86, -44, 44, 86]) {
    ctx.fillRect(dx - 11, -96 + Math.abs(dx) / 4, 22, 110 - Math.abs(dx) / 4);
    ctx.fillRect(dx - 16, -104 + Math.abs(dx) / 4, 32, 12);
  }
  ctx.fillRect(-104, -118, 208, 18);
  ctx.fillStyle = "#8d99ae"; ctx.fillRect(-30, -46, 60, 62);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(0, -64, 13 + Math.sin(t / 500) * 2, 0, Math.PI * 2); ctx.fill();
  label(ctx, "Stone Warden", 0, 44, "#ffe9b0", 15);
}

function drawShrine(ctx, t) {
  ctx.fillStyle = "#cfe0ee"; ctx.fillRect(-70, 8, 140, 22);
  ctx.fillStyle = "#9fc2d8"; ctx.fillRect(-52, -14, 104, 24);
  ctx.fillStyle = "#7a4a35";
  ctx.fillRect(-58, -92, 12, 84); ctx.fillRect(46, -92, 12, 84); ctx.fillRect(-72, -106, 144, 15);
  ctx.fillStyle = "#ffd166";
  for (const dx of [-34, 0, 34]) {
    ctx.beginPath(); ctx.arc(dx, -66 + Math.sin(t / 700 + dx) * 3, 10, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCave(ctx, t) {
  ctx.fillStyle = "#6e5a4e";
  ctx.beginPath(); ctx.ellipse(0, -6, 108, 74, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#241a2e";
  ctx.beginPath(); ctx.ellipse(0, 0, 58, 58, 0, Math.PI, 0); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const dx = -72 + i * 24, h = 34 + (i % 3) * 22;
    ctx.fillStyle = i % 2 ? "#7fd4e8" : "#b388ff";
    ctx.globalAlpha = 0.75 + Math.sin(t / 600 + i) * 0.25;
    ctx.beginPath();
    ctx.moveTo(dx - 10, 16); ctx.lineTo(dx, 16 - h); ctx.lineTo(dx + 10, 16); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBridge(ctx) {
  ctx.fillStyle = "#8a6a45";
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 26 - 11, -14 - Math.cos(i / 8 * Math.PI / 2) * 16, 22, 30);
  ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-220, -34); ctx.quadraticCurveTo(0, -74, 220, -34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-220, 22); ctx.quadraticCurveTo(0, -14, 220, 22); ctx.stroke();
}

function drawTower(ctx, t) {
  ctx.fillStyle = "#9aa7b8"; ctx.fillRect(-28, -120, 56, 150);
  ctx.fillStyle = "#7d8aa0";
  for (let i = 0; i < 5; i++) ctx.fillRect(-28, -120 + i * 30, 56, 4);
  ctx.fillStyle = "#b8543f";
  ctx.beginPath(); ctx.moveTo(-42, -118); ctx.lineTo(0, -166); ctx.lineTo(42, -118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(Math.sin(t / 800) * 8, -96, 15, 0, Math.PI * 2); ctx.fill();
}

function drawHarbor(ctx, t) {
  ctx.fillStyle = "#8a6a45"; ctx.fillRect(-150, 26, 320, 20);
  for (let i = 0; i < 7; i++) ctx.fillRect(-140 + i * 48, 26, 8, 44);
  for (const dx of [-90, 30, 130]) {
    const bob = Math.sin(t / 700 + dx) * 4;
    ctx.fillStyle = "#7a4a35";
    ctx.beginPath(); ctx.moveTo(dx - 42, 66 + bob); ctx.lineTo(dx + 42, 66 + bob); ctx.lineTo(dx + 26, 88 + bob); ctx.lineTo(dx - 26, 88 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(dx, 66 + bob); ctx.lineTo(dx, 6 + bob); ctx.stroke();
    ctx.fillStyle = "#f7f3e8";
    ctx.beginPath(); ctx.moveTo(dx, 10 + bob); ctx.lineTo(dx, 58 + bob); ctx.lineTo(dx + 34, 58 + bob); ctx.closePath(); ctx.fill();
  }
}

function drawMarket(ctx, t) {
  const colors = ["#e4572e", "#f2a541", "#2e8b8b", "#a03e5c"];
  colors.forEach((c, i) => {
    const dx = -110 + i * 72;
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(dx - 38, 26); ctx.lineTo(dx, -44); ctx.lineTo(dx + 38, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.beginPath(); ctx.moveTo(dx, -44); ctx.lineTo(dx + 38, 26); ctx.lineTo(dx + 8, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd98a"; ctx.fillRect(dx - 16, 12, 32, 14);
  });
}

function drawWell(ctx, t) {
  ctx.fillStyle = "#9aa7b8";
  ctx.beginPath(); ctx.ellipse(0, 12, 42, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3d9dc4";
  ctx.beginPath(); ctx.ellipse(0, 8, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(-38, -52, 7, 58); ctx.fillRect(31, -52, 7, 58);
  ctx.fillStyle = "#b8543f";
  ctx.beginPath(); ctx.moveTo(-50, -50); ctx.lineTo(0, -82); ctx.lineTo(50, -50); ctx.closePath(); ctx.fill();
}

export function drawShard(ctx, x, y, t) {
  const bob = Math.sin(t / 450 + x) * 5;
  const g = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 34);
  g.addColorStop(0, "rgba(127,212,232,.9)"); g.addColorStop(1, "rgba(127,212,232,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y + bob, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#aee9f7";
  ctx.beginPath();
  ctx.moveTo(x, y - 20 + bob); ctx.lineTo(x + 11, y + bob); ctx.lineTo(x, y + 20 + bob); ctx.lineTo(x - 11, y + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(x, y - 20 + bob); ctx.lineTo(x + 11, y + bob); ctx.lineTo(x, y + bob); ctx.closePath(); ctx.fill();
}

export function drawPerson(ctx, x, y, color, name, t, isPlayer, facing = 1) {
  const bob = Math.abs(Math.sin(t / 180 + x / 40)) * 3;
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#33415c";
  ctx.fillRect(x - 10, y + 4 - bob, 8, 16); ctx.fillRect(x + 3, y + 4 - bob, 8, 16);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x - 14, y - 22 - bob, 28, 30, 9); ctx.fill();
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(x, y - 34 - bob, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isPlayer ? "#e4572e" : "#5a4230";
  ctx.beginPath(); ctx.arc(x, y - 40 - bob, 13, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 16, y - 42 - bob, 32, 5);
  if (isPlayer) {
    ctx.fillStyle = "#ffd166"; ctx.fillRect(x + facing * 14 - 3, y - 12 - bob, 7, 12);
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y - 8, 30 + Math.sin(t / 400) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  if (name) label(ctx, name, x, y - 58 - bob, isPlayer ? "#ffe9b0" : "#ffffff", 14, isPlayer);
}

function drawEnemy(ctx, e, cam, t) {
  if (e.hp <= 0) return;
  const x = e.x - cam.x, y = e.y - cam.y;
  const squash = 1 + Math.sin(t / 220 + e.seed) * 0.12;
  ctx.fillStyle = "rgba(0,0,0,.22)";
  ctx.beginPath(); ctx.ellipse(x, y + 16, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.kind === "warden" ? "#5c6675" : "#58b368";
  ctx.beginPath(); ctx.ellipse(x, y, 26 * squash, 24 / squash, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x - 9, y - 6, 6, 0, Math.PI * 2); ctx.arc(x + 9, y - 6, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#223";
  ctx.beginPath(); ctx.arc(x - 9, y - 5, 3, 0, Math.PI * 2); ctx.arc(x + 9, y - 5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(x - 24, y - 40, 48, 7);
  ctx.fillStyle = "#7ee08a"; ctx.fillRect(x - 23, y - 39, 46 * Math.max(0, e.hp / e.maxHp), 5);
  if (e.kind === "warden") label(ctx, "Stone Warden", x, y - 52, "#ffe9b0", 15, true);
}

function drawVehicle(ctx, cart, cam, t) {
  const x = cart.x - cam.x, y = cart.y - cam.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(cart.angle);
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.beginPath(); ctx.ellipse(4, 20, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#a03e5c"; ctx.beginPath(); ctx.roundRect(-46, -20, 92, 40, 12); ctx.fill();
  ctx.fillStyle = "#c9557c"; ctx.beginPath(); ctx.roundRect(-46, -20, 92, 16, 8); ctx.fill();
  ctx.fillStyle = "#33415c";
  for (const [dx, dy] of [[-30, -22], [30, -22], [-30, 22], [30, 22]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#33415c";
  }
  ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -86); ctx.stroke();
  ctx.fillStyle = "#f7f3e8";
  ctx.beginPath(); ctx.moveTo(-6, -86); ctx.lineTo(-6, -16); ctx.lineTo(44, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.moveTo(-6, -86); ctx.lineTo(22, -52); ctx.lineTo(-6, -52); ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "Sail-cart · E to drive", x, y - 104, "#ffe9b0", 15, true);
}

function drawBoat(ctx, boat, cam, t) {
  const x = boat.x - cam.x, y = boat.y - cam.y + Math.sin(t / 650) * 3;
  ctx.save(); ctx.translate(x, y); ctx.rotate(boat.angle);
  ctx.fillStyle = "#7a4a35";
  ctx.beginPath(); ctx.moveTo(-58, -18); ctx.lineTo(58, -18); ctx.lineTo(36, 20); ctx.lineTo(-36, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a06a45"; ctx.fillRect(-58, -24, 116, 10);
  ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -96); ctx.stroke();
  ctx.fillStyle = "#f7f3e8";
  ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -26); ctx.lineTo(48, -26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#3fa7c4";
  ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(26, -62); ctx.lineTo(0, -62); ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "Ferry skiff · E to sail", x, y - 116, "#dff4ff", 15, true);
}

function drawRouteToObjective(ctx, cam, state, t) {
  const target = state.objective;
  if (!target) return;
  const px = state.player.x - cam.x, py = state.player.y - cam.y;
  const tx = target.x - cam.x, ty = target.y - cam.y;
  ctx.save();
  ctx.strokeStyle = "rgba(255,209,102,.95)"; ctx.lineWidth = 5;
  ctx.setLineDash([16, 14]); ctx.lineDashOffset = -t / 40;
  ctx.beginPath(); ctx.moveTo(px, py - 10);
  ctx.quadraticCurveTo((px + tx) / 2, Math.min(py, ty) - 90, tx, ty - 30);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 26 + Math.sin(t / 320) * 7;
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(tx, ty - 30, pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(tx, ty - 86); ctx.lineTo(tx + 15, ty - 58); ctx.lineTo(tx - 15, ty - 58);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawDayTint(ctx, view, phase) {
  const dusk = Math.max(0, Math.sin(phase * Math.PI * 2)) * 0.16;
  if (dusk > 0.01) { ctx.fillStyle = `rgba(70,40,110,${dusk})`; ctx.fillRect(0, 0, view.w, view.h); }
  const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.45, view.w / 2, view.h / 2, view.h * 0.95);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(10,18,38,.28)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
}

export function label(ctx, text, x, y, color = "#fff", size = 15, bold = false) {
  ctx.font = `${bold ? "700 " : ""}${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = "rgba(16,26,44,.62)";
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - size - 5, w, size + 11, 8); ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawMinimap(ctx, x, y, w, h, state, t) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.clip();
  ctx.fillStyle = "#79b657"; ctx.fillRect(x, y, w, h);
  for (const b of BIOMES) { ctx.fillStyle = b.ground; ctx.fillRect(x + b.x * sx, y + b.y * sy, b.w * sx, b.h * sy); }
  ctx.fillStyle = "#22779e"; ctx.fillRect(x, y + SEA.y * sy, w, h);
  ctx.fillStyle = "#3d9dc4";
  for (const l of LAKES) { ctx.beginPath(); ctx.ellipse(x + l.x * sx, y + l.y * sy, l.rx * sx, l.ry * sy, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "#f3d9a0"; ctx.lineWidth = 3; ctx.lineJoin = "round";
  for (const road of [ROAD, ROAD_NORTH, ROAD_WEST]) {
    ctx.beginPath();
    road.forEach(([px, py], i) => i === 0 ? ctx.moveTo(x + px * sx, y + py * sy) : ctx.lineTo(x + px * sx, y + py * sy));
    ctx.stroke();
  }
  drawEastChart(ctx,x,y,sx,sy);
  if (state.objective) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t / 60;
    ctx.beginPath();
    ctx.moveTo(x + state.player.x * sx, y + state.player.y * sy);
    ctx.lineTo(x + state.objective.x * sx, y + state.objective.y * sy);
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.font = "13px system-ui, sans-serif"; ctx.textAlign = "center";
  for (const lm of LANDMARKS) ctx.fillText(lm.icon, x + lm.x * sx, y + lm.y * sy + 4);
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.arc(x + state.player.x * sx, y + state.player.y * sy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
  label(ctx, "Tideglass Reach · M for map", x + w / 2, y + 22, "#fff", 14, true);
}
