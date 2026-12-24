// Waybill checkpoints: a validated snapshot of the journey in local storage.
import { WORLD, QUESTS, LANDMARKS } from "./world.js";
import { POSTS } from "./travel-motion.js";

export const CHECKPOINT_KEY = "tideglass-reach:waybill:v1";

function withinRange(value, low, high) {
  return Number.isFinite(value) && value >= low && value <= high;
}

function wholeWithin(value, low, high) {
  return Number.isInteger(value) && withinRange(value, low, high);
}

function placedInWorld(point) {
  return Boolean(point) && withinRange(point.x, 0, WORLD.w) && withinRange(point.y, 0, WORLD.h);
}

function placedVehicle(entry) {
  return placedInWorld(entry) && Number.isFinite(entry.angle);
}

function idListValid(ids, allowed) {
  if (!Array.isArray(ids)) return false;
  if (ids.length > allowed.length) return false;
  if (new Set(ids).size !== ids.length) return false;
  return ids.every((id) => allowed.includes(id));
}

const registeredParts = new Map();

// Independent extensions may opt in. Each decoder validates and builds a
// patch before any live mutation happens; apply is a plain assignment.
export function registerCheckpointPart(key, encode, decode, apply, optional = false) {
  const keyLooksRight = /^[a-z][a-z0-9-]{0,40}$/.test(key);
  if (!keyLooksRight || registeredParts.has(key)) {
    throw Error("Duplicate/invalid checkpoint key");
  }
  registeredParts.set(key, { encode, decode, apply, optional: optional === true });
}

function ridingMode(player) {
  if (player.inVehicle) return "cart";
  if (player.inBoat) return "boat";
  return "foot";
}

export function snapshot(state) {
  const hero = state.player;
  const encodedParts = {};
  for (const [key, part] of registeredParts) {
    encodedParts[key] = part.encode(state);
  }
  return {
    version: 1,
    p: {
      x: hero.x,
      y: hero.y,
      hp: hero.hp,
      stamina: hero.stamina,
      coins: hero.coins,
      facing: hero.facing,
      riding: ridingMode(hero),
    },
    cart: { x: state.cart.x, y: state.cart.y, angle: state.cart.angle },
    boat: { x: state.boat.x, y: state.boat.y, angle: state.boat.angle },
    quest: state.questIndex,
    taken: state.shards.filter((shard) => shard.taken).map((shard) => shard.id),
    enemies: state.enemies.map((foe) => ({ kind: foe.kind, x: foe.x, y: foe.y, hp: foe.hp })),
    discovered: [...state.discovered],
    masts: [...state.travel.seen],
    trips: state.travel.trips,
    day: state.dayPhase,
    parts: encodedParts,
  };
}

function coreFieldsValid(state, data) {
  if (!data || data.version !== 1) return false;
  const person = data.p;
  if (!placedInWorld(person)) return false;
  if (!withinRange(person.hp, 0, state.player.maxHp)) return false;
  if (!withinRange(person.stamina, 0, 100)) return false;
  if (!wholeWithin(person.coins, 0, 1e9)) return false;
  if (![1, -1].includes(person.facing)) return false;
  if (!["cart", "boat", "foot"].includes(person.riding)) return false;
  if (!placedVehicle(data.cart) || !placedVehicle(data.boat)) return false;
  if (!wholeWithin(data.quest, 0, QUESTS.length)) return false;
  if (!withinRange(data.day, 0, 1)) return false;
  if (!idListValid(data.taken, state.shards.map((shard) => shard.id))) return false;
  if (!idListValid(data.discovered, LANDMARKS.map((mark) => mark.id))) return false;
  if (!idListValid(data.masts, POSTS.map((post) => post.id))) return false;
  if (!wholeWithin(data.trips, 0, 1e9)) return false;
  if (!Array.isArray(data.enemies)) return false;
  if (data.enemies.length !== state.enemies.length) return false;
  const foesMatch = data.enemies.every((saved, index) => {
    const live = state.enemies[index];
    return placedInWorld(saved) && saved.kind === live.kind && withinRange(saved.hp, -999, live.maxHp);
  });
  if (!foesMatch) return false;
  if (!data.parts || typeof data.parts !== "object" || Array.isArray(data.parts)) return false;
  return true;
}

function decodeParts(state, data) {
  const patches = [];
  for (const [key, part] of registeredParts) {
    if (!(key in data.parts) && !part.optional) {
      throw Error("Checkpoint from a different set of expansions");
    }
    const patch = part.decode(state, data.parts[key]);
    if (patch == null) throw Error("Invalid expansion: " + key);
    patches.push([part, patch]);
  }
  const unknownPart = Object.keys(data.parts).some((key) => !registeredParts.has(key));
  if (unknownPart) throw Error("Missing expansion");
  return patches;
}

export function restore(state, data) {
  if (!coreFieldsValid(state, data)) throw Error("Invalid checkpoint");
  const patches = decodeParts(state, data);
  const person = data.p;

  // Only whitelisted fields reach live game objects, never raw JSON, even
  // if somebody hand-edited the browser storage.
  Object.assign(state.player, {
    x: person.x,
    y: person.y,
    hp: person.hp,
    stamina: person.stamina,
    coins: person.coins,
    facing: person.facing,
    inVehicle: person.riding === "cart",
    inBoat: person.riding === "boat",
    vx: 0,
    vy: 0,
  });
  for (const vessel of ["cart", "boat"]) {
    Object.assign(state[vessel], {
      x: data[vessel].x,
      y: data[vessel].y,
      angle: data[vessel].angle,
      speed: 0,
    });
  }
  state.enemies.forEach((foe, index) => {
    Object.assign(foe, { x: data.enemies[index].x, y: data.enemies[index].y, hp: data.enemies[index].hp });
  });
  const takenIds = new Set(data.taken);
  for (const shard of state.shards) shard.taken = takenIds.has(shard.id);
  state.collected = takenIds.size;
  state.discovered = new Set(data.discovered);
  state.questIndex = data.quest;
  state.dayPhase = data.day;
  state.won = data.quest === QUESTS.length;
  state.lit = state.won;
  state.travel.seen = new Set(data.masts);
  state.travel.trips = data.trips;
  state.travel.flight = null;
  state.showMap = false;
  state.showQuests = false;
  state.dialogue = null;
  for (const [part, patch] of patches) part.apply(state, patch);
}

export function checkpoint(state, load, storageProvider = () => window.localStorage) {
  try {
    const store = storageProvider();
    if (load) {
      const raw = store.getItem(CHECKPOINT_KEY);
      if (!raw) return { ok: false, text: "No saved waybill in this browser." };
      if (raw.length > 1000000) throw Error("Invalid checkpoint");
      restore(state, JSON.parse(raw));
      return { ok: true, text: "Journey restored." };
    }
    store.setItem(CHECKPOINT_KEY, JSON.stringify(snapshot(state)));
    return { ok: true, text: "Journey saved on this device." };
  } catch {
    const text = load
      ? "Cannot load: storage unavailable or save incompatible."
      : "Storage unavailable; you can still play.";
    return { ok: false, text };
  }
}
