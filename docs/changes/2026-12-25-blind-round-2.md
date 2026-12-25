# Blind round 2 – first impression and playable opening

Base: main c2047a2; branch only, no contest submission.

## Player-facing changes

- The courier begins on unobstructed Saltshore sand. The optional objective
  points to existing shard #21 (19 m, east), with a gold arrow above its glow.
  Collecting it gives the normal collectible and the story guide immediately
  switches back to Lanternwick Village. No new rewards or altered save schema.
- Three synchronized route displays (ground, minimap and compass/distance HUD)
  use the road graph for eligible travel. In particular, the route from the first
  shard to Lanternwick stays on dry land, not through Fen Pool.
- The camera uses a wider world-only view on desktop and an objective-aware
  follow anchor. Keyboard and mouse remain supported. The HUD is compact
  and keeps the currently actionable objective visible.
- Real procedural art: natural biome edges, beaches, lake shelves, villages,
  maritime structures, stone ruins/tower/lighthouse, character silhouettes,
  readable scene labels, and a terrain-atlas chart matching the world.
- Static scenic placement constraints are cached without changing world
  geometry or gameplay data.

## Checks and handoff

Rebuild the offline entry after any source change:
```sh
node tools/build-file-entry.mjs
node tools/build-file-entry.mjs --check
node --test tests/*.test.mjs
```

Independent real Chrome first-play checks used normal keyboard/mouse input on
the candidate build: 19 m starter route; shard collected in 1.608 s; dry route
to village, q1 completion with 10 coins, real NPC dialogue, map pause, zero
HTTP requests and zero JS errors. Old v1 checkpoint compatibility and
corruption rejection are covered by `tools/verify-round3.py`.

The four branch screenshots are real desktop Chrome renders at 1280×800;
each is below 256 KiB. The opening preview is
[here](../previews/r3-opening.jpg) (not a fifth dossier screenshot).
柿子 should review and regenerate the four final screenshots with real Chrome
after landing, run the tests/package twice and check the submission's
authentication and transcript requirements directly. No submission or main
merge was made by dot.
