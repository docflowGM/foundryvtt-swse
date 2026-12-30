# Architecture changes since the previous published snapshot

Previous source tree `c867fbfcaca26e0f…` → `cac44ee89a3c5fe5…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `tests/held-operation-gm-clear.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/force/force-executor.js`
- `scripts/engine/force/phase6-force-direct-damage.js`
- `scripts/engine/talent/sith-talent-actions.js`
- `scripts/utils/damage-refusal.js`

## Dependency edges added

- `scripts/engine/force/force-executor.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/chat/swse-chat.js [import:static]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/engine/force/phase6-force-direct-damage.js [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/utils/damage-refusal.js [import:dynamic]`
- `tests/held-operation-gm-clear.test.mjs -> scripts/utils/damage-refusal.js [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/held-operation-gm-clear.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/utils/damage-refusal.js`

