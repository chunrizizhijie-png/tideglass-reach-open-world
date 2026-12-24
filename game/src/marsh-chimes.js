// The Lost Waybill — a small optional riddle apart from the eight quests.
// World art, map icons and logic all read the same station table, and the
// whole save record is a single stage integer (0 fresh … 4 complete).

export const CHIME_STOPS = [
  { id: "post", x: 760,  y: 2080, name: "The Lost Waybill", color: "#f7d59a" },
  { id: "gull", x: 1075, y: 1780, name: "Gull chime",       color: "#9debdc" },
  { id: "reed", x: 1020, y: 1470, name: "Reed chime",       color: "#abd18f" },
  { id: "star", x: 1300, y: 1570, name: "Star chime",       color: "#e8c2ef" },
];
export const CHIME_ORDER = ["gull", "reed", "star"];
export const CHIME_RADIUS = 65;
export const CHIME_COIN_REWARD = 30;

const RIDDLE = "Wings wake the tide; the reeds reply; the star seals the passage.";

export function newChimes() {
  return { stage: 0 };
}

export function nearChime(player) {
  if (player.inBoat || player.inVehicle) return null;
  const found = CHIME_STOPS.find(
    (stop) => Math.hypot(player.x - stop.x, player.y - stop.y) <= CHIME_RADIUS,
  );
  return found || null;
}

function reply(text, coins = 0) {
  return { coins, text };
}

function ringPost(chimes) {
  if (chimes.stage === 4) {
    return reply("The Lost Waybill is restored. Three chimes guide the evening mail.");
  }
  if (chimes.stage === 0) chimes.stage = 1;
  return reply(RIDDLE + " Near the Watchtower.");
}

function ringBell(chimes, id) {
  const orderIndex = CHIME_ORDER.indexOf(id);
  if (orderIndex < 0) return null;
  if (chimes.stage === 0) {
    return reply("An unmarked seal. Read the old waybill on the harbor road first.");
  }
  if (chimes.stage === 4) {
    return reply("The three chimes glow together. The guild has paid your 30 coins.");
  }
  const expected = chimes.stage - 1;
  if (orderIndex !== expected) {
    // A wrong bell restarts the sequence — unless it was the gull, which
    // counts as the fresh first note.
    chimes.stage = orderIndex === 0 ? 2 : 1;
    return reply(chimes.stage === 2
      ? "Again from the beginning: gull answers first. 1 / 3."
      : "Out of order. All seals fall quiet. Remember: wings, reeds, star.");
  }
  chimes.stage += 1;
  if (chimes.stage === 4) {
    return reply(
      "Three chimes answered. Evening mail can cross the marsh! +30 coins.",
      CHIME_COIN_REWARD,
    );
  }
  return reply(chimes.stage === 2
    ? "The Gull answers. 1 / 3. The next chime awaits."
    : "The Reed answers. 2 / 3. One last chime awaits.");
}

export function ringChime(chimes, id) {
  return id === "post" ? ringPost(chimes) : ringBell(chimes, id);
}

export function handleChime(state) {
  const stop = nearChime(state.player);
  if (!stop) return null;
  return ringChime(state.marshChimes, stop.id);
}

export function encodeChimes(state) {
  return { stage: state.marshChimes.stage };
}

export function decodeChimes(_state, raw) {
  if (raw === undefined) return newChimes();
  const valid = raw && typeof raw === "object" && !Array.isArray(raw)
    && Number.isInteger(raw.stage) && raw.stage >= 0 && raw.stage <= 4;
  return valid ? { stage: raw.stage } : null;
}

export function applyChimes(state, patch) {
  state.marshChimes = { ...patch };
}

// --- Drawing helpers ------------------------------------------------------
// Point lists here are arrays of [x, y] pairs in local space.

function tracePairs(ctx, pairs) {
  ctx.beginPath();
  pairs.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
}
function strokePairs(ctx, pairs, colour, width = 2) {
  tracePairs(ctx, pairs);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}
function fillPairs(ctx, pairs, colour) {
  tracePairs(ctx, pairs);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}
function fillOval(ctx, cx, cy, rx, ry, colour) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fillStyle = colour;
  ctx.fill();
}
function fillRect(ctx, colour, x, y, w, h) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

// Each station's emblem, drawn around the origin at the given scale.
function drawGlyph(ctx, id, colour, size) {
  ctx.save();
  ctx.scale(size, size);
  switch (id) {
    case "gull":
      strokePairs(ctx, [[-10, 0], [-6, -4], [0, 3], [6, -4], [10, 0]], colour, 2.5);
      break;
    case "reed":
      strokePairs(ctx, [[0, 9], [0, -10]], colour, 2.5);
      strokePairs(ctx, [[-5, 5], [-6, -4], [-8, -8]], colour, 2.5);
      strokePairs(ctx, [[5, 5], [6, -1], [8, -6]], colour, 2.5);
      break;
    case "star":
      fillPairs(ctx, [[0, -11], [3, -3], [11, 0], [3, 3], [0, 11], [-3, 3], [-11, 0], [-3, -3]], colour);
      break;
    default: // the waybill envelope
      strokePairs(ctx, [[-8, -5], [8, -5], [8, 6], [-8, 6], [-8, -5], [0, 1], [8, -5]], colour, 2);
  }
  ctx.restore();
}

function isLit(chimes, stop) {
  if (stop.id === "post") return chimes.stage > 0;
  return CHIME_ORDER.indexOf(stop.id) < chimes.stage - 1;
}

function drawPostBox(ctx, t, active) {
  fillOval(ctx, 4, 1, 30, 11, "#293e3950");
  fillRect(ctx, "#625449", -4, -51, 8, 51);
  fillRect(ctx, "#60483d", -26, -51, 52, 35);
  fillRect(ctx, "#a78058", -23, -48, 46, 28);
  fillPairs(ctx, [[-31, -48], [-15, -65], [14, -65], [31, -48]], "#813f39");
  strokePairs(ctx, [[-25, -51], [19, -51]], "#e7b981", 2);
  ctx.save();
  ctx.translate(0, -34);
  drawGlyph(ctx, "post", "#ffe7b6", 1.45);
  ctx.restore();
  if (!active) {
    // A pulsing beacon invites the first read.
    const pulse = 0.65 + Math.sin(t / 450) * .2;
    fillOval(ctx, 20, -64, 6 + pulse * 3, 6 + pulse * 3, "#edc27d88");
    fillOval(ctx, 20, -64, 4, 4, "#ffe6a8");
  }
}

function drawBellShrine(ctx, stop, active, t) {
  fillOval(ctx, 3, 1, 33, 10, "#33433b55");
  fillPairs(ctx, [[-30, 3], [-30, -52], [-20, -68], [20, -68], [30, -52], [30, 3]], "#5d6c5b");
  fillPairs(ctx, [[-26, -2], [-26, -50], [-17, -63], [17, -63], [26, -50], [26, -2]], "#89967c");
  fillPairs(ctx, [[-21, -2], [-21, -48], [-13, -55], [13, -55], [21, -48], [21, -2]], "#34494a");
  fillRect(ctx, "#aeb397", -30, -18, 60, 4);
  strokePairs(ctx, [[0, -55], [0, -48]], "#c6a66f", 4);
  if (active) {
    const halo = ctx.createRadialGradient(0, -36, 5, 0, -36, 48);
    halo.addColorStop(0, stop.color + "90");
    halo.addColorStop(1, stop.color + "00");
    fillOval(ctx, 0, -36, 48, 48, halo);
  }
  ctx.save();
  ctx.translate(0, -46);
  if (active) ctx.rotate(Math.sin(t / 420) * .13);
  fillPairs(ctx,
    [[-5, 0], [-12, 9], [-12, 20], [-18, 24], [18, 24], [12, 20], [12, 9], [5, 0]],
    active ? stop.color : "#b39a6c");
  fillOval(ctx, 0, 25, 3, 4, "#5a534a");
  strokePairs(ctx, [[-16, 23], [16, 23]], "#edd7a8", 2);
  ctx.restore();
  // Diamond crest carrying the station glyph.
  fillPairs(ctx, [[-14, -86], [0, -99], [14, -86], [0, -73]], active ? stop.color : "#c6ceb0");
  ctx.save();
  ctx.translate(0, -86);
  drawGlyph(ctx, stop.id, "#233e41", .76);
  ctx.restore();
}

function drawNameTag(ctx, text, baselineY, colour) {
  ctx.font = "700 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  const boxWidth = ctx.measureText(text).width + 16;
  ctx.fillStyle = "#173a40eb";
  ctx.beginPath();
  ctx.roundRect(-boxWidth / 2, baselineY - 15, boxWidth, 23, 7);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.fillText(text, 0, baselineY);
}

export function drawChimeWorld(ctx, cam, view, state, t) {
  const chimes = state.marshChimes;
  if (!chimes) return;
  const near = nearChime(state.player);
  ctx.save();
  for (const stop of CHIME_STOPS) {
    const sx = stop.x - cam.x;
    const sy = stop.y - cam.y;
    if (sx < -90 || sy < -30 || sx > view.w + 90 || sy > view.h + 110) continue;
    ctx.save();
    ctx.translate(sx, sy);
    const active = isLit(chimes, stop);
    if (stop.id === "post") drawPostBox(ctx, t, active);
    else drawBellShrine(ctx, stop, active, t);
    const tagY = stop.id === "post" ? -78 : -112;
    if (near && near.id === stop.id) {
      drawNameTag(ctx, stop.id === "post" ? "E  Read old waybill" : "E  Ring " + stop.name, tagY, stop.color);
    } else {
      drawNameTag(ctx, stop.id === "post" ? "Lost waybill" : stop.name, tagY,
        active ? stop.color : "#f2e2c0");
    }
    ctx.restore();
  }
  ctx.restore();
}

// --- Map icons ------------------------------------------------------------
// Icons spiral outward from their true spot until they clear every label
// already placed; on tiny windows an icon is dropped rather than obscuring.

function boxesOverlap(a, b) {
  return a.l <= b.r && a.r >= b.l && a.t <= b.b && a.b >= b.t;
}

function findIconSpot(originX, originY, bounds, occupied) {
  for (const radius of [0, 18, 24, 32, 42, 54, 68]) {
    const tries = radius ? 12 : 1;
    for (let step = 0; step < tries; step++) {
      const theta = step * Math.PI / 6;
      const cx = Math.max(bounds.x + 12, Math.min(bounds.x + bounds.w - 12, originX + radius * Math.cos(theta)));
      const cy = Math.max(bounds.y + 12, Math.min(bounds.y + bounds.h - 12, originY + radius * Math.sin(theta)));
      const box = { l: cx - 11, r: cx + 11, t: cy - 11, b: cy + 11 };
      if (!occupied.some((other) => boxesOverlap(other, box))) return { cx, cy, box };
    }
  }
  return null;
}

export function drawChimeMap(ctx, x, y, w, h, world, state, labelBoxes = []) {
  const chimes = state.marshChimes;
  if (!chimes) return;
  const scaleX = w / world.w;
  const scaleY = h / world.h;
  const playerPx = x + state.player.x * scaleX;
  const playerPy = y + state.player.y * scaleY;
  const occupied = [
    ...labelBoxes,
    { l: playerPx - 11, r: playerPx + 11, t: playerPy - 11, b: playerPy + 11 },
    { l: x + w / 2 - 110, r: x + w / 2 + 110, t: y, b: y + 30 },
  ];
  ctx.save();
  for (const stop of CHIME_STOPS) {
    if (stop.id !== "post" && chimes.stage === 0) continue;
    const originX = x + stop.x * scaleX;
    const originY = y + stop.y * scaleY;
    const spot = findIconSpot(originX, originY, { x, y, w, h }, occupied);
    if (!spot) continue;
    occupied.push(spot.box);
    const displaced = Math.hypot(spot.cx - originX, spot.cy - originY) > 5;
    const originCovered = labelBoxes.some(
      (b) => originX >= b.l && originX <= b.r && originY >= b.t && originY <= b.b,
    );
    if (displaced && !originCovered) {
      strokePairs(ctx, [[originX, originY], [spot.cx, spot.cy]], "#22464c", 1.2);
    }
    const lit = isLit(chimes, stop);
    ctx.save();
    ctx.translate(spot.cx, spot.cy);
    ctx.fillStyle = "#21434b";
    ctx.strokeStyle = lit ? "#f4d58a" : "#a6eae0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawGlyph(ctx, stop.id, lit ? "#f4d58a" : "#bbf0e5", .58);
    ctx.restore();
  }
  ctx.restore();
}

export function drawChimeLog(ctx, view, state) {
  const chimes = state.marshChimes;
  if (!chimes) return;
  const left = view.w / 2 - 320;
  const top = 585;
  ctx.save();
  ctx.textAlign = "left";
  const progress = chimes.stage === 4
    ? "  -  COMPLETE"
    : chimes.stage ? "  -  " + (chimes.stage - 1) + "/3 chimes" : "";
  ctx.fillStyle = "#a6eadb";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText("SIDE QUEST  /  The Lost Waybill" + progress, left, top, 650);
  ctx.fillStyle = "#e8e9cf";
  ctx.font = "500 14px system-ui, sans-serif";
  const detail = chimes.stage === 4
    ? "The guild paid 30 coins. The marsh chimes shine together."
    : chimes.stage
      ? RIDDLE
      : "Read the old post box at the first bend north of the harbor (E).";
  ctx.fillText(detail, left, top + 20, 650);
  ctx.restore();
}
