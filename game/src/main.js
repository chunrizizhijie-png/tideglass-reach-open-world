// Tideglass Reach entry point: input, simulation step, HUD and the main
// loop. Walking, sprinting, the sail-cart, the skiff, conversations, combat
// and relighting the lighthouse all meet here.
import {
  WORLD, LANDMARKS, NPCS, QUESTS, SHARDS, SEA, inWater, biomeAt, seededRandom,
} from "./world.js";
import { drawWorld, drawMinimap, label } from "./render.js";
import { composeCamera, canvasPoint, worldFromCanvas } from "./camera.js";
import {
  roster, newCombat, act, tickCombat, warning,
  encodeCombat, decodeCombat, applyCombat,
} from "./combat.js";
import {
  newManifest, newTradeSession, tradeKey, advanceTrade,
  serializeTradeCargo, decodeTradeCargo,
} from "./activities.js";
import { drawTradeHud } from "./trade-render.js";
import {
  EAST_SITES, workRelay, eastRelayRoute,
  encodeEastRelay, decodeEastRelay, applyEastRelay,
} from "./eastreach.js";
import { chartLabels } from "./east-art.js";
import { newTravel, stepVehicle, discoverPost, stepFlight } from "./travel-motion.js";
import { drawTravelWorld, drawTravelLedger, travelInput, travelShot } from "./travel.js";
import { createSfx, installSfxControls } from "./sfx.js";
import { createMusic, installMusicControls } from "./music.js";
import {
  newChimes, handleChime, encodeChimes, decodeChimes, applyChimes,
  drawChimeMap, drawChimeLog,
} from "./marsh-chimes.js";
import { registerCheckpointPart } from "./travel-checkpoint.js";
import {
  newEncounters, tickEncounters, encounterKey,
  encodeEncounters, decodeEncounters, applyEncounters,
} from "./encounters.js";
import { drawEncounterHud } from "./encounter-art.js";
import {
  newOpening, dismissOpening, advanceOpening, openingGuidance, guidanceTarget,
} from "./onboarding.js";

/* ---------- small numeric helpers ---------------------------------------- */

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const landmarkById = (id) => LANDMARKS.find((place) => place.id === id);

/* ---------- boot ---------------------------------------------------------- */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const shotName = new URLSearchParams(location.search).get("shot") || "";

export function makeState() {
  const enemyRng = seededRandom("reach-enemies");
  return {
    player: {
      x: 430, y: 2020, vx: 0, vy: 0,
      hp: 100, maxHp: 100, stamina: 100, coins: 0,
      facing: 1, inVehicle: false, inBoat: false,
    },
    travel: newTravel(),
    cart: { x: 2820, y: 1740, angle: -0.4, speed: 0 },
    boat: { x: 620, y: 2340, angle: 0.15, speed: 0 },
    npcs: NPCS.map((person) => ({ ...person, phase: Math.random() * 9 })),
    shards: SHARDS.map((shard) => ({ ...shard })),
    enemies: roster(enemyRng, inWater),
    combat: newCombat(),
    provisions: newManifest(),
    encounters: newEncounters(Date.now() >>> 0),
    questIndex: 0,
    opening: newOpening(),
    collected: 0,
    discovered: new Set(["harbor"]),
    eastRelay: { tide: false, lens: false, lit: false },
    marshChimes: newChimes(),
    lit: false,
    won: false,
    dayPhase: 0.22,
    message: "Mara: “That tideglass washed ashore when our lighthouse went dark.”",
    messageUntil: 0,
    dialogue: null,
    showMap: false,
    showQuests: false,
    objective: landmarkById("village"),
    startedAt: performance.now(),
  };
}

// Checkpoint parts register before the live state exists; the provisions
// applier closes over tradeSession, which is created right after.
registerCheckpointPart("combat", encodeCombat, decodeCombat, applyCombat);
registerCheckpointPart("provisions", serializeTradeCargo, decodeTradeCargo, (target, patch) => {
  target.provisions = patch;
  Object.assign(tradeSession, newTradeSession());
});
registerCheckpointPart("east-relay", encodeEastRelay, decodeEastRelay, applyEastRelay);
registerCheckpointPart("encounters", encodeEncounters, decodeEncounters, applyEncounters, true);
registerCheckpointPart("marsh-chimes", encodeChimes, decodeChimes, applyChimes, true);

const state = makeState();
const tradeSession = newTradeSession();
const heldKeys = new Set();
const pointer = { x: 0, y: 0, down: false };
let activeCamera = null;
let previousFrameAt = performance.now();

/* ---------- audio --------------------------------------------------------- */

let audioStorage = null;
if (!shotName) {
  try { audioStorage = window.localStorage; } catch { /* storage unavailable */ }
}
const sfx = createSfx({ disabled: Boolean(shotName), storage: audioStorage });
const sfxControls = installSfxControls(sfx, { hidden: Boolean(shotName) });
const music = createMusic({ disabled: Boolean(shotName), storage: audioStorage });
const musicControls = installMusicControls(music, { hidden: Boolean(shotName) });
let windowFocused = true;

if (!shotName) {
  const unlockAudio = (event) => {
    if (!event.isTrusted) return;
    windowFocused = true;
    void sfx.unlock();
    void music.unlock();
  };
  addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });
  addEventListener("keydown", unlockAudio, { capture: true });
  addEventListener("blur", () => {
    windowFocused = false;
    sfx.setPaused(true);
    music.setPaused(true);
  });
  addEventListener("focus", () => {
    windowFocused = true;
    music.setPaused(false);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      sfx.setPaused(true);
      music.setPaused(true);
    } else {
      music.setPaused(false);
    }
  });
}

/* ---------- viewport ------------------------------------------------------ */

function fitCanvas() {
  canvas.width = Math.min(innerWidth, 1600);
  canvas.height = Math.min(innerHeight, 1000);
  activeCamera = null;
}
addEventListener("resize", fitCanvas);
fitCanvas();

/* ---------- input --------------------------------------------------------- */

function dropHeldInput(event) {
  heldKeys.clear();
  pointer.down = false;
  if (event) event.preventDefault();
}

// Returns true when a modal layer (ledger, travel, map, quests, trade or
// encounters) consumed the key, so movement keys never leak through.
function modalKeyConsumed(event, key) {
  if (tradeSession.ledger) {
    if (!event.repeat) tradeKey(state, tradeSession, key);
    dropHeldInput(event);
    return true;
  }
  if (state.travel.open || state.travel.flight || key === "t") {
    tradeSession.round = null;
    if (travelInput(state, event, () => {
      // A loaded save is an existing journey, not a first-time tutorial.
      dismissOpening(state);
      refreshObjective();
    })) {
      dropHeldInput(event);
      return true;
    }
  }
  if (state.showMap || state.showQuests) {
    if (!event.repeat) toggleOverlay(key);
    dropHeldInput(event);
    return true;
  }
  if (!event.repeat && tradeKey(state, tradeSession, key)) {
    dropHeldInput(event);
    return true;
  }
  if (!event.repeat && encounterKey(state, key)) {
    event.preventDefault();
    return true;
  }
  return false;
}

function toggleOverlay(key) {
  if (key === "m") {
    state.showMap = !state.showMap;
    state.showQuests = false;
  } else if (key === "q") {
    state.showQuests = !state.showQuests;
    state.showMap = false;
  } else if (key === "escape") {
    state.showMap = false;
    state.showQuests = false;
  }
}

addEventListener("keydown", (event) => {
  if (sfxControls.handleKey(event) || musicControls.handleKey(event)) {
    dropHeldInput();
    return;
  }
  const key = event.key.toLowerCase();
  if (!shotName && modalKeyConsumed(event, key)) return;

  heldKeys.add(key);
  if (event.repeat) {
    if (event.key === " ") { attack(); event.preventDefault(); }
    return;
  }
  if (key === "m") { state.showMap = !state.showMap; state.showQuests = false; dropHeldInput(); }
  if (key === "q") { state.showQuests = !state.showQuests; state.showMap = false; dropHeldInput(); }
  if (key === "e") interact();
  if (key === "z") playCombat("dodge");
  if (key === "x") playCombat("pulse");
  if (event.key === " ") { attack(); event.preventDefault(); }
});
addEventListener("keyup", (event) => heldKeys.delete(event.key.toLowerCase()));
function updatePointer(event) {
  const point = canvasPoint(event.clientX, event.clientY, canvas.getBoundingClientRect(),
    { w: canvas.width, h: canvas.height });
  pointer.x = point.x;
  pointer.y = point.y;
}
canvas.addEventListener("mousemove", updatePointer);
canvas.addEventListener("mousedown", (event) => {
  const blocked = tradeSession.ledger || state.travel.open || state.travel.flight
    || state.showMap || state.showQuests;
  if (blocked) return;
  pointer.down = true;
  updatePointer(event);
  attack();
});
addEventListener("mouseup", () => { pointer.down = false; });

/* ---------- quests & messages -------------------------------------------- */

function say(text, seconds = 6) {
  state.message = text;
  state.messageUntil = performance.now() + seconds * 1000;
}

const activeQuest = () => QUESTS[state.questIndex] || null;

function refreshObjective() {
  const quest = activeQuest();
  if (!quest) {
    state.objective = null;
    return;
  }
  if (quest.collect) {
    const untaken = state.shards.filter((shard) => !shard.taken);
    untaken.sort((a, b) => gap(state.player, a) - gap(state.player, b));
    state.objective = untaken[0] || null;
  } else {
    state.objective = landmarkById(quest.target) || null;
  }
}

function finishQuest() {
  const quest = activeQuest();
  if (!quest) return;
  state.player.coins += quest.reward;
  say(`Quest complete: ${quest.title}  (+${quest.reward} coins)`, 7);
  state.questIndex += 1;
  sfx.cue("quest");

  const following = activeQuest();
  if (following) {
    setTimeout(() => {
      if (activeQuest() === following) say(following.giver + ": " + following.text, 7);
    }, 2600);
  } else {
    state.won = true;
    state.lit = true;
  }
  refreshObjective();
}

/* ---------- interaction --------------------------------------------------- */

function interact() {
  const hero = state.player;

  if (hero.inVehicle) {
    hero.inVehicle = false;
    hero.x = state.cart.x + 60;
    hero.y = state.cart.y + 30;
    say("You hop off the sail-cart.");
    return;
  }
  if (hero.inBoat) {
    hero.inBoat = false;
    hero.x = state.boat.x;
    hero.y = Math.min(state.boat.y - 70, SEA.y - 30);
    say("You step ashore.");
    return;
  }
  if (gap(hero, state.cart) < 110) {
    hero.inVehicle = true;
    say("Driving the sail-cart — WASD to steer, E to hop off. It flies on roads!");
    return;
  }
  if (gap(hero, state.boat) < 150) {
    hero.inBoat = true;
    say("Sailing the ferry skiff — WASD to steer, E to step ashore.");
    return;
  }

  const station = EAST_SITES.find((site) => gap(hero, site) <= 110);
  if (station) {
    const outcome = workRelay(station.id, state.eastRelay);
    hero.coins += outcome.coins;
    say(outcome.text, 7);
    return;
  }
  const chimeOutcome = handleChime(state);
  if (chimeOutcome) {
    hero.coins += chimeOutcome.coins;
    say(chimeOutcome.text, 8);
    return;
  }

  const neighbour = state.npcs.find((person) => gap(hero, person) < 95);
  if (neighbour) {
    state.dialogue = {
      name: neighbour.name,
      lines: neighbour.lines,
      until: performance.now() + 7000,
    };
    say(`${neighbour.name}: “${neighbour.lines[0]}”`, 7);
    return;
  }
  const place = LANDMARKS.find((entry) => gap(hero, entry) < 150);
  if (place) say(`${place.icon} ${place.name} — ${place.blurb}`, 7);
}

function playCombat(action) {
  const foeHealth = () => state.enemies.reduce((total, foe) => total + foe.hp, 0);
  const before = foeHealth();
  if (!act(state, action)) return;
  if (action === "dodge" || action === "pulse") sfx.cue(action);
  else sfx.cue(foeHealth() < before ? "hit" : "attack");
}

const attack = () => playCombat("swing");

/* ---------- simulation ---------------------------------------------------- */

function readMoveVector(hero) {
  const axis = (positive, negative) => (positive ? 1 : 0) - (negative ? 1 : 0);
  let dx = axis(
    heldKeys.has("d") || heldKeys.has("arrowright"),
    heldKeys.has("a") || heldKeys.has("arrowleft"),
  );
  let dy = axis(
    heldKeys.has("s") || heldKeys.has("arrowdown"),
    heldKeys.has("w") || heldKeys.has("arrowup"),
  );
  if (pointer.down && !hero.inVehicle && !hero.inBoat) {
    const cam = camera();
    const destination = worldFromCanvas(pointer, cam);
    dx = Math.abs(destination.x - hero.x) < 4 ? 0 : Math.sign(destination.x - hero.x);
    dy = Math.abs(destination.y - hero.y) < 4 ? 0 : Math.sign(destination.y - hero.y);
  }
  const magnitude = Math.hypot(dx, dy) || 1;
  return [dx / magnitude, dy / magnitude];
}

function moveOnFoot(hero, dx, dy, dt) {
  const startX = hero.x;
  const startY = hero.y;
  const sprinting = heldKeys.has("shift") && hero.stamina > 2;
  const wading = inWater(hero.x, hero.y);
  const pace = (sprinting ? 5.6 : 3.4) * (wading ? 0.45 : 1);

  hero.stamina = clamp(
    hero.stamina + (sprinting && (dx || dy) ? -dt / 28 : dt / 45),
    0,
    100,
  );
  hero.x = clamp(hero.x + dx * pace * dt / 16, 40, WORLD.w - 40);
  hero.y = clamp(hero.y + dy * pace * dt / 16, 40, WORLD.h - 40);

  if (state.combat.roll > 0) {
    sfx.resetStride();
    return;
  }
  const terrain = biomeAt(hero.x, hero.y).id;
  const sandy = ["dunes", "shore", "kilnland", "terraces"].includes(terrain);
  const surface = inWater(hero.x, hero.y)
    ? "water"
    : terrain === "snow" ? "snow" : sandy ? "sand" : "grass";
  sfx.walk(Math.hypot(hero.x - startX, hero.y - startY), surface, sprinting);
}

function collectShards(hero) {
  for (const shard of state.shards) {
    if (shard.taken || gap(hero, shard) >= 52) continue;
    const firstFind = state.opening?.active && state.collected === 0;
    shard.taken = true;
    state.collected += 1;
    sfx.cue("shard");
    if (firstFind) {
      dismissOpening(state);
      say("First shard secured! Follow the golden route to Lanternwick Village.", 5);
    } else {
      say(`Tideglass shard collected (${state.collected} / 24). It hums like a struck bell.`, 4);
    }
    const quest = activeQuest();
    if (quest?.collect && state.collected >= quest.collect) finishQuest();
    refreshObjective();
  }
}

function noteDiscoveries(hero) {
  for (const place of LANDMARKS) {
    if (gap(hero, place) < 190 && !state.discovered.has(place.id)) {
      state.discovered.add(place.id);
      say(`Discovered: ${place.icon} ${place.name} — ${place.blurb}`, 7);
    }
  }
}

function checkQuestArrival(hero) {
  const quest = activeQuest();
  // Shards gathered before accepting a collection errand still count.
  if (quest?.collect && state.collected >= quest.collect) finishQuest();
  if (!quest?.target || !state.objective) return;
  if (gap(hero, state.objective) >= 175) return;

  const warden = state.enemies.find((foe) => foe.kind === "warden");
  if (quest.id === "q4" && warden.hp > 0) {
    say("Stone Warden: leave the marked ground. Space strikes, Z dodges, X releases 3 sparks.", 4);
  } else if (quest.id === "q5" && !hero.inVehicle) {
    say("Pip: “Drive my sail-cart here, courier — press E beside it in the dunes.”", 5);
  } else {
    if (quest.id === "q8") state.lit = true;
    finishQuest();
  }
}

function step(dt, t) {
  if (state.travel.open) return;
  if (stepFlight(state, dt)) {
    dismissOpening(state);
    if (!state.travel.flight) {
      refreshObjective();
      say("The sailwing lands. Welcome back, courier.", 3);
    }
    return;
  }

  const hero = state.player;
  state.dayPhase = (state.dayPhase + dt / 240000) % 1;
  const [dx, dy] = readMoveVector(hero);
  if (dx) hero.facing = Math.sign(dx);

  if (hero.inVehicle || hero.inBoat) {
    const vessel = hero.inBoat ? state.boat : state.cart;
    stepVehicle(vessel, hero.inBoat, heldKeys, dt);
    hero.x = vessel.x;
    hero.y = vessel.y;
    sfx.resetStride();
  } else {
    moveOnFoot(hero, dx, dy, dt);
  }

  const stampedPost = discoverPost(state);
  if (stampedPost && state.travel.seen.size > 1) {
    say(stampedPost.name + " stamped! Press T near a mast to sail back.", 5);
  }
  for (const person of state.npcs) {
    person.x = person.home[0] + Math.sin(t / 2600 + person.phase) * 46;
    person.y = person.home[1] + Math.cos(t / 3100 + person.phase) * 30;
  }

  const healthBefore = hero.hp;
  tickCombat(state, dt, dx, dy, WORLD);
  if (hero.hp < healthBefore) sfx.cue("hurt");
  tickEncounters(state, dt);

  collectShards(hero);
  noteDiscoveries(hero);
  checkQuestArrival(hero);
  advanceOpening(state);
  hero.hp = clamp(hero.hp + dt / 2600, 0, hero.maxHp);
}

function camera() {
  return activeCamera ?? composeCamera(state.player, state.objective,
    { w: canvas.width, h: canvas.height }, WORLD);
}

/* ---------- HUD ----------------------------------------------------------- */

function panel(x, y, w, h, radius, fill, stroke, lineWidth = 2) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function meter(x, y, w, h, fraction, colour, caption) {
  panel(x, y, w, h, 7, "rgba(255,255,255,.18)");
  panel(x, y, w * clamp(fraction, 0, 1), h, 7, colour);
  ctx.fillStyle = "#10203a";
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(caption, x + 8, y + 11);
}

function wrappedLines(text, x, y, maxWidth, lineHeight) {
  let line = "";
  let cursorY = y;
  for (const word of text.split(" ")) {
    if (ctx.measureText(line + word).width > maxWidth) {
      ctx.fillText(line, x, cursorY);
      line = "";
      cursorY += lineHeight;
    }
    line += word + " ";
  }
  ctx.fillText(line, x, cursorY);
}

function statusPanel(hero) {
  panel(18, 18, 430, 118, 16, "rgba(13,24,43,.78)", "rgba(255,209,102,.7)");
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "800 25px system-ui, sans-serif";
  ctx.fillText("✦ Tideglass Reach", 38, 52);
  ctx.fillStyle = "#eaf2ff";
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText(
    `${biomeAt(hero.x, hero.y).name} · ${state.discovered.size}/${LANDMARKS.length} landmarks`,
    38,
    78,
  );
  meter(38, 90, 180, 13, hero.hp / hero.maxHp, "#7ee08a", `HP ${Math.round(hero.hp)}`);
  meter(232, 90, 180, 13, hero.stamina / 100, "#7fd4e8", "Stamina");
  ctx.fillStyle = "#ffe9b0";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(`◆ ${state.collected}/24 shards    ● ${hero.coins} coins`, 38, 126);
}

function questPanel(hero, quest, viewState, relay) {
  if (!quest && !relay) {
    panel(canvas.width / 2 - 330, 120, 660, 120, 20, "rgba(13,24,43,.85)", "#ffd166", 3);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd166";
    ctx.font = "800 34px system-ui, sans-serif";
    ctx.fillText("🗼 The lighthouse burns again!", canvas.width / 2, 172);
    ctx.fillStyle = "#fff";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(
      `Free-roam the Reach · ${state.collected}/24 shards · ${hero.coins} coins`,
      canvas.width / 2,
      206,
    );
    return;
  }

  const metres = viewState.objective ? Math.round(gap(hero, viewState.objective) / 10) : 0;
  panel(18, 150, 430, 108, 16, "rgba(13,24,43,.78)", "rgba(127,212,232,.65)");
  ctx.fillStyle = "#7fd4e8";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText(
    relay
      ? `SIDE QUEST · FOG-SIGNAL RELAY ${relay.progress}/3`
      : `QUEST ${state.questIndex + 1}/${QUESTS.length} · ${quest.title.toUpperCase()}`,
    38,
    178,
  );
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 17px system-ui, sans-serif";
  wrappedLines(relay ? relay.text : quest.text, 38, 203, 392, 21);
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillText(`➤ follow the golden route · ${metres} m`, 38, 248);
}

function controlsStrip() {
  panel(
    18, canvas.height - 58, Math.min(canvas.width - 36, 1040), 42, 12,
    "rgba(13,24,43,.72)",
  );
  ctx.fillStyle = "#dbe9ff";
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    "WASD move | Shift sprint | E interact | Space fight | Z dodge | X pulse | B cargo | G encounters | T windposts | M map | Q quests",
    36,
    canvas.height - 31,
    Math.min(canvas.width - 72, 1004),
  );
}

function messageBanner() {
  if (!state.message || performance.now() >= state.messageUntil + 6000) return;
  const bannerWidth = Math.min(900, ctx.measureText(state.message).width + 260);
  panel(
    canvas.width / 2 - bannerWidth / 2, canvas.height - 128, bannerWidth, 54, 14,
    "rgba(20,16,8,.82)", "rgba(255,209,102,.8)",
  );
  ctx.fillStyle = "#fff3d6";
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(state.message, canvas.width / 2, canvas.height - 94);
}

function drawHud(t, viewState, relay) {
  const hero = state.player;
  statusPanel(hero);
  questPanel(hero, activeQuest(), viewState, relay);
  drawMinimap(ctx, canvas.width - 338, 18, 320, 232, viewState, t);
  controlsStrip();
  messageBanner();
  if (state.showQuests) drawQuestLog();
  if (state.showMap) drawFullMap(t, viewState);
}

function drawQuestLog() {
  panel(canvas.width / 2 - 360, 90, 720, 520, 20, "rgba(10,18,34,.9)", "#ffd166", 2.5);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText("Quest Log — Relight the Reach", canvas.width / 2 - 320, 142);

  QUESTS.forEach((quest, index) => {
    const finished = index < state.questIndex;
    const current = index === state.questIndex;
    ctx.fillStyle = finished ? "#7ee08a" : current ? "#ffffff" : "#8fa3bf";
    ctx.font = `${current ? "800" : "600"} 19px system-ui, sans-serif`;
    const marker = finished ? "✓" : current ? "➤" : "○";
    ctx.fillText(
      `${marker} ${quest.title} — ${quest.text}`,
      canvas.width / 2 - 320,
      190 + index * 52,
      640,
    );
  });
  drawChimeLog(ctx, { w: canvas.width, h: canvas.height }, state);
}

function drawFullMap(t, viewState) {
  ctx.fillStyle = "rgba(8,16,30,.88)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const mapWidth = canvas.width - 160;
  const mapHeight = canvas.height - 150;
  drawMinimap(ctx, 80, 64, mapWidth, mapHeight, viewState, t);
  const occupied = chartLabels(ctx, LANDMARKS, 80, 64, mapWidth, mapHeight, WORLD, label);
  drawChimeMap(ctx, 80, 64, mapWidth, mapHeight, WORLD, state, occupied);
  label(
    ctx,
    "Orange courier | gold = active quest route | cyan = chimes | green = events | M to close",
    canvas.width / 2,
    canvas.height - 34,
    "#ffe9b0",
    16,
    true,
  );
}

/* ---------- screenshot poses ---------------------------------------------- */
// Fixed arrangements for the submission screenshots (shots.json). Each pose
// only repositions the courier and pre-fills progress counters.

const SHOT_POSES = {
  encounter(hero) {
    hero.x = 470;
    hero.y = 2120;
    state.encounters = {
      ...newEncounters(),
      serial: 1,
      cooldown: 0,
      active: { site: "harbor-flotsam", id: 1, left: 30000, progress: 0, mask: 1, started: false },
    };
    say("The washing tide: three courier crates washed onto Saltshore strand.", 60);
  },
  warden(hero) {
    hero.x = 660;
    hero.y = 735;
    state.questIndex = 3;
    state.collected = 5;
    hero.coins = 45;
    state.discovered = new Set(["harbor", "village", "tower", "ruins"]);
    const boss = state.enemies.find((foe) => foe.kind === "warden");
    boss.hp = 62;
    boss.cycle = 1;
    boss.tell = warning(boss, hero);
    boss.tell.left = 420;
    state.combat.danger = true;
    state.combat.pips = 3;
    say("The hollow ring rings out. Shelter inside the unlit center, or dodge beyond the amber edge.", 60);
  },
  eastreach(hero) {
    hero.x = 4474;
    hero.y = 1133;
    state.discovered.add("glassward");
    say("Ione: “Press E by the kiln to pack a lens; then follow the road to Chalkstep.”", 60);
  },
  village(hero) {
    hero.x = 1420;
    hero.y = 1420;
    state.questIndex = 1;
    state.collected = 3;
    hero.coins = 46;
    state.discovered = new Set(["harbor", "village", "tower", "bridge"]);
    say("Old Tobin: “Gather 5 tideglass shards — the golden route points to the nearest.”", 60);
  },
  drive(hero) {
    state.cart.x = 2250;
    state.cart.y = 1780;
    state.cart.angle = -0.32;
    hero.x = state.cart.x;
    hero.y = state.cart.y;
    hero.inVehicle = true;
    state.questIndex = 4;
    state.collected = 9;
    hero.coins = 128;
    state.discovered = new Set(["harbor", "village", "tower", "bridge", "ruins", "market"]);
    say("Driving the sail-cart along the Lantern Road to the Dune Market.", 60);
  },
  map(hero) {
    hero.x = 1980;
    hero.y = 1560;
    state.questIndex = 5;
    state.collected = 14;
    hero.coins = 210;
    state.discovered = new Set(LANDMARKS.map((place) => place.id));
    state.showMap = true;
    say("The whole Reach: snow, pinewood, lake, dunes, marsh and sea.", 60);
  },
  lighthouse(hero) {
    hero.x = 2960;
    hero.y = 2030;
    state.questIndex = 7;
    state.collected = 21;
    hero.coins = 320;
    state.cart.x = 2720;
    state.cart.y = 1860;
    state.boat.x = 3180;
    state.boat.y = 2380;
    state.discovered = new Set(LANDMARKS.map((place) => place.id));
    say("Captain Lio: “A whole shard! Carry it up — relight the Reach!”", 60);
  },
};

function applyShot(name) {
  travelShot(state, name);
  const pose = SHOT_POSES[name];
  if (pose) pose(state.player);
  refreshObjective();
}

if (shotName) applyShot(shotName);
else refreshObjective();
say(state.message, shotName ? 60 : 9);

/* ---------- main loop ----------------------------------------------------- */

function frame(now) {
  const dt = Math.min(50, now - previousFrameAt);
  previousFrameAt = now;

  const overlaysOpen = tradeSession.ledger || state.showMap || state.showQuests;
  sfx.setPaused(Boolean(
    shotName || document.hidden || !windowFocused || overlaysOpen
    || state.travel.open || state.travel.flight,
  ));
  music.setNight(state.dayPhase > 0.72 || state.dayPhase < 0.08);

  if (!shotName && !overlaysOpen) {
    step(dt, now);
    if (!state.travel.open && !state.travel.flight) {
      advanceTrade(state, tradeSession, dt);
    }
  }

  const relay = eastRelayRoute(state);
  const openingGuide = shotName && shotName !== "opening" ? null : openingGuidance(state);
  const shownTarget = guidanceTarget(state, openingGuide, relay);
  const viewState = { ...state, openingGuide, objective: shownTarget };
  const viewport = { w: canvas.width, h: canvas.height };

  // The opening courier remains at the real Saltshore start. For the first
  // panorama, the village-bound framing includes the coast and the shard.
  activeCamera = composeCamera(state.player, state.questIndex === 0 && !relay
    ? state.objective : viewState.objective, viewport, WORLD, activeCamera, dt);
  const cam = activeCamera;
  const sceneViewport = { w: cam.w, h: cam.h };
  ctx.save();
  ctx.scale(cam.scale, cam.scale);
  drawWorld(ctx, cam, sceneViewport, viewState, now);
  drawTravelWorld(ctx, cam, sceneViewport, state, now);
  ctx.restore();
  drawHud(now, viewState, relay);
  if (!shotName && !state.travel.open && !state.travel.flight) {
    drawTradeHud(ctx, viewport, state, tradeSession);
  }
  const encounterHudVisible = (!shotName || shotName === "encounter")
    && !overlaysOpen && !state.travel.open && !state.travel.flight;
  if (encounterHudVisible) drawEncounterHud(ctx, viewport, state);
  drawTravelLedger(ctx, canvas.width, canvas.height, state);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
