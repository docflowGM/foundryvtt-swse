# Architecture changes since the previous published snapshot

Previous source tree `64301e7ef64362e7…` → `690bd178d266972f…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 1 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 12 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/macros/use-item-from-hotbar.js`
- `tests/fc-078-vehicle-defense-async-overwrite.test.mjs`

## Files removed

- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs`

## Files modified

- `scripts/actors/v2/base-actor.js`
- `scripts/infrastructure/hooks/ui-hooks.js`
- `scripts/macros/item-macro.js`
- `scripts/ui/shell/ProgressionSurfaceAdapter.js`
- `tests/fc-088-hotbar-item-macro.test.mjs`
- `tests/fc099-sheet-launch-render-cycle.test.mjs`

## Dependency edges added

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
- `tests/fc-088-hotbar-item-macro.test.mjs -> scripts/macros/use-item-from-hotbar.js [import:dynamic]`
- `tests/fc-088-hotbar-item-macro.test.mjs -> scripts/macros/use-item-from-hotbar.js [test-import]`

## Dependency edges removed

- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-calculator.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-calculator.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-generation.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-generation.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/v2/vehicle-derived-builder.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/v2/vehicle-derived-builder.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/utils/schema-adapters.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/utils/schema-adapters.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `ORPHAN_CANDIDATE scripts/macros/use-item-from-hotbar.js`

