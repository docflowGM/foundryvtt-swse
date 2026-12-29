# Architecture changes since the previous published snapshot

Previous source tree `72085d3416f73988…` → `c7df3f4f8c263fed…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 0 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 19 / 0 |
| Doctor findings new / resolved | 0 / 4 |

## Files added

- `scripts/ui/shell/store-launcher.js`
- `tests/store-launcher-routing-wp32.test.mjs`

## Dependency edges added

- `index.js -> scripts/ui/shell/store-launcher.js [import:static]`
- `scripts/infrastructure/hooks/actor-sidebar-controls.js -> scripts/ui/shell/store-launcher.js [import:static]`
- `scripts/infrastructure/hooks/store-sheet-hooks.js -> scripts/ui/shell/store-launcher.js [import:static]`
- `scripts/sheets/v2/npc/follower-sheet-parity.js -> scripts/ui/shell/store-launcher.js [import:static]`
- `scripts/ui/shell/store-launcher.js -> scripts/ui/shell/ShellRouter.js [import:static]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/apps/store/store-main.js [import:dynamic]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/apps/store/store-main.js [test-import]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/infrastructure/hooks/hooks-registry.js [import:dynamic]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/infrastructure/hooks/hooks-registry.js [test-import]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/infrastructure/hooks/store-sheet-hooks.js [import:dynamic]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/infrastructure/hooks/store-sheet-hooks.js [test-import]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/sheets/v2/npc/follower-sheet-parity.js [import:dynamic]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/sheets/v2/npc/follower-sheet-parity.js [test-import]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/ui/shell/ShellRouter.js [import:dynamic]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/ui/shell/ShellRouter.js [test-import]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/ui/shell/store-launcher.js [import:dynamic]`
- `tests/store-launcher-routing-wp32.test.mjs -> scripts/ui/shell/store-launcher.js [test-import]`
- `tests/store-launcher-routing-wp32.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/store-launcher-routing-wp32.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH index.js ./scripts/ui/shell/store-launcher.js`
- `IMPORT_OUTSIDE_GRAPH scripts/infrastructure/hooks/actor-sidebar-controls.js /systems/foundryvtt-swse/scripts/ui/shell/store-launcher.js`
- `IMPORT_OUTSIDE_GRAPH scripts/infrastructure/hooks/store-sheet-hooks.js /systems/foundryvtt-swse/scripts/ui/shell/store-launcher.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/npc/follower-sheet-parity.js /systems/foundryvtt-swse/scripts/ui/shell/store-launcher.js`

