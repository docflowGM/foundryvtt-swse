# Architecture changes since the previous published snapshot

Previous source tree `81a4af9a64f0b972…` → `d2683821616f209c…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/progression-chargen-reentry-credit-guard.test.mjs`

## Files modified

- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/engine/progression/utils/chargen-completion.js`

## Dependency edges added

- `tests/progression-chargen-reentry-credit-guard.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/progression-chargen-reentry-credit-guard.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/progression-chargen-reentry-credit-guard.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/progression-chargen-reentry-credit-guard.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/progression-chargen-reentry-credit-guard.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/progression-chargen-reentry-credit-guard.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/progression-chargen-reentry-credit-guard.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-chargen-reentry-credit-guard.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

