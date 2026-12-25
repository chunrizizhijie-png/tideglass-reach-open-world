// A consistent navigation vocabulary for the field route, chart and HUD.
// Route computation is display-only: never writes the quest engine/save state.
import { ROAD, ROAD_NORTH, ROAD_WEST, QUESTS, inWater } from "./world.js";
import { EAST_ROADS } from "./eastreach.js";

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const point = (x, y) => ({ x, y });
const paths = [ROAD, ROAD_NORTH, ROAD_WEST, ...EAST_ROADS];
const nodes = [], edges = [], byPosition = new Map();

function roadNode([x, y]) {
  const key = x + "," + y;
  if (byPosition.has(key)) return byPosition.get(key);
  const i = nodes.length;
  nodes.push(point(x, y));
  edges.push([]);
  byPosition.set(key, i);
  return i;
}

const segments = [];
for (const road of paths) {
  for (let i = 1; i < road.length; i++) {
    const u = roadNode(road[i - 1]);
    const v = roadNode(road[i]);
    const length = distance(nodes[u], nodes[v]);
    edges[u].push([v, length]);
    edges[v].push([u, length]);
    segments.push({ u, v, length });
  }
}

function nearestSegment(p) {
  let best = null;
  for (const segment of segments) {
    const { u, v, length } = segment;
    const a = nodes[u], b = nodes[v];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
    const projection = point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    const gap = distance(p, projection);
    if (!best || gap < best.gap) best = { ...segment, t, projection, gap };
  }
  return best;
}

function roadPath(start, finish) {
  const first = nearestSegment(start);
  const last = nearestSegment(finish);
  if (first.gap > 380 || last.gap > 380) return null;
  if (first.u === last.u && first.v === last.v) {
    return [start, first.projection, last.projection, finish];
  }

  const cost = nodes.map(() => Infinity);
  const previous = nodes.map(() => -1);
  const visited = new Set();
  cost[first.u] = first.t * first.length;
  cost[first.v] = (1 - first.t) * first.length;
  for (let remaining = nodes.length; remaining > 0; remaining--) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) {
      if (!visited.has(i) && (u < 0 || cost[i] < cost[u])) u = i;
    }
    if (u < 0 || !Number.isFinite(cost[u])) break;
    visited.add(u);
    for (const [v, weight] of edges[u]) {
      const next = cost[u] + weight;
      if (next < cost[v]) {
        cost[v] = next;
        previous[v] = u;
      }
    }
  }
  const endU = cost[last.u] + last.t * last.length;
  const endV = cost[last.v] + (1 - last.t) * last.length;
  let u = endU <= endV ? last.u : last.v;
  if (!Number.isFinite(cost[u])) return null;
  const joined = [];
  while (u !== -1) {
    joined.unshift(nodes[u]);
    u = previous[u];
  }
  return [start, first.projection, ...joined, last.projection, finish];
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

function drySegment(a, b) {
  const count = Math.max(1, Math.ceil(distance(a, b) / 18));
  for (let i = 0; i <= count; i++) {
    if (inWater(a.x + (b.x - a.x) * i / count, a.y + (b.y - a.y) * i / count)) return false;
  }
  return true;
}

function trimConnectors(points) {
  // If a dry straight approach reaches a nearby road junction sooner than
  // the projected perpendicular join, do not make the player backtrack.
  const start = points[0], finish = points.at(-1);
  let begin = 1, end = points.length - 2;
  for (let i = 2; i <= end; i++) {
    const shortcut = distance(start, points[i]);
    if (shortcut <= 380 && shortcut + 8 < pathLength(points.slice(0, i + 1)) && drySegment(start, points[i])) begin = i;
  }
  for (let i = end - 1; i >= begin; i--) {
    const shortcut = distance(points[i], finish);
    if (shortcut <= 215 && shortcut + 4 < pathLength(points.slice(i)) && drySegment(points[i], finish)) end = i;
  }
  return [start, ...points.slice(begin, end + 1), finish];
}

export function guidancePath(player, objective) {
  if (!objective) return [];
  const start = point(player.x, player.y);
  const finish = point(objective.x, objective.y);
  const direct = distance(start, finish);
  if (direct < 220 || player.inBoat || typeof objective.id === "number") return [start, finish];
  const candidate = roadPath(start, finish);
  const road = candidate ? trimConnectors(candidate) : null;
  // Roads are useful for cross-world travel, not mandatory waypoints.
  // Direct bearings are retained for remote/off-road goals and short detours.
  if (!road || pathLength(road) > direct * 1.5) return [start, finish];
  return road.filter((p, i) => i === 0 || i === road.length - 1 || distance(p, road[i - 1]) >= 3);
}

const directions = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
export function routeReading(player, objective) {
  if (!objective) return null;
  const points = guidancePath(player, objective);
  const next = points.find((p, i) => i > 0 && distance(points[0], p) > 28) || points.at(-1);
  const angle = Math.atan2(next.y - player.y, next.x - player.x);
  const octant = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
  return {
    angle, direction: directions[octant],
    metres: Math.round(pathLength(points) / 10),
    arrived: distance(player, objective) < 35,
  };
}

export function objectiveCopy(state, viewState, relay) {
  const opening = viewState.openingGuide || viewState.onboardingHint;
  const quest = QUESTS[state.questIndex];
  const target = viewState.objective;
  if (relay) {
    const action = {
      gaugewheel: "Read the tide gauge",
      glassward: "Collect the amber lens",
      semaphore: "Raise the fog signal",
    }[relay.target.id];
    return {
      chapter: "SIDE QUEST · FOG-SIGNAL RELAY " + relay.progress + "/3",
      action: action || "Work the fog-signal relay",
      detail: relay.target.name,
      hint: "Press E when close",
      progress: relay.progress / 3,
    };
  }
  if (!quest) return null;
  const chapter = "STORY " + String(state.questIndex + 1).padStart(2, "0") + "/" + String(QUESTS.length).padStart(2, "0") + "  ·  " + quest.title.toUpperCase();
  if (opening) {
    return {
      chapter, action: opening.title || "First delivery",
      detail: opening.text || opening.body || "Follow the gold path",
      hint: opening.controls || "WASD / arrows to walk",
      progress: 0,
    };
  }
  let action = "", detail = target?.name || "", hint = "";
  switch (quest.id) {
    case "q1":
      action = "Reach Lanternwick Village"; detail = "Relight the lost lighthouse"; hint = "Follow the Lantern Road"; break;
    case "q2":
      action = "Gather tideglass " + Math.min(state.collected, quest.collect) + "/" + quest.collect;
      detail = "Nearest uncollected shard"; hint = "Walk over a shard to collect it"; break;
    case "q3":
      action = "Reach the bell tower"; detail = "Watchtower of Bells"; hint = "Head west from the village"; break;
    case "q4":
      action = "Defeat the Stone Warden"; detail = "Sunken Court Ruins"; hint = "Space strike · Z dodge · X pulse"; break;
    case "q5":
      action = state.player.inVehicle ? "Drive to Dune Market" : "Board Pip's sail-cart";
      detail = state.player.inVehicle ? "Dune Market" : "Locate the cart";
      hint = state.player.inVehicle ? "WASD to steer" : "Press E beside the sail-cart"; break;
    case "q6":
      action = "Find the whole shard"; detail = "Crystal Hollow"; hint = "Travel to the hollow in the dunes"; break;
    case "q7":
      action = "Reach Frostcap Shrine"; detail = "Above the snowline"; hint = "Climb the northern ridge"; break;
    case "q8":
      action = "Relight the lighthouse"; detail = "Tideglass Lighthouse"; hint = "Deliver the whole shard"; break;
    default:
      action = quest.title; hint = quest.text;
  }
  return { chapter, action, detail, hint, progress: state.questIndex / QUESTS.length };
}

export function guidanceLayout(view) {
  const margin = view.w < 740 ? 10 : 16;
  const compact = view.w < 760;
  const cardWidth = Math.min(compact ? 263 : 330, Math.floor((view.w - margin * 3) * 0.60));
  const mapWidth = Math.max(56, Math.min(compact ? 190 : 278, view.w - cardWidth - margin * 3));
  return {
    margin, cardWidth,
    map: { x: view.w - margin - mapWidth, y: margin, w: mapWidth, h: Math.round(mapWidth * 0.58) },
  };
}
