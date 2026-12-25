# Round 2 — make the next action obvious

- The field journal is now two small top-left cards: region/vitals/currency, then a prominent imperative action and its next landmark, progress and short interaction cue. The opening hint can show the optional first tideglass shard without replacing the actual story quest in game state. Eastreach relay guidance, board-cart-first and story chapters remain aligned with the active world objective.
- Gold route geometry, minimap route and direction arrow share a new display-only route graph. Far destinations use connected roads where sensible, with a direct approach to nearby dry road junctions instead of backtracking. The village approach from both spawn and shard #21 is dry; nearby shards and boats retain direct bearings. Distances are along the displayed path, not straight-line guesses.
- A dark outline keeps the animated gold field/map route readable on snow, sand and foliage; a restrained diamond marks the actual destination. The minimap's compact aspect and a little north/chart label restore more scene space.
- First-time controls emphasize walking, mouse movement, E, Shift and M/Q; advanced controls remain visible once the story advances. Messages wrap or fit within a bounded panel. No input handlers or saved fields were changed here.

## Try it

Open `game/index.html` in Chrome; walk toward the gold route with WASD or arrows (hold mouse to walk). Follow the route arrow and distance in the field journal; M opens the full chart and Q the quest log. E interacts near a station or vehicle, Space attacks. In the dunes, enter the cart before driving to Dune Market. In Eastreach, the journal describes the next relay station.

## Validation

`node tools/build-file-entry.mjs` then `node --test tests/*.test.mjs`. The added guidance test samples the harbor-to-village and shard-to-village routes for water, verifies direct shard/boat behavior, route distance/bearing, story/relay/boarding copy, and non-overlapping HUD/card bounds. Local verification in real Chrome used live opening, village, Warden and narrow Eastreach, with zero external requests and zero JavaScript exceptions. Screenshots are intentionally not committed here; reviewer takes new real Chrome contest shots after integration.
