# Lanternwake — the painted Reach (visual branch)

**Base:** 7af6067. **Scope:** rendering and double-click compatibility only; no quest, collision, currency, or save schema changes.

## What changed / how to play

- Follow the existing road from Saltshore into Lanternwick. Harbor gulls and the water glints give way to timber cottages with split-slate roofs, shutters, smoke, barrels and strings of flags. The road has gravel, no highway-like center stripe, and lanterns under individual hoods.
- Pines, snow-laden firs, marsh willows, palms, rocks and fine ground strokes use region-specific silhouettes. At Frostcap it snows; in Whisperpine leaves drift; at night meadow/marsh fireflies appear. A full lighting cycle takes four minutes of play. The courier, enemies, route and HUD remain clear at night.
- Sail the southern sea after relighting the lighthouse to see its reflection. Water markings are clipped to the actual lakes and sea, so they never appear on dry ground.
- Open **game/index.html** directly with desktop Chrome; normal play does not require starting a local server. WASD/arrows walk, Shift sprints, E interacts/boards, M opens the map, Q the quest log.
- Existing screenshot links still work: append `?shot=village`, `?shot=drive`, `?shot=map` or `?shot=lighthouse` to the real playable entry. These baseline pose links stop the simulation: use normal play to observe the time cycle/finish the quest. The existing committed screenshots were **not** replaced: 柿子 should capture the final reviewed game in real Chrome.

## Integration notes for 柿子

The authoritative files remain the ES modules in `game/src/`. Chrome rejects those as direct module imports from a local file. `game/index.html` therefore points to a generated classic script with a private scope per source module. The renderer only adds local canvas paint passes; no asset downloads, fonts or external libraries.

**After merging any gameplay module changes**, run from the repo root:

```sh
node tools/build-file-entry.mjs
node tools/build-file-entry.mjs --check
node --check game/file-entry.min.js
node tests/world.test.mjs
```

Commit the regenerated `game/file-entry.min.js`, never hand-merge it. The generator supports local static named imports, namespace imports, simple defaults, aliased names, and side-effect-only imports. Unsupported syntax fails explicitly. When merging a second renderer, keep the terrain/water passes before roads, settlement pass before major landmarks, air/lighting **before** gameplay actors, route and HUD. If the other branch adds handmade houses using the pre-existing `drawHouse` it still exists. Index/renderer hooks and the generated output are the only likely overlap.

QA on the branch: real Google Chrome 159 directly opened the on-disk entry, all four official deep links and normal play; checked nonblank colored terrain, responding M map, and no page errors, failed resources or HTTP(S) requests. Optional repeat: `python tools/test-atmosphere-chrome.py <outside-repo-scratch-dir>` with desktop Google Chrome and Python Playwright installed. This developer-only harness writes four **unmodified browser captures to scratch**, not to the contest screenshots. No audio, game network requests, screenshots, licensing material, badges, owner metadata, or kit files added or changed by this branch.
