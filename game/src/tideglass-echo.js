// Tideglass Echo: reconstruct the last harbor courier's remembered route.
// New side content deliberately does not change story tasks or shard IDs.
export const ECHO_LANTERN = { x: 700, y: 2160, name: "Echo lantern" };
export const ECHO_WAYPOINTS = [
  { x: 820, y: 2010, name: "The Crossing", memory: "The last courier kept walking as the tide rose." },
  { x: 950, y: 1900, name: "The Lantern", memory: "A single blue light guided the fishing fleet." },
  { x: 1150, y: 1710, name: "The Promise", memory: "The courier promised to bring the lighthouse its light." },
];
export const ECHO_REWARD = 18;
export const ECHO_START_RADIUS = 145;
export const ECHO_STEP_RADIUS = 55;
const COMPLETE_STAGE = ECHO_WAYPOINTS.length + 1;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const onFoot = (state) => !state.player.inVehicle && !state.player.inBoat
  && !state.travel?.flight && !state.travel?.open && !state.showMap && !state.showQuests;

export function newEcho() {
  return { stage: 0 };
}

export function echoComplete(state) {
  return state.tideglassEcho?.stage === COMPLETE_STAGE;
}

export function echoTarget(state) {
  const stage = state.tideglassEcho?.stage;
  return stage >= 1 && stage < COMPLETE_STAGE ? ECHO_WAYPOINTS[stage - 1] : null;
}

export function echoAvailable(state) {
  return Boolean(state.tideglassEcho && (state.tideglassEcho.stage || state.collected > 0));
}

export function echoNearby(state) {
  return distance(state.player, ECHO_LANTERN) <= ECHO_START_RADIUS;
}

// H invokes the memory only beside the lantern and after finding real tideglass.
// Once revealed, its trail advances through walking, not repeated key presses.
export function invokeEcho(state) {
  if (!onFoot(state)) return null;
  if (echoComplete(state)) return "The Tideglass Echo is restored. Its lanterns remember you.";
  const target = echoTarget(state);
  if (target) {
    const metres = Math.max(1, Math.round(distance(state.player, target) / 10));
    return "Echo " + state.tideglassEcho.stage + "/3 · " + target.name + " is " + metres + " m away. Follow the violet light.";
  }
  if (!echoNearby(state)) return "Find the Echo lantern beside Saltshore beach.";
  if (!echoAvailable(state)) return "The Echo lantern needs the light of a tideglass shard.";
  state.tideglassEcho.stage = 1;
  return "Tideglass Echo revealed! Walk through three violet rings to recover the lost courier's memory.";
}

// At most one ring may resolve per simulation step. The rings are separated
// by more than their diameters; riding, flying and open overlays never count.
export function advanceEcho(state) {
  if (!onFoot(state)) return null;
  const target = echoTarget(state);
  if (!target || distance(state.player, target) > ECHO_STEP_RADIUS) return null;
  const number = state.tideglassEcho.stage;
  state.tideglassEcho.stage += 1;
  if (echoComplete(state)) {
    state.player.coins += ECHO_REWARD;
    state.player.stamina = 100;
    return "Echo restored · " + target.name + ". +" + ECHO_REWARD + " coins and restored stamina.";
  }
  return "Echo " + number + "/3 · " + target.memory;
}

// A narrow optional v1 expansion: missing means an older save, malformed
// means a corrupt save. The shared checkpoint decoder commits atomically.
export function encodeEcho(state) {
  return { stage: state.tideglassEcho.stage };
}

export function decodeEcho(_state, raw) {
  if (raw === undefined) return newEcho();
  if (!raw || Array.isArray(raw) || typeof raw !== "object" || Object.keys(raw).length !== 1
    || !Number.isInteger(raw.stage) || raw.stage < 0 || raw.stage > COMPLETE_STAGE) return null;
  return { stage: raw.stage };
}

export function applyEcho(state, patch) {
  state.tideglassEcho = { ...patch };
}
