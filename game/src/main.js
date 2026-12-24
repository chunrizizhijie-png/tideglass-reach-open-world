// Tideglass Reach — game logic: walk, sprint, drive the sail-cart, sail the
// skiff, talk, fight slimes and the Stone Warden, and relight the lighthouse.
import { WORLD, LANDMARKS, NPCS, QUESTS, SHARDS, SEA, inWater, biomeAt, seededRandom } from "./world.js";
import { drawWorld, drawMinimap, label } from "./render.js";

import { newManifest, newTradeSession, tradeKey, advanceTrade } from "./activities.js";
import { drawTradeHud } from "./trade-render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot") || "";

export function makeState() {
  const rnd = seededRandom("reach-enemies");
  const enemies = [];
  for (let i = 0; i < 26; i++) {
    const x = 300 + rnd() * 3000, y = 500 + rnd() * 1650;
    if (inWater(x, y)) continue;
    enemies.push({ x, y, hp: 30, maxHp: 30, kind: "slime", seed: rnd() * 9, home: [x, y] });
  }
  enemies.push({ x: 520, y: 690, hp: 140, maxHp: 140, kind: "warden", seed: 3, home: [520, 690] });
  return {
    player: { x: 430, y: 2020, vx: 0, vy: 0, hp: 100, maxHp: 100, stamina: 100, coins: 0, facing: 1, inVehicle: false, inBoat: false },
    cart: { x: 2820, y: 1740, angle: -0.4, speed: 0 },
    boat: { x: 620, y: 2340, angle: 0.15, speed: 0 },
    npcs: NPCS.map((n) => ({ ...n, phase: Math.random() * 9 })),
    shards: SHARDS.map((s) => ({ ...s })),
    enemies,
    provisions: newManifest(),
    questIndex: 0,
    collected: 0,
    discovered: new Set(["harbor"]),
    lit: false,
    won: false,
    dayPhase: 0.22,
    message: "Mara: “The lighthouse went dark. Follow the Lantern Road to Lanternwick Village.”",
    messageUntil: 0,
    dialogue: null,
    showMap: false,
    showQuests: false,
    objective: LANDMARKS.find((l) => l.id === "village"),
    startedAt: performance.now(),
  };
}

const state = makeState();
const tradeSession = newTradeSession();
const keys = new Set();
let mouse = { x: 0, y: 0, down: false };
let last = performance.now();

function resize() {
  canvas.width = Math.min(innerWidth, 1600);
  canvas.height = Math.min(innerHeight, 1000);
}
addEventListener("resize", resize);
resize();

addEventListener("keydown", (e) => {
  if (!shot && !e.repeat && tradeKey(state, tradeSession, e.key.toLowerCase())) { e.preventDefault(); return; }
  if (!shot && tradeSession.ledger) return;
  keys.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === "m") state.showMap = !state.showMap;
  if (e.key.toLowerCase() === "q") state.showQuests = !state.showQuests;
  if (e.key.toLowerCase() === "e") interact();
  if (e.key === " ") { attack(); e.preventDefault(); }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("mousemove", (e) => { mouse.x = e.offsetX; mouse.y = e.offsetY; });
canvas.addEventListener("mousedown", (e) => { if (tradeSession.ledger) return; mouse.down = true; mouse.x = e.offsetX; mouse.y = e.offsetY; attack(); });
addEventListener("mouseup", () => { mouse.down = false; });

function say(text, seconds = 6) {
  state.message = text;
  state.messageUntil = performance.now() + seconds * 1000;
}

function currentQuest() { return QUESTS[state.questIndex] || null; }

function refreshObjective() {
  const q = currentQuest();
  if (!q) { state.objective = null; return; }
  if (q.collect) {
    const near = state.shards.filter((s) => !s.taken)
      .sort((a, b) => dist(state.player, a) - dist(state.player, b))[0];
    state.objective = near || null;
  } else {
    state.objective = LANDMARKS.find((l) => l.id === q.target) || null;
  }
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function completeQuest() {
  const q = currentQuest();
  if (!q) return;
  state.player.coins += q.reward;
  say(`Quest complete: ${q.title}  (+${q.reward} coins)`, 7);
  state.questIndex++;
  const next = currentQuest();
  if (next) setTimeout(() => say(`${next.giver}: “${next.text}”`, 7), 2600);
  else { state.won = true; state.lit = true; }
  refreshObjective();
}

function interact() {
  const p = state.player;
  if (p.inVehicle) { p.inVehicle = false; p.x = state.cart.x + 60; p.y = state.cart.y + 30; say("You hop off the sail-cart."); return; }
  if (p.inBoat) { p.inBoat = false; p.x = state.boat.x; p.y = Math.min(state.boat.y - 70, SEA.y - 30); say("You step ashore."); return; }
  if (dist(p, state.cart) < 110) { p.inVehicle = true; say("Driving the sail-cart — WASD to steer, E to hop off. It flies on roads!"); return; }
  if (dist(p, state.boat) < 150) { p.inBoat = true; say("Sailing the ferry skiff — WASD to steer, E to step ashore."); return; }
  const npc = state.npcs.find((n) => dist(p, n) < 95);
  if (npc) {
    state.dialogue = { name: npc.name, lines: npc.lines, until: performance.now() + 7000 };
    say(`${npc.name}: “${npc.lines[0]}”`, 7);
    return;
  }
  const lm = LANDMARKS.find((l) => dist(p, l) < 150);
  if (lm) say(`${lm.icon} ${lm.name} — ${lm.blurb}`, 7);
}

function attack() {
  const p = state.player;
  if (p.inVehicle || p.inBoat) return;
  let hit = false;
  for (const e of state.enemies) {
    if (e.hp > 0 && dist(p, e) < 105) {
      e.hp -= 16; hit = true;
      e.x += (e.x - p.x) * 0.16; e.y += (e.y - p.y) * 0.16;
      if (e.hp <= 0) {
        state.player.coins += e.kind === "warden" ? 60 : 6;
        say(e.kind === "warden" ? "The Stone Warden crumbles. The Sunken Court is quiet. (+60 coins)" : "Slime splashed! (+6 coins)", 5);
      }
    }
  }
  if (!hit) say("You swing your lantern staff. (Space / click near a slime)", 2.5);
}

function step(dt, t) {
  const p = state.player;
  state.dayPhase = (state.dayPhase + dt / 240000) % 1;
  let dx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let dy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (mouse.down && !p.inVehicle && !p.inBoat) {
    const cam = camera();
    dx = Math.sign(mouse.x + cam.x - p.x);
    dy = Math.sign(mouse.y + cam.y - p.y);
  }
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  if (dx) p.facing = Math.sign(dx);

  if (p.inVehicle) {
    const cart = state.cart;
    cart.speed += ((keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 0.6 : 0)) * dt * 0.55;
    cart.speed *= Math.pow(0.35, dt / 1000);
    cart.angle += ((keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0)) * dt / 620 * Math.sign(cart.speed || 1);
    cart.x = clamp(cart.x + Math.cos(cart.angle) * cart.speed * dt / 16, 60, WORLD.w - 60);
    cart.y = clamp(cart.y + Math.sin(cart.angle) * cart.speed * dt / 16, 60, SEA.y - 40);
    p.x = cart.x; p.y = cart.y;
  } else if (p.inBoat) {
    const boat = state.boat;
    boat.speed += ((keys.has("w") ? 1 : 0) - (keys.has("s") ? 0.6 : 0)) * dt * 0.4;
    boat.speed *= Math.pow(0.4, dt / 1000);
    boat.angle += ((keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0)) * dt / 760;
    boat.x = clamp(boat.x + Math.cos(boat.angle) * boat.speed * dt / 16, 80, WORLD.w - 80);
    boat.y = clamp(boat.y + Math.sin(boat.angle) * boat.speed * dt / 16, SEA.y + 30, WORLD.h - 70);
    p.x = boat.x; p.y = boat.y;
  } else {
    const sprint = keys.has("shift") && p.stamina > 2;
    const speed = (sprint ? 5.6 : 3.4) * (inWater(p.x, p.y) ? 0.45 : 1);
    p.stamina = clamp(p.stamina + (sprint && (dx || dy) ? -dt / 28 : dt / 45), 0, 100);
    p.x = clamp(p.x + dx * speed * dt / 16, 40, WORLD.w - 40);
    p.y = clamp(p.y + dy * speed * dt / 16, 40, WORLD.h - 40);
  }

  for (const n of state.npcs) {
    n.x = n.home[0] + Math.sin(t / 2600 + n.phase) * 46;
    n.y = n.home[1] + Math.cos(t / 3100 + n.phase) * 30;
  }
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(p, e);
    if (d < 300 && d > 54) { e.x += (p.x - e.x) / d * dt / 26; e.y += (p.y - e.y) / d * dt / 26; }
    if (d < 56 && !p.inVehicle && Math.random() < dt / 900) {
      p.hp = Math.max(1, p.hp - 4);
      say("A slime bumps you! Space / click to fight back.", 3);
    }
  }
  for (const s of state.shards) {
    if (!s.taken && dist(p, s) < 52) {
      s.taken = true; state.collected++;
      say(`Tideglass shard collected (${state.collected} / 24). It hums like a struck bell.`, 4);
      const q = currentQuest();
      if (q && q.collect && state.collected >= q.collect) completeQuest();
      refreshObjective();
    }
  }
  for (const lm of LANDMARKS) {
    if (dist(p, lm) < 190 && !state.discovered.has(lm.id)) {
      state.discovered.add(lm.id);
      say(`Discovered: ${lm.icon} ${lm.name} — ${lm.blurb}`, 7);
    }
  }
  const q = currentQuest();
  if (q && q.target && state.objective && dist(p, state.objective) < 175) {
    if (q.id === "q4" && state.enemies.find((e) => e.kind === "warden").hp > 0) {
      say("The Stone Warden blocks the throne. Fight it with Space / click!", 4);
    } else if (q.id === "q5" && !p.inVehicle) {
      say("Pip: “Drive my sail-cart here, courier — press E beside it in the dunes.”", 5);
    } else {
      if (q.id === "q8") state.lit = true;
      completeQuest();
    }
  }
  p.hp = clamp(p.hp + dt / 2600, 0, p.maxHp);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function camera() {
  const p = state.player;
  return {
    x: clamp(p.x - canvas.width / 2, 0, Math.max(0, WORLD.w - canvas.width)),
    y: clamp(p.y - canvas.height / 2, 0, Math.max(0, WORLD.h - canvas.height)),
  };
}

function drawHud(t) {
  const p = state.player, q = currentQuest();
  ctx.fillStyle = "rgba(13,24,43,.78)";
  ctx.beginPath(); ctx.roundRect(18, 18, 430, 118, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,.7)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166"; ctx.font = "800 25px system-ui, sans-serif";
  ctx.fillText("✦ Tideglass Reach", 38, 52);
  ctx.fillStyle = "#eaf2ff"; ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText(`${biomeAt(p.x, p.y).name} · ${state.discovered.size}/${LANDMARKS.length} landmarks`, 38, 78);
  bar(38, 90, 180, 13, p.hp / p.maxHp, "#7ee08a", `HP ${Math.round(p.hp)}`);
  bar(232, 90, 180, 13, p.stamina / 100, "#7fd4e8", "Stamina");
  ctx.fillStyle = "#ffe9b0"; ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(`◆ ${state.collected}/24 shards    ● ${p.coins} coins`, 38, 126);

  if (q) {
    const d = state.objective ? Math.round(dist(p, state.objective) / 10) : 0;
    ctx.fillStyle = "rgba(13,24,43,.78)";
    ctx.beginPath(); ctx.roundRect(18, 150, 430, 108, 16); ctx.fill();
    ctx.strokeStyle = "rgba(127,212,232,.65)"; ctx.stroke();
    ctx.fillStyle = "#7fd4e8"; ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillText(`QUEST ${state.questIndex + 1}/${QUESTS.length} · ${q.title.toUpperCase()}`, 38, 178);
    ctx.fillStyle = "#ffffff"; ctx.font = "600 17px system-ui, sans-serif";
    wrapText(q.text, 38, 203, 392, 21);
    ctx.fillStyle = "#ffd166"; ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(`➤ follow the golden route · ${d} m`, 38, 248);
  } else {
    ctx.fillStyle = "rgba(13,24,43,.85)";
    ctx.beginPath(); ctx.roundRect(canvas.width / 2 - 330, 120, 660, 120, 20); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = "#ffd166";
    ctx.font = "800 34px system-ui, sans-serif";
    ctx.fillText("🗼 The lighthouse burns again!", canvas.width / 2, 172);
    ctx.fillStyle = "#fff"; ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(`Free-roam the Reach · ${state.collected}/24 shards · ${p.coins} coins`, canvas.width / 2, 206);
  }

  drawMinimap(ctx, canvas.width - 338, 18, 320, 232, state, t);

  ctx.fillStyle = "rgba(13,24,43,.72)";
  ctx.beginPath(); ctx.roundRect(18, canvas.height - 58, 760, 42, 12); ctx.fill();
  ctx.fillStyle = "#dbe9ff"; ctx.font = "600 16px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("WASD / arrows move · Shift sprint · E talk / drive / sail · Space or click fight · M map · Q quests", 36, canvas.height - 31);

  if (state.message && performance.now() < state.messageUntil + 6000) {
    ctx.fillStyle = "rgba(20,16,8,.82)";
    const w = Math.min(900, ctx.measureText(state.message).width + 260);
    ctx.beginPath(); ctx.roundRect(canvas.width / 2 - w / 2, canvas.height - 128, w, 54, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,.8)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#fff3d6"; ctx.font = "600 18px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(state.message, canvas.width / 2, canvas.height - 94);
  }
  if (state.showQuests) drawQuestLog();
  if (state.showMap) drawFullMap(t);
}

function bar(x, y, w, h, frac, color, text) {
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 7); ctx.fill();
  ctx.fillStyle = "#10203a"; ctx.font = "700 11px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText(text, x + 8, y + 11);
}

function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth) { ctx.fillText(line, x, yy); line = ""; yy += lineHeight; }
    line += word + " ";
  }
  ctx.fillText(line, x, yy);
}

function drawQuestLog() {
  ctx.fillStyle = "rgba(10,18,34,.9)";
  ctx.beginPath(); ctx.roundRect(canvas.width / 2 - 360, 90, 720, 520, 20); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "left"; ctx.fillStyle = "#ffd166";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText("Quest Log — Relight the Reach", canvas.width / 2 - 320, 142);
  QUESTS.forEach((q, i) => {
    const y = 190 + i * 52;
    const done = i < state.questIndex, now = i === state.questIndex;
    ctx.fillStyle = done ? "#7ee08a" : now ? "#ffffff" : "#8fa3bf";
    ctx.font = `${now ? "800" : "600"} 19px system-ui, sans-serif`;
    ctx.fillText(`${done ? "✓" : now ? "➤" : "○"} ${q.title} — ${q.text}`, canvas.width / 2 - 320, y);
  });
}

function drawFullMap(t) {
  ctx.fillStyle = "rgba(8,16,30,.88)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const w = canvas.width - 160, h = canvas.height - 150;
  drawMinimap(ctx, 80, 64, w, h, state, t);
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.font = "700 17px system-ui, sans-serif"; ctx.textAlign = "center";
  for (const lm of LANDMARKS) {
    label(ctx, `${lm.icon} ${lm.name}`, 80 + lm.x * sx, 64 + lm.y * sy - 16, "#ffffff", 16, true);
  }
  label(ctx, "You are the orange dot · golden dashes = quest route · M to close", canvas.width / 2, canvas.height - 34, "#ffe9b0", 18, true);
}

// Deterministic poses for the submission screenshots (shots.json).
function applyShot(name) {
  const p = state.player;
  if (name === "village") {
    p.x = 1420; p.y = 1420; state.questIndex = 1; state.collected = 3; p.coins = 46;
    state.discovered = new Set(["harbor", "village", "tower", "bridge"]);
    say("Old Tobin: “Gather 5 tideglass shards — the golden route points to the nearest.”", 60);
  } else if (name === "drive") {
    state.cart.x = 2250; state.cart.y = 1780; state.cart.angle = -0.32;
    p.x = state.cart.x; p.y = state.cart.y; p.inVehicle = true;
    state.questIndex = 4; state.collected = 9; p.coins = 128;
    state.discovered = new Set(["harbor", "village", "tower", "bridge", "ruins", "market"]);
    say("Driving the sail-cart along the Lantern Road to the Dune Market.", 60);
  } else if (name === "map") {
    p.x = 1980; p.y = 1560; state.questIndex = 5; state.collected = 14; p.coins = 210;
    state.discovered = new Set(LANDMARKS.map((l) => l.id));
    state.showMap = true;
    say("The whole Reach: snow, pinewood, lake, dunes, marsh and sea.", 60);
  } else if (name === "lighthouse") {
    p.x = 2960; p.y = 2030; state.questIndex = 7; state.collected = 21; p.coins = 320;
    state.cart.x = 2720; state.cart.y = 1860;
    state.boat.x = 3180; state.boat.y = 2380;
    state.discovered = new Set(LANDMARKS.map((l) => l.id));
    say("Captain Lio: “A whole shard! Carry it up — relight the Reach!”", 60);
  }
  refreshObjective();
}

if (shot) applyShot(shot); else refreshObjective();
say(state.message, shot ? 60 : 9);

function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!shot && !tradeSession.ledger) { step(dt, now); advanceTrade(state, tradeSession, dt); }
  const cam = camera();
  drawWorld(ctx, cam, { w: canvas.width, h: canvas.height }, state, now);
  drawHud(now);
  if (!shot) drawTradeHud(ctx, { w: canvas.width, h: canvas.height }, state, tradeSession);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
