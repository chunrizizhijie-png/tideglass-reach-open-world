// Tideglass Reach background music.
//
// Everything is synthesized in the browser with WebAudio, so the game ships
// no audio files and makes no network requests. Three layers run together:
// a slow harp line on a D-major pentatonic ladder, warm pad chords cycling
// D -> Bm -> G -> A, and a filtered-noise sea wash that swells gently.
//
// Browsers only allow audio after a trusted gesture, so the context is
// created lazily inside unlock(). Playback pauses while the tab is hidden
// or unfocused and never starts in the frozen screenshot poses. The player
// toggles it with the N key or the MUSIC button; the choice is remembered
// in local storage.

const STORAGE_KEY = "tideglass:music:v1";

// Harp melody notes, D major pentatonic, in Hz.
const HARP_NOTES = [
  293.66, 329.63, 369.99, 440.0, 493.88,
  587.33, 659.25, 739.99, 880.0,
];

// Pad triads for the chord cycle D, Bm, G, A.
const PAD_CHORDS = [
  [146.83, 220.0, 293.66],
  [123.47, 185.0, 246.94],
  [98.0, 196.0, 293.66],
  [110.0, 220.0, 329.63],
];

const NOTE_SPACING_SECONDS = 0.9;
const STEPS_PER_CHORD = 8;
const PAD_SECONDS = 7.6;

function clampVolume(value) {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function defaultContextFactory() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

// Small deterministic generator so the melody is reproducible and does not
// depend on Math.random (also keeps tests stable).
function makeRandom(startSeed) {
  let state = startSeed;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function createMusic(options = {}) {
  const {
    disabled = false,
    contextFactory = defaultContextFactory,
    storage = null,
  } = options;

  const settings = { volume: 0.5, muted: false, paused: false, night: false };
  const graph = { context: null, master: null, tone: null, sea: null };
  const sequencer = { timer: null, nextAt: 0, step: 0, chord: 0 };
  const random = makeRandom(424243);

  loadPreferences();

  function loadPreferences() {
    if (disabled || !storage) return;
    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY) || "null");
      const usable = saved
        && typeof saved.muted === "boolean"
        && Number.isFinite(saved.volume);
      if (usable) {
        settings.volume = clampVolume(saved.volume);
        settings.muted = saved.muted;
      }
    } catch {
      // Corrupt or unavailable storage: fall back to defaults.
    }
  }

  function savePreferences() {
    if (disabled || !storage) return;
    try {
      const payload = { volume: settings.volume, muted: settings.muted };
      storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage may be full or blocked; music still works without it.
    }
  }

  function isAudible() {
    return !disabled
      && !settings.muted
      && !settings.paused
      && settings.volume > 0
      && graph.context?.state === "running";
  }

  // Push current settings into the audio graph with short ramps so changes
  // never click. Night darkens the tone filter and lifts the sea a little.
  function refreshGraph() {
    if (!graph.master) return;
    const now = graph.context.currentTime;
    const level = isAudible() ? settings.volume * 0.5 : 0;
    graph.master.gain.setTargetAtTime(level, now, 0.25);
    if (graph.tone) {
      const cutoff = settings.night ? 900 : 2400;
      graph.tone.frequency.setTargetAtTime(cutoff, now, 0.8);
    }
    if (graph.sea) {
      const seaLevel = settings.night ? 0.05 : 0.032;
      graph.sea.gain.setTargetAtTime(seaLevel, now, 0.8);
    }
  }

  function envelopeGain(startAt, peak, attack, decayTo) {
    const gain = graph.context.createGain();
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peak, startAt + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, decayTo);
    gain.connect(graph.tone);
    return gain;
  }

  function harpPluck(frequency, startAt, peak) {
    const voice = graph.context.createOscillator();
    voice.type = "triangle";
    voice.frequency.value = frequency;
    voice.connect(envelopeGain(startAt, peak, 0.02, startAt + 2.4));
    voice.start(startAt);
    voice.stop(startAt + 2.5);
  }

  function padChord(frequencies, startAt, seconds) {
    for (const frequency of frequencies) {
      const voice = graph.context.createOscillator();
      voice.type = "sine";
      voice.frequency.value = frequency;
      const gain = graph.context.createGain();
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.045, startAt + seconds * 0.35);
      gain.gain.linearRampToValueAtTime(0.0001, startAt + seconds);
      voice.connect(gain);
      gain.connect(graph.tone);
      voice.start(startAt);
      voice.stop(startAt + seconds + 0.1);
    }
  }

  // Brown-ish noise through a lowpass filter, with a very slow LFO on its
  // gain so the wash breathes like surf instead of hissing steadily.
  function startSeaWash() {
    const ctx = graph.context;
    const frames = Math.ceil(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let smoothed = 0;
    for (let i = 0; i < frames; i += 1) {
      smoothed = smoothed * 0.98 + (random() * 2 - 1) * 0.02;
      samples[i] = smoothed * 3;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const muffle = ctx.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 480;

    graph.sea = ctx.createGain();
    graph.sea.gain.value = 0.032;

    const swell = ctx.createOscillator();
    swell.frequency.value = 0.07;
    const swellDepth = ctx.createGain();
    swellDepth.gain.value = 0.014;
    swell.connect(swellDepth);
    swellDepth.connect(graph.sea.gain);

    source.connect(muffle);
    muffle.connect(graph.sea);
    graph.sea.connect(graph.master);
    source.start();
    swell.start();
  }

  // Lookahead scheduler: keep roughly 0.6s of notes queued. Rests are
  // frequent on purpose; the coast should feel calm, not busy.
  function scheduleAhead() {
    const ctx = graph.context;
    if (!ctx) return;
    while (sequencer.nextAt < ctx.currentTime + 0.6) {
      const at = Math.max(sequencer.nextAt, ctx.currentTime + 0.05);

      if (sequencer.step % STEPS_PER_CHORD === 0) {
        const chord = PAD_CHORDS[sequencer.chord % PAD_CHORDS.length];
        padChord(chord, at, PAD_SECONDS);
        sequencer.chord += 1;
      }

      if (random() > 0.28) {
        const degree = Math.floor(random() * HARP_NOTES.length);
        harpPluck(HARP_NOTES[degree], at, settings.night ? 0.05 : 0.075);
        if (random() > 0.82) {
          const echoDegree = Math.max(0, degree - 2);
          harpPluck(HARP_NOTES[echoDegree] / 2, at + 0.45, 0.04);
        }
      }

      sequencer.step += 1;
      sequencer.nextAt = at + NOTE_SPACING_SECONDS;
    }
  }

  function buildGraph() {
    graph.context = contextFactory();
    if (!graph.context) return false;
    const ctx = graph.context;

    graph.master = ctx.createGain();
    graph.master.gain.value = 0;
    graph.master.connect(ctx.destination);

    graph.tone = ctx.createBiquadFilter();
    graph.tone.type = "lowpass";
    graph.tone.frequency.value = settings.night ? 900 : 2400;
    graph.tone.connect(graph.master);

    startSeaWash();
    sequencer.nextAt = ctx.currentTime + 0.1;
    sequencer.timer = setInterval(scheduleAhead, 250);
    // Under Node (tests) the timer must not keep the process alive.
    if (sequencer.timer && typeof sequencer.timer.unref === "function") {
      sequencer.timer.unref();
    }
    return true;
  }

  function unlock() {
    if (disabled) return Promise.resolve(false);
    try {
      if (!graph.context && !buildGraph()) return Promise.resolve(false);
      const resumed = Promise.resolve(graph.context.resume());
      return resumed.then(
        () => {
          refreshGraph();
          return graph.context.state === "running";
        },
        () => false,
      );
    } catch {
      return Promise.resolve(false);
    }
  }

  function setMuted(on) {
    settings.muted = Boolean(on);
    refreshGraph();
    savePreferences();
  }

  function setVolume(next) {
    if (!Number.isFinite(next)) return;
    settings.volume = clampVolume(next);
    refreshGraph();
    savePreferences();
  }

  function setPaused(on) {
    const value = Boolean(on);
    if (settings.paused === value) return;
    settings.paused = value;
    refreshGraph();
  }

  function setNight(on) {
    const value = Boolean(on);
    if (settings.night === value) return;
    settings.night = value;
    refreshGraph();
  }

  function status() {
    return {
      volume: settings.volume,
      muted: settings.muted,
      paused: settings.paused,
      night: settings.night,
      ready: graph.context?.state === "running",
    };
  }

  return { unlock, setMuted, setVolume, setPaused, setNight, status };
}

// The MUSIC toggle button. Hidden entirely in screenshot poses so captures
// stay clean; the returned handleKey is then a no-op.
export function installMusicControls(music, { hidden = false } = {}) {
  if (hidden) {
    return { handleKey: () => false, update: () => {} };
  }

  const button = document.createElement("button");
  button.type = "button";
  button.style.cssText = [
    "position:fixed",
    "right:18px",
    "bottom:104px",
    "z-index:4",
    "padding:6px 9px",
    "border-radius:8px",
    "border:1px solid #72a9aa",
    "background:#122638e8",
    "color:#edf4e4",
    "font:600 12px system-ui",
    "cursor:pointer",
  ].join(";");
  document.body.append(button);

  function update() {
    const current = music.status();
    button.textContent = current.muted ? "MUSIC OFF" : "MUSIC ON";
    button.title = "Toggle background music (N)";
    button.setAttribute("aria-pressed", String(current.muted));
    button.setAttribute(
      "aria-label",
      current.muted ? "Unmute background music" : "Mute background music",
    );
  }

  function toggle() {
    music.setMuted(!music.status().muted);
    update();
  }

  button.addEventListener("click", toggle);

  function handleKey(event) {
    if (event.key.toLowerCase() !== "n") return false;
    event.preventDefault();
    if (!event.repeat) toggle();
    return true;
  }

  update();
  return { handleKey, update };
}
