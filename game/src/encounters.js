import { inWater, seededRandom } from "./world.js";

// Chance encounters: brief optional incidents that surface near the player
// between beats of the lighthouse quest chain.
//
// Salvage scatters three tide crates opened with G. Escort asks the player
// to keep pace with a stalled courier cart. Survey asks for a quiet stand
// inside a glowing ring. Every incident runs on a clock; finishing pays
// coins, while letting one lapse only starts a cooldown.

export const ENCOUNTER_SITES = [
  { id: "harbor-flotsam", kind: "salvage", x: 445, y: 2162, place: "Saltshore strand" },
  { id: "dune-flotsam", kind: "salvage", x: 2500, y: 2205, place: "Dune strand" },
  { id: "pine-caravan", kind: "escort", x: 1090, y: 1485, dx: 190, dy: -120, place: "Lantern Road" },
  { id: "meadow-caravan", kind: "escort", x: 1550, y: 1310, dx: 210, dy: 50, place: "Sunmeadow Road" },
  { id: "meadow-fall", kind: "survey", x: 1820, y: 615, place: "North Sunmeadow" },
  { id: "chalk-fall", kind: "survey", x: 3980, y: 555, place: "Chalk Terraces" },
];

export const INCIDENTS = {
  salvage: {
    title: "The washing tide",
    brief: "Recover three tide crates with G.",
    reward: 12,
    span: 36000,
    color: "#9ce0d8",
  },
  escort: {
    title: "The lantern caravan",
    brief: "Walk with the stalled courier cart.",
    reward: 15,
    span: 43000,
    color: "#ffd28a",
  },
  survey: {
    title: "A fallen star",
    brief: "Read the green afterglow with G.",
    reward: 14,
    span: 33000,
    color: "#c3d7a4",
  },
};

const ESCORT_TOTAL = 8000;
const SURVEY_TOTAL = 2800;
const NOTICE_SPAN = 4300;
const OPENING_WAIT = 2600;
const SPAWN_RANGE = 320;
const REACH = 64;
const ESCORT_RANGE = 118;
const SURVEY_RANGE = 32;
const CRATES = [[-67, 37], [0, 0], [82, 28]];

const capped = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function newEncounters(seed = 0xc0a57) {
  return {
    seed: seed >>> 0,
    serial: 0,
    completed: 0,
    cooldown: OPENING_WAIT,
    lastSite: null,
    active: null,
    notice: "",
    noticeMs: 0,
  };
}

function post(log, text) {
  log.notice = text;
  log.noticeMs = NOTICE_SPAN;
}

// Incidents hold still whenever something else owns the player: travel,
// map or quest overlays, sailing, driving, or a fight in progress.
const frozen = (state) => Boolean(
  state.travel?.open
  || state.travel?.flight
  || state.showMap
  || state.showQuests
  || state.player.inBoat
  || state.player.inVehicle
  || state.combat?.danger,
);

export function encounterSite(active) {
  if (!active) return null;
  return ENCOUNTER_SITES.find((site) => site.id === active.site) ?? null;
}

export function bitCount(mask) {
  let total = 0;
  for (const bit of [1, 2, 4]) if (mask & bit) total += 1;
  return total;
}

function restAfter(log, succeeded) {
  const roll = seededRandom(`${log.seed}/wait/${log.serial}`);
  return (succeeded ? 52000 : 32000) + Math.floor(roll() * 24000);
}

function closeIncident(state, succeeded) {
  const log = state.encounters;
  const site = encounterSite(log.active);
  if (!log.active || !site) return;
  log.active = null;
  log.lastSite = site.id;
  log.cooldown = restAfter(log, succeeded);
  if (!succeeded) {
    post(log, "The opportunity has passed. The Reach keeps moving.");
    return;
  }
  const { title, reward } = INCIDENTS[site.kind];
  log.completed += 1;
  state.player.coins += reward;
  post(log, `${title} complete  +${reward} coins`);
}

// Interaction points for the live incident. Salvage lists every crate with
// opened ones flagged shut, escort tracks the cart along its route, and
// survey points at the fallen stone itself.
export function eventTargets(active) {
  const site = encounterSite(active);
  if (!site) return [];

  switch (site.kind) {
    case "salvage":
      return CRATES.map(([dx, dy], index) => ({
        x: site.x + dx,
        y: site.y + dy,
        id: index,
        open: !(active.mask & (1 << index)),
      }));
    case "escort": {
      const fraction = capped(active.progress / ESCORT_TOTAL, 0, 1);
      return [{
        x: site.x + fraction * site.dx,
        y: site.y + fraction * site.dy,
        id: 0,
        open: true,
      }];
    }
    default:
      return [{ x: site.x, y: site.y, id: 0, open: true }];
  }
}

function trySpawn(state) {
  const log = state.encounters;
  const near = ENCOUNTER_SITES.filter(
    (site) => gap(site, state.player) < SPAWN_RANGE && !inWater(site.x, site.y),
  );
  if (near.length === 0) return;

  // Prefer somewhere new when more than one site is in range.
  const pool = near.length > 1 ? near.filter((site) => site.id !== log.lastSite) : near;
  const roll = seededRandom(`${log.seed}/incident/${log.serial + 1}`);
  log.serial += 1;
  const site = pool[Math.floor(roll() * pool.length)];
  log.active = {
    site: site.id,
    id: log.serial,
    left: INCIDENTS[site.kind].span,
    progress: 0,
    mask: 0,
    started: false,
  };
  post(log, `Chance encounter: ${INCIDENTS[site.kind].title}. Follow the green marker.`);
}

function advanceActive(state, dt) {
  const log = state.encounters;
  const active = log.active;
  const site = encounterSite(active);
  const player = state.player;

  active.left = Math.max(0, active.left - dt);
  if (active.left === 0) {
    closeIncident(state, false);
    return;
  }
  if (!active.started) return;

  const target = eventTargets(active)[0];
  const range = gap(player, target);

  if (site.kind === "escort") {
    if (range > ESCORT_RANGE) return;
    active.progress = Math.min(ESCORT_TOTAL, active.progress + dt);
    if (active.progress >= ESCORT_TOTAL) closeIncident(state, true);
    return;
  }

  if (site.kind !== "survey") return;
  if (range > SURVEY_RANGE) {
    active.started = false;
    active.progress = 0;
    post(log, "Alignment slipped. Return to the glowing stone and press G.");
    return;
  }
  active.progress = Math.min(SURVEY_TOTAL, active.progress + dt);
  if (active.progress >= SURVEY_TOTAL) closeIncident(state, true);
}

export function tickEncounters(state, dt, paused = false) {
  if (paused || frozen(state)) return;
  if (!Number.isFinite(dt) || dt <= 0) return;

  const log = state.encounters;
  log.noticeMs = Math.max(0, log.noticeMs - dt);

  if (log.active) {
    advanceActive(state, dt);
    return;
  }
  log.cooldown = Math.max(0, log.cooldown - dt);
  if (log.cooldown === 0) trySpawn(state);
}

// G does everything here: pry one crate, set the cart rolling, or begin a
// survey reading, depending on which incident is live.
export function encounterKey(state, key) {
  if (key !== "g" || frozen(state)) return false;
  const log = state.encounters;
  const active = log.active;
  if (!active) return false;
  const site = encounterSite(active);
  if (!site) return false;

  const player = state.player;
  const reachable = eventTargets(active)
    .filter((target) => target.open && gap(target, player) <= REACH)
    .sort((a, b) => gap(a, player) - gap(b, player));

  if (reachable.length === 0) {
    post(log, "Approach the green encounter marker before using G.");
    return true;
  }

  if (site.kind === "salvage") {
    active.mask |= 1 << reachable[0].id;
    if (active.mask === 7) {
      closeIncident(state, true);
    } else {
      const remaining = 3 - bitCount(active.mask);
      post(log, `Crate safe. Save the remaining ${remaining} before the tide turns.`);
    }
  } else if (site.kind === "escort") {
    if (active.started) {
      post(log, "Keep the cart company until its destination.");
    } else {
      active.started = true;
      post(log, "Escort underway. Stay within the green ring.");
    }
  } else if (gap(player, reachable[0]) <= SURVEY_RANGE) {
    if (!active.started) {
      active.started = true;
      active.progress = 0;
      post(log, "Read the afterglow: stay inside the small ring.");
    }
  } else {
    post(log, "Step into the small survey ring and press G.");
  }
  return true;
}

export function incidentProgress(active) {
  const site = encounterSite(active);
  if (!site) return 0;
  if (site.kind === "salvage") return bitCount(active.mask) / 3;
  return active.progress / (site.kind === "escort" ? ESCORT_TOTAL : SURVEY_TOTAL);
}

// Checkpoint encoding. Incident state rides in the same local save as the
// coins, so a half-collected or already-paid event can never replay after
// a reload.
export function encodeEncounters(state) {
  const log = state.encounters || newEncounters();
  return {
    seed: log.seed,
    serial: log.serial,
    completed: log.completed,
    cooldown: log.cooldown,
    lastSite: log.lastSite,
    active: log.active ? { ...log.active } : null,
  };
}

const within = (value, lo, hi) => Number.isFinite(value) && value >= lo && value <= hi;
const wholeWithin = (value, lo, hi) => Number.isSafeInteger(value) && within(value, lo, hi);

function reviveActive(active, serial, completed, cooldown) {
  const site = encounterSite(active);
  if (!active || !site) return null;
  const limit = site.kind === "escort" ? ESCORT_TOTAL : SURVEY_TOTAL;

  const plausible = active.id === serial
    && serial >= 1
    && completed < serial
    && within(active.left, 0, INCIDENTS[site.kind].span)
    && active.left !== 0
    && typeof active.started === "boolean"
    && wholeWithin(active.mask, 0, 6)
    && within(active.progress, 0, limit)
    && cooldown === 0;
  if (!plausible) return null;

  if (site.kind === "salvage") {
    if (active.started || active.progress !== 0) return null;
  } else if (
    active.mask !== 0
    || (!active.started && active.progress !== 0)
    || active.progress >= limit
  ) {
    return null;
  }

  return {
    site: site.id,
    id: serial,
    left: active.left,
    progress: active.progress,
    mask: active.mask,
    started: active.started,
  };
}

export function decodeEncounters(_state, data) {
  if (data === undefined) return newEncounters();
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;

  const { seed, serial, completed, cooldown, lastSite, active } = data;
  const headerOk = wholeWithin(seed, 0, 0xffffffff)
    && wholeWithin(serial, 0, 1e9)
    && wholeWithin(completed, 0, serial)
    && within(cooldown, 0, 76000)
    && (lastSite === null || ENCOUNTER_SITES.some((site) => site.id === lastSite));
  if (!headerOk) return null;

  const parsed = active === null ? null : reviveActive(active, serial, completed, cooldown);
  if (active !== null && !parsed) return null;

  return { ...newEncounters(seed), serial, completed, cooldown, lastSite, active: parsed };
}

export function applyEncounters(state, patch) {
  state.encounters = patch;
}
