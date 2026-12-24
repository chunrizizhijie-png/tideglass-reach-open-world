# The Lost Waybill — optional marsh chime riddle

Branch `dot/v2-sidequests` from `b1420dd`. The original eight-quest story, existing map extent, landmarks, economy, and Eastreach relay remain intact. No new key, assets or network access.

## How to discover and play

On the first bend of the Lantern Road east of Saltshore Harbor, approach the old post box (760, 2080) on foot and press **E**. Read the rhyme: *Wings wake the tide; the reeds reply; the star seals the passage.* Three separate chimes now appear in the full **M** chart as cyan round glyphs around the Watchtower. The **Q** log retains the clue and progress.

Find the actual stone-and-brass stations: the gull on the southern marsh path, the reed on the northern approach and the star to the east. Their distinct hand-drawn emblems correspond to the rhyme. Ring them by standing within 65 world pixels and pressing **E** in the right order (Gull → Reed → Star). A wrong order resets the sequence without losing coins or health; if the gull is rung again, it restarts that first step. A correctly rung station becomes illuminated and swings gently. When all three answer, the guild releases a **one-time 30 coin** payment and records the waybill as complete. Further interaction only acknowledges the completed route.

The old box alone is visible on the chart before acceptance. Main story route stays gold; the optional chime marks are cyan (gold when solved). This puzzle can be played before or after visiting Lanternwick and does not complete or move main objectives.

## Checkpoint & merge seams

`game/src/marsh-chimes.js` contains logic, four art stations, map markers and the small log footer. State is a single validated stage integer (0 unaccepted, 1 accepted, 2–3 partial, 4 complete). The existing T/K/L manual save stores `marsh-chimes` via the extension registry. Optional fifth registry argument `true` permits an older save lacking precisely that extension to initialize fresh; all older required fields and unknown-field rejection remain strict.

`main.js`: initialization/registry, E after vehicle and East station handling and before NPCs, E-repeat guard, map marks and legend, Q footer. Main-story log text is constrained to its panel. `render.js`: import + draw chimes before atmospheric pass. `east-art.js`: returns already-planned chart-label rectangles so new maps avoid all labels/player dot; no existing layout logic changed. `game/file-entry.min.js` was regenerated; rebuild after merging every new source branch.

## Verification

- `node tests/marsh-chimes.test.mjs`: station safety and spacing, riding exclusion, prerequisite, wrong order/restart, correct input, exactly one payout; strict invalid-save rejection and backward-compatible missing optional field.
- All seven test files passed, including the existing integration-checkpoint suite; `node tools/build-file-entry.mjs --check` and local Node 24 dossier smoke passed.
- Real Chrome 159, ordinary **file://** start, actual WASD/E: read waybill, wrong-order reset, Gull, save partial, accidentally ring Star, load via T/L, Reed, Star, +30, repeat E and save unchanged coins. No runtime exceptions or external HTTP(S) requests. Map and quest views were inspected in real Chrome only; no baseline screenshots were replaced.
- Optional sidequest content is intentionally light. No submission, main edit, external media or protected file changes; reviewer chooses final screenshots and submission.