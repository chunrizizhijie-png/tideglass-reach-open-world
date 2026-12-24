// Interaction sounds for Tideglass Reach.
//
// Each cue is filtered noise under a short envelope, so a step or a blow
// sounds like the material involved instead of a beep. This module has no
// oscillators, no sequencer and no assets; the score lives in music.js.
//
// Playback begins only after unlock() succeeds inside a trusted gesture.
// U mutes, [ and ] trim volume, and the on-screen panel mirrors both;
// choices persist in local storage.

const PREF_KEY = "tideglass:sfx:v1";
const VOICE_CAP = 12;

// Recipes as layers of [seconds, filter kind, cutoff hertz, peak level].
// Terrain names double as footstep cues; the rest are action cues.
const RECIPES = {
  grass: [[0.095, "lowpass", 640, 0.22], [0.06, "bandpass", 2350, 0.1]],
  snow: [[0.105, "bandpass", 1240, 0.19], [0.055, "lowpass", 460, 0.13]],
  sand: [[0.11, "bandpass", 980, 0.13], [0.095, "highpass", 4200, 0.085]],
  water: [[0.19, "bandpass", 2200, 0.19], [0.095, "lowpass", 780, 0.14]],
  attack: [[0.14, "bandpass", 950, 0.25], [0.085, "highpass", 2900, 0.16]],
  hit: [[0.12, "lowpass", 440, 0.31], [0.055, "bandpass", 1850, 0.18]],
  hurt: [[0.19, "lowpass", 270, 0.39], [0.095, "bandpass", 790, 0.2]],
  dodge: [[0.19, "bandpass", 800, 0.21], [0.12, "highpass", 2200, 0.13]],
  pulse: [[0.29, "lowpass", 340, 0.45], [0.24, "bandpass", 1400, 0.26]],
  shard: [[0.13, "highpass", 4200, 0.3], [0.06, "bandpass", 2400, 0.22]],
  quest: [[0.33, "bandpass", 1700, 0.21], [0.095, "lowpass", 310, 0.3]],
};

const between = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function pickContextCtor() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

// Deterministic xorshift so noise and jitter never lean on Math.random.
function xorshift(seed) {
  let bits = seed;
  return () => {
    bits ^= bits << 13;
    bits ^= bits >>> 17;
    bits ^= bits << 5;
    return (bits >>> 0) / 4294967296;
  };
}

export function createSfx(opts = {}) {
  const off = opts.disabled ?? false;
  const makeContext = opts.contextFactory ?? pickContextCtor;
  const store = opts.storage ?? null;

  const mix = { volume: 0.36, muted: false, paused: false };
  const bus = { ctx: null, master: null, noise: null };
  const live = new Set();
  const gait = { covered: 0, wobble: 0 };
  const roll = xorshift(891721);
  let pendingResume = null;

  restore();

  function restore() {
    if (off || !store) return;
    try {
      const raw = JSON.parse(store.getItem(PREF_KEY) || "null");
      if (raw && typeof raw.muted === "boolean" && Number.isFinite(raw.volume)) {
        mix.volume = between(raw.volume, 0, 1);
        mix.muted = raw.muted;
      }
    } catch {
      // Unreadable preferences fall back to defaults.
    }
  }

  function persist() {
    if (off || !store) return;
    try {
      store.setItem(PREF_KEY, JSON.stringify({ volume: mix.volume, muted: mix.muted }));
    } catch {
      // Losing the preference is harmless; the session keeps working.
    }
  }

  const masterLevel = () => (mix.paused || mix.muted ? 0 : mix.volume);

  function applyLevel() {
    if (!bus.master) return;
    const t = bus.ctx.currentTime;
    bus.master.gain.cancelScheduledValues(t);
    bus.master.gain.setTargetAtTime(masterLevel(), t, 0.012);
  }

  function resetStride() {
    gait.covered = 0;
    gait.wobble = 0;
  }

  function silence() {
    for (const src of live) {
      try {
        src.stop();
      } catch {
        // Already finished on its own.
      }
    }
    live.clear();
    resetStride();
  }

  function wireGraph() {
    bus.ctx = makeContext();
    if (!bus.ctx) return false;

    bus.master = bus.ctx.createGain();
    bus.master.gain.value = masterLevel();
    bus.master.connect(bus.ctx.destination);

    // A single white-noise buffer feeds every layer; each play starts at a
    // fresh offset so repeated steps never sound stamped out.
    const frames = Math.ceil(bus.ctx.sampleRate * 0.55);
    bus.noise = bus.ctx.createBuffer(1, frames, bus.ctx.sampleRate);
    const data = bus.noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = roll() * 2 - 1;
    return true;
  }

  // Entrypoint calls this from a pointer or key gesture only. While the
  // browser keeps the context suspended, nothing is queued.
  function unlock() {
    if (off) return Promise.resolve(false);
    if (pendingResume) return pendingResume;
    try {
      if (!bus.ctx && !wireGraph()) return Promise.resolve(false);
      if (bus.ctx.state === "running") return Promise.resolve(true);
      pendingResume = Promise.resolve(bus.ctx.resume())
        .then(() => bus.ctx.state === "running", () => false)
        .finally(() => {
          pendingResume = null;
        });
      return pendingResume;
    } catch {
      return Promise.resolve(false);
    }
  }

  function setVolume(next) {
    if (!Number.isFinite(next)) return;
    mix.volume = between(next, 0, 1);
    if (mix.volume === 0) silence();
    applyLevel();
    persist();
  }

  function setMuted(on) {
    mix.muted = Boolean(on);
    if (mix.muted) silence();
    applyLevel();
    persist();
  }

  function setPaused(on) {
    const value = Boolean(on);
    if (mix.paused === value) return;
    mix.paused = value;
    if (mix.paused) silence();
    applyLevel();
  }

  const audible = () =>
    !off && !mix.paused && !mix.muted && mix.volume > 0 && bus.ctx?.state === "running";

  function playLayer([seconds, kind, cutoff, level], intensity, when) {
    const ctx = bus.ctx;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    src.buffer = bus.noise;
    filter.type = kind;
    // Slight cutoff drift keeps identical cues from sounding mechanical.
    filter.frequency.value = Math.min(cutoff * (0.94 + 0.12 * roll()), ctx.sampleRate * 0.44);
    filter.Q.value = 0.7;

    const peak = level * between(intensity, 0.15, 1);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(peak, when + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, when + seconds);

    src.connect(filter);
    filter.connect(env);
    env.connect(bus.master);
    live.add(src);
    src.onended = () => {
      live.delete(src);
      src.disconnect();
      filter.disconnect();
      env.disconnect();
    };

    src.start(when, roll() * (bus.noise.duration - seconds), seconds);
  }

  function cue(name, intensity = 1) {
    const recipe = RECIPES[name];
    if (!audible() || !recipe || !Number.isFinite(intensity)) return false;
    const when = bus.ctx.currentTime;
    let started = 0;
    for (const layer of recipe) {
      if (live.size >= VOICE_CAP) break;
      playLayer(layer, intensity, when);
      started += 1;
    }
    return started > 0;
  }

  // Steps follow ground actually covered, with a little stride wobble, and
  // never tick on a metronome. Teleports and idle frames clear the gait.
  function walk(distance, terrain, fast = false) {
    if (!audible() || !Number.isFinite(distance) || distance <= 0 || distance > 55) {
      resetStride();
      return;
    }
    gait.covered += distance;
    const strideLength = (fast ? 80 : 64) + gait.wobble;
    if (gait.covered < strideLength) return;
    gait.covered -= strideLength;
    gait.wobble = 8 * (roll() - 0.5);
    cue(terrain, fast ? 0.9 : 0.66);
  }

  function status() {
    return {
      volume: mix.volume,
      muted: mix.muted,
      paused: mix.paused,
      ready: bus.ctx?.state === "running",
      active: live.size,
    };
  }

  return { unlock, setVolume, setMuted, setPaused, cue, walk, resetStride, status };
}

// Floating panel beside the canvas, hidden for screenshot poses. Its slider
// and button swallow their own input so nothing leaks into gameplay keys.
export function installSfxControls(sfx, { hidden = false } = {}) {
  if (hidden) return { handleKey: () => false, update: () => {} };

  const panel = document.createElement("div");
  Object.assign(panel.style, {
    position: "fixed",
    right: "18px",
    bottom: "66px",
    zIndex: "4",
    display: "flex",
    alignItems: "center",
    gap: "7px",
    padding: "6px 9px",
    borderRadius: "8px",
    border: "1px solid #72a9aa",
    background: "#122638e8",
    color: "#edf4e4",
    font: "600 12px system-ui",
    userSelect: "none",
  });
  panel.setAttribute("aria-label", "Sound effects");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.style.cssText = "padding:3px 6px;border:0;border-radius:4px;"
    + "background:#26475a;color:#e5f8e9;font:inherit;cursor:pointer";

  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = "0";
  slider.max = "100";
  slider.step = "1";
  slider.style.cssText = "width:62px;accent-color:#8edbcf";
  slider.setAttribute("aria-label", "Sound effects volume");
  slider.title = "Effects volume ([ / ])";

  const readout = document.createElement("span");
  panel.append(btn, slider, readout);
  document.body.append(panel);

  function update() {
    const now = sfx.status();
    const percent = Math.round(now.volume * 100);
    btn.textContent = now.muted ? "SFX OFF" : "SFX ON";
    btn.title = "Mute / unmute sound effects (U)";
    btn.setAttribute("aria-pressed", String(now.muted));
    btn.setAttribute("aria-label", now.muted ? "Unmute sound effects" : "Mute sound effects");
    slider.value = String(percent);
    readout.textContent = `${percent}%`;
  }

  function flip() {
    sfx.setMuted(!sfx.status().muted);
    update();
  }

  btn.addEventListener("click", flip);
  slider.addEventListener("input", () => {
    sfx.setVolume(Number(slider.value) / 100);
    update();
  });
  panel.addEventListener("keydown", (event) => {
    const swallowed = new Set([
      " ", "Enter", "Tab",
      "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
      "Home", "End", "PageUp", "PageDown",
    ]);
    if (swallowed.has(event.key)) event.stopPropagation();
  });

  function handleKey(event) {
    const key = event.key.toLowerCase();
    if (key !== "u" && key !== "[" && key !== "]") return false;
    event.preventDefault();
    if (key === "u") {
      if (!event.repeat) flip();
    } else {
      sfx.setVolume(sfx.status().volume + (key === "]" ? 0.1 : -0.1));
      update();
    }
    return true;
  }

  update();
  return { handleKey, update };
}
