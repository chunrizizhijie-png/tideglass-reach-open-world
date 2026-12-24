# Tideglass Reach — an open world courier adventure

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/chunrizizhijie-png/tideglass-reach-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/chunrizizhijie-png/tideglass-reach-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

The Tideglass Lighthouse has gone dark, and its beam was cut from a single
shard of sea-glass. You are the courier of the Reach: cross one hand-placed
coastal vale — snowcap, pinewood, sunmeadow, amber dunes, bramblefen marsh,
mirror lake and saltshore sea — on foot, by sail-cart and by ferry skiff,
gather the fallen tideglass shards, ring the marsh bells, face the Stone
Warden in the Sunken Court, and relight the lighthouse.

![Lanternwick Village and the golden quest route](screenshots/01-lanternwick-village.jpg)

## Run it

No build step and no network requests. Serve the static files and open them
in desktop Chrome:

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshot deep links (same file, query parameters): `?shot=village`,
`?shot=drive`, `?shot=map`, `?shot=lighthouse` — see `shots.json`.

## How to play

| Key | Action |
|---|---|
| WASD / arrow keys | Walk (hold mouse to walk toward the cursor) |
| Shift | Sprint (stamina) |
| E | Talk to people · drive the sail-cart · sail the ferry skiff · hop off |
| Space / mouse click | Swing your lantern staff (slimes, the Stone Warden) |
| M | Full map of the Reach with every landmark labelled |
| Q | Quest log |

## The world

- **One open map, 3600 × 2600**, six biomes (Frostcap Heights, Whisperpine
  Wood, Sunmeadow, Amber Dunes, Bramblefen Marsh, Saltshore), three lakes
  and the southern sea.
- **The Lantern Road** — a lantern-lit route linking harbor, village, lake
  bridge, dune market and lighthouse, with branches to the ruins and shrine.
  A golden dashed route always points to your current quest objective, on
  the ground and on the minimap.
- **10 named landmarks**: Saltshore Harbor, Lanternwick Village, Tideglass
  Lighthouse, Miller's Windmill, Sunken Court Ruins, Frostcap Shrine,
  Crystal Hollow, Mirror Bridge, Dune Market, Watchtower of Bells.
- **8-quest story chain** from Mara the Ferryman to Captain Lio, five
  wandering NPCs with dialogue, 24 collectible tideglass shards, coins,
  health and stamina, slime enemies and a Stone Warden boss.
- **Two vehicles**: the dune sail-cart (fast on the road) and the ferry
  skiff (sail the southern sea to the lighthouse).
- Everything is drawn in code on a canvas — houses, trees, water, the
  lighthouse beam — with zero image assets and zero network requests.

## Layout

- `game/index.html` + `game/src/world.js` (world data), `game/src/render.js`
  (canvas renderer), `game/src/main.js` (game logic, HUD, map, quests)
- `main.ts` — Node 22 entry: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts` (kit file, unchanged)
- `screenshots/` — 4 real Chrome renders; `shots.json` lists their deep links
- `tests/world.test.mjs` — `node tests/world.test.mjs`
- `REQUIREMENTS.md` — competition rules and the expansion brief

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
