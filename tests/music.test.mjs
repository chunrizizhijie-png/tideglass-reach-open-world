import assert from "node:assert/strict";
import test from "node:test";
import { createMusic } from "../game/src/music.js";

function fakeContext() {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  return {
    state: "suspended", currentTime: 0, sampleRate: 8000, destination: {},
    resume: async function () { this.state = "running"; },
    createGain: () => ({ gain: param(), connect() {} }),
    createBiquadFilter: () => ({ type: "", frequency: param(), connect() {} }),
    createOscillator: () => ({ type: "", frequency: param(), connect() {}, start() {}, stop() {} }),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({ buffer: null, loop: false, connect() {}, start() {} }),
  };
}

test("music stays silent until unlock, then runs", async () => {
  let made = 0;
  const music = createMusic({ contextFactory: () => { made++; return fakeContext(); } });
  assert.equal(made, 0);
  assert.equal(music.status().ready, false);
  assert.equal(await music.unlock(), true);
  assert.equal(made, 1);
  assert.equal(music.status().ready, true);
});

test("disabled music never creates a context (screenshot poses)", async () => {
  const music = createMusic({ disabled: true, contextFactory: () => { throw new Error("must not run"); } });
  assert.equal(await music.unlock(), false);
});

test("mute and volume preferences persist and clamp", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const music = createMusic({ storage, contextFactory: fakeContext });
  music.setMuted(true); music.setVolume(7);
  assert.equal(music.status().muted, true);
  assert.equal(music.status().volume, 1);
  const again = createMusic({ storage, contextFactory: fakeContext });
  assert.equal(again.status().muted, true);
  assert.equal(again.status().volume, 1);
});
