// Lantern Oath combat. Pure simulation in world coordinates; all times
// are milliseconds and every outcome is deterministic given the inputs.

const FULL_TURN = Math.PI * 2;

function clampTo(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function lengthOrOne(x, y) {
  return Math.hypot(x, y) || 1;
}

export const CREATURES = {
  slime:   { name: "Reed Glop",    hp: 30,  speed: 48, watch: 205, reach: 77,  cool: 1650, reward: 6 },
  wisp:    { name: "Prism Moth",   hp: 28,  speed: 57, watch: 255, reach: 200, cool: 2450, reward: 8 },
  skipper: { name: "Salt Skipper", hp: 36,  speed: 75, watch: 245, reach: 139, cool: 1950, reward: 8 },
  warden:  { name: "Stone Warden", hp: 144, speed: 43, watch: 275, reach: 185, cool: 1300, reward: 60 },
};

export function makeFoe(kind, x, y, seed = 0) {
  const spec = CREATURES[kind];
  return {
    kind, x, y,
    home: [x, y],
    hp: spec.hp,
    maxHp: spec.hp,
    seed,
    cool: 450,
    cycle: 0,
    tell: null,
    hitTime: 0,
  };
}

// Scatter the roaming foes, keeping clear of water and the two safe spots,
// then add the two hand-placed encounters.
export function roster(rnd, water) {
  const foes = [];
  const roamingKinds = ["slime", "wisp", "skipper"];
  for (let i = 0; i < 26; i++) {
    const x = 300 + rnd() * 3000;
    const y = 500 + rnd() * 1650;
    const nearHarbor = Math.hypot(x - 430, y - 2020) < 250;
    const nearWarden = Math.hypot(x - 520, y - 690) < 265;
    if (water(x, y) || nearHarbor || nearWarden) continue;
    foes.push(makeFoe(roamingKinds[i % 3], x, y, rnd() * 9));
  }
  foes.push(makeFoe("slime", 680, 2000, 2));
  foes.push(makeFoe("warden", 520, 690, 3));
  return foes;
}

export function newCombat() {
  return {
    swing: 0, dash: 0, roll: 0,
    dx: 1, dy: 0, aimX: 1, aimY: 0,
    guard: 0, pips: 0,
    kills: 0, level: 0, types: {},
    effects: [], notice: "", noticeMs: 0, danger: false,
  };
}

// Gear tiers: two kills forge the lens; five kills across two kinds, boots.
function gearTier(combat) {
  let tier = 0;
  if (combat.kills >= 2) tier += 1;
  if (combat.kills >= 5 && Object.keys(combat.types).length >= 2) tier += 1;
  return Math.min(2, tier);
}

function announce(combat, text) {
  combat.notice = text;
  combat.noticeMs = 4500;
}

function spawnEffect(combat, type, x, y, r, duration, angle = 0) {
  combat.effects.push({ type, x, y, r, angle, left: duration, total: duration });
}

// Apply damage; on a kill, pay the reward and check for a gear unlock.
function hurtFoe(state, foe, amount) {
  if (foe.hp <= 0) return;
  foe.hp = Math.max(0, foe.hp - amount);
  foe.hitTime = 140;
  if (foe.hp > 0) return;

  foe.tell = null;
  const combat = state.combat;
  const spec = CREATURES[foe.kind];
  state.player.coins += spec.reward;
  combat.kills += 1;
  combat.types[foe.kind] = true;
  spawnEffect(combat, "mote", foe.x, foe.y, 34, 480);

  const reached = gearTier(combat);
  if (reached > combat.level) {
    combat.level = reached;
    announce(combat, reached === 1
      ? "Gear forged: Split-glass Lens  |  stronger staff + pulse"
      : "Gear forged: Foamstep Boots  |  cheaper, faster dodge");
  } else {
    announce(combat, spec.name + " stilled   +" + spec.reward + " coins");
  }
}

function playerFree(state) {
  const p = state.player;
  return !p.inVehicle && !p.inBoat && !state.showMap && !state.showQuests;
}

function tryDodge(state) {
  const p = state.player;
  const combat = state.combat;
  const cost = combat.level > 1 ? 13 : 22;
  if (combat.dash > 0 || p.stamina < cost) return false;
  p.stamina -= cost;
  combat.dx = combat.aimX;
  combat.dy = combat.aimY;
  combat.roll = 210;
  combat.guard = 270;
  combat.dash = combat.level > 1 ? 740 : 1100;
  spawnEffect(combat, "dodge", p.x, p.y, 42, 350, Math.atan2(combat.dy, combat.dx));
  return true;
}

function tryPulse(state) {
  const p = state.player;
  const combat = state.combat;
  if (combat.pips < 3) {
    announce(combat, "Pulse needs 3 sparks. Each staff hit lights one.");
    return false;
  }
  combat.pips = 0;
  const radius = combat.level ? 170 : 150;
  spawnEffect(combat, "pulse", p.x, p.y, radius, 390);
  for (const foe of state.enemies) {
    if (foe.hp > 0 && distanceBetween(foe, p) <= radius) {
      hurtFoe(state, foe, combat.level ? 35 : 28);
    }
  }
  return true;
}

function trySwing(state) {
  const p = state.player;
  const combat = state.combat;
  if (combat.swing > 0) return false;
  combat.swing = 330;
  spawnEffect(combat, "swing", p.x, p.y, 93, 210, Math.atan2(combat.aimY, combat.aimX));
  let connected = false;
  for (const foe of state.enemies) {
    if (foe.hp > 0 && distanceBetween(foe, p) <= 96) {
      hurtFoe(state, foe, combat.level ? 21 : 16);
      connected = true;
    }
  }
  if (connected) combat.pips = Math.min(3, combat.pips + 1);
  return true;
}

export function act(state, action) {
  if (!playerFree(state)) return false;
  if (action === "dodge") return tryDodge(state);
  if (state.combat.roll > 0) return false;
  if (action === "pulse") return tryPulse(state);
  if (action !== "swing") return false;
  return trySwing(state);
}

// --- Telegraphs -----------------------------------------------------------
// A warning freezes its origin and target when cast; only standing inside
// the warned shape when it lands can hurt the player.

function diskZone(x, y, r, inner = 0) {
  return { shape: "disk", x, y, r, inner };
}
function stripeZone(x, y, angle, length, width) {
  return { shape: "stripe", x, y, angle, length, width };
}

export function contains(zone, point) {
  if (zone.shape === "disk") {
    const d = distanceBetween(zone, point);
    return d <= zone.r && (zone.inner === 0 || d >= zone.inner);
  }
  const relX = point.x - zone.x;
  const relY = point.y - zone.y;
  const cos = Math.cos(zone.angle);
  const sin = Math.sin(zone.angle);
  const along = relX * cos + relY * sin;
  const across = relY * cos - relX * sin;
  return along >= 0 && along <= zone.length && Math.abs(across) <= zone.width / 2;
}

export function warning(foe, player) {
  const angle = Math.atan2(player.y - foe.y, player.x - foe.x);
  const castIndex = foe.cycle++;
  let zones, label, time, damage;

  switch (foe.kind) {
    case "slime":
      zones = [diskZone(foe.x, foe.y, 78)];
      label = "BUMP"; time = 650; damage = 6;
      break;
    case "wisp":
      zones = [diskZone(player.x, player.y, 46)];
      label = "FALLING GLASS"; time = 960; damage = 9;
      break;
    case "skipper":
      zones = [stripeZone(foe.x, foe.y, angle, 160, 49)];
      label = "SKIP"; time = 780; damage = 9;
      break;
    default:
      // The warden rotates three patterns; the chimes only join in enraged.
      if (foe.hp <= foe.maxHp / 2 && castIndex % 3 === 2) {
        zones = [-1, 0, 1].map((step) => diskZone(
          player.x + Math.cos(angle + FULL_TURN / 4) * step * 95,
          player.y + Math.sin(angle + FULL_TURN / 4) * step * 95,
          43,
        ));
        label = "THREE CHIMES"; time = 1060; damage = 17;
      } else if (castIndex % 2) {
        zones = [diskZone(foe.x, foe.y, 172, 72)];
        label = "HOLLOW RING"; time = 1080; damage = 13;
      } else {
        zones = [stripeZone(foe.x, foe.y, angle, 210, 72)];
        label = "RIVEN SEAM"; time = 920; damage = 13;
      }
  }
  return { zones, label, left: time, total: time, damage, angle };
}

// --- Per-frame update -----------------------------------------------------

function advanceRoll(state, dt, bounds) {
  const p = state.player;
  const combat = state.combat;
  if (combat.roll <= 0) return;
  const travel = Math.min(dt, combat.roll) * 0.49;
  if (!p.inVehicle && !p.inBoat) {
    p.x = clampTo(p.x + travel * combat.dx, 40, bounds.w - 40);
    p.y = clampTo(p.y + travel * combat.dy, 40, bounds.h - 40);
  }
  combat.roll = Math.max(0, combat.roll - dt);
}

function sendHome(foe, dt) {
  foe.tell = null;
  foe.cool = Math.max(320, foe.cool - dt);
  const homeDx = foe.home[0] - foe.x;
  const homeDy = foe.home[1] - foe.y;
  const dist = lengthOrOne(homeDx, homeDy);
  const step = Math.min(dist, dt * .08);
  foe.x += homeDx / dist * step;
  foe.y += homeDy / dist * step;
}

function resolveTell(state, foe, dt) {
  const p = state.player;
  const combat = state.combat;
  const tell = foe.tell;
  tell.left -= dt;
  if (tell.left > 0) return;
  if (combat.guard <= 0 && tell.zones.some((zone) => contains(zone, p))) {
    // HP floors at 1 and the guard window stops simultaneous hits stacking,
    // so a courier can always recover by breaking off.
    p.hp = Math.max(1, p.hp - tell.damage);
    combat.guard = 450;
    spawnEffect(combat, "hurt", p.x, p.y, 34, 300);
  }
  combat.effects.push({ type: "echo", zones: tell.zones, left: 260, total: 260 });
  if (foe.kind === "skipper") {
    foe.x += Math.cos(tell.angle) * 70;
    foe.y += Math.sin(tell.angle) * 70;
  }
  foe.tell = null;
  foe.cool = CREATURES[foe.kind].cool;
}

function updateFoe(state, foe, dt) {
  if (foe.hp <= 0) return;
  const p = state.player;
  const combat = state.combat;
  foe.hitTime = Math.max(0, foe.hitTime - dt);
  const spec = CREATURES[foe.kind];
  const distToPlayer = distanceBetween(foe, p);
  const playerNearHome = Math.hypot(p.x - foe.home[0], p.y - foe.home[1]) < 330;
  const engaged = playerFree(state) && distToPlayer < spec.watch && playerNearHome;
  combat.danger = combat.danger || engaged;

  if (!engaged) {
    sendHome(foe, dt);
    return;
  }
  if (foe.tell) {
    resolveTell(state, foe, dt);
    return;
  }
  foe.cool = Math.max(0, foe.cool - dt);
  if (distToPlayer <= spec.reach && foe.cool === 0) {
    foe.tell = warning(foe, p);
    return;
  }
  const standoff = spec.reach * .84;
  if (distToPlayer > standoff) {
    const step = Math.min(spec.speed * dt / 1000, distToPlayer - standoff)
      / lengthOrOne(p.x - foe.x, p.y - foe.y);
    foe.x += (p.x - foe.x) * step;
    foe.y += (p.y - foe.y) * step;
  }
}

export function tickCombat(state, dt, dx, dy, bounds) {
  const combat = state.combat;
  for (const timer of ["swing", "dash", "guard", "noticeMs"]) {
    combat[timer] = Math.max(0, combat[timer] - dt);
  }
  if (dx || dy) {
    const len = lengthOrOne(dx, dy);
    combat.aimX = dx / len;
    combat.aimY = dy / len;
  }
  advanceRoll(state, dt, bounds);
  combat.effects = combat.effects.filter((fx) => (fx.left -= dt) > 0);
  combat.danger = false;
  for (const foe of state.enemies) updateFoe(state, foe, dt);
}

// --- Save handling --------------------------------------------------------
// The whole-game save already stores foe positions and HP, so progression is
// re-derived from the defeated foes on load and no reward is paid twice.
// Only the lantern spark count needs its own record.

export function encodeCombat(state) {
  return { version: 1, sparks: state.combat.pips };
}

export function decodeCombat(state, raw) {
  const valid = raw && raw.version === 1
    && Number.isInteger(raw.sparks) && raw.sparks >= 0 && raw.sparks <= 3;
  if (!valid) throw Error("Invalid lantern charge");
  return raw.sparks;
}

export function applyCombat(state, sparks) {
  const combat = newCombat();
  combat.pips = sparks;
  for (const foe of state.enemies) {
    foe.hitTime = 0;
    foe.tell = null;
    foe.cycle = 0;
    foe.cool = 650;
    if (foe.hp <= 0) {
      combat.kills += 1;
      combat.types[foe.kind] = true;
    }
  }
  combat.level = gearTier(combat);
  state.combat = combat;
}
