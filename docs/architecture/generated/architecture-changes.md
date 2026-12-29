# Architecture changes since the previous published snapshot

Previous source tree `fefa460e88955d20…` → `6274d6d545f163a9…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 14 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-27.md`
- `node_modules`
- `tests/fc085-second-wind-swift-action.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/engine/combat/SecondWindRules.js`
- `scripts/governance/actor-engine/damage-condition-orchestration.js`
- `tests/feat-b4-second-wind-family.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-27.md [source-string-reference]`
- `scripts/engine/combat/SecondWindRules.js -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `scripts/engine/combat/SecondWindRules.js -> scripts/engine/combat/action/action-economy-persistence.js [import:dynamic]`
- `scripts/engine/combat/SecondWindRules.js -> scripts/engine/combat/action/action-engine-v2.js [import:dynamic]`
- `tests/fc085-second-wind-swift-action.test.mjs -> scripts/engine/combat/SecondWindRules.js [import:dynamic]`
- `tests/fc085-second-wind-swift-action.test.mjs -> scripts/engine/combat/SecondWindRules.js [test-import]`
- `tests/fc085-second-wind-swift-action.test.mjs -> scripts/engine/system/HouseRuleService.js [import:dynamic]`
- `tests/fc085-second-wind-swift-action.test.mjs -> scripts/engine/system/HouseRuleService.js [test-import]`
- `tests/fc085-second-wind-swift-action.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/fc085-second-wind-swift-action.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/fc085-second-wind-swift-action.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc085-second-wind-swift-action.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc085-second-wind-swift-action.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc085-second-wind-swift-action.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

