# Architecture changes since the previous published snapshot

Previous source tree `c570c5128c11c21a…` → `38b8bc87275f4a59…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/refused-transaction-refund-policy.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/engine/talent/sith-talent-actions.js`

## Dependency edges added

- `tests/refused-transaction-refund-policy.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/refused-transaction-refund-policy.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/refused-transaction-refund-policy.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/refused-transaction-refund-policy.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/refused-transaction-refund-policy.test.mjs -> scripts/engine/talent/sith-talent-actions.js [import:dynamic]`
- `tests/refused-transaction-refund-policy.test.mjs -> scripts/engine/talent/sith-talent-actions.js [test-import]`
- `tests/refused-transaction-refund-policy.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/refused-transaction-refund-policy.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/refused-transaction-refund-policy.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/refused-transaction-refund-policy.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/refused-transaction-refund-policy.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/refused-transaction-refund-policy.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`

