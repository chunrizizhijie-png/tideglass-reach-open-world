# Signal Weave — third-round optional coastal optical relay

A genuine early side encounter: after finding the first tideglass shard,
three brass-and-seaglass gimbals appear along the dry coastal route. Each
unlocked lens sweeps a narrow beam. Walk into the cyan ring, watch the
small timing indicator, then **tap E when the needle is in the cyan band**
(or read the world-space CATCH LIGHT label). A missed window is harmless.
The successfully caught light remains locked to its physical receiver.
Walk up to the next lens and repeat. The completed relay lights the
courier beacon, leaves a visible light chain, and grants **12 coins once**.

This is optional: the gold story route, original H Tideglass Echo trail,
NPCs, boat, cart, other interaction keys, and story goals are untouched.
The field ribbon appears only within 380 world units, allows the player
to leave freely, and never opens a blocking menu. Once a player opts into
the relay, the normal chase camera briefly assists locating the next
nearby lens, then returns to the original route. The original V toggle
still uses exactly the same state and real positions. The cyan cue is
also visible in the 2D chart and minimap.

The timing mechanic and visible ray share the same angle/receiver
calculation. Light catches need genuine proximity, on-foot gameplay,
and an aligned beam; flying, riding, menus, out-of-order or remote
attempts never advance it. The stage persists as a tiny optional
`signal-weave` checkpoint part. Older v1 checkpoints initialize it at
zero; invalid stages are rejected without partial state mutation.

### Preview poses (real Chrome)

* `?shot=signal`: dusk, two lenses previously caught and third approached;
  active timing window and actual receiver ray visible. The pose uses the
  same collect-shard and interact functions as gameplay.
* `?shot=beacon`: blue-hour scene, all three lenses caught, exactly 12
  coins awarded, permanent courier beacon illuminated; no image assets.
* `?shot=signal&view=2d`: same stage in the chart painter.
* Existing lighthouse and Warden pose day phase adjusted to dusk (.64)
  and blue hour (.75) respectively; world, goals and normal clock unchanged.

### Validation

`node tools/build-file-entry.mjs` regenerates the direct-file entry. This
branch intentionally omits the generated bundle and screenshot changes;
integration should regenerate both after combining visual and HUD updates.

`node --test tests/*.test.mjs` passes 50 tests, including five new tests
of a dry non-overlapping path, real beam timing, failed attempts,
ordered/reward-once interactions, old/malformed/checkpoint handling,
and live-stage-derived geometry.

Real Chrome direct-file smoke/playthrough:

```sh
python3 tools/verify-signal-weave.py --chrome /path/to/chrome --both
```

The test starts from the fresh game, uses the default realistic
third-person W control, switches to V chart for measured keyboard travel,
then physically walks to and locks all three lenses with real E inputs,
tests save/load (including earlier optional-field-free checkpoint),
and renders both new poses. At 1280×800 the fresh shard was acquired in
4.34 seconds and the entire optical relay in 15.0 seconds (headless test
runner wall time, not a guaranteed user completion time). No JS errors
or external requests were observed. Original source, assets and music
remain untouched except for the new non-musical interaction cues using
the existing SFX engine.
