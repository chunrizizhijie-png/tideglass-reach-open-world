# Dual-view release acceptance

The experimental perspective renderer is an optional real game view over the
existing simulation, not a separate screenshot renderer. Test with real Chrome
from disk (no server), using trusted keyboard and mouse:

- Default view is 3D, `V` toggles both ways, `?view=2d` explicitly restores the
  original view. Orbit should visibly change the camera without moving the hero.
- Existing minimap, current goal, route and user controls remain intelligible in
  either view. Modal overlays stop gameplay input (including view toggle).
- Restore a genuine pre-update v1 checkpoint (including older missing optional
  parts), reject malformed checkpoints atomically; opening the game or a shot
  never overwrites the user's saved journey. Save in one view, load in the other.
- Walk to a target using key and mouse controls, speak to a villager, use staff /
  pulse, actually board/drive/unboard the cart and skiff, and fly between known
  windposts; these must affect the exact same saved game state in either view.
- Verify all nine existing screenshot poses in perspective; inspect raw Chrome
  captures visually for terrain/sky depth, recognizable hero/vehicle/landmark,
  task HUD, map and route. Repeat representative poses in 2D to confirm fallback.
  Do not treat screenshot aesthetics alone as gameplay proof.
- Check 1280×800 and 1920×1080, zero external requests and JavaScript errors,
  render-loop continuity and median/p95 frame timing (headless shared-runner
  performance is diagnostic, not a claim about every user's GPU).
- Confirm generated file-entry is current; 3–4 actual screenshot files meet
  caps; 2 independent dossiers are identical; protected files and badges remain.

Run: `python tools/verify-vista.py --chrome /path/to/chrome --package`.
Use `--quick` for the 1280×800 full-interaction smoke test. Optional
`--capture-dir <directory>` writes raw Chrome screenshots, not submission assets.
The existing `verify-round3.py` also checks the explicit 2D fallback.
