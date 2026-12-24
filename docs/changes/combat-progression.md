# Lantern Oath: cast, step, strike

Branch: `dot/combat-progression` from `7af6067`. This is an optional skill loop inside the existing eight-quest courier journey. No new dependency, media, sound or service. Original screenshots and competition files stay untouched.

### Play

- **Space or click**: swing the lantern staff. A swing that lands grants exactly one spark (three maximum), regardless of how many creatures it touched. The short cooldown prevents rewarding input spam.
- **Z**: drift-step along the last movement direction. Costs 22 stamina; 1.1 s cooldown and a short protected window. Walk clear for free instead. The ground telegraph stays where it started, rather than tracking the courier.
- **X**: spend three sparks to release a circular lantern pulse. The small in-world readout next to the courier appears in an encounter and shows spark count and dodge availability.
- **Two victories** forge the Split-glass Lens: staff 16 → 21 damage; pulse 28 → 35 damage and 150 → 170 world units. **Five victories across two or more creature types** forge Foamstep Boots: costs 13 stamina instead of 22; dodge cooldown 0.74 s. No mandatory grind; an unequipped courier can finish the original boss.
- Reed Glops wind up a short disk. Prism Moths mark the ground beneath you, then drop glass there. Salt Skippers announce a straight marked lane before hopping forward. Orange/gold shape and filling rim/chevrons signal damage; only the marked shape can hit. Retreat or board a vehicle to disengage.
- The Stone Warden alternates the **Riven Seam** lane and **Hollow Ring**, which has a genuinely safe center. Below half health it adds three fixed **Three Chimes** marks to the rotation. Rewards are granted once, and the original quest gate uses the same defeated Warden.

### Visual review

At `game/index.html?shot=warden`, a frozen, genuinely rendered optional gameplay pose shows the mid-fight hollow ring with its safe center, the fractured Warden's light core, and the ready pulse. Normal play has no freeze. Distinct moth wings, salt claws, guardian plates and timed warnings are canvas paths rather than downloaded images. 柿子 chooses the final shots; this branch does not replace the four screenshots.

### Verification / integration

`node --test tests/combat.test.mjs` covers deterministic dry spawns, all four creatures, cooldowns, charge, upgrades, readable damage footprints, dodging, boundaries, boss victory and validated no-double-pay checkpoint restoration. Also run `node tests/world.test.mjs`.

The authored ES modules are `game/src/combat.js` (simulation) and `game/src/combat-art.js` (painting); `main.js` and `render.js` contain the hooks. Keep both scripts in the integration branch's classic-script builder and regenerate its bundle for direct file opening. Actual Chrome 159 on the original ES-module loader was tested: HTTP root, X input and Warden pose rendered; direct file opening on the original loader shows no frames, so the integrated offline bootstrap is required. There were no external requests on the HTTP test.

Checkpoint integration: call `registerCheckpointPart("combat", encodeCombat, decodeCombat, applyCombat)` once; those functions are exported by `combat.js`. The base checkpoint stays responsible for the fixed encounter roster's kinds, coordinates and HP. The extension saves the three-spark gauge, reconstructs earned equipment from the defeated roster **after** base restore, clears transient casts/drifts and never pays coins on load. No browser storage is accessed by the combat modules.
