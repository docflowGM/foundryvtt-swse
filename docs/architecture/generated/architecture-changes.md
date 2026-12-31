# Architecture changes since the previous published snapshot

Previous source tree `8cf7802095d9ac3f…` → `44da4a699c3854a1…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 14 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp23-phase1-targeted-compensation.test.mjs`

## Files modified

- `docs/audits/wp23-foundry-checklist.md`
- `tools/architecture-census/render-write-reviewed.mjs`

## Dependency edges added

- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/engine/progression/utils/snapshot-manager.js [import:dynamic]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/engine/progression/utils/snapshot-manager.js [test-import]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/engine/store/transaction-recovery.js [import:dynamic]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/engine/store/transaction-recovery.js [test-import]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/utils/logger.js [import:dynamic]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> scripts/utils/logger.js [test-import]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-phase1-targeted-compensation.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

