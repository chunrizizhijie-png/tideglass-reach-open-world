// Tideglass Reach interaction sound effects.
//
// Every cue is a short burst of filtered noise shaped by an envelope, so
// footsteps and impacts sound like materials rather than beeps. There are
// no oscillators, no sequencer, no audio files and no network requests in
// this module; background music lives in music.js instead.
//
// Sounds only play after unlock() succeeds from a trusted gesture, and the
// player controls them with U (mute) and [ ] (volume) or the on-screen
// panel. Preferences persist in local storage.

const STORAGE_KEY = "tideglass:sfx:v1";
const MAX_SIMULTANEOUS = 12;

// Cue recipes: [seconds, filter type, filter Hz, peak amplitude] layers.
// Footstep cues are keyed by terrain name; the rest are action cues.
const CUES = {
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

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function defaultContextFactory() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

function makeRandom(startSeed) {
  let state = startSeed;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function createSfx(options = {}) {
  const {
    disabled = false,
    contextFactory = defaultContextFactory,
    storage = null,
  } = options;

  const settings = { volume: 0.36, muted: false, paused: false };
  const graph = { context: null, master: null, noise: null };
  const playing = new Set();
  const stride = { travelled: 0, jitter: 0 };
  const random = makeRandom(891721);
  let resumeAttempt = null;

  loadPreferences();

  function loadPreferences() {
    if (disabled || !storage) return;
    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY) || "null");
      const usable = saved
        && typeof saved.muted === "boolean"
        && Number.isFinite(saved.volume);
      if (usable) {
        settings.volume = clamp(saved.volume, 0, 1);
        settings.muted = saved.muted;
      }
    } catch {
      // Keep defaults when storage is unavailable or corrupt.
    }
  }

  function savePreferences() {
    if (disabled || !storage) return;
    try {
      const payload = { volume: settings.volume, muted: settings.muted };
      storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Non-fatal: effects still work for this session.
    }
  }

  function masterLevel() {
    return settings.paused || settings.muted ? 0 : settings.volume;
  }

  function refreshMaster() {
    if (!graph.master) return;
    const now = graph.context.currentTime;
    graph.master.gain.cancelScheduledValues(now);
    graph.master.gain.setTargetAtTime(masterLevel(), now, 0.012);
  }

  function resetStride() {
    stride.travelled = 0;
    stride.jitter = 0;
  }

  function stopEverything() {
    for (const source of playing) {
      try {
        source.stop();
      } catch {
        // Already ended; nothing to stop.
      }
    }
    playing.clear();
    resetStride();
  }

  function buildGraph() {
    graph.context = contextFactory();
    if (!graph.context) return false;
    const ctx = graph.context;

    graph.master = ctx.createGain();
    graph.master.gain.value = masterLevel();
    graph.master.connect(ctx.destination);

    // One shared white-noise buffer feeds every cue; each play picks a
    // random offset so repeated steps never sound identical.
    const frames = Math.ceil(ctx.sampleRate * 0.55);
    graph.noise = ctx.createBuffer(1, frames, ctx.sampleRate);
    const samples = graph.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = random() * 2 - 1;
    }
    return true;
  }

  // Called only from a trusted pointer or key gesture by the entrypoint.
  // While the browser keeps the context suspended we do not queue sounds.
  function unlock() {
    if (disabled) return Promise.resolve(false);
    if (resumeAttempt) return resumeAttempt;
    try {
      if (!graph.context && !buildGraph()) return Promise.resolve(false);
      if (graph.context.state === "running") return Promise.resolve(true);
      resumeAttempt = Promise.resolve(graph.context.resume())
        .then(() => graph.context.state === "running", () => false)
        .finally(() => {
          resumeAttempt = null;
        });
      return resumeAttempt;
    } catch {
      return Promise.resolve(false);
    }
  }

  function setVolume(next) {
    if (!Number.isFinite(next)) return;
    settings.volume = clamp(next, 0, 1);
    if (settings.volume === 0) stopEverything();
    refreshMaster();
    savePreferences();
  }

  function setMuted(on) {
    settings.muted = Boolean(on);
    if (settings.muted) stopEverything();
    refreshMaster();
    savePreferences();
  }

  function setPaused(on) {
    const value = Boolean(on);
    if (settings.paused === value) return;
    settings.paused = value;
    if (settings.paused) stopEverything();
    refreshMaster();
  }

  function canPlay() {
    return !disabled
      && !settings.paused
      && !settings.muted
      && settings.volume > 0
      && graph.context?.state === "running";
  }

  function playLayer(layer, intensity, startAt) {
    const [seconds, filterType, frequency, amplitude] = layer;
    const ctx = graph.context;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    source.buffer = graph.noise;
    filter.type = filterType;
    const drift = 0.94 + 0.12 * random();
    filter.frequency.value = Math.min(frequency * drift, ctx.sampleRate * 0.44);
    filter.Q.value = 0.7;

    const peak = amplitude * clamp(intensity, 0.15, 1);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peak, startAt + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + seconds);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(graph.master);
    playing.add(source);
    source.onended = () => {
      playing.delete(source);
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    const offset = random() * (graph.noise.duration - seconds);
    source.start(startAt, offset, seconds);
  }

  function cue(name, intensity = 1) {
    if (!canPlay() || !CUES[name] || !Number.isFinite(intensity)) return false;
    const startAt = graph.context.currentTime;
    let produced = 0;
    for (const layer of CUES[name]) {
      if (playing.size >= MAX_SIMULTANEOUS) break;
      playLayer(layer, intensity, startAt);
      produced += 1;
    }
    return produced > 0;
  }

  // Footsteps are distance-driven: a contact sound fires after the player
  // has actually crossed ground, with slight stride jitter, never on a
  // metronome. Teleports and idle frames reset the stride.
  function walk(distance, terrain, fast = false) {
    if (!canPlay()) {
      resetStride();
      return;
    }
    if (!Number.isFinite(distance) || distance <= 0 || distance > 55) {
      resetStride();
      return;
    }
    stride.travelled += distance;
    const strideLength = (fast ? 80 : 64) + stride.jitter;
    if (stride.travelled >= strideLength) {
      stride.travelled -= strideLength;
      stride.jitter = 8 * (random() - 0.5);
      cue(terrain, fast ? 0.9 : 0.66);
    }
  }

  function status() {
    return {
      volume: settings.volume,
      muted: settings.muted,
      paused: settings.paused,
      ready: graph.context?.state === "running",
      active: playing.size,
    };
  }

  return {
    unlock,
    setVolume,
    setMuted,
    setPaused,
    cue,
    walk,
    resetStride,
    status,
  };
}

// On-screen SFX panel, kept separate from the canvas. Hidden in screenshot
// poses. The slider and button consume their own key and mouse input so
// they never leak into gameplay controls.
export function installSfxControls(sfx, { hidden = false } = {}) {
  if (hidden) {
    return { handleKey: () => false, update: () => {} };
  }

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

  const button = document.createElement("button");
  button.type = "button";
  button.style.cssText = "padding:3px 6px;border:0;border-radius:4px;"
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
  panel.append(button, slider, readout);
  document.body.append(panel);

  function update() {
    const current = sfx.status();
    const percent = Math.round(current.volume * 100);
    button.textContent = current.muted ? "SFX OFF" : "SFX ON";
    button.title = "Mute / unmute sound effects (U)";
    button.setAttribute("aria-pressed", String(current.muted));
    button.setAttribute(
      "aria-label",
      current.muted ? "Unmute sound effects" : "Mute sound effects",
    );
    slider.value = String(percent);
    readout.textContent = `${percent}%`;
  }

  function toggle() {
    sfx.setMuted(!sfx.status().muted);
    update();
  }

  button.addEventListener("click", toggle);
  slider.addEventListener("input", () => {
    sfx.setVolume(Number(slider.value) / 100);
    update();
  });
  panel.addEventListener("keydown", (event) => {
    const swallowed = [
      " ", "Enter", "Tab",
      "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
      "Home", "End", "PageUp", "PageDown",
    ];
    if (swallowed.includes(event.key)) event.stopPropagation();
  });

  function handleKey(event) {
    const key = event.key.toLowerCase();
    if (key !== "u" && key !== "[" && key !== "]") return false;
    event.preventDefault();
    if (key === "u") {
      if (!event.repeat) toggle();
    } else {
      const delta = key === "]" ? 0.1 : -0.1;
      sfx.setVolume(sfx.status().volume + delta);
      update();
    }
    return true;
  }

  update();
  return { handleKey, update };
}
