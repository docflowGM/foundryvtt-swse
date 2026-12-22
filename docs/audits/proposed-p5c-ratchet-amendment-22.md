# PROPOSED Phase 5C ratchet amendment 22: shakedown corrections in protected files

**Status: APPROVED by the project owner on 2026-12-21.** It is recorded in the ratchet manifest, the approved-amendment list and `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`. The original proposal text is kept below.
Until the owner approves it, `tests/phase-5c-ratchet-protected-contracts.test.mjs` reports these four files as modified. That is the
correct, intended signal.

The owner's shakedown directives (2026-12-21) required changes in four protected files.

| File | Change | Mechanical effect |
|---|---|---|
| `scripts/engine/effects/modifiers/ModifierEngine.js` | Source label only: "<profession> — Occupation" (was "<profession> (Occupation)"), plus a comment. The target (`skill.<display name>.untrained_competence`), value and type are unchanged. | None (display label). |
| `scripts/actors/derived/derived-calculator.js` | The skill ledger indexes `skill.<display name>.untrained_competence` modifiers by canonical skill key (`canonicalizeSkillKey`) and consumes them only while the skill is untrained. The legacy `occupationBonus` flag applies only when no canonical modifier exists. `speciesSource` is passed through. | Yarek: Endurance 2→4, Ride 2→4, Treat Injury −1→+1, as printed. Never applied twice. Stacking goes through the existing ledger. |
| `scripts/actors/derived/defense-calculator.js` | `_collectSpeciesDefenseBonusDetail` adds a display provenance label beside the unchanged value. | None (display only). |
| `scripts/rolls/roll-config.js` | The ability pre-roll dialog accent table uses the established `--swse-ability-*` palette. | None (presentation only). |

**Evidence.**
- `tests/occupation-untrained-competence-ledger.test.mjs` (fails before the change).
- `tests/unified-misc-column.test.mjs`.
- `tests/ability-check-pre-roll-dialog.test.mjs`.
- Existing `tests/defense-calculator-species-bonus-hoist.test.mjs` (unchanged values).

**To approve:** the owner records P5C-RATCHET-AMEND-22, and the four exception entries are updated to the reviewed exact hashes (with
`previousSha256` / `previousApprovalRef`).
