# Eastreach / The Fogbound Pilot

**Branch:** dot/world-expansion, based on 7af6067. This is an optional expedition, not a replacement for the lighthouse story.

## What changed

The playable map is now 5000 × 2600 (previously 3600 × 2600): 1,400 additional world pixels of contiguous land and sea to the east, about 39% more map area. The original map, eight main quests, and 24 original shard coordinates are retained. Five connected trail segments join the existing route at the lighthouse and Dune Market approaches.

| Destination | Place and activity |
| --- | --- |
| Chalkstep Waterworks (3800, 760) | A stone aqueduct and turning gauge wheel beneath the Chalk Terraces; take the high-water reading. |
| Cinderkiln Village (4540, 1050) | Go through a glassmaking village in the Ochre Glasslands. Visit the brick kiln and collect the amber lens. |
| Kestrel Signal Cape (4640, 1970) | Raise the flags along the Lowglass Estuary to guide the missing pilot home. The mast retains its raised flags after completion. |

Seven houses, two roaming villagers, vineyard plots and a tidal cut give the destinations distinct identities. The chart and water tests use the same channel coordinates. Cross the estuary on its timber bridge at (4140, 1800); all five marked trails stay on dry ground. Towns, trails, new coastline and crossing appear in the live minimap and full chart. Full-chart labels are laid out using measured text width, with leader lines where necessary.

## How to play

Open the full chart with **M**. From Dune Market or the lighthouse approach, head **east** on either connected lane. Walk or use the cart; dismount with **E** before working a station. Stand by the waterwheel or brick kiln and press **E**, in either order. Visit the cape's signal mast and press **E** with both items ready. The pilot's answering signal pays **35 coins once**. Checking the cape early tells you precisely which stop you still need. The original golden quest route continues to track the main quest, not this optional expedition.

## What to inspect

- The existing map shot now shows all 13 named landmarks and how the new road loop fits.
- An additional optional game view, **?shot=eastreach**, frames the glass village as rendered by the real game. It is posed like the four baseline shot links; open the unparameterized entry for interactive play.
- For a memorable gameplay view, walk to the cape after finishing the relay: the semaphore changes from slack muted flags to a raised amber-and-red signal.

## Verification and handoff

- From the repository root: **node tests/world.test.mjs** and **node tests/eastreach.test.mjs**. The latter tests physical graph connectivity from the main road, samples every ≤4 units along each new trail for dry ground, checks the bridge, both quest orders, the one-time reward, and save-state validation.
- Independently played from the ordinary start via the local HTML server in real desktop Chrome 159. WASD movement and the actual E key produced the high-water message, lens message, pilot rescue (+35) and harmless repeat interaction. No runtime exceptions or external HTTP(S) requests during this playthrough. Real browser screenshots were used for local QA only; no contest screenshot changes are in this branch.
- Standalone inherits upstream's module-script entry; its default direct file-opening workaround is handled in the companion visuals/integration branch. Regenerate that branch's offline build after incorporating these modules; verify final default Chrome file:// before submission.
- Optional checkpoint seam for the companion travel branch: register key **eastRelay** with **encodeEastRelay, decodeEastRelay, applyEastRelay** from **eastreach.js**. The decoder returns null on malformed data or a lit signal missing either prerequisite; the registrar should reject a malformed record (or adapt null to its invalid marker). No payout is issued during restore.
- Authored files are **eastreach.js** (data/rules) and **east-art.js** (art/chart). Small integration hooks appear in **world.js**, **render.js** and **main.js**. If resolving overlaps, keep the new station interaction after dismount handling and before generic NPC talk; retain base quest progression. Keep the full-map label call in the full-map pass, not the small HUD minimap.
- No change to the vendor kit, owner record, license, README badges, submission screenshots or contest entry. Final integration, image selection, packaging and submission remain with the reviewer.