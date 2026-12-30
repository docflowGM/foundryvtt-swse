# Architecture changes since the previous published snapshot

Previous source tree `8a70fe5802a6f57f…` → `c867fbfcaca26e0f…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/refused-force-direct-damage-refund.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/engine/force/force-executor.js`
- `scripts/engine/force/phase6-force-direct-damage.js`
- `scripts/engine/talent/sith-talent-actions.js`
- `scripts/utils/damage-refusal.js`
- `tests/refused-transaction-refund-policy.test.mjs`

## Dependency edges added

- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/utils/damage-refusal.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/refused-force-direct-damage-refund.test.mjs -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `tests/refused-force-direct-damage-refund.test.mjs -> scripts/engine/force/phase6-force-direct-damage.js [test-import]`
- `tests/refused-force-direct-damage-refund.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/refused-force-direct-damage-refund.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/refused-force-direct-damage-refund.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/refused-force-direct-damage-refund.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/refused-force-direct-damage-refund.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/refused-force-direct-damage-refund.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`

