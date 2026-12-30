# Architecture changes since the previous published snapshot

Previous source tree `96a2fb3261f8bc26…` → `7b43172b3c6e2b1d…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 27 / 2 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/engine/abilities/passive/published-rule-passive-adapter.js`
- `tests/flanking-prevention-published-creatures.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `data/store/stock-droid-certification.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `packs/beasts.db`
- `packs/droids.db`
- `packs/heroic.db`
- `packs/npc.db`
- `scripts/engine/abilities/ability-execution-coordinator.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/rolls/roll-config.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> packs/beasts.db [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> packs/droids.db [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> packs/heroic.db [source-string-reference]`
- `scripts/engine/abilities/ability-execution-coordinator.js -> scripts/engine/abilities/passive/published-rule-passive-adapter.js [import:static]`
- `scripts/engine/abilities/passive/published-rule-passive-adapter.js -> scripts/engine/abilities/passive/passive-adapter.js [import:static]`
- `scripts/engine/abilities/passive/published-rule-passive-adapter.js -> scripts/engine/abilities/passive/passive-types.js [import:static]`
- `scripts/engine/abilities/passive/published-rule-passive-adapter.js -> scripts/engine/execution/rules/rule-enum.js [import:static]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/ability-execution-coordinator.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/ability-execution-coordinator.js [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/passive/passive-adapter.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/passive/passive-adapter.js [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/passive/published-rule-passive-adapter.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/passive/published-rule-passive-adapter.js [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/combat/combat-roll-math.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/combat/combat-roll-math.js [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/effects/modifiers/ModifierTypes.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/effects/modifiers/ModifierTypes.js [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/execution/rules/rule-collector.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/execution/rules/rule-collector.js [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/rolls/roll-config.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/rolls/roll-config.js [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/flanking-prevention-published-creatures.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/flanking-prevention-published-creatures.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/flanking-prevention-published-creatures.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`

## Dependency edges removed

- `tests/talent-phase-3d-applicator.test.mjs -> packs/heroic.db [source-string-reference]`
- `tools/generate-stock-droid-certification.mjs -> packs/droids.db [source-string-reference]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/abilities/passive/published-rule-passive-adapter.js`

