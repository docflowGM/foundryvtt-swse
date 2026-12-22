# PROPOSED Phase 5C ratchet amendment 24: movement and encumbrance correction (SPD-RD-001)

**Status: proposal awaiting owner approval.** It is not entered in the ratchet manifest or the approved list. Until it is approved,
`phase-5c-ratchet-protected-contracts` reports the two protected files below. This **changes gameplay calculations**, as ruled by the
owner on 2026-12-22 (SPD-RD-001, Core Rulebook pp. 131–132, 140, 159). It is separate from AMEND-23 (display provenance).

## Protected files

| File | Change |
|---|---|
| `scripts/actors/derived/derived-calculator.js` | Seeds `system.derived.speed` from the single movement resolver before DERIVED_OVERRIDE abilities apply (they previously added to an unseeded total, so a +2 override set speed to 2). Keeps `walk` equal to the final `total`. Records `runMultiplier`, `canFly`, `overloaded` and the overloaded `restriction` mode, plus the resolver's provenance in `speedContributions`. A species with no printed land speed is untouched. |
| `scripts/engine/effects/modifiers/ModifierEngine.js` | Removes the armor `speed.base` modifier (wrong values, never applied) and the encumbrance percentage speed modifier, so movement has one authority. Encumbrance skill penalties and Dexterity loss now come from the corrected encumbrance state (heavy or worse: −10 to seven skills; Dexterity loss only when overloaded). The unused Juggernaut flag is removed (Juggernaut is consumed by the resolver). |

## Unprotected files in the same change

- `scripts/engine/encumbrance/movement-resolver.js` (new): the one movement path.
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
