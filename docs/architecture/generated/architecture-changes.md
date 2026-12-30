# Architecture changes since the previous published snapshot

Previous source tree `180ac792527c0338…` → `8f60803080344f68…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 12 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 13 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/amend-41-ship-hp-single-source.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/shipyard-retirement-d3-d4-status.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/combat/starship/enhanced-commander.js`
- `scripts/engine/combat/threshold-engine.js`
- `tests/class-force-v2-threshold-cutover.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/shipyard-retirement-d3-d4-status.md [source-string-reference]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> scripts/engine/combat/starship/enhanced-commander.js [import:dynamic]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> scripts/engine/combat/starship/enhanced-commander.js [test-import]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> scripts/engine/combat/threshold-engine.js [import:dynamic]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> scripts/engine/combat/threshold-engine.js [test-import]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/amend-41-ship-hp-single-source.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`

