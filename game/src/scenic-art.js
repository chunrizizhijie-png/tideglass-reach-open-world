// Original, world-anchored landscape art for the Reach.
// The terrain atlas is painted once in memory; no asset files, requests,
// collision changes or camera-dependent random noise.
import { WORLD, BIOMES, HOUSES, LANDMARKS, ROAD, ROAD_NORTH, ROAD_WEST, LAKES, SEA, inWater } from "./world.js";
import { EAST_ROADS } from "./eastreach.js";

const TAU = Math.PI * 2;
const PALETTES = {
  snow: [190, 208, 210], pine: [54, 92, 72], meadow: [118, 150, 87],
  dunes: [205, 164, 98], marsh: [74, 116, 92], shore: [213, 185, 136],
  terraces: [161, 181, 157], kilnland: [194, 151, 100], estuary: [143, 165, 117],
};
const BASE = PALETTES.meadow;
const ATLAS_SCALE = 5;
let terrainAtlas = null;

function hash(x, y, salt = 1) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt, 1274126177);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}
function smooth(x) {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
}
function noise(x, y, scale, salt) {
  const ix = Math.floor(x / scale), iy = Math.floor(y / scale);
  const u = smooth(x / scale - ix), v = smooth(y / scale - iy);
  const a = hash(ix, iy, salt), b = hash(ix + 1, iy, salt);
  const c = hash(ix, iy + 1, salt), d = hash(ix + 1, iy + 1, salt);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function landscapeRGB(x, y) {
  // Two independent low-frequency warps break up the rectangular region
  // boundaries, then feather their transition without changing biomeAt().
  const warpX = x + 124 * (noise(x, y, 275, 7) - .5) + 36 * Math.sin(y / 94);
  const warpY = y + 112 * (noise(x, y, 218, 19) - .5) + 38 * Math.sin(x / 133);
  let r = BASE[0], g = BASE[1], b = BASE[2];
  for (const biome of BIOMES) {
    const distance = Math.min(warpX - biome.x, biome.x + biome.w - warpX,
      warpY - biome.y, biome.y + biome.h - warpY);
    const mix = smooth(.5 + distance / 164);
    if (mix <= 0) continue;
    const rgb = PALETTES[biome.id] || BASE;
    r += (rgb[0] - r) * mix;
    g += (rgb[1] - g) * mix;
    b += (rgb[2] - b) * mix;
  }
  // Broad areas of light, mottled moss and dry grass. Narrow value range
  // keeps the golden quest route prominent rather than competing with it.
  const broad = (noise(x, y, 176, 31) - .5) * 25;
  const moss = (noise(x, y, 63, 41) - .5) * 16;
  const grain = (hash(Math.floor(x / 5), Math.floor(y / 5), 55) - .5) * 6;
  const tone = broad + moss + grain;
  return [r + tone * 1.12, g + tone, b + tone * .74];
}
function buildTerrainAtlas() {
  const atlas = document.createElement("canvas");
  atlas.width = Math.ceil(WORLD.w / ATLAS_SCALE);
  atlas.height = Math.ceil(WORLD.h / ATLAS_SCALE);
  const brush = atlas.getContext("2d");
  const pixels = brush.createImageData(atlas.width, atlas.height);
  for (let row = 0; row < atlas.height; row++) {
    for (let col = 0; col < atlas.width; col++) {
      const [r, g, b] = landscapeRGB(col * ATLAS_SCALE, row * ATLAS_SCALE);
      const i = (row * atlas.width + col) * 4;
      pixels.data[i] = r;
      pixels.data[i + 1] = g;
      pixels.data[i + 2] = b;
      pixels.data[i + 3] = 255;
    }
  }
  brush.putImageData(pixels, 0, 0);
  return atlas;
}
export function paintLandscape(ctx, cam, view) {
  if (!terrainAtlas) terrainAtlas = buildTerrainAtlas();
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(terrainAtlas, cam.x / ATLAS_SCALE, cam.y / ATLAS_SCALE,
    view.w / ATLAS_SCALE, view.h / ATLAS_SCALE, 0, 0, view.w, view.h);
  ctx.restore();
}

function ellipse(ctx, x, y, rx, ry, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}
function fillShape(ctx, pts, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}
function polyline(ctx, pts, colour, width) {
  ctx.strokeStyle = colour; ctx.lineWidth = width;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}
function within(x, y, cam, view, pad = 100) {
  return x >= cam.x - pad && x <= cam.x + view.w + pad
    && y >= cam.y - pad && y <= cam.y + view.h + pad;
}

const ALL_ROADS = [ROAD, ROAD_NORTH, ROAD_WEST, ...EAST_ROADS];
function roadDistance(x, y) {
  let closest = Infinity;
  for (const road of ALL_ROADS) {
    for (let i = 1; i < road.length; i++) {
      const [a, b] = road[i - 1], [c, d] = road[i];
      const vx = c - a, vy = d - b;
      if (Math.min(a, c) - 80 > x || Math.max(a, c) + 80 < x
        || Math.min(b, d) - 80 > y || Math.max(b, d) + 80 < y) continue;
      const u = Math.max(0, Math.min(1, ((x - a) * vx + (y - b) * vy) / (vx * vx + vy * vy)));
      closest = Math.min(closest, Math.hypot(x - a - vx * u, y - b - vy * u));
    }
  }
  return closest;
}

// Only scenic scatter is filtered. Gameplay positions/landmark detection,
// collection, world data and procedural seeds are never altered.
export function clearScenicSpace(x, y, margin = 0) {
  if (roadDistance(x, y) < 25 + margin) return false;
  if (Math.abs(x-420)<39+margin && y>2180-margin && y<SEA.y+69+margin) return false;
  if (HOUSES.some(([hx, hy]) => Math.abs(hx - x) < 64 + margin
    && y > hy - 67 - margin && y < hy + 43 + margin)) return false;
  if (LANDMARKS.some(({ x: lx, y: ly, kind }) =>
    Math.hypot((lx - x), (ly - y) * .9) < (kind === "village" ? 110 : kind === "harbor" ? 105 : 67) + margin)) return false;
  return true;
}

// The village is a deliberately composed place rather than scattered toy
// buildings. Garden boundaries and the paved harbour court act as visual
// breathing room, not as new physical barriers.
function stonePath(ctx, points, width, salt) {
  polyline(ctx, points, "#5b68524c", width + 7);
  polyline(ctx, points, "#c5b694", width);
  polyline(ctx, points.map(([x, y]) => [x - 2, y - 1]), "#e7d5af62", 2);
  for (let segment = 1; segment < points.length; segment++) {
    const [ax, ay] = points[segment - 1], [bx, by] = points[segment];
    const len = Math.hypot(bx - ax, by - ay);
    for (let d = 8; d < len - 6; d += 13) {
      const u = d / len, n = hash(segment, d, salt) - .5;
      const x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
      polyline(ctx, [[x + (ay - by) / len * width * .37, y + (bx - ax) / len * width * .37],
        [x + (by - ay) / len * width * .37 + n * 4, y + (ax - bx) / len * width * .37]], "#867b6955", 1.1);
    }
  }
}
function plaza(ctx, x, y, rx, ry, salt = 1) {
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 3, 4, rx + 6, ry + 5, "#304b3e50");
  ellipse(ctx, 0, 0, rx, ry, "#bfb294");
  ellipse(ctx, 0, 0, rx - 7, ry - 6, "#e0d0ae");
  // Irregular staggered limestone flags inside the elliptical boundary.
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, rx - 9, ry - 8, 0, 0, TAU); ctx.clip();
  for (let j = -Math.ceil(ry / 14); j < ry / 14; j++) {
    for (let i = -Math.ceil(rx / 23); i < rx / 23; i++) {
      const sx = i * 23 + (j % 2) * 11, sy = j * 14;
      const k = hash(i, j, salt), edge = 1 + hash(j, i, salt + 6) * 2;
      fillShape(ctx, [[sx + edge, sy + 1], [sx + 21, sy + edge],
        [sx + 22 - edge, sy + 12], [sx + 1, sy + 13 - edge]],
      ["#d4c5a4", "#d9c9ac", "#c6b899", "#e4d4b1"][Math.floor(k * 4)]);
    }
  }
  ctx.restore();
  ctx.strokeStyle = "#f3e5c7"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, rx - 5, ry - 4, 0, Math.PI + .2, TAU - .15); ctx.stroke();
  ctx.restore();
}
function gardenBeds(ctx, x, y, seed) {
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, 4, 37, 13, "#24524435");
  fillShape(ctx, [[-32, -4], [31, -4], [27, 14], [-36, 14]], "#795c44");
  fillShape(ctx, [[-30, -2], [29, -2], [25, 11], [-32, 11]], "#a28a5f");
  for (let i = 0; i < 7; i++) {
    const dx = -26 + i * 8.2, k = hash(seed, i);
    polyline(ctx, [[dx, 10], [dx + 2, 3]], "#4d6746", 1.3);
    ellipse(ctx, dx - 1, 3, 4.2, 3.2, "#6e8855");
    ellipse(ctx, dx + 3, 2, 2.1, 2.1, k > .5 ? "#cf8156" : "#e7c67c");
  }
  ctx.restore();
}
export function paintVillageGround(ctx, cam, view) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  if (within(1420, 1240, cam, view, 230)) {
    for (const path of [
      [[1420, 1240], [1340, 1192], [1300, 1182]],
      [[1420, 1240], [1508, 1180], [1518, 1150]],
      [[1420, 1240], [1410, 1115], [1420, 1073]],
      [[1420, 1240], [1285, 1260], [1220, 1292]],
      [[1420, 1240], [1545, 1275], [1640, 1272]],
      [[1420, 1240], [1390, 1340], [1330, 1380]],
      [[1420, 1240], [1483, 1325], [1550, 1394]],
    ]) stonePath(ctx, path, 13, 81);
    plaza(ctx, 1420, 1247, 91, 64, 17);
    gardenBeds(ctx, 1250, 1197, 12);
    gardenBeds(ctx, 1594, 1177, 18);
    gardenBeds(ctx, 1271, 1399, 23);
    gardenBeds(ctx, 1617, 1403, 34);
  }
  if (within(420, 2110, cam, view, 230)) {
    stonePath(ctx, [[380, 2075], [415, 2110], [420, 2179]], 23, 9);
    stonePath(ctx, [[520, 2098], [490, 2116], [420, 2179]], 18, 26);
    plaza(ctx, 420, 2142, 113, 45, 27);
    // Deck worn into the coastal shore: pier meets the exact sea line,
    // so its attached boats no longer appear to float on dry sand.
    const px = 420, top = 2182, end = SEA.y + 69;
    fillShape(ctx, [[px - 35, top], [px + 36, top], [px + 37, end], [px - 36, end]], "#6b69545e");
    for (let sy = top; sy < end; sy += 9) {
      ctx.fillStyle = ["#8d7251", "#a68b65", "#b39a74"][Math.floor(hash(sy, 92) * 3)];
      ctx.fillRect(px - 30, sy, 60, 7.5);
      polyline(ctx, [[px - 28, sy + 1], [px + 28, sy + 1]], "#dcc19d7a", 1);
    }
    for (const side of [-1, 1]) {
      for (let sy = top + 10; sy < end; sy += 32) {
        ctx.fillStyle = "#665744"; ctx.fillRect(px + side * 32 - 3, sy - 4, 6, 10);
        ctx.fillStyle = "#d3bb94"; ctx.fillRect(px + side * 32 - 2, sy - 4, 4, 3);
      }
    }
  }
  ctx.restore();
}

// Intentional clusters along the road and shore. These marks convey
// micro-topography and material without cluttering the play area.
export function paintLandscapeDetails(ctx, cam, view) {
  ctx.save();
  const CELL = 80;
  for (let col = Math.floor(cam.x / CELL) - 1; col < (cam.x + view.w) / CELL + 1; col++) {
    for (let row = Math.floor(cam.y / CELL) - 1; row < (cam.y + view.h) / CELL + 1; row++) {
      const x = (col + hash(col, row, 3)) * CELL, y = (row + hash(col, row, 4)) * CELL;
      if (inWater(x, y) || y > SEA.y - 12 || !clearScenicSpace(x, y, 8)) continue;
      const h = hash(col, row, 5);
      if (h < .68) continue;
      const sx = x - cam.x, sy = y - cam.y;
      if (y > 2050) {
        // Pebble/shell patches and dry brush in the strand.
        for (let i = 0; i < 5; i++) {
          const dx = hash(i, col, row + 3) * 21 - 10, dy = hash(i, row, col + 5) * 13 - 6;
          ellipse(ctx, sx + dx + 1, sy + dy + 1, 3, 1.5, "#817c664d");
          ellipse(ctx, sx + dx, sy + dy, 2.8, 1.2, i % 3 ? "#d9c6a2" : "#f3dfbf");
        }
      } else if (y > 500 && x < 2700) {
        for (let j = 0; j < 4; j++) {
          const dx = j * 5 - 8, dy = hash(j, row, col) * 5;
          ellipse(ctx, sx + dx, sy + dy, 5.8, 2.2, "#41694439");
          polyline(ctx, [[sx + dx, sy + dy], [sx + dx - 2, sy + dy - 7]], "#456f47ad", 1.4);
          ellipse(ctx, sx + dx - 2, sy + dy - 8, 1.8, 1.5, j % 3 ? "#e6d69e" : "#de947b");
        }
      }
    }
  }
  // A shallow, lacy edge and damp sand band follow the actual lake outline.
  for (const lake of LAKES) {
    if (!within(lake.x, lake.y, cam, view, lake.rx + 35)) continue;
    for (let i = 0; i < 58; i++) {
      const a = i * TAU / 58 + .02;
      const off = 6 + 8 * hash(i, lake.x, 8);
      const x = lake.x + Math.cos(a) * (lake.rx + off);
      const y = lake.y + Math.sin(a) * (lake.ry + off);
      if (!clearScenicSpace(x, y, 5)) continue;
      const sx = x - cam.x, sy = y - cam.y;
      if (i % 4 === 0) {
        for (let stem = 0; stem < 4; stem++) {
          polyline(ctx, [[sx + stem * 3 - 4, sy], [sx + stem * 4 - 4, sy - 10 - stem % 2 * 3]], "#527c58", 1.6);
        }
      } else {
        ellipse(ctx, sx, sy, 3.4, 2.1, "#a6ab90");
        ellipse(ctx, sx - .5, sy - 1, 2.5, 1.1, "#dadebb");
      }
    }
  }
  ctx.restore();
}
