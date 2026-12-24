// Eastreach: the tidal annex east of the original vale. Every coordinate
// below is in world pixels and is shared by chart, artwork and water checks.

export const EAST_BIOMES = [
  { id: "terraces", name: "Chalk Terraces", x: 3600, y: 0, w: 1400, h: 1050, ground: "#bdcbb1", accent: "#73998a" },
  { id: "kilnland", name: "Ochre Glasslands", x: 3600, y: 1000, w: 1400, h: 670, ground: "#e5bc79", accent: "#bf945e" },
  { id: "estuary", name: "Lowglass Estuary", x: 3600, y: 1620, w: 1400, h: 980, ground: "#c3c995", accent: "#97a97d" },
];

export const EAST_SITES = [
  {
    id: "gaugewheel",
    kind: "gaugewheel",
    name: "Chalkstep Waterworks",
    icon: "⚙",
    x: 3800,
    y: 760,
    blurb: "A survey wheel still turns. Walk up and press E to read the high-water mark.",
  },
  {
    id: "glassward",
    kind: "glassward",
    name: "Cinderkiln Village",
    icon: "◇",
    x: 4540,
    y: 1050,
    blurb: "Lens-cutters trade coloured glass. Stand by the kiln and press E.",
  },
  {
    id: "semaphore",
    kind: "semaphore",
    name: "Kestrel Signal Cape",
    icon: "⚑",
    x: 4640,
    y: 1970,
    blurb: "The old fog signal waits for a tide reading and a lens. Press E at the mast.",
  },
];

// The High Lane loops north while the crossing and low lane keep every site
// reachable from either side, so nobody has to swim to finish the relay.
export const EAST_ROADS = [
  [[2920, 1980], [3230, 1810], [3460, 1690], [3710, 1680], [3800, 1480], [3770, 1080], [3800, 760]],
  [[3800, 760], [3970, 570], [4190, 540], [4380, 730], [4540, 1050]],
  [[4540, 1050], [4740, 1290], [4700, 1550], [4620, 1800], [4640, 1970]],
  [[3710, 1680], [3830, 1800], [4340, 1800], [4620, 1800]],
  [[3220, 2140], [3450, 2150], [3650, 2020], [3830, 1800]],
];

export const EAST_HOUSES = [
  [4440, 953, "#965944"],
  [4560, 925, "#426f74"],
  [4690, 970, "#a9783d"],
  [4700, 1110, "#795666"],
  [4400, 1090, "#a96d4c"],
  [3830, 675, "#397e78"],
  [4520, 2030, "#87734f"],
];

export const EAST_NPCS = [
  {
    name: "Ione the Lens-Cutter",
    x: 4650,
    y: 1140,
    home: [4650, 1140],
    color: "#934b44",
    lines: [
      "Our old coast signal is still cold. Press E at the village kiln for its lens.",
      "Read the Chalkstep tide wheel, then carry both readings down to Kestrel Cape.",
    ],
  },
  {
    name: "Fen the Lockkeeper",
    x: 3720,
    y: 655,
    home: [3720, 655],
    color: "#517b72",
    lines: [
      "Stand at the wheel and press E to register a high-water mark.",
      "Take a lens from Cinderkiln Village. When the coast sends gold, boats can come home.",
    ],
  },
];

// The tidal channel tapers as it runs south. Each entry is a centre point
// plus a half-width; banks interpolate between entries rather than forming
// an invisible rectangle. The raised towpath at y=1800 stays dry.
export const TIDECUT = [
  [4010, 1400, 8],
  [4018, 1465, 22],
  [4070, 1540, 36],
  [4130, 1665, 50],
  [4140, 1800, 56],
  [4070, 1950, 77],
  [4080, 2070, 90],
  [4170, 2180, 106],
  [4240, 2300, 128],
];

export const LOCK_SPAN = { x: 4140, y: 1800, w: 156, h: 38 };

export function cutGeometry(x, y) {
  for (let index = 1; index < TIDECUT.length; index += 1) {
    const [startX, startY, startHalf] = TIDECUT[index - 1];
    const [endX, endY, endHalf] = TIDECUT[index];
    if (y < startY || y > endY) continue;
    const along = (y - startY) / (endY - startY);
    const centreX = startX + (endX - startX) * along;
    const halfWidth = startHalf + (endHalf - startHalf) * along;
    return Math.abs(x - centreX) < halfWidth;
  }
  return false;
}

export function eastWater(x, y) {
  const onTowpath = Math.abs(x - LOCK_SPAN.x) <= LOCK_SPAN.w / 2
    && Math.abs(y - LOCK_SPAN.y) <= LOCK_SPAN.h / 2;
  if (onTowpath) return false;
  return cutGeometry(x, y);
}

const PROMPTS = {
  gaugewheel: ["E  Read the brass gauge", "High-water mark recorded"],
  glassward: ["E  Collect the amber lens", "Amber lens packed"],
  semaphore: ["E  Tend the signal mast", "Coast signal is flying"],
};
const DONE_FLAG = { gaugewheel: "tide", glassward: "lens", semaphore: "lit" };

export function relayPrompt(site, log = {}) {
  const wording = PROMPTS[site];
  if (!wording) return "";
  return log[DONE_FLAG[site]] ? wording[1] : wording[0];
}

function readGauge(log) {
  if (log.tide) {
    return { text: "Gauge reads three notches above low tide. Reading already logged.", coins: 0 };
  }
  log.tide = true;
  const text = log.lens
    ? "High-water mark logged. The amber lens is ready: head to Kestrel Cape."
    : "High-water mark logged. Pick up the signal lens at Cinderkiln Village.";
  return { text, coins: 0 };
}

function collectLens(log) {
  if (log.lens) {
    return { text: "You already carry the amber lens from Ione's kiln.", coins: 0 };
  }
  log.lens = true;
  const text = log.tide
    ? "Amber lens packed. Both readings are ready for Kestrel Signal Cape."
    : "Amber lens packed. Read the gauge at Chalkstep Waterworks.";
  return { text, coins: 0 };
}

function tendSignal(log) {
  if (log.lit) {
    return { text: "The cape flies amber. Through the mist a pilot answers your signal.", coins: 0 };
  }
  if (!log.tide || !log.lens) {
    let text;
    if (!log.lens && !log.tide) {
      text = "Fogbound Cape: visit Chalkstep's gauge and Cinderkiln's kiln, in either order.";
    } else if (!log.tide) {
      text = "The lens is in place. Read the gauge at Chalkstep Waterworks.";
    } else {
      text = "Tide known. Fetch the amber lens at Cinderkiln Village.";
    }
    return { text, coins: 0 };
  }
  log.lit = true;
  return { text: "You hoist amber for high tide. The missing pilot signals back! +35 coins.", coins: 35 };
}

const RELAY_WORK = { gaugewheel: readGauge, glassward: collectLens, semaphore: tendSignal };

export function workRelay(site, log) {
  const handler = RELAY_WORK[site];
  return handler ? handler(log) : null;
}

// The relay is a local, optional objective. It never overwrites the story
// objective that the quest engine uses to advance the eight chapters.
const ROUTE_WORDING = {
  gaugewheel: "Chalkstep Waterworks: read the tide gauge (E).",
  glassward: "Cinderkiln Village: collect the amber lens (E).",
  semaphore: "Kestrel Signal Cape: raise the fog signal (E).",
};

export function eastRelayRoute(state) {
  const hero = state.player;
  const relay = state.eastRelay;
  if (!relay || relay.lit) return null;
  if (hero.x < EAST_BIOMES[0].x || state.travel?.flight) return null;

  const candidates = [];
  if (!relay.tide) candidates.push(EAST_SITES[0]);
  if (!relay.lens) candidates.push(EAST_SITES[1]);
  if (candidates.length === 0) candidates.push(EAST_SITES[2]);

  const distanceTo = (site) => Math.hypot(hero.x - site.x, hero.y - site.y);
  let target = candidates[0];
  for (const site of candidates.slice(1)) {
    if (distanceTo(site) < distanceTo(target)) target = site;
  }
  return {
    target,
    text: ROUTE_WORDING[target.id],
    progress: Number(Boolean(relay.tide)) + Number(Boolean(relay.lens)),
  };
}

// Optional adapters for the checkpoint save service. Decoding returns null
// for contradictory progress instead of granting a duplicate reward.
export function encodeEastRelay(state) {
  const relay = state.eastRelay || {};
  return { tide: Boolean(relay.tide), lens: Boolean(relay.lens), lit: Boolean(relay.lit) };
}

export function decodeEastRelay(_state, raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { tide, lens, lit } = raw;
  const allFlags = [tide, lens, lit].every((value) => typeof value === "boolean");
  if (!allFlags) return null;
  if (lit && !(tide && lens)) return null;
  return { tide, lens, lit };
}

export function applyEastRelay(state, patch) {
  state.eastRelay = { ...patch };
}
