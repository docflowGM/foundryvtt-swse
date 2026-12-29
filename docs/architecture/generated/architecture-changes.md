# Architecture changes since the previous published snapshot

Previous source tree `33c2a85e3fa5896b…` → `eb79ea71426253dc…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 15 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 19 / 7 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `node_modules`
- `scripts/ui/shell/store-launcher.js`
- `tests/store-launcher-routing-wp32.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `index.js`
- `scripts/infrastructure/hooks/actor-sidebar-controls.js`
- `scripts/infrastructure/hooks/store-sheet-hooks.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/npc/follower-sheet-parity.js`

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

## Dependency edges removed

- `index.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/infrastructure/hooks/actor-sidebar-controls.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/infrastructure/hooks/actor-sidebar-controls.js -> scripts/ui/shell/ShellRouter.js [import:static]`
- `scripts/infrastructure/hooks/store-sheet-hooks.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/infrastructure/hooks/store-sheet-hooks.js -> scripts/ui/shell/ShellRouter.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/apps/store/store-main.js [import:static]`
- `scripts/sheets/v2/npc/follower-sheet-parity.js -> scripts/apps/store/store-main.js [import:static]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/apps/store/store-main.js`

