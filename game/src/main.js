// Tideglass Reach — game logic: walk, sprint, drive the sail-cart, sail the
// skiff, talk, fight slimes and the Stone Warden, and relight the lighthouse.
import { WORLD, LANDMARKS, NPCS, QUESTS, SHARDS, SEA, inWater, biomeAt, seededRandom } from "./world.js";
import { drawWorld, drawMinimap, label } from "./render.js";

import { roster, newCombat, act, tickCombat, warning, encodeCombat, decodeCombat, applyCombat } from "./combat.js";
import { newManifest, newTradeSession, tradeKey, advanceTrade, serializeTradeCargo, decodeTradeCargo } from "./activities.js";
import { drawTradeHud } from "./trade-render.js";
import { EAST_SITES, workRelay, eastRelayRoute, encodeEastRelay, decodeEastRelay, applyEastRelay } from "./eastreach.js";
import { chartLabels } from "./east-art.js";
import { newTravel, stepVehicle, discoverPost, stepFlight } from "./travel-motion.js";
import { drawTravelWorld, drawTravelLedger, travelInput, travelShot } from "./travel.js";

import { createSfx, installSfxControls } from "./sfx.js";
import { createMusic, installMusicControls } from "./music.js";
import { newChimes, handleChime, encodeChimes, decodeChimes, applyChimes, drawChimeMap, drawChimeLog } from "./marsh-chimes.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot") || "";

export function makeState() {
  const rnd = seededRandom("reach-enemies");
  const enemies = roster(rnd, inWater);
  return {
    player: { x: 430, y: 2020, vx: 0, vy: 0, hp: 100, maxHp: 100, stamina: 100, coins: 0, facing: 1, inVehicle: false, inBoat: false },
    travel: newTravel(),
    cart: { x: 2820, y: 1740, angle: -0.4, speed: 0 },
    boat: { x: 620, y: 2340, angle: 0.15, speed: 0 },
    npcs: NPCS.map((n) => ({ ...n, phase: Math.random() * 9 })),
    shards: SHARDS.map((s) => ({ ...s })),
    enemies,
    combat: newCombat(),
    provisions: newManifest(),
    encounters: newEncounters(Date.now()>>>0),
    questIndex: 0,
    collected: 0,
    discovered: new Set(["harbor"]),
    eastRelay: {tide:false,lens:false,lit:false},
    marshChimes: newChimes(),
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

import {registerCheckpointPart} from "./travel-checkpoint.js";
import { newEncounters, tickEncounters, encounterKey, encodeEncounters, decodeEncounters, applyEncounters } from "./encounters.js";
import { drawEncounterHud } from "./encounter-art.js";
registerCheckpointPart("combat",encodeCombat,decodeCombat,applyCombat);
registerCheckpointPart("provisions",serializeTradeCargo,decodeTradeCargo,(s,patch)=>{s.provisions=patch;Object.assign(tradeSession,newTradeSession());});
registerCheckpointPart("east-relay",encodeEastRelay,decodeEastRelay,applyEastRelay);
registerCheckpointPart("encounters",encodeEncounters,decodeEncounters,applyEncounters,true);
registerCheckpointPart("marsh-chimes",encodeChimes,decodeChimes,applyChimes,true);
const state = makeState();
const tradeSession = newTradeSession();
const keys = new Set();
let mouse = { x: 0, y: 0, down: false };
let last = performance.now();

let soundStorage=null;
if(!shot)try{soundStorage=window.localStorage;}catch{}
const sfx=createSfx({disabled:!!shot,storage:soundStorage});
const soundControls=installSfxControls(sfx,{hidden:!!shot});
const music=createMusic({disabled:!!shot,storage:soundStorage});
const musicControls=installMusicControls(music,{hidden:!!shot});
let soundFocused=true;
if(!shot){
  const gesture=e=>{if(e.isTrusted){soundFocused=true;void sfx.unlock();void music.unlock();}};
  addEventListener("pointerdown",gesture,{capture:true,passive:true});
  addEventListener("keydown",gesture,{capture:true});
  addEventListener("blur",()=>{soundFocused=false;sfx.setPaused(true);music.setPaused(true);});
  addEventListener("focus",()=>{soundFocused=true;music.setPaused(false);});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){sfx.setPaused(true);music.setPaused(true);}else music.setPaused(false);});
}

function resize() {
  canvas.width = Math.min(innerWidth, 1600);
  canvas.height = Math.min(innerHeight, 1000);
}
addEventListener("resize", resize);
resize();

addEventListener("keydown", (e) => {
  if(soundControls.handleKey(e)||musicControls.handleKey(e)){keys.clear();mouse.down=false;return;}
  if (!shot) {
    const k=e.key.toLowerCase(), clearInput=()=>{keys.clear();mouse.down=false;e.preventDefault();};
    if (tradeSession.ledger) { if(!e.repeat)tradeKey(state,tradeSession,k); clearInput();return; }
    if (state.travel.open || state.travel.flight || k==="t") {
      tradeSession.round=null;
      if(travelInput(state,e,refreshObjective)){clearInput();return;}
    }
    if (state.showMap || state.showQuests) {
      if(!e.repeat){
        if(k==="m"){state.showMap=!state.showMap;state.showQuests=false;}
        else if(k==="q"){state.showQuests=!state.showQuests;state.showMap=false;}
        else if(k==="escape"){state.showMap=false;state.showQuests=false;}
      }
      clearInput();return;
    }
    if(!e.repeat && tradeKey(state,tradeSession,k)){clearInput();return;}
    if(!e.repeat && encounterKey(state,k)){e.preventDefault();return;}
  }
  keys.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === "m" && !e.repeat) { state.showMap = !state.showMap; state.showQuests=false; keys.clear(); mouse.down=false; }
  if (e.key.toLowerCase() === "q" && !e.repeat) { state.showQuests = !state.showQuests; state.showMap=false; keys.clear(); mouse.down=false; }
  if (e.key.toLowerCase() === "e" && !e.repeat) interact();
  if (!e.repeat && e.key.toLowerCase() === "z") playCombat("dodge");
  if (!e.repeat && e.key.toLowerCase() === "x") playCombat("pulse");
  if (e.key === " ") { attack(); e.preventDefault(); }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("mousemove", (e) => { mouse.x = e.offsetX; mouse.y = e.offsetY; });
canvas.addEventListener("mousedown", (e) => { if (tradeSession.ledger || state.travel.open || state.travel.flight || state.showMap || state.showQuests) return; mouse.down = true; mouse.x = e.offsetX; mouse.y = e.offsetY; attack(); });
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
  sfx.cue("quest");
  const next = currentQuest();
  if (next) setTimeout(() => { if(currentQuest()===next) say(next.giver + ": " + next.text, 7); }, 2600);
  else { state.won = true; state.lit = true; }
  refreshObjective();
}

function interact() {
  const p = state.player;
  if (p.inVehicle) { p.inVehicle = false; p.x = state.cart.x + 60; p.y = state.cart.y + 30; say("You hop off the sail-cart."); return; }
  if (p.inBoat) { p.inBoat = false; p.x = state.boat.x; p.y = Math.min(state.boat.y - 70, SEA.y - 30); say("You step ashore."); return; }
  if (dist(p, state.cart) < 110) { p.inVehicle = true; say("Driving the sail-cart — WASD to steer, E to hop off. It flies on roads!"); return; }
  if (dist(p, state.boat) < 150) { p.inBoat = true; say("Sailing the ferry skiff — WASD to steer, E to step ashore."); return; }
  const station = EAST_SITES.find(s=>dist(p,s)<=110);
  if(station){
    const action=workRelay(station.id,state.eastRelay);
    state.player.coins+=action.coins;say(action.text,7);return;
  }
  const chime = handleChime(state);
  if(chime){p.coins+=chime.coins;say(chime.text,8);return;}
  const npc = state.npcs.find((n) => dist(p, n) < 95);
  if (npc) {
    state.dialogue = { name: npc.name, lines: npc.lines, until: performance.now() + 7000 };
    say(`${npc.name}: “${npc.lines[0]}”`, 7);
    return;
  }
  const lm = LANDMARKS.find((l) => dist(p, l) < 150);
  if (lm) say(`${lm.icon} ${lm.name} — ${lm.blurb}`, 7);
}

function playCombat(action) {
  const hp=state.enemies.reduce((sum,e)=>sum+e.hp,0);
  if(!act(state,action))return;
  if(action==="dodge"||action==="pulse")sfx.cue(action);
  else sfx.cue(state.enemies.reduce((sum,e)=>sum+e.hp,0)<hp?"hit":"attack");
}
function attack() { playCombat("swing"); }

function step(dt, t) {
  if (state.travel.open) return;
  if (stepFlight(state, dt)) { if (!state.travel.flight) { refreshObjective(); say("The sailwing lands. Welcome back, courier.", 3); } return; }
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

  if (p.inVehicle || p.inBoat) {
    const v = p.inBoat ? state.boat : state.cart;
    stepVehicle(v, p.inBoat, keys, dt); p.x = v.x; p.y = v.y; sfx.resetStride();
  } else {
    const px=p.x,py=p.y;
    const sprint = keys.has("shift") && p.stamina > 2;
    const speed = (sprint ? 5.6 : 3.4) * (inWater(p.x, p.y) ? 0.45 : 1);
    p.stamina = clamp(p.stamina + (sprint && (dx || dy) ? -dt / 28 : dt / 45), 0, 100);
    p.x = clamp(p.x + dx * speed * dt / 16, 40, WORLD.w - 40);
    p.y = clamp(p.y + dy * speed * dt / 16, 40, WORLD.h - 40);
    const terrain=biomeAt(p.x,p.y).id;
    if(state.combat.roll>0)sfx.resetStride();
    else sfx.walk(Math.hypot(p.x-px,p.y-py),inWater(p.x,p.y)?"water":terrain==="snow"?"snow":["dunes","shore","kilnland","terraces"].includes(terrain)?"sand":"grass",sprint);
  }

  const newPost = discoverPost(state);
  if (newPost && state.travel.seen.size > 1) say(newPost.name + " stamped! Press T near a mast to sail back.", 5);
  for (const n of state.npcs) {
    n.x = n.home[0] + Math.sin(t / 2600 + n.phase) * 46;
    n.y = n.home[1] + Math.cos(t / 3100 + n.phase) * 30;
  }
  const hpBeforeCombat=p.hp;
  tickCombat(state, dt, dx, dy, WORLD);
  if(p.hp<hpBeforeCombat)sfx.cue("hurt");
  tickEncounters(state,dt);
  for (const s of state.shards) {
    if (!s.taken && dist(p, s) < 52) {
      s.taken = true; state.collected++; sfx.cue("shard");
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
  if (q && q.collect && state.collected >= q.collect) completeQuest(); // shards found before accepting the errand also count
  if (q && q.target && state.objective && dist(p, state.objective) < 175) {
    if (q.id === "q4" && state.enemies.find((e) => e.kind === "warden").hp > 0) {
      say("Stone Warden: leave the marked ground. Space strikes, Z dodges, X releases 3 sparks.", 4);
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

function drawHud(t, viewState, relay) {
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

  if (q || relay) {
    const d = viewState.objective ? Math.round(dist(p, viewState.objective) / 10) : 0;
    ctx.fillStyle = "rgba(13,24,43,.78)";
    ctx.beginPath(); ctx.roundRect(18, 150, 430, 108, 16); ctx.fill();
    ctx.strokeStyle = "rgba(127,212,232,.65)"; ctx.stroke();
    ctx.fillStyle = "#7fd4e8"; ctx.font = "800 15px system-ui, sans-serif";
    const heading = relay ? `SIDE QUEST · FOG-SIGNAL RELAY ${relay.progress}/3` : `QUEST ${state.questIndex + 1}/${QUESTS.length} · ${q.title.toUpperCase()}`;
    ctx.fillText(heading, 38, 178);
    ctx.fillStyle = "#ffffff"; ctx.font = "600 17px system-ui, sans-serif";
    wrapText(relay ? relay.text : q.text, 38, 203, 392, 21);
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

  drawMinimap(ctx, canvas.width - 338, 18, 320, 232, viewState, t);

  ctx.fillStyle = "rgba(13,24,43,.72)";
  ctx.beginPath(); ctx.roundRect(18, canvas.height - 58, Math.min(canvas.width-36,1040), 42, 12); ctx.fill();
  ctx.fillStyle = "#dbe9ff"; ctx.font = "600 16px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("WASD move | Shift sprint | E interact | Space fight | Z dodge | X pulse | B cargo | G encounters | T windposts | M map | Q quests", 36, canvas.height - 31, Math.min(canvas.width-72,1004));

  if (state.message && performance.now() < state.messageUntil + 6000) {
    ctx.fillStyle = "rgba(20,16,8,.82)";
    const w = Math.min(900, ctx.measureText(state.message).width + 260);
    ctx.beginPath(); ctx.roundRect(canvas.width / 2 - w / 2, canvas.height - 128, w, 54, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,.8)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#fff3d6"; ctx.font = "600 18px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(state.message, canvas.width / 2, canvas.height - 94);
  }
  if (state.showQuests) drawQuestLog();
  if (state.showMap) drawFullMap(t, viewState);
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
    ctx.fillText(`${done ? "✓" : now ? "➤" : "○"} ${q.title} — ${q.text}`, canvas.width / 2 - 320, y, 640);
  });
  drawChimeLog(ctx,{w:canvas.width,h:canvas.height},state);
}

function drawFullMap(t, viewState) {
  ctx.fillStyle = "rgba(8,16,30,.88)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const w = canvas.width - 160, h = canvas.height - 150;
  drawMinimap(ctx, 80, 64, w, h, viewState, t);
  const labelBoxes=chartLabels(ctx,LANDMARKS,80,64,w,h,WORLD,label);
  drawChimeMap(ctx,80,64,w,h,WORLD,state,labelBoxes);
  label(ctx, "Orange courier | gold = active quest route | cyan = chimes | green = events | M to close", canvas.width / 2, canvas.height - 34, "#ffe9b0", 16, true);
}

// Deterministic poses for the submission screenshots (shots.json).
function applyShot(name) {
  travelShot(state, name);
  const p = state.player;
  if(name==="encounter"){
    p.x=470;p.y=2120;state.encounters={...newEncounters(),serial:1,cooldown:0,active:{site:"harbor-flotsam",id:1,left:30000,progress:0,mask:1,started:false}};
    say("The washing tide: three courier crates washed onto Saltshore strand.",60);
  } else if (name === "warden") {
    p.x = 660; p.y = 735; state.questIndex = 3;
    state.collected = 5; p.coins = 45;
    state.discovered = new Set(["harbor", "village", "tower", "ruins"]);
    const e = state.enemies.find((enemy) => enemy.kind === "warden");
    e.hp = 62; e.cycle = 1; e.tell = warning(e, p); e.tell.left = 420;
    state.combat.danger = true; state.combat.pips = 3;
    say("The hollow ring rings out. Shelter inside the unlit center, or dodge beyond the amber edge.", 60);
  } else if(name === "eastreach"){
    p.x=4474;p.y=1133;state.discovered.add("glassward");
    say("Ione: “Press E by the kiln to pack a lens; then follow the road to Chalkstep.”",60);
  } else if (name === "village") {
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
  sfx.setPaused(!!shot||document.hidden||!soundFocused||tradeSession.ledger||state.showMap||state.showQuests||state.travel.open||!!state.travel.flight);
  music.setNight(state.dayPhase>0.72||state.dayPhase<0.08);
  if (!shot && !tradeSession.ledger && !state.showMap && !state.showQuests) { step(dt, now); if(!state.travel.open && !state.travel.flight) advanceTrade(state, tradeSession, dt); }
  const cam = camera();
  const relay = eastRelayRoute(state);
  const viewState = relay ? {...state, objective:relay.target} : state;
  drawWorld(ctx, cam, { w: canvas.width, h: canvas.height }, viewState, now);
  drawTravelWorld(ctx, cam, { w: canvas.width, h: canvas.height }, state, now);
  drawHud(now, viewState, relay);
  if (!shot && !state.travel.open && !state.travel.flight) drawTradeHud(ctx, { w: canvas.width, h: canvas.height }, state, tradeSession);
  if ((!shot || shot==="encounter") && !tradeSession.ledger && !state.travel.open && !state.travel.flight && !state.showMap && !state.showQuests) drawEncounterHud(ctx,{w:canvas.width,h:canvas.height},state);
  drawTravelLedger(ctx, canvas.width, canvas.height, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
