# Architecture changes since the previous published snapshot

Previous source tree `d2683821616f209c…` → `49b5a6a8fba401f4…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/npc-creation-entry-route.test.mjs`

## Files modified

- `scripts/actors/npc/npc-mode-adapter.js`
- `scripts/apps/progression-framework/progression-entry.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/ui/shell/ShellSurfaceRegistry.js`
- `scripts/utils/ui-ports.js`
- `tests/npc-pr1158-review-corrections.test.mjs`
- `tests/npc-v2-convergence.test.mjs`

## Dependency edges added

- `scripts/apps/progression-framework/progression-entry.js -> scripts/utils/ui-ports.js [import:static]`
- `scripts/sheets/v2/actor-sheet-base.js -> scripts/utils/ui-ports.js [import:static]`
- `scripts/ui/shell/ShellSurfaceRegistry.js -> scripts/actors/npc/npc-mode-adapter.js [import:static]`
- `tests/npc-creation-entry-route.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/npc-creation-entry-route.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/npc-creation-entry-route.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/npc-creation-entry-route.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

