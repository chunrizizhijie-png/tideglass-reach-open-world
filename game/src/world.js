// Tideglass Reach — world data: one hand-placed coastal vale, no assets, no network.
// Original vale coordinates stay unchanged; Eastreach begins at x=3600.
import { EAST_BIOMES, EAST_SITES, EAST_HOUSES, EAST_NPCS, eastWater } from "./eastreach.js";

export const WORLD = { w: 5000, h: 2600, name: "Tideglass Reach" };

export const BIOMES = [
  { id: "snow",    name: "Frostcap Heights", x: 0,    y: 0,    w: 3600, h: 520,  ground: "#dfe9f2", accent: "#b9cfe0" },
  { id: "pine",    name: "Whisperpine Wood", x: 0,    y: 430,  w: 1500, h: 1150, ground: "#3f7a4e", accent: "#2f613d" },
  { id: "meadow",  name: "Sunmeadow",        x: 1350, y: 430,  w: 1450, h: 1150, ground: "#79b657", accent: "#5f9c44" },
  { id: "dunes",   name: "Amber Dunes",      x: 2650, y: 430,  w: 950,  h: 1000, ground: "#e3c07c", accent: "#cda55c" },
  { id: "marsh",   name: "Bramblefen Marsh", x: 0,    y: 1500, w: 1200, h: 620,  ground: "#5d8a5a", accent: "#476e48" },
  { id: "shore",   name: "Saltshore",        x: 0,    y: 2050, w: 3600, h: 550,  ground: "#ecd9a8", accent: "#dcc488" },
  ...EAST_BIOMES,
];

export const LAKES = [
  { name: "Mirror Lake", x: 2050, y: 980, rx: 430, ry: 260 },
  { name: "Fen Pool",    x: 520,  y: 1780, rx: 330, ry: 190 },
  { name: "Dune Oasis",  x: 3120, y: 1180, rx: 210, ry: 140 },
];

export const SEA = { y: 2280 };

// The Lantern Road: the route every screenshot and quest points along.
export const ROAD = [
  [420, 2180], [760, 1980], [980, 1720], [1150, 1420], [1420, 1280],
  [1750, 1330], [1980, 1560], [2250, 1780], [2580, 1900], [2920, 1980],
  [3220, 2140],
];
export const ROAD_NORTH = [
  [1420, 1280], [1500, 980], [1620, 700], [1800, 470], [2050, 330],
];
export const ROAD_WEST = [
  [1150, 1420], [880, 1180], [640, 920], [520, 640],
];

export const LANDMARKS = [
  { id: "harbor",    name: "Saltshore Harbor",  x: 420,  y: 2120, icon: "⚓", kind: "harbor",
    blurb: "Fishing boats, gulls and the ferry bell. Your journey starts here." },
  { id: "village",   name: "Lanternwick Village", x: 1420, y: 1240, icon: "🏠", kind: "village",
    blurb: "Twelve crooked houses around a well, lit by tideglass lanterns." },
  { id: "lighthouse", name: "Tideglass Lighthouse", x: 3300, y: 2050, icon: "🗼", kind: "lighthouse",
    blurb: "Its beam is cut from a single shard of sea-glass. It has gone dark." },
  { id: "windmill",  name: "Miller's Windmill", x: 2380, y: 760,  icon: "✿", kind: "windmill",
    blurb: "Sails turn even on windless days. Nobody asks why." },
  { id: "ruins",     name: "Sunken Court Ruins", x: 520,  y: 600,  icon: "🏛", kind: "ruins",
    blurb: "A drowned throne room in the pines. The Warden still keeps court." },
  { id: "shrine",    name: "Frostcap Shrine",   x: 2050, y: 300,  icon: "❄", kind: "shrine",
    blurb: "Bells frozen mid-ring above the snowline." },
  { id: "cave",      name: "Crystal Hollow",    x: 3050, y: 760,  icon: "◆", kind: "cave",
    blurb: "Tideglass grows here like frost on a window." },
  { id: "bridge",    name: "Mirror Bridge",     x: 2050, y: 1290, icon: "🌉", kind: "bridge",
    blurb: "Planks over Mirror Lake, humming faintly in the wind." },
  { id: "market",    name: "Dune Market",       x: 2920, y: 1620, icon: "⛺", kind: "market",
    blurb: "Spice tents and a cartwright who owes everyone money." },
  { id: "tower",     name: "Watchtower of Bells", x: 900, y: 1620, icon: "🔔", kind: "tower",
    blurb: "Ring it and every bird in the marsh answers." },
  ...EAST_SITES,
];

export const HOUSES = [
  [1300, 1150, "#b8543f"], [1520, 1120, "#c97b4a"], [1330, 1350, "#7a9e7e"],
  [1550, 1360, "#4a7a9e"], [1420, 1040, "#b8543f"], [1220, 1260, "#c9a44a"],
  [1640, 1240, "#8e5a9e"], [380, 2040, "#4a7a9e"], [520, 2060, "#b8543f"],
  [300, 2200, "#7a9e7e"], [2860, 1560, "#c97b4a"], [3000, 1680, "#c9a44a"],
  ...EAST_HOUSES,
];

export const NPCS = [
  { name: "Mara the Ferryman", x: 470, y: 2080, color: "#2e6f8e", home: [470, 2080],
    lines: ["The lighthouse went dark three nights ago.", "Take the road north, courier. Mind the marsh bells."] },
  { name: "Old Tobin", x: 1430, y: 1210, color: "#8e5a2e", home: [1430, 1210],
    lines: ["Tideglass shards fell all over the vale.", "Gather them, and the beam can be cut anew."] },
  { name: "Pip the Cartwright", x: 2920, y: 1590, color: "#a03e5c", home: [2920, 1590],
    lines: ["My cart! Fastest wheels in the dunes.", "Press E beside it and drive. Mind the oasis."] },
  { name: "Sister Wren", x: 2040, y: 360, color: "#5c7aa0", home: [2040, 360],
    lines: ["The shrine bells froze mid-ring.", "Warm hands, warm heart, courier."] },
  { name: "Captain Lio", x: 3220, y: 2100, color: "#33415c", home: [3220, 2100],
    lines: ["No beam, no ships. No ships, no salt.", "Bring me a whole shard, not splinters."] },
  ...EAST_NPCS,
];

export const QUESTS = [
  { id: "q1", title: "The Dark Lighthouse", giver: "Mara the Ferryman",
    text: "Reach Lanternwick Village along the Lantern Road.", target: "village", reward: 10 },
  { id: "q2", title: "Shards of the Vale", giver: "Old Tobin",
    text: "Collect 5 tideglass shards scattered across the vale.", collect: 5, reward: 20 },
  { id: "q3", title: "Bells in the Marsh", giver: "Old Tobin",
    text: "Ring the Watchtower of Bells west of the village.", target: "tower", reward: 15 },
  { id: "q4", title: "The Sunken Court", giver: "Sister Wren",
    text: "Face the Stone Warden in the Sunken Court Ruins.", target: "ruins", reward: 30 },
  { id: "q5", title: "Wheels of the Dunes", giver: "Pip the Cartwright",
    text: "Drive the sail-cart to the Dune Market.", target: "market", reward: 20 },
  { id: "q6", title: "Crystal Hollow", giver: "Pip the Cartwright",
    text: "Take a whole shard from Crystal Hollow in the dunes.", target: "cave", reward: 25 },
  { id: "q7", title: "Frostcap Bells", giver: "Sister Wren",
    text: "Climb to the Frostcap Shrine above the snowline.", target: "shrine", reward: 25 },
  { id: "q8", title: "Relight the Reach", giver: "Captain Lio",
    text: "Carry the whole shard to the Tideglass Lighthouse.", target: "lighthouse", reward: 50 },
];

export function seededRandom(seed) {
  let s = 2166136261;
  for (const ch of String(seed)) { s ^= ch.charCodeAt(0); s = Math.imul(s, 16777619); }
  return function next() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function scatter(seed, count, avoidWater) {
  const rnd = seededRandom(seed);
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard++ < count * 40) {
    // Retain the exact locations of all original seed-driven sets.
    const x = 60 + rnd() * (3600 - 120);
    const y = 60 + rnd() * (WORLD.h - 120);
    if (avoidWater && inWater(x, y)) continue;
    pts.push([x, y, rnd()]);
  }
  return pts;
}

export function inWater(x, y) {
  if (y > SEA.y + 40 || (x >= 3600 && eastWater(x,y))) return true;
  return LAKES.some((l) => ((x - l.x) / l.rx) ** 2 + ((y - l.y) / l.ry) ** 2 < 1);
}

export function biomeAt(x, y) {
  let best = BIOMES[2];
  for (const b of BIOMES) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) best = b;
  }
  return best;
}

function eastScatter(seed, count) {
  const r=seededRandom("eastreach-"+seed), out=[];
  for(let i=0;i<count*6 && out.length<count;i++){
    const x=3620+r()*1320, y=45+r()*2190, n=r();
    if(inWater(x,y) || EAST_SITES.some(s=>Math.hypot(s.x-x,s.y-y)<130) ||
      EAST_HOUSES.some(([hx,hy])=>Math.abs(hx-x)<58 && Math.abs(hy-y)<54)) continue;
    out.push([x,y,n]);
  }
  return out;
}

export const SHARDS = scatter("tideglass-shards", 24, true).map(([x, y], i) => ({ id: i, x, y, taken: false }));
export const TREES = scatter("whisperpine", 420, true).concat(eastScatter('whisperpine', 42));
export const ROCKS = scatter("reach-rocks", 140, true).concat(eastScatter('reach-rocks', 28));
export const FLOWERS = scatter("sunmeadow-flowers", 520, true).concat(eastScatter('sunmeadow-flowers', 78));
export const GRASS = scatter("reach-grass", 900, true).concat(eastScatter('reach-grass', 135));
