# Architecture changes since the previous published snapshot

Previous source tree `fefa460e88955d20…` → `97683896347b3b1a…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 14 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/d8-unfinished-features-hidden.test.mjs`
- `tests/frameless-sheet-minimize.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/commands/command-help.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `styles/system/gm-datapad-phases.css`
- `templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs`
- `tests/command-parser-dispatch.test.mjs`
- `tests/vehicle-sheet-presentation.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `tests/d8-unfinished-features-hidden.test.mjs -> scripts/scene-controls/api.js [import:dynamic]`
- `tests/d8-unfinished-features-hidden.test.mjs -> scripts/scene-controls/api.js [test-import]`
- `tests/d8-unfinished-features-hidden.test.mjs -> scripts/scene-controls/init.js [import:dynamic]`
- `tests/d8-unfinished-features-hidden.test.mjs -> scripts/scene-controls/init.js [test-import]`
- `tests/d8-unfinished-features-hidden.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/d8-unfinished-features-hidden.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/d8-unfinished-features-hidden.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/d8-unfinished-features-hidden.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/frameless-sheet-minimize.test.mjs -> scripts/sheets/v2/actor-sheet-base.js [import:dynamic]`
- `tests/frameless-sheet-minimize.test.mjs -> scripts/sheets/v2/actor-sheet-base.js [test-import]`
- `tests/frameless-sheet-minimize.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/frameless-sheet-minimize.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/frameless-sheet-minimize.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/frameless-sheet-minimize.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

