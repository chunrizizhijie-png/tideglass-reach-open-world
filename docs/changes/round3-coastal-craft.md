# Round 3: coastal craft and clear approaches

This is a renderer-only improvement to the playable Vista world. No coordinates, interactions, collision rules, quest state or save format change. Walk with WASD or hold the mouse, orbit with comma/period, toggle the chart view with V, and visit the existing named landmarks.

- Cottages have locally differentiated shore, meadow and dune plaster colours, real camera-facing shuttered windows, timber bands, gable tideglass ornaments, eaves, tile courses and door awnings. The scenery stays at its original footprint.
- The maritime lighthouse wears a copper gallery, faceted lens bay, support brackets and moving geometric weather vane. Harbor gate has a carved anchor, signal flag line, and the existing dock keeps its centre open with rope rail edges, bollards and banded cargo.
- The Sunken Court's existing stone structure gains broken paving, a muted carved floor motif and column bands. A fixed arena clearing and road-edge height tiers keep important silhouettes, travel paths and combat telegraphs visible. Pine crowns are irregular layered forms; coastal broadleaf trees have asymmetrical crowns and tapered trunks. No scripted camera-only foliage relocation is used. Nearshore trees visually stop before the waterline.
- Existing paths and NPCs remain authoritative. Near-world craft uses bounded detail distances and at most 44 visible trees.

Validation: `node tools/build-file-entry.mjs` and `node --test tests/*.test.mjs`. The new scenery geometry test asserts finite world vertices, original state/world invariants, deterministic output, meaningful quadrants of visible facade, fixed route/court clearance, near/far LOD and a bounded mesh budget. Actual file:// Chrome captures of opening, Echo, drive, Warden, lighthouse, village, and tide-salvage poses were inspected. Regenerate the bundle after integration, and retake the final competition captures from the integrated code.
