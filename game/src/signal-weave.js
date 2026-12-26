// Saltshore's Signal Weave: a short, optional three-lens optical relay.
// In the real world, stand at the next lens and catch the moving beam when
// it overlaps the receiver. Nothing happens automatically on proximity.
export const SIGNAL_LENSES = Object.freeze([
  Object.freeze({ x: 860, y: 2120, name: "Salt lens" }),
  Object.freeze({ x: 1020, y: 2090, name: "Dune lens" }),
  Object.freeze({ x: 1170, y: 2005, name: "Meadow lens" }),
]);
export const SIGNAL_BEACON = Object.freeze({ x: 1330, y: 1900, name: "Courier beacon" });
export const SIGNAL_ROUTE = Object.freeze([...SIGNAL_LENSES, SIGNAL_BEACON]);
export const SIGNAL_REWARD = 12;
export const SIGNAL_RADIUS = 78;
export const SIGNAL_PERIOD = 3200;
export const SIGNAL_AMPLITUDE = .62;
export const SIGNAL_TOLERANCE = .28;
const TAU = Math.PI * 2;
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inField = state => !state.player.inBoat && !state.player.inVehicle
  && !state.travel?.open && !state.travel?.flight && !state.showMap && !state.showQuests;

export function newSignalWeave(stage = 0) {
  return { stage, phase: 0, flash: 0 };
}

export function signalTarget(state) {
  return SIGNAL_LENSES[state.signalWeave?.stage] || null;
}

export function signalUnlocked(state) {
  return Boolean(state.signalWeave && (state.collected > 0 || state.signalWeave.stage > 0));
}

export function signalComplete(state) {
  return state.signalWeave?.stage === SIGNAL_LENSES.length;
}

export function signalFocus(state) {
  const target = signalTarget(state);
  // Departing the harbor never traps camera or controls in a side mission.
  return target && signalUnlocked(state) && inField(state) && gap(state.player, target) <= 380
    ? target : null;
}

// The phase, alignment window, and actual light ray share the same geometry.
// Locking a lens always snaps the beam to the real next receiver.
export function signalBeam(state, index) {
  if (!signalUnlocked(state) || index > state.signalWeave.stage || index < 0 || index >= SIGNAL_LENSES.length) return null;
  const from = SIGNAL_ROUTE[index], receiver = SIGNAL_ROUTE[index + 1];
  const direction = Math.atan2(receiver.y - from.y, receiver.x - from.x);
  const span = gap(from, receiver);
  const locked = index < state.signalWeave.stage;
  const offset = locked ? 0 : SIGNAL_AMPLITUDE * Math.sin(state.signalWeave.phase * TAU / SIGNAL_PERIOD);
  const aligned = locked || Math.abs(offset) <= SIGNAL_TOLERANCE;
  const angle = direction + (aligned ? 0 : offset);
  const to = aligned ? receiver : {
    x: from.x + Math.cos(angle) * span,
    y: from.y + Math.sin(angle) * span,
  };
  return { from, receiver, to, angle, offset, aligned, locked, span };
}

export function tickSignalWeave(state, dt) {
  if (!signalUnlocked(state) || !inField(state)) return;
  const ms = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 100)) : 0;
  state.signalWeave.phase = (state.signalWeave.phase + ms) % SIGNAL_PERIOD;
  state.signalWeave.flash = Math.max(0, state.signalWeave.flash - ms);
}

export function interactSignalWeave(state) {
  if (!signalUnlocked(state) || !inField(state)) return null;
  const target = signalTarget(state);
  if (!target || gap(state.player, target) > SIGNAL_RADIUS) return null;
  const beam = signalBeam(state, state.signalWeave.stage);
  if (!beam.aligned) return { locked: false, complete: false, text: "Wait for the bright cyan beam to touch the receiver, then tap E. Try again — no penalty." };
  state.signalWeave.stage += 1;
  // The next lens begins its sweep at the aligned position, giving a
  // consistent timing cue on entering each new section.
  state.signalWeave.phase = 0;
  state.signalWeave.flash = 2200;
  const complete = signalComplete(state);
  if (complete) {
    state.player.coins += SIGNAL_REWARD;
    return { locked: true, complete, text: "SIGNAL WEAVE RESTORED · Harbor ships can see the courier beacon. +" + SIGNAL_REWARD + " coins" };
  }
  return { locked: true, complete, text: "Light caught " + state.signalWeave.stage + "/3! Follow the cyan beam to the next lens." };
}

// Older checkpoints have no Signal Weave part. Save only persistent locks;
// timing/flash are transient, rebuilt with a predictable phase after load.
export function encodeSignalWeave(state) {
  return { stage: state.signalWeave.stage };
}

export function decodeSignalWeave(_state, raw) {
  if (raw === undefined) return newSignalWeave();
  if (!raw || Array.isArray(raw) || typeof raw !== "object" || Object.keys(raw).length !== 1
    || !Number.isInteger(raw.stage) || raw.stage < 0 || raw.stage > SIGNAL_LENSES.length) return null;
  return newSignalWeave(raw.stage);
}

export function applySignalWeave(state, patch) {
  state.signalWeave = { ...patch };
}
