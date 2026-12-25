# Round 3 — The courier's field journal

The HUD is a compact, painted maritime journal rather than a collection of
oversized text boxes. A lighthouse seal, restrained gilded edges, warm serif
title, icon-backed health/stamina/shards/coins, chart legend and contextual
keycaps establish visual hierarchy while leaving the center of the actual
world visible. The chart is explicitly north-up.

## How to play

- First objective: walk directly through the highlighted crystal (WASD,
  arrows, or hold the mouse); no pickup button is required. Earn the actual
  first shard. The display then switches to Lanternwick and shows the real
  story quest's coin reward.
- Each story chapter displays its actual eventual reward, direction and
  route distance; the Eastreach optional relay retains its independent
  target and eventual +35 reward.
- After the first pickup near Saltshore's Echo lantern, a small violet
  reminder appears. H activates the real Echo trail; the journal then shows
  the next memory name, ring index/distance and the actual +18 coin reward.
  Gold remains the main route, violet remains the optional memory. No
  change to quest or checkpoint state.
- The navigation helper favors a genuinely dry longer road when a direct
  shortcut runs through water; local shard and boat travel still point
  directly. Keycaps change to driving or combat controls when appropriate.
- Notifications expire with the existing message timer, rather than
  lingering six extra seconds after their intended end.

## Verification

Run `node tools/build-file-entry.mjs` and `node --test tests/*.test.mjs`.
New unit tests cover actual rewards, Echo gating/progression, dry route
selection and layout/control modes. For physical browser input, run
`CHROME=/path/to/chrome-headless-shell node tools/qa-r3-hud.mjs`; optionally
set `QA_CAPTURE_DIR` for new real Chrome captures (not committed). QA reads
the real canvas drawing and uses keyboard input, including W to collect
the starter shard, H, V, T/K and T/L. No external assets, network calls,
vendor kit or save-format changes; generated entry and final competition
screenshots will be regenerated in the integration branch.
