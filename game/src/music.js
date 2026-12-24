// Ambient score for Tideglass Reach, synthesized live with WebAudio.
//
// Three voices share one master bus: a plucked pentatonic line, slow pad
// triads moving D - Bm - G - A, and a lowpassed noise wash standing in for
// surf. Nothing is fetched and no audio asset ships with the game.
//
// The AudioContext appears only after unlock() is called from a user
// gesture. Muting (N key or the MUSIC button) and volume survive reloads
// through local storage; screenshot poses skip the button entirely.

const PREF_KEY = "tideglass:music:v1";

// D-major pentatonic ladder for the plucked line, hertz.
const LADDER = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];

// One triad per chord in the cycle.
const TRIADS = [
  [146.83, 220.0, 293.66],
  [123.47, 185.0, 246.94],
  [98.0, 196.0, 293.66],
  [110.0, 220.0, 329.63],
];

const STEP_GAP = 0.9;
const STEPS_IN_CHORD = 8;
const PAD_SPAN = 7.6;
const LOOKAHEAD = 0.6;
const TICK_MS = 250;

const bound01 = (n) => Math.min(1, Math.max(0, n));

function pickContextCtor() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

// Xorshift generator: the tune repeats identically every session and the
// tests never depend on Math.random.
function xorshift(seed) {
  let bits = seed;
  return () => {
    bits ^= bits << 13;
    bits ^= bits >>> 17;
    bits ^= bits << 5;
    return (bits >>> 0) / 4294967296;
  };
}

export function createMusic(opts = {}) {
  const off = opts.disabled ?? false;
  const makeContext = opts.contextFactory ?? pickContextCtor;
  const store = opts.storage ?? null;

  const mix = { volume: 0.5, muted: false, paused: false, night: false };
  const bus = { ctx: null, master: null, tone: null, sea: null };
  const clock = { timer: null, due: 0, step: 0, chord: 0 };
  const roll = xorshift(424243);

  restore();

  function restore() {
    if (off || !store) return;
    try {
      const raw = JSON.parse(store.getItem(PREF_KEY) || "null");
      if (raw && typeof raw.muted === "boolean" && Number.isFinite(raw.volume)) {
        mix.volume = bound01(raw.volume);
        mix.muted = raw.muted;
      }
    } catch {
      // Damaged preferences simply mean defaults.
    }
  }

  function persist() {
    if (off || !store) return;
    try {
      store.setItem(PREF_KEY, JSON.stringify({ volume: mix.volume, muted: mix.muted }));
    } catch {
      // A blocked store must never break playback.
    }
  }

  const sounding = () =>
    !off && !mix.muted && !mix.paused && mix.volume > 0 && bus.ctx?.state === "running";

  // Glide every live parameter toward its target; abrupt jumps would click.
  // After dark the tone filter closes down and the surf rises a touch.
  function applyMix() {
    if (!bus.master) return;
    const t = bus.ctx.currentTime;
    bus.master.gain.setTargetAtTime(sounding() ? mix.volume * 0.5 : 0, t, 0.25);
    bus.tone?.frequency.setTargetAtTime(mix.night ? 900 : 2400, t, 0.8);
    bus.sea?.gain.setTargetAtTime(mix.night ? 0.05 : 0.032, t, 0.8);
  }

  // A short attack followed by a long exponential tail, routed via the tone
  // filter so night mode softens every pluck.
  function pluck(freq, when, peak) {
    const osc = bus.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;

    const env = bus.ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(peak, when + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 2.4);
    env.connect(bus.tone);

    osc.connect(env);
    osc.start(when);
    osc.stop(when + 2.5);
  }

  function swellChord(freqs, when) {
    for (const freq of freqs) {
      const osc = bus.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;

      const env = bus.ctx.createGain();
      env.gain.setValueAtTime(0.0001, when);
      env.gain.linearRampToValueAtTime(0.045, when + PAD_SPAN * 0.35);
      env.gain.linearRampToValueAtTime(0.0001, when + PAD_SPAN);

      osc.connect(env);
      env.connect(bus.tone);
      osc.start(when);
      osc.stop(when + PAD_SPAN + 0.1);
    }
  }

  // Smoothed noise looped through a muffling filter; a very slow oscillator
  // breathes on its gain so it reads as surf rather than static.
  function addSurf() {
    const ctx = bus.ctx;
    const frames = Math.ceil(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let carry = 0;
    for (let i = 0; i < frames; i += 1) {
      carry = carry * 0.98 + (roll() * 2 - 1) * 0.02;
      data[i] = carry * 3;
    }

    const loop = ctx.createBufferSource();
    loop.buffer = buffer;
    loop.loop = true;

    const muffle = ctx.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 480;

    bus.sea = ctx.createGain();
    bus.sea.gain.value = 0.032;

    const breath = ctx.createOscillator();
    breath.frequency.value = 0.07;
    const depth = ctx.createGain();
    depth.gain.value = 0.014;
    breath.connect(depth);
    depth.connect(bus.sea.gain);

    loop.connect(muffle);
    muffle.connect(bus.sea);
    bus.sea.connect(bus.master);
    loop.start();
    breath.start();
  }

  // Keep a little under a second of music queued. Rests are common by
  // design, and an occasional quiet echo answers the main pluck.
  function queueAhead() {
    const ctx = bus.ctx;
    if (!ctx) return;
    while (clock.due < ctx.currentTime + LOOKAHEAD) {
      const when = Math.max(clock.due, ctx.currentTime + 0.05);

      if (clock.step % STEPS_IN_CHORD === 0) {
        swellChord(TRIADS[clock.chord % TRIADS.length], when);
        clock.chord += 1;
      }

      if (roll() > 0.28) {
        const degree = Math.floor(roll() * LADDER.length);
        pluck(LADDER[degree], when, mix.night ? 0.05 : 0.075);
        if (roll() > 0.82) {
          pluck(LADDER[Math.max(0, degree - 2)] / 2, when + 0.45, 0.04);
        }
      }

      clock.step += 1;
      clock.due = when + STEP_GAP;
    }
  }

  function wireGraph() {
    bus.ctx = makeContext();
    if (!bus.ctx) return false;

    bus.master = bus.ctx.createGain();
    bus.master.gain.value = 0;
    bus.master.connect(bus.ctx.destination);

    bus.tone = bus.ctx.createBiquadFilter();
    bus.tone.type = "lowpass";
    bus.tone.frequency.value = mix.night ? 900 : 2400;
    bus.tone.connect(bus.master);

    addSurf();
    clock.due = bus.ctx.currentTime + 0.1;
    clock.timer = setInterval(queueAhead, TICK_MS);
    // In Node the scheduler must not hold the test process open.
    if (clock.timer && typeof clock.timer.unref === "function") clock.timer.unref();
    return true;
  }

  function unlock() {
    if (off) return Promise.resolve(false);
    try {
      if (!bus.ctx && !wireGraph()) return Promise.resolve(false);
      return Promise.resolve(bus.ctx.resume()).then(
        () => {
          applyMix();
          return bus.ctx.state === "running";
        },
        () => false,
      );
    } catch {
      return Promise.resolve(false);
    }
  }

  const flag = (name) => (on) => {
    const value = Boolean(on);
    if (mix[name] === value) return;
    mix[name] = value;
    applyMix();
  };

  return {
    unlock,
    setMuted(on) {
      mix.muted = Boolean(on);
      applyMix();
      persist();
    },
    setVolume(next) {
      if (!Number.isFinite(next)) return;
      mix.volume = bound01(next);
      applyMix();
      persist();
    },
    setPaused: flag("paused"),
    setNight: flag("night"),
    status() {
      return {
        volume: mix.volume,
        muted: mix.muted,
        paused: mix.paused,
        night: mix.night,
        ready: bus.ctx?.state === "running",
      };
    },
  };
}

// Floating MUSIC toggle. Screenshot poses hide it so captures stay clean,
// and the key handler degrades to a no-op there.
export function installMusicControls(music, { hidden = false } = {}) {
  if (hidden) return { handleKey: () => false, update: () => {} };

  const btn = document.createElement("button");
  btn.type = "button";
  btn.style.cssText = [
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
  document.body.append(btn);

  function update() {
    const { muted } = music.status();
    btn.textContent = muted ? "MUSIC OFF" : "MUSIC ON";
    btn.title = "Toggle background music (N)";
    btn.setAttribute("aria-pressed", String(muted));
    btn.setAttribute("aria-label", muted ? "Unmute background music" : "Mute background music");
  }

  function flip() {
    music.setMuted(!music.status().muted);
    update();
  }

  btn.addEventListener("click", flip);

  function handleKey(event) {
    if (event.key.toLowerCase() !== "n") return false;
    event.preventDefault();
    if (!event.repeat) flip();
    return true;
  }

  update();
  return { handleKey, update };
}
