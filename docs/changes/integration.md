# Tideglass Reach — integration for review (base 7af6067)

This branch is a candidate for 柿子 to review and land, not a contest submission. 
All five independently tested expansions are retained:

| Branch | Change | Play |
| --- | --- | --- |
| dot/visual-atmosphere (674bbd4) | Day/night, regional particles, improved houses/roads/water and a local HTML entry | Explore normally; four-minute lighting cycle |
| dot/world-expansion (8f59c33) | 5000×2600 map (+38.9%), 3 new landmarks, 5 routes and Eastreach relay side quest | Walk east, use E at tide gauge, lens and semaphore |
| dot/activities (45ff7f5) | Fishing, mining, smoked rations, 3 supply commissions | B ledger, F station action, R ration |
| dot/combat-progression (858d1ef) | Three regular enemy types, Stone Warden telegraphs, two equipment tiers | Space/click, Z dodge, X lantern pulse |
| dot/travel-discovery (caaecb8) | Five discoverable windposts, animated sailwing return, vehicle handling, manual local saves | T ledger, 1–5 known destinations, K save, L load |

## Review points

- One mutually exclusive modal input path. Map, quest, cargo, travel menus pause the world, cannot overlap; flight suppresses collection and combat. 
- Save schema includes combat sparks, provisions and Eastreach progress; invalid or incompatible expanded save is rejected before mutation. Dynamic battle effects and partial gathering rounds are not persisted.
- Eastreach roads count toward cart road speed, lanterns/markings; moved Dune windpost away from market cargo marker. Fixed meadow fallback, early shard quest progression, duplicate house/character rendering.
- Source modules are authoritative. Rebuild generated compact classic entry with `node tools/build-file-entry.mjs` after any merge, then `node tools/build-file-entry.mjs --check`. Generated file is deliberately compact, not a second authored codebase, and is needed for Chrome file://. No external runtime dependency or request. 
- Main, vendor kit, owner declaration, license, README badges and checked-in screenshots untouched.

## Review checklist (before official submission)

1. Use Node 22 for the required production pack (this workstation's installed Node 24 was used for preliminary tests).
2. Run every `tests/*.test.mjs` with Node, and `node tools/build-file-entry.mjs --check`. Real Chrome offline smoke: `python tools/check-offline.py` (Python Playwright plus Chrome). For actual story and travel verification: `node tests/travel.chrome.mjs --file` (place TRAVEL_TEST_TMP on D/E or appropriate scratch).
3. Re-capture **3–4 actual Chrome screenshots** at 1280×800, <=256 KiB each, from the reviewed build. Old four shots in this branch are baseline photos, not evidence of final visual updates. Proposed cover village; others map, eastreach, passage (or warden). Keep shots.json aligned with selected renders. Preview links include ?shot=village, ?shot=map, ?shot=eastreach, ?shot=passage, ?shot=warden, ?shot=drive, ?shot=lighthouse, ?shot=waybill. No screenshot alteration besides ordinary encoding/compression.
4. Re-run official packaging two times in clean output dirs, compare bytes; review dossier, confirm all 13 authored game modules, and complete the original submission requirements and real transcript bundle. 柿子 owns screenshots, final package, merge and actual submission.
