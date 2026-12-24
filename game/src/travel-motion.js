import { WORLD, SEA, ROAD, ROAD_NORTH, ROAD_WEST, inWater } from "./world.js";

// All speeds are world pixels/second. Exponential drag and rate-limited steering
// keep the same handling for a 30 Hz laptop and a 144 Hz monitor.
import { EAST_ROADS } from "./eastreach.js";
const routes = [ROAD, ROAD_NORTH, ROAD_WEST, ...EAST_ROADS];
const bound = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const approach = (a, b, d) => a + bound(b - a, -d, d);
export function onLanternRoad(x, y) {
  for (const path of routes) for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i];
    const vx = bx - ax, vy = by - ay;
    const t = bound(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1), 0, 1);
    if ((x - ax - t * vx) ** 2 + (y - ay - t * vy) ** 2 < 45 ** 2) return true;
  }
  return false;
}

export function stepVehicle(vehicle, afloat, keys, dt) {
  const sec = bound(dt / 1000, 0, .05);
  const key = (a, b) => Number(keys.has(a) || keys.has(b));
  const throttle = key("w", "arrowup") - key("s", "arrowdown");
  const turn = key("d", "arrowright") - key("a", "arrowleft");
  const max = afloat ? 340 : (onLanternRoad(vehicle.x, vehicle.y) ? 480 : 270);
  const braking = throttle && Math.sign(vehicle.speed) !== throttle;
  vehicle.speed = throttle
    ? approach(vehicle.speed, throttle > 0 ? max : -max * .35, sec * (braking ? 510 : afloat ? 120 : 230))
    : vehicle.speed * Math.exp(-sec * (afloat ? .85 : 1.8));
  if (Math.abs(vehicle.speed) < .2) vehicle.speed = 0;
  const steer = (.34 + .66 * Math.min(1, Math.abs(vehicle.speed) / 90)) * (afloat ? 1.65 : 2.18);
  vehicle.angle += turn * steer * sec * (vehicle.speed < -1 ? -1 : 1);
  const x = bound(vehicle.x + Math.cos(vehicle.angle) * vehicle.speed * sec, 60, WORLD.w - 60);
  const y = bound(vehicle.y + Math.sin(vehicle.angle) * vehicle.speed * sec,
    afloat ? SEA.y + 42 : 45, afloat ? WORLD.h - 60 : SEA.y - 8);
  if (!afloat && inWater(x, y)) { vehicle.speed *= .2; return; }
  vehicle.x = x; vehicle.y = y;
}

// A route is earned by walking to its mast. These approach points are on dry
// ground clear of the landmark buildings; they aren't quest completion flags.
export const POSTS = [
  {id:"quay", name:"Saltshore Quay", at:"Harbor", x:508, y:1985},
  {id:"green", name:"Weavers' Green", at:"Village", x:1480, y:1420},
  {id:"sails", name:"Miller's Rise", at:"Windmill", x:2450, y:835},
  {id:"frost", name:"Whitebell Cairn", at:"Shrine", x:2120, y:405},
  {id:"dune", name:"Saffron Exchange", at:"Dune Market", x:2720, y:1730},
];
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
export function newTravel() { return {seen:new Set(), open:false, note:"", flight:null, trips:0}; }
export function nearbyPost(p) { return POSTS.find(post => distance(p,post) <= 110) || null; }
export function discoverPost(s) {
  const near = nearbyPost(s.player);
  if (!near || s.player.inBoat || s.player.inVehicle || s.travel.seen.has(near.id) || s.travel.flight) return null;
  s.travel.seen.add(near.id);
  return near;
}
export function startFlight(s, index) {
  const dest=POSTS[index], t=s.travel, source=nearbyPost(s.player);
  if (!source || s.player.inVehicle || s.player.inBoat) return "Visit a mast on foot to launch.";
  if (!dest || !t.seen.has(dest.id)) return "Visit that mast on foot before booking a return.";
  if (source.id===dest.id) return "You are already at this mast.";
  t.open=false;
  t.flight={from:{x:s.player.x,y:s.player.y},to:dest,elapsed:0,
    duration:Math.max(2.2,Math.min(5.2,distance(s.player,dest)/490)),height:0,heading:0};
  return "";
}
export function stepFlight(s, dt) {
  const f=s.travel.flight;
  if (!f) return false;
  f.elapsed+=dt/1000;
  const u=Math.min(1,f.elapsed/f.duration), v=u*u*(3-2*u);
  s.player.x=f.from.x+(f.to.x-f.from.x)*v; s.player.y=f.from.y+(f.to.y-f.from.y)*v;
  f.heading=Math.atan2(f.to.y-f.from.y,f.to.x-f.from.x); f.height=Math.sin(Math.PI*u)*92;
  if (u>=1) {s.travel.flight=null; s.travel.trips++;}
  return true;
}
