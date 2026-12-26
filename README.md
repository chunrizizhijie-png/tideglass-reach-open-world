# Tideglass Reach — an open world courier adventure

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/chunrizizhijie-png/tideglass-reach-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/chunrizizhijie-png/tideglass-reach-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

The Tideglass Lighthouse has gone dark, and its beam was cut from a single
shard of sea-glass. You are the courier of the Reach: cross one hand-placed
coastal vale and its eastern annex — snowcap, pinewood, sunmeadow, amber
dunes, bramblefen marsh, chalk terraces, ochre glasslands, mirror lake and
saltshore sea — on foot, by sail-cart, ferry skiff and sailwing, gather the
fallen tideglass shards, ring the marsh bells, work the Shore Ledger, face
the Stone Warden in the Sunken Court, and relight the lighthouse.

![Signal Weave – catch the light along the coast at blue hour](screenshots/01-signal-weave.jpg)

## Run it

No network requests. Open `game/index.html` directly in desktop Chrome
(the generated classic-script entry `game/file-entry.min.js` works from
disk; regenerate it with `node tools/build-file-entry.mjs` after editing
`game/src/`), or serve the static files:

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshot deep links (same file, query parameters): `?shot=signal`,
`?shot=drive`, `?shot=map`, `?shot=warden` — see `shots.json`. Extra
poses: `?shot=village`, `?shot=eastreach`, `?shot=passage`, `?shot=waybill`,
`?shot=lighthouse`, `?shot=opening` (the same fresh-start scene), and
`?shot=echo` / `?shot=beacon` (the violet memory trail and completed light relay).

## First 30 seconds

Start at Saltshore Harbor. Use WASD, arrow keys, or hold the mouse toward the
highlighted tideglass shard on the beach to collect it. The goal then returns
to Lanternwick Village; the golden path and compass guide you toward the next
waypoint. Approach a person and press E to talk. You can ignore this optional
opening guide and explore freely; an existing saved journey skips it.
After collecting your first shard, follow the cyan coastal lenses if you
want a quick side adventure: tap **E** as the sweeping light reaches its
receiver, repeat three times, and light the courier beacon for 12 coins.

The first view uses the same live world camera as normal gameplay. All art is
local procedural canvas rendering; no external files or services are needed.

## How to play

The default **Vista** mode is a real third-person perspective over the same
world and quest simulation. WASD / arrows move relative to the chase camera,
hold the mouse on visible ground to walk toward it, and comma/period orbit the
camera. Press **V** at any time outside an overlay to switch to the original
top-down view (world-axis controls); both views share the same hero, quests
and save. Open `?view=2d` to start with the top-down view directly.

| Key | Action |
|---|---|
| WASD / arrow keys | Walk (hold mouse to walk toward the cursor) |
| V / comma / period | Toggle live Vista/chart view / orbit camera left/right |
| Shift | Sprint (stamina) |
| E | Talk to people · drive the sail-cart · sail the ferry skiff · catch light at Signal Weave lenses · work Eastreach stations · hop off |
| Space / mouse click | Swing your lantern staff (each landed swing lights a spark) |
| Z / X | Drift-step dodge (stamina) / lantern pulse (spend 3 sparks) |
| F / B / R | Work a Shore Ledger station / cargo ledger / eat a smoked ration |
| T, then 1–5 | Windpost route book; sailwing back to a mast you visited on foot |
| K / L (in route book) | Save / load your journey in this browser |
| G | Join a living-world encounter (tidal salvage, caravan escort, starglow watch) |
| H | Invoke Tideglass Echo near Saltshore after collecting a shard; follow three violet memories |
| M | Full map of the Reach with every landmark labelled |
| Q | Quest log (also tracks the marsh-chime riddle) |
| U / [ ] | Sound effects on/off and volume (material footsteps, hits, shards) |
| N | Background music on/off (generative coastal harp, pads and sea wash) |

## The world

- **One open map, 5000 × 2600**, nine biomes (Frostcap Heights,
  Whisperpine Wood, Sunmeadow, Amber Dunes, Bramblefen Marsh, Saltshore,
  Chalk Terraces, Ochre Glasslands, Lowglass Estuary), three lakes, a
  tidal cut with a timber crossing, and the southern sea. A four-minute
  day/night cycle, regional weather particles and lantern light.
- **The Lantern Road** — a lantern-lit route linking harbor, village, lake
  bridge, dune market, lighthouse and the Eastreach loop. A golden dashed
  route always points to your current quest objective, on the ground and
  on the minimap.
- **13 named landmarks**: the original ten plus Chalkstep Waterworks,
  Cinderkiln Village and Kestrel Signal Cape, joined by an optional
  fog-signal relay expedition (tide gauge + amber lens → signal mast).
- **8-quest story chain** from Mara the Ferryman to Captain Lio, seven
  wandering NPCs with dialogue, 24 collectible tideglass shards, coins,
  health and stamina.
- **Combat with readable telegraphs**: Reed Glops, Prism Moths and Salt
  Skippers mark the ground before they strike; the Stone Warden alternates
  a lane, a hollow ring with a safe center, and Three Chimes. Victories
  forge two equipment tiers (Split-glass Lens, Foamstep Boots).
- **Shore Ledger economy**: fish at the Bell Net, smoke rations at the
  village hearth, mine ochre ore, and fill three named commissions at the
  Packet Exchange (timing-band minigames, cargo ledger on B).
- **Travel**: sail-cart (fast on roads) and ferry skiff with momentum
  handling, five discoverable windposts with animated sailwing returns,
  and a manual local save (K/L in the route book).
- **Tideglass Echo**: recover the lost courier’s memories from three real lantern waypoints; activate H near Saltshore after finding a shard, follow violet beacons, earn 18 coins and restored stamina once.
- **Signal Weave**: three timed optical relays physically linked by cyan
  beams along the coastal path. Catch each light and restore the beacon;
  its 12-coin reward and completed stage persist across both live views.
- **Illustrated nautical chart and crafted Vista**: detailed biomes,
  engraved landmarks, local roads, tide water, layered mountain horizons,
  day/night lighting, articulated courier and Warden, stitched sailcraft,
  and regionally distinct timber and stone architecture.
- **Living world**: timed tidal-salvage, caravan-escort and starglow
  encounters at six sites (green map markers, G to join), plus the
  Lost Waybill marsh-chime riddle — read the dockside clues, ring three
  chimes in order, earn 30 coins once.
- **Synthesized audio, zero files**: event-driven material sound effects
  and a generative WebAudio score (pentatonic harp, pad chords, sea wash;
  darker at night). Both start only after your first key or click.
- Everything is drawn in code on a canvas — houses, trees, water, the
  lighthouse beam — with zero image assets and zero network requests.

## Layout

- `game/index.html` + modular ES sources in `game/src/` (`world`, `eastreach`,
  `render`, `atmosphere`, `east-art`, `combat`, `combat-art`, `activities`,
  `trade-render`, `travel-motion`, `travel`, `travel-checkpoint`, `sfx`,
  `music`, `encounters`, `encounter-art`, `marsh-chimes`, `main`, and the
  perspective camera, scene painter, terrain, scenery and actor modules);
  `game/file-entry.min.js` is generated from them for direct file opening
- `main.ts` — Node 22 entry: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts` (kit file, unchanged)
- `screenshots/` — 4 real Chrome renders; `shots.json` lists their deep links
- `tests/*.test.mjs` — world, eastreach, activities, combat, travel,
  encounters, marsh-chimes, sfx, music and checkpoint suites;
  run all with `node --test tests/*.test.mjs`
- `docs/changes/` — per-system design and verification notes
- `REQUIREMENTS.md` — competition rules and the expansion brief;
  `REVIEW_NOTES.md` — what was reviewed and landed, and from which branches

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
