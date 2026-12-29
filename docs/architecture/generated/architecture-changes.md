# Architecture changes since the previous published snapshot

Previous source tree `45b3ed25996dd0ee…` → `673153c9b54c2f4a…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 27 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/macros/use-item-from-hotbar.js`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs`
- `tests/fc-088-hotbar-item-macro.test.mjs`
- `tests/fc099-sheet-launch-render-cycle.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/actors/v2/base-actor.js`
- `scripts/infrastructure/hooks/ui-hooks.js`
- `scripts/macros/item-macro.js`
- `scripts/ui/shell/ProgressionSurfaceAdapter.js`

## Dependency edges added

- `scripts/macros/item-macro.js -> scripts/macros/use-item-from-hotbar.js [import:static]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> scripts/actors/v2/base-actor.js [import:dynamic]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> scripts/actors/v2/base-actor.js [test-import]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> scripts/actors/v2/vehicle-derived-builder.js [import:dynamic]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> scripts/actors/v2/vehicle-derived-builder.js [test-import]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> scripts/utils/schema-adapters.js [import:dynamic]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> scripts/utils/schema-adapters.js [test-import]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/fc-088-hotbar-item-macro.test.mjs -> scripts/macros/item-macro.js [import:dynamic]`
- `tests/fc-088-hotbar-item-macro.test.mjs -> scripts/macros/item-macro.js [test-import]`
- `tests/fc-088-hotbar-item-macro.test.mjs -> scripts/macros/use-item-from-hotbar.js [import:dynamic]`
- `tests/fc-088-hotbar-item-macro.test.mjs -> scripts/macros/use-item-from-hotbar.js [test-import]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/apps/progression-framework/shell/progression-render-scheduler.js [import:dynamic]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/apps/progression-framework/shell/progression-render-scheduler.js [test-import]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [import:dynamic]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [test-import]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/ui/shell/ProgressionSurfaceAdapter.js [import:dynamic]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/ui/shell/ProgressionSurfaceAdapter.js [test-import]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/ui/shell/ShellHost.js [import:dynamic]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> scripts/ui/shell/ShellHost.js [test-import]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/macros/item-macro.js`

