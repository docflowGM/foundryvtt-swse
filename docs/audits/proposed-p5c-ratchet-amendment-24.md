# PROPOSED Phase 5C ratchet amendment 24: movement and encumbrance correction (SPD-RD-001)

**Status: APPROVED (owner, conditional, 2026-12-22); conditions met and recorded** in the manifest, the approved list and the ratchet doc. The corrections made under the conditions are listed at the end. This **changes gameplay calculations**, as ruled by the
owner on 2026-12-22 (SPD-RD-001, Core Rulebook pp. 131–132, 140, 159). It is separate from AMEND-23 (display provenance).

## Protected files

| File | Change |
|---|---|
| `scripts/actors/derived/derived-calculator.js` | Seeds `system.derived.speed` from the single movement resolver before DERIVED_OVERRIDE abilities apply (they previously added to an unseeded total, so a +2 override set speed to 2). Keeps `walk` equal to the final `total`. Records `runMultiplier`, `canFly`, `overloaded` and the overloaded `restriction` mode, plus the resolver's provenance in `speedContributions`. A species with no printed land speed is untouched. |
| `scripts/engine/effects/modifiers/ModifierEngine.js` | Removes the armor `speed.base` modifier (wrong values, never applied) and the encumbrance percentage speed modifier, so movement has one authority. Encumbrance skill penalties and Dexterity loss now come from the corrected encumbrance state (heavy or worse: −10 to seven skills; Dexterity loss only when overloaded). The unused Juggernaut flag is removed (Juggernaut is consumed by the resolver). |

## Unprotected files in the same change

- `resolveMovement` in `scripts/engine/encumbrance/EncumbranceEngine.js`, reached from DerivedCalculator through `ModifierEngine.resolveMovement` (no new upward layer edge): the one movement path.
  - Medium/heavy armor → three-quarters, rounded down.
  - Heavy armor or heavy load → running 3×.
  - Juggernaut (proficient) negates the armor restriction only.
  - Printed item rules: pressure suits add their extra square; magnetic-boot light armor −2; the Cortosis Gauntlet is exempt.
  - Armor and load apply once, with the non-stacking one listed.
  - Overloaded is its own mode (1 square per round, full-round action).
  - Zero floor.
- `scripts/engine/encumbrance/EncumbranceEngine.js`: SWSE load states (normal / heavy / overloaded / beyond lift); −10 to Acrobatics, Climb, Endurance, Initiative, Jump, Stealth and Swim; Dexterity loss only when overloaded; no flying under heavy load; effective Strength.
- `scripts/utils/math-utils.js`: heavy-load threshold (Str/2)², normal lift Str²×0.5, strained lift Str² kg.
- `scripts/sheets/v2/context/misc-column.js`, `PanelContextBuilder.js`: the speed tooltip shows the applied restriction, the non-stacking one, overrides and the overloaded mode.

## Evidence

- `tests/spd-rd-001-movement-encumbrance.test.mjs`, through the real DerivedCalculator:
  - Str 12 thresholds at 36 / 72 / 144 kg;
  - 6→4, 4→3, 8→6 for medium and heavy armor;
  - pressure suits, Marine Armor and the Cortosis Gauntlet;
  - Juggernaut with and without proficiency, and plus a heavy load;
  - no stacking, with provenance;
  - −10 to the seven skills, no Dexterity loss for heavy, no flight, 3× running;
  - overloaded mode and Dexterity loss;
  - zero floor;
  - unequipping restores speed;
  - overrides add to the restricted total.
- Updated to the ruling:
  - `talent-f14-armor-talents` (Juggernaut read from derived speed);
  - `talent-f14-equipment-talents` (the Juggernaut consumer is now the resolver);
  - `equipment-weight-convergence` (heavy-load weights under the new thresholds);
  - `unified-misc-column` (speed provenance).

## Open (register)

- SPD-RD-002: printed size multipliers (the existing table is kept, unverified).
- SPD-RD-003: whether the −10 skill penalty also applies while overloaded (kept as the more severe state).

## Corrections made under the owner's conditions (2026-12-22)

1. **Size multipliers (SPD-RD-002, ruled):** fine ×0.01, diminutive ×0.25, tiny ×0.5, small ×0.75, medium ×1, large ×2, huge ×5, gargantuan ×10, colossal ×20.
2. **Heavy-load boundary:** heavy at ≥ (Str/2)². Tested at 35.99 / 36 kg, 72 / 72.01 kg and 144 / 144.01 kg.
3. **SPD-RD-003, ruled:** the −10 skill penalty is kept while overloaded.
4. **Juggernaut:** while proficient, it negates any armor's restriction, including light armor such as Marine Armor; not proficient, the restriction applies. It never negates carried weight.
5. **Overloaded:** `canRun: false`, `runMultiplier: 0`, `restriction.canMoveAction: false`, 1 square per round as a full-round action. Over the strained lift: `exceedsCapacity: true`, `restriction.key: 'exceeds-capacity'`, not reported as overloaded.
6. **Other movement modes:** the species' printed alternate modes (`system.speciesMovement`) are reduced by the same rule, applied once, as `altModes`. A heavy load blocks `fly` (`blockedModes`). No land speed is invented for species without one.

Limitations recorded in the register: SPD-RD-004 (hover/glide under heavy load) and SPD-LIM-001 (alternate modes of species with no printed land speed).

**Follow-up (2026-12-22):** SPD-LIM-001 closed without touching protected files. `computeCharacterDerived` in `character-actor.js` applies `resolveMovement` to a no-land-speed species' printed modes. It records reduced `modes`, `modesBase`, `blockedModes`, a primary mode that moves off a blocked fly mode, and the running/overloaded contract. Test: `spd-rd-001-movement-encumbrance` #10.

**Follow-up (2026-12-22): SPD-RD-004 resolved by the owner and implemented outside the protected files.** A species hover/glide entry recorded alongside a fly speed is that speed's flight type and is blocked with it under a heavy load. Independent hover/glide is reduced, not blocked. Overloaded and over-capacity block every mode. Tests #11–#12. Open engineering limitation: SPD-LIM-002 (droid locomotion not modelled as movement modes).
