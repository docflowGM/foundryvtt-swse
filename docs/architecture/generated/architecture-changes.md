# Architecture changes since the previous published snapshot

Previous source tree `e5facf50d98ee7f4…` → `c8c1fb221f5d1e81…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 18 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 19 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/engine/actions/aid-another/aid-another-binding.js`
- `scripts/engine/actions/aid-another/aid-another-records.js`
- `tests/amend-44-aid-another-binding.test.mjs`
- `tests/battle-meditation-attack-intent.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/feat-normalization-semantic-reconciliation.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/combat/rolls/attacks.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/engine/talent/consular-talent-actions.js`
- `tests/aid-another-attack-declared-input.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Directories added

- `scripts/engine/actions/aid-another/`

## Dependency edges added

- `scripts/combat/rolls/attacks.js -> scripts/engine/actions/aid-another/aid-another-binding.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/engine/actions/aid-another/aid-another-records.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/engine/combat/attack-outcome-resolver.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/actions/aid-another/aid-another-records.js [import:static]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/actions/aid-another/aid-another-binding.js [import:dynamic]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/actions/aid-another/aid-another-binding.js [test-import]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/amend-44-aid-another-binding.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/amend-44-aid-another-binding.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/actions/aid-another/aid-another-binding.js`

