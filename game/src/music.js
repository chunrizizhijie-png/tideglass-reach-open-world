// Generative coastal BGM, synthesized live with WebAudio: a slow pentatonic
// harp line over warm pad chords and a soft sea wash. No audio files, no
// network. Starts only after a trusted user gesture (browser autoplay rule),
// pauses when the tab is hidden or unfocused, and stays silent in the frozen
// screenshot poses. Press N or use the MUSIC button to toggle it.
const prefKey = "tideglass:music:v1";
const clamp01 = (n) => Math.max(0, Math.min(1, n));
// D major pentatonic ladder for the harp melody (Hz).
const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
// Slow chord roots (D, Bm, G, A) as pad triads.
const CHORDS = [
  [146.83, 220.0, 293.66],
  [123.47, 185.0, 246.94],
  [98.0, 196.0, 293.66],
  [110.0, 220.0, 329.63],
];
const browserContext = () => {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Audio ? new Audio() : null;
};

export function createMusic({ disabled = false, contextFactory = browserContext, storage = null } = {}) {
  let volume = 0.5, muted = false, paused = false, night = false;
  let context = null, master = null, toneFilter = null, seaGain = null;
  let timer = null, nextNoteAt = 0, step = 0, chordIndex = 0, seed = 424243;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  if (!disabled && storage) {
    try {
      const pref = JSON.parse(storage.getItem(prefKey) || "null");
      if (pref && typeof pref.muted === "boolean" && Number.isFinite(pref.volume)) {
        volume = clamp01(pref.volume); muted = pref.muted;
      }
    } catch {}
  }
  const persist = () => { if (!disabled && storage) try { storage.setItem(prefKey, JSON.stringify({ volume, muted })); } catch {} };
  const audible = () => !disabled && !muted && !paused && volume > 0 && context?.state === "running";
  function updateMaster() {
    if (!master) return;
    master.gain.setTargetAtTime(audible() ? volume * 0.5 : 0, context.currentTime, 0.25);
    if (toneFilter) toneFilter.frequency.setTargetAtTime(night ? 900 : 2400, context.currentTime, 0.8);
    if (seaGain) seaGain.gain.setTargetAtTime(night ? 0.05 : 0.032, context.currentTime, 0.8);
  }
  function pluck(freq, at, peak) {
    const osc = context.createOscillator(), gain = context.createGain();
    osc.type = "triangle"; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.4);
    osc.connect(gain); gain.connect(toneFilter);
    osc.start(at); osc.stop(at + 2.5);
  }
  function pad(freqs, at, seconds) {
    for (const freq of freqs) {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = "sine"; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.045, at + seconds * 0.35);
      gain.gain.linearRampToValueAtTime(0.0001, at + seconds);
      osc.connect(gain); gain.connect(toneFilter);
      osc.start(at); osc.stop(at + seconds + 0.1);
    }
  }
  function startSea() {
    const length = Math.ceil(context.sampleRate * 3);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let lastSample = 0;
    for (let i = 0; i < length; i++) { lastSample = lastSample * 0.98 + (random() * 2 - 1) * 0.02; data[i] = lastSample * 3; }
    const source = context.createBufferSource(); source.buffer = buffer; source.loop = true;
    const filter = context.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 480;
    seaGain = context.createGain(); seaGain.gain.value = 0.032;
    const swell = context.createOscillator(), swellGain = context.createGain();
    swell.frequency.value = 0.07; swellGain.gain.value = 0.014;
    swell.connect(swellGain); swellGain.connect(seaGain.gain);
    source.connect(filter); filter.connect(seaGain); seaGain.connect(master);
    source.start(); swell.start();
  }
  // Lookahead scheduler: one gentle note every ~0.9s, a new pad chord every
  // 8 steps, with rests so the coast stays calm rather than busy.
  function schedule() {
    if (!context) return;
    while (nextNoteAt < context.currentTime + 0.6) {
      const at = Math.max(nextNoteAt, context.currentTime + 0.05);
      if (step % 8 === 0) { pad(CHORDS[chordIndex % CHORDS.length], at, 7.6); chordIndex++; }
      if (random() > 0.28) {
        const degree = Math.floor(random() * SCALE.length);
        pluck(SCALE[degree], at, night ? 0.05 : 0.075);
        if (random() > 0.82) pluck(SCALE[Math.max(0, degree - 2)] / 2, at + 0.45, 0.04);
      }
      step++; nextNoteAt = at + 0.9;
    }
  }
  function unlock() {
    if (disabled) return Promise.resolve(false);
    try {
      if (!context) {
        context = contextFactory();
        if (!context) return Promise.resolve(false);
        master = context.createGain(); master.gain.value = 0; master.connect(context.destination);
        toneFilter = context.createBiquadFilter(); toneFilter.type = "lowpass";
        toneFilter.frequency.value = night ? 900 : 2400; toneFilter.connect(master);
        startSea();
        nextNoteAt = context.currentTime + 0.1;
        timer = setInterval(schedule, 250);
        if (timer && typeof timer.unref === "function") timer.unref();
      }
      return Promise.resolve(context.resume()).then(() => { updateMaster(); return context.state === "running"; }, () => false);
    } catch { return Promise.resolve(false); }
  }
  function setMuted(on) { muted = !!on; updateMaster(); persist(); }
  function setVolume(next) { if (Number.isFinite(next)) { volume = clamp01(next); updateMaster(); persist(); } }
  function setPaused(on) { if (paused !== !!on) { paused = !!on; updateMaster(); } }
  function setNight(on) { if (night !== !!on) { night = !!on; updateMaster(); } }
  const status = () => ({ volume, muted, paused, night, ready: context?.state === "running" });
  return { unlock, setMuted, setVolume, setPaused, setNight, status };
}

export function installMusicControls(music, { hidden = false } = {}) {
  if (hidden) return { handleKey: () => false, update: () => {} };
  const button = document.createElement("button");
  button.type = "button";
  button.style.cssText = "position:fixed;right:18px;bottom:104px;z-index:4;padding:6px 9px;border-radius:8px;border:1px solid #72a9aa;background:#122638e8;color:#edf4e4;font:600 12px system-ui;cursor:pointer";
  document.body.append(button);
  const update = () => {
    const s = music.status();
    button.textContent = s.muted ? "MUSIC OFF" : "MUSIC ON";
    button.title = "Toggle background music (N)";
    button.setAttribute("aria-pressed", String(s.muted));
    button.setAttribute("aria-label", s.muted ? "Unmute background music" : "Mute background music");
  };
  function toggle() { music.setMuted(!music.status().muted); update(); }
  button.addEventListener("click", toggle);
  function handleKey(e) {
    if (e.key.toLowerCase() !== "n") return false;
    e.preventDefault();
    if (!e.repeat) toggle();
    return true;
  }
  update();
  return { handleKey, update };
}
