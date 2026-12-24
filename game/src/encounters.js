import { inWater, seededRandom } from "./world.js";

// Chance encounters: small optional incidents that appear near the player
// while exploring, independent of the main lighthouse quest chain.
//
// Three kinds exist. Salvage scatters three tide crates to open with G.
// Escort asks the player to walk beside a stalled courier cart. Survey
// asks the player to stand inside a glowing ring and read the afterglow.
// Each incident is time-boxed; finishing pays coins, letting it lapse just
// puts the system on cooldown before the next one can appear.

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

const ESCORT_MS = 8000;
const SURVEY_MS = 2800;
const NOTICE_MS = 4300;
const FIRST_COOLDOWN_MS = 2600;
const SPAWN_RADIUS = 320;
const INTERACT_RADIUS = 64;
const ESCORT_RADIUS = 118;
const SURVEY_RADIUS = 32;
const CRATE_OFFSETS = [[-67, 37], [0, 0], [82, 28]];

function clamp(value, low, high) {
  return Math.max(low, Math.min(value, high));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function newEncounters(seed = 0xc0a57) {
  return {
    seed: seed >>> 0,
    serial: 0,
    completed: 0,
    cooldown: FIRST_COOLDOWN_MS,
    lastSite: null,
    active: null,
    notice: "",
    noticeMs: 0,
  };
}

function announce(log, message) {
  log.notice = message;
  log.noticeMs = NOTICE_MS;
}

// Encounters freeze while another system owns the player: travelling,
// reading the map or quest log, sailing, driving, or fighting.
function isBlocked(state) {
  return Boolean(
    state.travel?.open
    || state.travel?.flight
    || state.showMap
    || state.showQuests
    || state.player.inBoat
    || state.player.inVehicle
    || state.combat?.danger,
  );
}

export function encounterSite(active) {
  if (!active) return null;
  return ENCOUNTER_SITES.find((site) => site.id === active.site) ?? null;
}

function startIncident(site, serial) {
  return {
    site: site.id,
    id: serial,
    left: INCIDENTS[site.kind].span,
    progress: 0,
    mask: 0,
    started: false,
  };
}

function cooldownAfter(log, succeeded) {
  const random = seededRandom(`${log.seed}/wait/${log.serial}`);
  const base = succeeded ? 52000 : 32000;
  return base + Math.floor(random() * 24000);
}

function finishIncident(state, succeeded) {
  const log = state.encounters;
  const site = encounterSite(log.active);
  if (!log.active || !site) return;
  log.active = null;
  log.lastSite = site.id;
  log.cooldown = cooldownAfter(log, succeeded);
  if (succeeded) {
    const { title, reward } = INCIDENTS[site.kind];
    log.completed += 1;
    state.player.coins += reward;
    announce(log, `${title} complete  +${reward} coins`);
  } else {
    announce(log, "The opportunity has passed. The Reach keeps moving.");
  }
}

// World positions the player interacts with for the active incident.
// Salvage exposes all three crates (opened ones flagged), escort exposes
// the cart's current position along its route, survey the stone itself.
export function eventTargets(active) {
  const site = encounterSite(active);
  if (!site) return [];

  if (site.kind === "salvage") {
    return CRATE_OFFSETS.map(([dx, dy], index) => ({
      x: site.x + dx,
      y: site.y + dy,
      id: index,
      open: !(active.mask & (1 << index)),
    }));
  }

  if (site.kind === "escort") {
    const travelled = clamp(active.progress / ESCORT_MS, 0, 1);
    return [{
      x: site.x + travelled * site.dx,
      y: site.y + travelled * site.dy,
      id: 0,
      open: true,
    }];
  }

  return [{ x: site.x, y: site.y, id: 0, open: true }];
}

function maybeSpawn(state) {
  const log = state.encounters;
  const player = state.player;
  const nearby = ENCOUNTER_SITES.filter(
    (site) => distance(site, player) < SPAWN_RADIUS && !inWater(site.x, site.y),
  );
  if (nearby.length === 0) return;

  // Avoid repeating the previous site when another option is in range.
  const options = nearby.length > 1
    ? nearby.filter((site) => site.id !== log.lastSite)
    : nearby;
  const random = seededRandom(`${log.seed}/incident/${log.serial + 1}`);
  log.serial += 1;
  const site = options[Math.floor(random() * options.length)];
  log.active = startIncident(site, log.serial);
  announce(
    log,
    `Chance encounter: ${INCIDENTS[site.kind].title}. Follow the green marker.`,
  );
}

function tickActive(state, dt) {
  const log = state.encounters;
  const active = log.active;
  const site = encounterSite(active);
  const player = state.player;

  active.left = Math.max(0, active.left - dt);
  if (active.left === 0) {
    finishIncident(state, false);
    return;
  }

  const target = eventTargets(active)[0];

  if (site.kind === "escort" && active.started) {
    if (distance(player, target) <= ESCORT_RADIUS) {
      active.progress = Math.min(ESCORT_MS, active.progress + dt);
      if (active.progress >= ESCORT_MS) finishIncident(state, true);
    }
    return;
  }

  if (site.kind === "survey" && active.started) {
    if (distance(player, target) > SURVEY_RADIUS) {
      active.started = false;
      active.progress = 0;
      announce(log, "Alignment slipped. Return to the glowing stone and press G.");
    } else {
      active.progress = Math.min(SURVEY_MS, active.progress + dt);
      if (active.progress >= SURVEY_MS) finishIncident(state, true);
    }
  }
}

export function tickEncounters(state, dt, paused = false) {
  if (paused || isBlocked(state)) return;
  if (!Number.isFinite(dt) || dt <= 0) return;

  const log = state.encounters;
  log.noticeMs = Math.max(0, log.noticeMs - dt);

  if (!log.active) {
    log.cooldown = Math.max(0, log.cooldown - dt);
    if (log.cooldown === 0) maybeSpawn(state);
    return;
  }
  tickActive(state, dt);
}

// G is the single interaction key. It opens one crate at a time, starts an
// escort, or begins a survey reading, depending on the incident kind.
export function encounterKey(state, key) {
  if (key !== "g" || isBlocked(state)) return false;
  const log = state.encounters;
  const active = log.active;
  if (!active) return false;
  const site = encounterSite(active);
  if (!site) return false;

  const player = state.player;
  const reachable = eventTargets(active)
    .filter((target) => target.open && distance(target, player) <= INTERACT_RADIUS)
    .sort((a, b) => distance(a, player) - distance(b, player));

  if (reachable.length === 0) {
    announce(log, "Approach the green encounter marker before using G.");
    return true;
  }

  if (site.kind === "salvage") {
    active.mask |= (1 << reachable[0].id);
    if (active.mask === 7) {
      finishIncident(state, true);
    } else {
      const remaining = 3 - bitCount(active.mask);
      announce(log, `Crate safe. Save the remaining ${remaining} before the tide turns.`);
    }
  } else if (site.kind === "escort") {
    if (active.started) {
      announce(log, "Keep the cart company until its destination.");
    } else {
      active.started = true;
      announce(log, "Escort underway. Stay within the green ring.");
    }
  } else if (distance(player, reachable[0]) <= SURVEY_RADIUS) {
    if (!active.started) {
      active.started = true;
      active.progress = 0;
      announce(log, "Read the afterglow: stay inside the small ring.");
    }
  } else {
    announce(log, "Step into the small survey ring and press G.");
  }
  return true;
}

export function bitCount(mask) {
  return Number(Boolean(mask & 1))
    + Number(Boolean(mask & 2))
    + Number(Boolean(mask & 4));
}

export function incidentProgress(active) {
  const site = encounterSite(active);
  if (!site) return 0;
  if (site.kind === "salvage") return bitCount(active.mask) / 3;
  if (site.kind === "escort") return active.progress / ESCORT_MS;
  return active.progress / SURVEY_MS;
}

// Checkpoint encoding. The whole incident state travels with the coins in
// the same local save, so a partly collected or already paid event can
// never be replayed after reloading.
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

function numberBetween(value, low, high) {
  return Number.isFinite(value) && value >= low && value <= high;
}

function wholeBetween(value, low, high) {
  return Number.isSafeInteger(value) && numberBetween(value, low, high);
}

function parseActive(active, serial, completed, cooldown) {
  const site = encounterSite(active);
  if (!active || !site) return null;
  const limit = site.kind === "escort" ? ESCORT_MS : SURVEY_MS;
  const shapeOk = active.id === serial
    && serial >= 1
    && completed < serial
    && numberBetween(active.left, 0, INCIDENTS[site.kind].span)
    && active.left !== 0
    && typeof active.started === "boolean"
    && wholeBetween(active.mask, 0, 6)
    && numberBetween(active.progress, 0, limit)
    && cooldown === 0;
  if (!shapeOk) return null;

  if (site.kind === "salvage") {
    if (active.started || active.progress !== 0) return null;
  } else {
    const inconsistent = active.mask !== 0
      || (!active.started && active.progress !== 0)
      || active.progress >= limit;
    if (inconsistent) return null;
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
  const headerOk = wholeBetween(seed, 0, 0xffffffff)
    && wholeBetween(serial, 0, 1e9)
    && wholeBetween(completed, 0, serial)
    && numberBetween(cooldown, 0, 76000)
    && (lastSite === null || ENCOUNTER_SITES.some((site) => site.id === lastSite));
  if (!headerOk) return null;

  let parsed = null;
  if (active !== null) {
    parsed = parseActive(active, serial, completed, cooldown);
    if (!parsed) return null;
  }

  return {
    ...newEncounters(seed),
    serial,
    completed,
    cooldown,
    lastSite,
    active: parsed,
  };
}

export function applyEncounters(state, patch) {
  state.encounters = patch;
}
