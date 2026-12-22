# PROPOSED Phase 5C ratchet amendment 23: Damage Threshold and Speed provenance for the unified Misc display

**Status: APPROVED by the project owner on 2026-12-22, with conditions that have been met** (provenance reset on every computation; effective clamped delta reported). It is recorded in the ratchet manifest, the approved list and `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`. The original proposal follows.

These are display-provenance additions only. No total, formula, stacking rule or rule interaction changes.

| File | Change |
|---|---|
| `scripts/actors/derived/derived-calculator.js` | (1) `defense.damageThreshold` and `speed.base` are added to the target list of the existing per-source modifier breakdown (`system.derived.modifiers.breakdown`). (2) `system.derived.damageThresholdParts` records the terms already summed: basis (Fortitude, or Will when a feat substitutes it), size, typed modifiers, feat flat bonus, house-rule level, total. |
| `scripts/engine/abilities/passive/derived-override-engine.js` | `apply()` takes an optional `onApplied` callback reporting `{ target, value, label }` after each unchanged application. DerivedCalculator, the derived-state writer, records the speed contributions as `system.derived.speedContributions`. |

**Evidence.**
- `tests/unified-misc-column.test.mjs`: Damage Threshold reconciles through the real DerivedCalculator for Yarek (Fortitude 15 → DT 15); speed Misc cases.
- Existing DerivedCalculator and override-engine suites pass unchanged.

**Engine gap found, not changed (owner decision).** ModifierEngine creates typed `speed.base` modifiers for the armor and encumbrance speed penalties. No code applies them to `system.derived.speed.total`. The speed tooltip lists them as "Not applied to speed (engine gap)" rather than counting them. See `docs/audits/shakedown-backlog-2026-12-22.md`.
