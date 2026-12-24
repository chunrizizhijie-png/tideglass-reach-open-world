# Round 2 review candidate — based on main b1420dd

Independent changes merged in this review branch only:
- **dot/v2-sfx (ce56da9):** original nonmusical WebAudio interaction sound effects (footsteps, hits, hurt, collected shards, quest completion). User interaction unlocks output. U mute; [ / ] volume; compact click controls. All menus, blur, flight, and fixed shots silence output. BGM is not included; the Sound plugin was unavailable.
- **dot/v2-eastreach-pose (d2df898):** the local fog-signal relay HUD, gold route, minimap and map all follow the same authentic side-quest target and progress while exploring Eastreach. Main quest index is unchanged. Windpost arrival now refreshes nearest-shard direction.
- **dot/v2-sidequests (1464852):** Lost Waybill/three-chime order puzzle. Visit the dockside letter box, read the clues, interact with the three distinctive inland markers using E. Wrong order resets the puzzle; completing it pays 30 coins once. M and Q expose the optional task. Repeated E keydown is ignored.
- **dot/v2-encounters (ac823df):** tidal salvage, moving caravan escorts, and starglow observation, at six eligible locations. G activates/interacts. Encounter timers pause with menus/flight and rewards are persisted. Green map markers indicate encounters.

The optional checkpoint registrations allow older b1420dd saves with only the original three expansion sections to migrate to the two new sections. Malformed present values or missing old mandatory sections still reject atomically. Fixed overlapping menu inputs remain preserved.

## Review / release
- All original and new Node unit-test files passed on the local installed Node 24. Build with the required Node 22 during final review.
- `node tools/build-file-entry.mjs && node tools/build-file-entry.mjs --check` after any game/src merge. The generated compact classic entry includes 17 source modules; runtime is file:// compatible without external files or requests.
- Real Chrome file:// checks: audio unlock/nonzero sample, moves/collection, main quest advance, mute and volume, four paused overlays, shot silence. Independent integrated Chrome QA also passed all five save sections and migration of a real b1420dd save, invalid-save atomic rejection, flight route refresh, E repeat prevention, three-chime one-time +30 and salvage one-time +12. Three event types passed unit simulations; salvage was played through in Chrome.
- Two isolated test-dossier outputs are byte-identical; 18 readable source files (~152 KB), no truncated source. Official kit, owner, license, README badges and committed screenshots unchanged by this candidate.
- Refresh screenshots only from the reviewed build in actual Chrome. `?shot=eastreach` is now aligned with the relay; `?shot=encounter` offers an optional new event shot. 柿子 chooses screenshots and performs the final packaging and contest submission. No official submission or main merge from this branch.
