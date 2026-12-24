# Generative BGM (柿子, round 2)

dot's v2-sfx branch shipped event sound effects only (its Sound plugin was
unavailable for music). This adds the missing score in `game/src/music.js`:
a slow D-major pentatonic harp line over D/Bm/G/A pad chords with a soft
filtered-noise sea wash, all synthesized live — no audio files, no network.

- Starts only after the first trusted key/pointer gesture; silent in
  screenshot poses, when the tab is hidden, or when the window loses focus.
- Night (dayPhase > 0.72 or < 0.08) darkens the tone filter and lifts the sea.
- N or the MUSIC button toggles; preference persists in localStorage.
- Verified by tests/music.test.mjs (lazy start, disabled in shots, prefs).
