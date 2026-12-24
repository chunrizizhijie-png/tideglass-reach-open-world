# V2: material sound feedback

Branch `dot/v2-sfx`, based on `b1420dd`. This patch only adds optional nonmusical, event-driven Web Audio feedback; it does not alter combat balance, quests, save format, or screenshot composition.

### Use it

No sound or audio context exists before the first trusted keyboard/pointer gesture. The bottom-right SFX controls provide a mute toggle, volume slider and readout. **U** toggles effects; **[ / ]** lowers/raises volume. The initial level is 36%, and the choice is saved locally if browser storage is available. The controls are hidden in frozen screenshot poses.

- Short ground contacts follow **actual walking distance**; grass, gravel/sand, snow, and wading use different noise texture. Running changes the spacing and intensity. Standing, soaring, sailing and driving never play footfalls.
- Staff whiff/contact, dodge and charged pulse provide distinct short fabric/impact/air noises. Taking damage gives a quieter low-thud response.
- Collecting a shard produces a crisp glass-like crackle; finishing a quest produces a paper/wood-like stamp.
- Map, quest journal, cargo ledger, windpost route book, flight, hidden/unfocused browser and screenshot poses are silent. Active sounds are stopped when entering a pause/mute state. No loop, stream, oscillator, tonal sequence, rhythm track, music, fetched or downloaded sound is included.

### Files

`game/src/sfx.js` owns the audio engine and accessible controls. The entrypoint calls its one-shot cues on real gameplay events and tracks stride distance; `game/file-entry.min.js` is generated and must be regenerated after merging sources. No change to kit, owners, license or badges.

### Verification

`node tools/build-file-entry.mjs && node tools/build-file-entry.mjs --check` and `node --test tests/*.test.mjs`: all 16 tests passed, including four new audio tests for lazy initialization, muted/paused suppression, distance-based steps, and bounded preferences even without storage.

Actual Chrome 159 headless, direct file:// entry, with ordinary autoplay policy and a fresh profile: no AudioContext until trusted keyboard input, running AudioContext and nonzero analyser peak after staff use, U mute/unmute and [ ] volume, each of M/Q/B/T suppressing sounds and gameplay, real keyboard route to a shard and through the first quest objective (QUEST 2/8, quest transient recorded), no context or controls in Warden shot, no external requests, no uncaught errors, no oscillator creation. This verifies actual WebAudio graph output, not subjective listening. The whole eight-quest chain, physical speaker quality and cross-browser audio were not re-played.

Repeat the real browser test from the repository root with `node tests/sfx.chrome.mjs`; set `CHROME_BIN` if Chrome is elsewhere. Set `TIDEGLASS_QA_ROOT` (existing D/E directory on this machine; otherwise OS temp) for its disposable browser profile. CDP communicates only with the local browser; the game itself opens directly by file. The test inspects the real audio graph from the browser, not a mocked player.
