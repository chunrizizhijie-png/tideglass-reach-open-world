# Eastreach relay tracking and honest preview pose

Based on b1420dd, this is a small presentation and navigation change. The eight story chapters, reward rules, persistent state schema, gameplay interaction range and land geometry are unchanged.

## How it plays
- Enter the annex east of the 3600-pixel boundary while the fog-signal relay is unfinished. The normal quest panel now becomes **SIDE QUEST · FOG-SIGNAL RELAY**. It names the nearest missing tide-gauge or lens station and the genuine distance. The same objective drives the gold ground marker, minimap and M chart.
- Press E beside Chalkstep's gauge and Cinderkiln's kiln, in either order. Progress displays 0/3, 1/3 then 2/3, returning to the main story only when both supplies are delivered to Kestrel's mast. Walking out of the annex also returns to the story HUD; Q retains the original eight-quest log throughout. Flight is not interrupted.
- The story engine still reads its real objective, not the optional display objective. Relay persistence and its one-time +35 coin reward remain unchanged.
- Real Chrome deep link `?shot=eastreach` places the courier on the approaches to the kiln. The local HUD, golden marker and interaction prompt agree. The pose pauses normal movement but E genuinely collects the lens using the same interaction handler, then shows Chalkstep as the next stop. The screenshot pose does not persist checkpoint progress.

## Validation
- All seven Node test files pass, including the new pure routing test (nearest station, both orders, completion, no-route cases and unchanged main state).
- `node tools/build-file-entry.mjs --check` and `node --check game/file-entry.min.js` pass.
- Real Chrome 159 opened the direct on-disk `game/index.html`, all eight shot links and normal play with no HTTP(S)/websocket request, failed resource or page exception. E updated the active route from the kiln to the waterworks and M showed the same new target. No audio assets or audio code introduced.
- Official `screenshots/`, vendor kit, licensing, owner metadata and README badges were not touched. 柿子 should capture updated real Chrome evidence after merging. If another branch edits source later, regenerate the classic entry with `node tools/build-file-entry.mjs`; never hand-merge it.

