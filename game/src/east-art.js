// Eastreach artwork: original vector shapes redrawn at each camera scale,
// so the eastern shore stays crisp on both the world view and the chart.
import { EAST_ROADS, TIDECUT, LOCK_SPAN, EAST_SITES, relayPrompt } from "./eastreach.js";

// --- Primitives (point lists are [x, y] pairs) -----------------------------

function tracePairs(ctx, pairs) {
  ctx.beginPath();
  pairs.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
}
function fillPairs(ctx, pairs, colour) {
  tracePairs(ctx, pairs);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}
function strokePairs(ctx, pairs, colour, width) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  tracePairs(ctx, pairs);
  ctx.stroke();
}
function fillEllipse(ctx, cx, cy, rx, ry, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function fillRect(ctx, colour, x, y, w, h) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

// The tide-cut channel as one closed ribbon between its two banks.
function paintChannel(ctx) {
  const westBank = TIDECUT.map(([x, y, r]) => [x - r, y]);
  const eastBank = TIDECUT.slice().reverse().map(([x, y, r]) => [x + r, y]);
  fillPairs(ctx, [...westBank, ...eastBank], "#3b91a4");
}

// --- Ground ---------------------------------------------------------------

// Three generations of cut-chalk terrace edges stepping down the hillside.
const TERRACE_LINES = [
  [[3580, 220], [3800, 250], [3990, 210], [4190, 260], [4450, 200], [4700, 110], [5040, 90]],
  [[3590, 380], [3800, 420], [3960, 380], [4170, 430], [4430, 385], [4640, 280], [5040, 300]],
  [[3600, 550], [3770, 590], [3950, 530], [4130, 590], [4380, 540], [4670, 470], [5040, 480]],
];

function paintTerraces(ctx) {
  for (const line of TERRACE_LINES) {
    strokePairs(ctx, line, "#779788", 24);
    strokePairs(ctx, line, "#cdd3bd", 15);
    strokePairs(ctx, line.map(([x, y]) => [x, y - 5]), "#e1e1cb", 3);
  }
}

function paintChannelDetail(ctx, t) {
  paintChannel(ctx);
  for (const side of [-1, 1]) {
    strokePairs(ctx, TIDECUT.map(([x, y, r]) => [x + r * side, y]), "#e4d6ad", 6);
    strokePairs(ctx, TIDECUT.map(([x, y, r]) => [x + (r - 6) * side, y]), "#99d4c9", 2);
  }
  // Drifting current marks between the banks.
  for (let i = 1; i < TIDECUT.length - 1; i++) {
    const [x, y, r] = TIDECUT[i];
    const drift = Math.sin(t / 1200 + i) * .18 * r;
    strokePairs(ctx, [[x - r * .45 + drift, y + 5], [x + drift, y + 7], [x + r * .3 + drift, y + 4]],
      "#a7d8d2", 2);
  }
}

const VINEYARDS = [[4300, 861, 1], [4780, 1240, -1], [3870, 1160, -1]];
function paintVineyards(ctx) {
  for (const [originX, originY, flip] of VINEYARDS) {
    for (let row = 0; row < 7; row++) {
      const rowY = originY + row * 13;
      strokePairs(ctx, [[originX, rowY], [originX + 108, rowY - 14 * flip]], "#a1845e", 6);
      for (let vine = 0; vine < 6; vine++) {
        fillEllipse(ctx, originX + 6 + vine * 18, rowY - 1 - vine * 2 * flip, 5, 3,
          row % 2 ? "#819367" : "#648879");
      }
    }
  }
}

export function drawEastGround(ctx, cam, view, t) {
  if (cam.x + view.w < 3480) return;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  paintTerraces(ctx);
  paintChannelDetail(ctx, t);
  paintVineyards(ctx);
  ctx.restore();
}

// --- Bridge and chart -----------------------------------------------------

export function drawEastBridge(ctx, cam) {
  const { x, y, w, h } = LOCK_SPAN;
  ctx.save();
  ctx.translate(x - cam.x, y - cam.y);
  fillRect(ctx, "#775a48", -w / 2, -h / 2, w, h);
  for (let plank = -w / 2 + 3; plank < w / 2; plank += 9) {
    fillRect(ctx, plank % 2 ? "#b49870" : "#c9af85", plank, -h / 2 + 4, 8, h - 8);
  }
  for (const railY of [-h / 2, h / 2]) {
    strokePairs(ctx, [[-w / 2, railY], [w / 2, railY]], "#604d42", 4);
    for (let post = -72; post < 78; post += 24) {
      ctx.fillRect(post, railY - 5, 4, 9);
    }
  }
  ctx.restore();
}

export function drawEastChart(ctx, x, y, sx, sy) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  paintChannel(ctx);
  for (const road of EAST_ROADS) {
    strokePairs(ctx, road, "#f4d89b", Math.max(5, 1.4 / sx));
  }
  ctx.restore();
}

// --- Relay sites ----------------------------------------------------------

function paintTurnWheel(ctx, t) {
  const angle = t / 1500;
  ctx.save();
  ctx.translate(50, -10);
  ctx.rotate(angle);
  for (let spoke = 0; spoke < 10; spoke++) {
    ctx.rotate(Math.PI / 5);
    strokePairs(ctx, [[0, 0], [0, -34]], "#654d40", 4);
    fillRect(ctx, "#dbab72", -9, -38, 19, 7);
  }
  ctx.strokeStyle = "#845e40";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 31, 0, 7);
  ctx.stroke();
  fillEllipse(ctx, 0, 0, 6, 6, "#d4a94b");
  ctx.restore();
}

function paintWaterworks(ctx, t, log) {
  fillEllipse(ctx, 7, 22, 105, 19, "#54685c");
  // Masonry aqueduct bays to the left of the wheel house.
  fillPairs(ctx, [[-112, -36], [-95, -46], [-50, -36], [-47, 15], [-112, 18]], "#97aea0");
  fillRect(ctx, "#c9d0b3", -109, -37, 70, 7);
  for (let bay = 0; bay < 4; bay++) {
    fillRect(ctx, "#607c72", -102 + bay * 14, -15, 9, 27);
  }
  fillPairs(ctx, [[-42, -52], [3, -75], [41, -52], [41, 4], [-42, 8]], "#bcad87");
  fillPairs(ctx, [[-54, -50], [1, -92], [51, -53], [42, -45], [1, -74], [-44, -43]], "#406563");
  fillRect(ctx, "#705744", -23, -42, 19, 48);
  strokePairs(ctx, [[37, -16], [87, -20], [96, 8]], "#594d43", 5);
  paintTurnWheel(ctx, t);
  // Tide gauge board; a pennant appears once the tide is read.
  fillRect(ctx, "#ece3c0", -74, -64, 9, 60);
  for (let tick = 0; tick < 7; tick++) {
    fillRect(ctx, tick % 2 ? "#494e41" : "#b75f4c", -74, -60 + tick * 8, 7, 3);
  }
  if (log.tide) fillPairs(ctx, [[-73, -64], [-58, -68], [-72, -73]], "#ffca5b");
}

function paintKiln(ctx, t, log) {
  fillEllipse(ctx, 4, 22, 102, 22, "#866e55");
  for (const [chimX, chimY, chimH] of [[-32, -55, 42], [18, -60, 57]]) {
    fillPairs(ctx,
      [[chimX - 10, chimY], [chimX - 6, chimY - chimH], [chimX + 9, chimY - chimH], [chimX + 13, chimY]],
      "#8a503c");
    fillRect(ctx, "#c98657", chimX - 8, chimY - chimH, 21, 7);
  }
  fillPairs(ctx,
    [[-76, 11], [-76, -16], [-61, -51], [-29, -71], [6, -73], [42, -63], [66, -37], [76, -5], [69, 15]],
    "#b96347");
  for (let row = 0; row < 4; row++) {
    for (let brick = 0; brick < 5; brick++) {
      const bx = -49 + brick * 21 + (row % 2) * 8;
      const by = -45 + row * 13;
      if (Math.abs(bx) > 46 && row < 1) continue;
      strokePairs(ctx, [[bx, by], [bx + 10, by - 1]], "#df9467", 2);
    }
  }
  // Furnace mouth with a breathing fire glow.
  fillEllipse(ctx, 3, -4, 28, 27, "#613c3a");
  fillRect(ctx, "#60413e", -25, -5, 56, 19);
  fillEllipse(ctx, 3, 1, 20, 15, "#f09351");
  fillEllipse(ctx, 3, 3, 13 + Math.sin(t / 300) * 2, 9, "#ffcf68");
  strokePairs(ctx, [[57, 16], [90, 16]], "#624c43", 5);
  if (!log.lens) {
    fillPairs(ctx, [[75, -2], [84, 7], [75, 15], [66, 7]], "#90e8de");
    strokePairs(ctx, [[75, 0], [79, 6]], "#e9fff0", 2);
  }
}

const SIGNAL_FLAG_COLOURS = ["#ffd064", "#c95744", "#ffe1a0", "#ef9c4d"];
function paintSemaphore(ctx, t, log) {
  fillEllipse(ctx, 3, 23, 109, 22, "#7e8166");
  fillPairs(ctx, [[-49, 12], [-34, -10], [37, -9], [56, 13], [40, 24], [-38, 24]], "#aaa386");
  strokePairs(ctx, [[-28, 10], [-4, -136], [26, 10]], "#625748", 8);
  strokePairs(ctx, [[-4, -143], [-4, 10]], "#514e42", 7);
  for (let rung = 0; rung < 9; rung++) {
    const rungY = -108 + rung * 13;
    strokePairs(ctx, [[-12, rungY], [2, rungY]], "#d4bb8b", 2);
  }
  strokePairs(ctx, [[-66, -99], [61, -99]], "#6b5944", 6);
  for (const [flagX, n] of [[-46, 0], [-22, 1], [24, 2], [45, 3]]) {
    const top = log.lit ? -99 : -38 - (n % 2) * 9;
    strokePairs(ctx, [[flagX, -98], [flagX, 9]], "#a79c78", 1.6);
    const wind = 2 * Math.sin(t / 500 + n);
    fillPairs(ctx,
      [[flagX, top], [flagX + 12, top + wind], [flagX + 11, top + 15 + wind], [flagX, top + 19]],
      log.lit ? SIGNAL_FLAG_COLOURS[n] : "#8c9c83");
  }
  fillRect(ctx, "#665243", -11, -151, 15, 14);
  fillRect(ctx, log.lit ? "#ffe08b" : "#98b7ac", -8, -149, 9, 9);
  if (log.lit) {
    ctx.strokeStyle = "#ffe4a1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-3, -145, 10 + (1 + Math.sin(t / 560)) * 4, 0, 7);
    ctx.stroke();
  }
}

const SITE_PAINTERS = {
  gaugewheel: paintWaterworks,
  glassward: paintKiln,
  semaphore: paintSemaphore,
};

export function drawEastSite(ctx, lm, t, state) {
  const log = state.eastRelay || {};
  const painter = SITE_PAINTERS[lm.kind];
  if (painter) painter(ctx, t, log);

  const isRelaySite = EAST_SITES.some((site) => site.id === lm.id);
  const playerDist = Math.hypot(lm.x - state.player.x, lm.y - state.player.y);
  if (!isRelaySite || playerDist > 110) return;
  if (state.player.inVehicle || state.player.inBoat) return;
  const hint = relayPrompt(lm.id, log);
  ctx.font = "bold 14px system-ui";
  ctx.textAlign = "center";
  const boxWidth = ctx.measureText(hint).width + 22;
  fillRect(ctx, "#254a46", -boxWidth / 2, 36, boxWidth, 25);
  ctx.fillStyle = "#fff1bd";
  ctx.fillText(hint, 0, 53);
}

// --- Chart labels ---------------------------------------------------------
// Label boxes are planned against the real font and chart size, choosing the
// candidate spot with the least overlap so the new coast never crowds out
// existing names or hides an icon.

function overlapArea(a, b) {
  const width = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l));
  const height = Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  return width * height;
}

function planLabel(ctx, site, frame, fontSize, placedBoxes) {
  const { x, y, w, h, scaleX, scaleY } = frame;
  const text = site.icon + " " + site.name;
  const px = x + site.x * scaleX;
  const py = y + site.y * scaleY;
  ctx.font = "700 " + fontSize + "px system-ui, sans-serif";
  const radius = Math.min(w / 2 - 4, ctx.measureText(text).width / 2 + 9);

  let best = null;
  let bestScore = Infinity;
  for (const off of [-17, fontSize + 19, -48, fontSize + 48, -78, fontSize + 78]) {
    for (const shift of [0, -36, 36, -72, 72]) {
      const cx = Math.max(x + radius + 3, Math.min(x + w - radius - 3, px + shift));
      const by = Math.max(y + fontSize + 16, Math.min(y + h - 9, py + off));
      const box = { l: cx - radius - 1, r: cx + radius + 1, t: by - fontSize - 6, b: by + 7 };
      const collisions = placedBoxes.reduce((sum, stored) => sum + overlapArea(box, stored), 0);
      const score = collisions * 100 + Math.abs(cx - px) + Math.abs(by - py + 17) * 0.8;
      if (score < bestScore) {
        bestScore = score;
        best = { cx, by, b: box };
      }
    }
  }
  return { text, px, py, ...best };
}

export function chartLabels(ctx, sites, x, y, w, h, world, writeLabel) {
  const fontSize = w < 700 ? 11 : w < 1000 ? 13 : 15;
  const frame = { x, y, w, h, scaleX: w / world.w, scaleY: h / world.h };
  const boxes = [];
  const placed = [];
  for (const site of sites) {
    const label = planLabel(ctx, site, frame, fontSize, boxes);
    boxes.push(label.b);
    placed.push(label);
  }
  ctx.save();
  for (const label of placed) {
    if (Math.abs(label.cx - label.px) > 14 || Math.abs(label.by - label.py + 17) > 9) {
      strokePairs(ctx, [[label.px, label.py], [label.cx, label.by - fontSize / 2]],
        "rgba(39,66,63,.68)", 1);
    }
  }
  for (const label of placed) {
    writeLabel(ctx, label.text, label.cx, label.by, "#ffffff", fontSize, true);
  }
  ctx.restore();
  return boxes;
}
