// Shore critters and fight feedback, drawn by hand on canvas. No image assets.
import { CREATURES } from "./combat.js";

const FULL_TURN = Math.PI * 2;
const PALETTE = {
  ink: "#182738",
  mint: "#8ef2ca",
  amber: "#ffd177",
  coral: "#ffad86",
  white: "#f4faef",
};

function shape(ctx, corners, fill, outline = PALETTE.ink, strokeWidth = 2) {
  ctx.beginPath();
  corners.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }
}

function blob(ctx, cx, cy, radiusX, radiusY, colour) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, radiusX, radiusY, 0, 0, FULL_TURN);
  ctx.fillStyle = colour;
  ctx.fill();
}

function diamond(ctx, cx, cy, size, colour) {
  shape(ctx, [[cx, cy - size], [cx + size * 0.68, cy], [cx, cy + size], [cx - size * 0.68, cy]], colour, null);
}

function label(ctx, wording, cx, cy, colour = "#fff") {
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const measured = ctx.measureText(wording).width;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(cx - measured / 2 - 5, cy - 8, measured + 10, 16);
  ctx.fillStyle = colour;
  ctx.fillText(wording, cx, cy);
}

// A telegraphed attack footprint; echo marks replay a spent cast more faintly.
function castZone(ctx, zone, camera, progress, echo) {
  ctx.save();
  ctx.translate(zone.x - camera.x, zone.y - camera.y);
  ctx.strokeStyle = echo ? PALETTE.white : PALETTE.coral;
  ctx.fillStyle = echo ? "rgba(255,235,185,.20)" : "rgba(171,57,55,.27)";
  ctx.lineWidth = 2;
  if (zone.shape === "disk") {
    ctx.beginPath();
    ctx.arc(0, 0, zone.r, 0, FULL_TURN);
    if (zone.inner) {
      ctx.moveTo(zone.inner, 0);
      ctx.arc(0, 0, zone.inner, 0, FULL_TURN, true);
    }
    ctx.fill("evenodd");
    ctx.stroke();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, zone.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.max(0.01, progress) * FULL_TURN);
    ctx.stroke();
  } else {
    ctx.rotate(zone.angle);
    ctx.fillRect(0, -zone.width / 2, zone.length, zone.width);
    ctx.strokeRect(0, -zone.width / 2, zone.length, zone.width);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let step = 12; step < zone.length * progress; step += 23) {
      ctx.moveTo(step, -7);
      ctx.lineTo(step + 7, 0);
      ctx.lineTo(step, 7);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawWisp(ctx, now, seed) {
  const wingBeat = Math.cos(now / 145 + seed) * 4;
  ctx.translate(0, Math.sin(now / 440 + seed) * 4 - 14);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    shape(ctx, [[0, 0], [15, -18 - wingBeat], [31, -22 - wingBeat], [28, -1], [13, 7]], "#78c9ca");
    shape(ctx, [[3, 4], [20, 3], [15, 18], [7, 14]], "#bf9adb");
    shape(ctx, [[8, 1], [20, -13 - wingBeat], [25, -14 - wingBeat], [18, -3]], "#c7ffe6", null);
    ctx.restore();
  }
  blob(ctx, 0, 1, 5, 13, "#33465c");
  diamond(ctx, 0, -10, 6, PALETTE.amber);
}

function drawSkipper(ctx, now, seed) {
  const hop = Math.max(0, Math.sin(now / 450 + seed)) * 4;
  ctx.translate(0, -hop);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    shape(ctx, [[8, 3], [21, -2], [29, -12], [26, 1], [19, 9], [9, 13]], "#b6b3a5");
    shape(ctx, [[10, -7], [22, -13], [24, -22], [31, -15], [25, -6], [15, -2]], "#f5a779");
    ctx.restore();
  }
  shape(ctx, [[-18, 2], [-12, -17], [-4, -25], [13, -20], [21, -5], [13, 10], [-9, 13]], "#ca715a");
  shape(ctx, [[-11, -15], [-5, -22], [7, -18], [1, -2]], "#efbd8c", null);
  blob(ctx, -4, -5, 2.7, 3, PALETTE.ink);
  blob(ctx, 7, -6, 2.7, 3, PALETTE.ink);
}

function drawGlop(ctx, now, seed) {
  const wobble = Math.sin(now / 220 + seed) * 0.04;
  ctx.scale(1 + wobble, 1 - wobble);
  blob(ctx, 0, 0, 22, 18, "#315e59");
  blob(ctx, -1, -4, 19, 17, "#68ae82");
  shape(ctx, [[-4, -18], [-8, -31], [-1, -26], [2, -16]], PALETTE.mint);
  shape(ctx, [[1, -17], [9, -28], [10, -22], [4, -15]], "#d9df91");
  blob(ctx, -6, -5, 3, 4, PALETTE.ink);
  blob(ctx, 7, -5, 3, 4, PALETTE.ink);
}

function drawWarden(ctx, foe, now) {
  const fractured = foe.hp <= foe.maxHp * 0.5;
  const glow = fractured ? "#ffb583" : PALETTE.mint;
  const breathing = (Math.sin(now / 330) + 1) * 2;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    shape(ctx, [[5, 4], [24, 4], [23, 26], [4, 28]], "#425461");
    shape(ctx, [[20, -37], [39, -30], [46, -3], [37, 10], [25, 4]], "#586c72");
    shape(ctx, [[26, -30], [44, -23], [40, -16], [24, -22]], "#aab5a4");
    ctx.restore();
  }
  shape(ctx, [[-28, -37], [-13, -51], [15, -52], [29, -37], [23, 1], [6, 15], [-18, 8]], "#627478");
  shape(ctx, [[-23, -37], [-11, -46], [15, -47], [21, -38], [7, -32]], "#a4b29e", null);
  shape(ctx, [[-17, -54], [-13, -71], [0, -81], [16, -71], [18, -53], [5, -43]], "#829490");
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(-12, -63, 24, 6);
  ctx.fillStyle = glow;
  ctx.fillRect(-9, -62, 16, 2.5);
  diamond(ctx, 1, -15, 11 + breathing, "#273f4c");
  diamond(ctx, 1, -15, 6 + breathing, glow);
  if (fractured) {
    shape(ctx, [[2, -32], [-4, -24], [2, -22], [-4, -15], [6, -23], [0, -25]], glow, null);
  }
}

const BODY_PAINTERS = { wisp: drawWisp, skipper: drawSkipper };

export function paintFoe(ctx, foe, camera, now) {
  if (foe.hp <= 0) return;
  const screenX = foe.x - camera.x;
  const screenY = foe.y - camera.y;
  const margin = 235;
  if (screenX < -margin || screenY < -margin) return;
  if (screenX > ctx.canvas.width + margin || screenY > ctx.canvas.height + margin) return;

  const species = CREATURES[foe.kind];
  const isBoss = foe.kind === "warden";
  if (foe.tell) {
    const castProgress = 1 - foe.tell.left / foe.tell.total;
    for (const zone of foe.tell.zones) castZone(ctx, zone, camera, castProgress, false);
  }

  ctx.save();
  ctx.translate(screenX, screenY);
  blob(ctx, 0, 14, isBoss ? 42 : 24, isBoss ? 11 : 7, "rgba(25,40,38,.24)");
  ctx.save();
  if (foe.hitTime > 0) ctx.translate(Math.sin(foe.hitTime * 0.18) * 2, 0);
  if (isBoss) drawWarden(ctx, foe, now);
  else (BODY_PAINTERS[foe.kind] || drawGlop)(ctx, now, foe.seed);
  ctx.restore();

  const barY = isBoss ? -88 : -44;
  if (isBoss || foe.hp < foe.maxHp || foe.tell) {
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(-22, barY, 44, 5);
    ctx.fillStyle = isBoss ? PALETTE.amber : PALETTE.mint;
    ctx.fillRect(-21, barY + 1, 42 * foe.hp / foe.maxHp, 3);
  }
  if (isBoss || foe.tell) {
    let heading = species.name;
    if (foe.tell) heading = foe.tell.label;
    else if (foe.hp <= foe.maxHp * 0.5) heading = "WARDEN  /  FRACTURED";
    label(ctx, heading, 0, barY - 12, foe.tell ? PALETTE.amber : PALETTE.white);
  }
  ctx.restore();
}

const EFFECT_COLOURS = {
  swing: PALETTE.amber,
  pulse: PALETTE.mint,
  dodge: PALETTE.mint,
  hurt: "#ff9370",
  mote: PALETTE.amber,
};

function paintEffect(ctx, effect, camera) {
  const age = 1 - effect.left / effect.total;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age);
  if (effect.type === "echo") {
    for (const zone of effect.zones) castZone(ctx, zone, camera, 1, true);
    ctx.restore();
    return;
  }
  ctx.translate(effect.x - camera.x, effect.y - camera.y);
  ctx.strokeStyle = EFFECT_COLOURS[effect.type];
  ctx.lineWidth = effect.type === "swing" ? 6 : 3;
  if (effect.type === "dodge") {
    ctx.rotate(effect.angle);
    for (const lane of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(6, lane * 7);
      ctx.lineTo(-20 - 17 * age, lane * 7);
      ctx.stroke();
    }
  } else if (effect.type === "mote") {
    for (let mote = 0; mote < 6; mote += 1) {
      const around = mote * FULL_TURN / 6;
      diamond(ctx, Math.cos(around) * effect.r * age, Math.sin(around) * effect.r * age, 3, PALETTE.amber);
    }
  } else {
    const radius = effect.r * (0.44 + 0.56 * age);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, FULL_TURN);
    ctx.stroke();
    if (effect.type === "swing") {
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, 0, radius, effect.angle - 1.05, effect.angle + 1.05);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintCombat(ctx, camera, state, now) {
  const combat = state.combat;
  const hero = state.player;
  ctx.save();
  for (const effect of combat.effects) paintEffect(ctx, effect, camera);
  const onFoot = !hero.inBoat && !hero.inVehicle;
  if (onFoot && (combat.danger || combat.noticeMs > 0)) {
    const anchorX = hero.x - camera.x;
    const anchorY = hero.y - camera.y + 41;
    const dodgeHint = combat.dash > 0 ? "..." : "DODGE";
    const pulseHint = combat.pips === 3 ? "PULSE!" : combat.pips + "/3";
    label(ctx, "Z  " + dodgeHint + "    X  " + pulseHint, anchorX, anchorY, combat.pips === 3 ? PALETTE.mint : PALETTE.white);
    if (combat.noticeMs > 0) label(ctx, combat.notice, anchorX, anchorY + 20, PALETTE.amber);
  }
  ctx.restore();
}
