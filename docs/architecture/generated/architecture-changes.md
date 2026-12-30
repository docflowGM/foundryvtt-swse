# Architecture changes since the previous published snapshot

Previous source tree `573a7f3297cdc1bd…` → `6dc280483c7f0adc…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 19 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/wp23-foundry-checklist.md`
- `tests/wp23-job-settlement-view.test.mjs`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/customization/droid-customization-engine.js`
- `tests/customization-bay-foundation-contract.test.mjs`
- `tests/droid-customization-postcondition.test.mjs`
- `tests/helpers/foundry-shim/fakes/actor-engine.fake.mjs`
- `tools/check-droid-installation-write-authority.mjs`

## Dependency edges added

- `docs/audits/wp23-foundry-checklist.md -> docs/audits/wp23-slice1-live-test.md [source-string-reference]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/ui/shell/gm/GMJobBoardSurfaceService.js [import:dynamic]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/ui/shell/gm/GMJobBoardSurfaceService.js [test-import]`
- `tests/wp23-job-settlement-view.test.mjs -> templates/apps/gm-datapad/surfaces/jobs/kanban-and-detail.hbs [source-string-reference]`
- `tests/wp23-job-settlement-view.test.mjs -> templates/apps/gm-datapad/surfaces/jobs/kanban-and-detail.hbs [template-reference]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> scripts/engine/customization/droid-customization-engine.js [import:dynamic]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> scripts/engine/customization/droid-customization-engine.js [test-import]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/fakes/actor-engine.fake.mjs [import:dynamic]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/fakes/actor-engine.fake.mjs [test-import]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

