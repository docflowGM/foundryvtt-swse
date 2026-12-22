# PROPOSED mechanical amendment: armor and encumbrance speed penalties (owner review required)

**Status (2026-12-22): ruled by the owner (SPD-RD-001) and implemented in PR #1254; the protected-file part awaits approval as P5C-RATCHET-AMEND-24** (`docs/audits/proposed-p5c-ratchet-amendment-24.md`). The original analysis follows. This changes gameplay calculations, so it is scoped separately from
P5C-RATCHET-AMEND-23 (display provenance), as the owner directed on 2026-12-22.

## Defect (verified in code)

- **Armor.** `ModifierEngine` creates a typed `speed.base` PENALTY modifier for body armor (`scripts/engine/effects/modifiers/ModifierEngine.js`, "SPEED PENALTY"): the armor's own `speedPenalty` field when it is authored, otherwise −2 (medium) / −4 (heavy) when base speed ≥ 6, and 0 with Juggernaut.
- **Encumbrance.** `EncumbranceEngine` computes `speedPenalty` in feet (heavy load −10 ft, overloaded −20 ft, against a 30 ft "standard speed") and a run multiplier. Its header says these "register as modifiers to speed.base".
- **The gap.** Nothing applies `speed.base` modifiers to the derived speed. `system.derived.speed.total` is set from base speed (`scripts/actors/v2/character-actor.js`), and DerivedOverrideEngine adjusts it only for DERIVED_OVERRIDE abilities. As a result:
  - a character in movement-restricting armor, or carrying a heavy load, shows and uses their full base speed;
  - every consumer of `derived.speed` (the sheet, movement, combat UI) inherits the error.

**Impact.** Tactical movement and encounter balance for any character in medium or heavy armor (without Juggernaut or an authored zero) or under heavy load.

## Questions requiring an owner ruling (not decided here)

1. **Printed values.** Are the fallback penalties (medium −2, heavy −4 at base speed 6) the published rule? Should an armor's authored `speedPenalty` always win? The code assumes both; the printed table needs verifying before any automatic application.
2. **Encumbrance units.** `EncumbranceEngine` works in feet with a 30 ft standard, whereas SWSE speeds are squares. What square-based reduction does the published heavy-load / overloaded rule give, and is that already recorded somewhere?
3. **Stacking.** Do armor and encumbrance speed reductions stack, or does only the worse apply?
4. **Floor.** What is the minimum speed after penalties: 1 square, or 0?

## Proposed engineering, once ruled

- DerivedCalculator (the derived-state writer) applies the resolved `speed.base` modifier total to `system.derived.speed.total` and `walk`:
  - one place;
  - after base speed and before DERIVED_OVERRIDE abilities;
  - the floor as ruled;
  - species with no printed land speed untouched.
- EncumbranceEngine registers its reduction in squares as a typed `speed.base` modifier (the documented contract), instead of a feet-based side value.
- The unified Misc speed tooltip then counts these modifiers as applied; today they are shown as "Not applied to speed (engine gap)".
- Tests:
  - medium, heavy and authored-penalty armor;
  - Juggernaut;
  - heavy load and overloaded;
  - armor plus load, per the stacking ruling;
  - the floor;
  - no double application with overrides;
  - Misc reconciliation.
- Protected files touched: `derived-calculator.js` (and possibly `EncumbranceEngine`). This needs its own ratchet amendment once the ruling exists.
