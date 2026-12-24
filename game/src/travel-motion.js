// Vehicle handling and mast-to-mast flights. Speeds are world pixels per
// second; exponential drag plus rate-limited steering keep the handling the
// same on a 30 Hz laptop and a 144 Hz monitor.
import { WORLD, SEA, ROAD, ROAD_NORTH, ROAD_WEST, inWater } from "./world.js";
import { EAST_ROADS } from "./eastreach.js";

const ALL_ROUTES = [ROAD, ROAD_NORTH, ROAD_WEST, ...EAST_ROADS];

function clamp(value, low, high) {
  return Math.max(low, Math.min(value, high));
}

function moveToward(current, target, maxStep) {
  return current + clamp(target - current, -maxStep, maxStep);
}

function nearSegment(px, py, ax, ay, bx, by, radius) {
  const alongX = bx - ax;
  const alongY = by - ay;
  const lengthSquared = alongX * alongX + alongY * alongY || 1;
  const fraction = clamp(((px - ax) * alongX + (py - ay) * alongY) / lengthSquared, 0, 1);
  const closestX = ax + fraction * alongX;
  const closestY = ay + fraction * alongY;
  return (px - closestX) ** 2 + (py - closestY) ** 2 < radius ** 2;
}

export function onLanternRoad(x, y) {
  for (const route of ALL_ROUTES) {
    for (let waypoint = 1; waypoint < route.length; waypoint += 1) {
      const [ax, ay] = route[waypoint - 1];
      const [bx, by] = route[waypoint];
      if (nearSegment(x, y, ax, ay, bx, by, 45)) return true;
    }
  }
  return false;
}

function pressed(keys, primary, alternate) {
  return Number(keys.has(primary) || keys.has(alternate));
}

export function stepVehicle(vehicle, afloat, keys, dt) {
  const seconds = clamp(dt / 1000, 0, 0.05);
  const throttle = pressed(keys, "w", "arrowup") - pressed(keys, "s", "arrowdown");
  const steeringInput = pressed(keys, "d", "arrowright") - pressed(keys, "a", "arrowleft");

  let topSpeed;
  if (afloat) topSpeed = 340;
  else topSpeed = onLanternRoad(vehicle.x, vehicle.y) ? 480 : 270;

  if (throttle) {
    const reversingAgainstMotion = Math.sign(vehicle.speed) !== throttle;
    let acceleration;
    if (reversingAgainstMotion) acceleration = 510;
    else acceleration = afloat ? 120 : 230;
    const targetSpeed = throttle > 0 ? topSpeed : -topSpeed * 0.35;
    vehicle.speed = moveToward(vehicle.speed, targetSpeed, seconds * acceleration);
  } else {
    const dragRate = afloat ? 0.85 : 1.8;
    vehicle.speed *= Math.exp(-seconds * dragRate);
  }
  if (Math.abs(vehicle.speed) < 0.2) vehicle.speed = 0;

  const grip = 0.34 + 0.66 * Math.min(1, Math.abs(vehicle.speed) / 90);
  const turnRate = grip * (afloat ? 1.65 : 2.18);
  const reverseFlip = vehicle.speed < -1 ? -1 : 1;
  vehicle.angle += steeringInput * turnRate * seconds * reverseFlip;

  const nextX = clamp(vehicle.x + Math.cos(vehicle.angle) * vehicle.speed * seconds, 60, WORLD.w - 60);
  const lowestY = afloat ? SEA.y + 42 : 45;
  const highestY = afloat ? WORLD.h - 60 : SEA.y - 8;
  const nextY = clamp(vehicle.y + Math.sin(vehicle.angle) * vehicle.speed * seconds, lowestY, highestY);

  if (!afloat && inWater(nextX, nextY)) {
    vehicle.speed *= 0.2;
    return;
  }
  vehicle.x = nextX;
  vehicle.y = nextY;
}

// A route is earned by walking to its mast. These approach points sit on dry
// ground clear of the landmark buildings; they are not quest flags.
export const POSTS = [
  { id: "quay", name: "Saltshore Quay", at: "Harbor", x: 508, y: 1985 },
  { id: "green", name: "Weavers' Green", at: "Village", x: 1480, y: 1420 },
  { id: "sails", name: "Miller's Rise", at: "Windmill", x: 2450, y: 835 },
  { id: "frost", name: "Whitebell Cairn", at: "Shrine", x: 2120, y: 405 },
  { id: "dune", name: "Saffron Exchange", at: "Dune Market", x: 2720, y: 1730 },
];

function gapBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export function newTravel() {
  return { seen: new Set(), open: false, note: "", flight: null, trips: 0 };
}

export function nearbyPost(player) {
  return POSTS.find((post) => gapBetween(player, post) <= 110) || null;
}

export function discoverPost(state) {
  const hero = state.player;
  const near = nearbyPost(hero);
  if (!near) return null;
  if (hero.inBoat || hero.inVehicle) return null;
  if (state.travel.seen.has(near.id) || state.travel.flight) return null;
  state.travel.seen.add(near.id);
  return near;
}

export function startFlight(state, index) {
  const destination = POSTS[index];
  const travel = state.travel;
  const origin = nearbyPost(state.player);
  if (!origin || state.player.inVehicle || state.player.inBoat) {
    return "Visit a mast on foot to launch.";
  }
  if (!destination || !travel.seen.has(destination.id)) {
    return "Visit that mast on foot before booking a return.";
  }
  if (origin.id === destination.id) return "You are already at this mast.";
  travel.open = false;
  const cruisingTime = gapBetween(state.player, destination) / 490;
  travel.flight = {
    from: { x: state.player.x, y: state.player.y },
    to: destination,
    elapsed: 0,
    duration: Math.max(2.2, Math.min(5.2, cruisingTime)),
    height: 0,
    heading: 0,
  };
  return "";
}

export function stepFlight(state, dt) {
  const flight = state.travel.flight;
  if (!flight) return false;
  flight.elapsed += dt / 1000;
  const rawProgress = Math.min(1, flight.elapsed / flight.duration);
  const eased = rawProgress * rawProgress * (3 - 2 * rawProgress);
  state.player.x = flight.from.x + (flight.to.x - flight.from.x) * eased;
  state.player.y = flight.from.y + (flight.to.y - flight.from.y) * eased;
  flight.heading = Math.atan2(flight.to.y - flight.from.y, flight.to.x - flight.from.x);
  flight.height = Math.sin(Math.PI * rawProgress) * 92;
  if (rawProgress >= 1) {
    state.travel.flight = null;
    state.travel.trips += 1;
  }
  return true;
}
