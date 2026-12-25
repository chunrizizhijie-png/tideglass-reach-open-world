# Round 2: illustrated coast and landmark composition

This is a rendering-only pass from the checked-in main. The world coordinates,
biome logic, lake and sea collision tests, player movement, quest targets,
enemy behavior, save schema, keyboard and mouse controls are unchanged.

- Paint a single deterministic, feathered landscape atlas in memory at page
  boot. Softly warped biome transitions and moss/sand/micro-grain replace
  abruptly rectangular terrain colours without external assets.
- Shoreline shallows, layered foam, lake depth, lacy rims, shore pebbles,
  and reeds give the coastal geography readable visual depth.
- Lanternwick's stone court, garden rows and narrow pedestrian paths converge
  on a detailed copper-roofed fountain. Saltshore gains the connected plank
  pier, ferry bell, cargo quay and two moored sailboats actually on water.
- Old landmarks have recognizable shapes: stone Warden temple and arch,
  carved stone watchtower, and an octagonal lighthouse with galley, lamp room,
  masonry bands, railing and copper roof; meadow and coastal broadleaf trees
  diversify the existing conifer and willow silhouettes.
- Directional cast and contact shadows, varied plants, cottage stonework,
  and a red-mantled courier improve depth and visual legibility. Purely
  decorative scatter leaves roads, doorways and the quay clear.
- Collision-aware world label placement gives priority to the hero and NPCs
  over distant landmark labels, including space reserved for nearby
  windpost prompts. The golden route is drawn behind the actors.

How to play is unchanged. Open `game/index.html` in desktop Chrome.
`?shot=village` shows the revised courtyard, `?shot=warden` the carved
temple, default opening the harbor and `?shot=lighthouse` the revised
signal tower. These are the same real, live canvas scenes as gameplay.

Verification on actual Chrome for Testing 151.0.7922.34, 1280×800,
direct file:// navigation: village, default harbor, warden and lighthouse
rendered with zero nonlocal requests and zero page errors. All 22 existing
tests passed. Regenerate the classic entry after integrating source changes.
No new audio, external assets, dependencies or gameplay data.

The full chart and compact minimap now reuse the same cached terrain colours,
with actual tree and stone scatter, accurate lake and sea geometry, engraved
wave marks and understated chart grid/title. Roads, landmarks, objective
route, marker positions and overlay controls are unchanged. No new assets;
the chart atlas is drawn once in memory. Verified real Chrome map pose:
no page errors or external requests, 32/32 tests at the integrated base.
