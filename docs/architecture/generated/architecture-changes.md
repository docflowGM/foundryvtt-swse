# Architecture changes since the previous published snapshot

Previous source tree `70758704deed34c4…` → `9bf775f4fc3e91db…`

| Change | Count |
|---|---:|
| Files added | 7 |
| Files removed | 0 |
| Files modified | 12 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 2 / 0 |
| Dependency edges added / removed | 41 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `docs/audits/post-1294/wave20/droid-size-fallback-amendment-proposals.md`
- `scripts/domain/droids/droid-size-presentation.js`
- `tests/droid-builder-actor-placeholder-systems.test.mjs`
- `tests/droid-size-unresolved-presentation.test.mjs`
- `tests/gm-approvals-pending-sales-visibility.test.mjs`
- `tests/gm-rest-controls-target-selection.test.mjs`
- `tests/store-checkout-no-actor-fc049.test.mjs`

## Files modified

- `scripts/apps/progression-framework/steps/droid-builder-step.js`
- `scripts/apps/store/store-checkout.js`
- `scripts/engine/store/store-catalog.js`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js`
- `scripts/sheets/v2/droid-sheet/context-builder.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `scripts/ui/shell/gm/GMApprovalsSurfaceService.js`
- `scripts/ui/shell/gm/controllers/GMHealingSurfaceController.js`
- `templates/actors/droid/v2/partials/droid-systems-panel.hbs`
- `templates/actors/droid/v2/partials/droid-systems-summary-strip.hbs`
- `templates/apps/gm-datapad/surfaces/approvals/queue.hbs`
- `templates/apps/gm-datapad/surfaces/healing.hbs`

## Directories added

- `docs/audits/post-1294/`
- `docs/audits/post-1294/wave20/`

## Dependency edges added

- `scripts/engine/store/store-catalog.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/sheets/v2/droid-sheet/context-builder.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/ui/shell/StoreSurfaceService.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `tests/droid-builder-actor-placeholder-systems.test.mjs -> scripts/apps/progression-framework/steps/droid-builder-step.js [import:dynamic]`
- `tests/droid-builder-actor-placeholder-systems.test.mjs -> scripts/apps/progression-framework/steps/droid-builder-step.js [test-import]`
- `tests/droid-builder-actor-placeholder-systems.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/droid-builder-actor-placeholder-systems.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/domain/droids/droid-size-presentation.js [import:dynamic]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/domain/droids/droid-size-presentation.js [test-import]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/engine/store/store-catalog.js [import:dynamic]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/engine/store/store-catalog.js [test-import]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/sheets/v2/droid-sheet/context-builder.js [import:dynamic]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/sheets/v2/droid-sheet/context-builder.js [test-import]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [import:dynamic]`
- `tests/droid-size-unresolved-presentation.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [test-import]`
- `tests/droid-size-unresolved-presentation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/droid-size-unresolved-presentation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/droid-size-unresolved-presentation.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/droid-size-unresolved-presentation.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> scripts/ui/shell/gm/GMApprovalsSurfaceService.js [import:dynamic]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> scripts/ui/shell/gm/GMApprovalsSurfaceService.js [test-import]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> templates/apps/gm-datapad/surfaces/approvals/queue.hbs [source-string-reference]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> templates/apps/gm-datapad/surfaces/approvals/queue.hbs [template-reference]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/gm-approvals-pending-sales-visibility.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/gm-rest-controls-target-selection.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/gm-rest-controls-target-selection.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/gm-rest-controls-target-selection.test.mjs -> scripts/holonet/subsystems/gm-combat-recovery-service.js [import:dynamic]`
- `tests/gm-rest-controls-target-selection.test.mjs -> scripts/holonet/subsystems/gm-combat-recovery-service.js [test-import]`
- `tests/gm-rest-controls-target-selection.test.mjs -> scripts/ui/shell/gm/controllers/GMHealingSurfaceController.js [import:dynamic]`
- `tests/gm-rest-controls-target-selection.test.mjs -> scripts/ui/shell/gm/controllers/GMHealingSurfaceController.js [test-import]`
- `tests/gm-rest-controls-target-selection.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/gm-rest-controls-target-selection.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/gm-rest-controls-target-selection.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/gm-rest-controls-target-selection.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/store-checkout-no-actor-fc049.test.mjs -> scripts/apps/store/store-checkout.js [import:dynamic]`
- `tests/store-checkout-no-actor-fc049.test.mjs -> scripts/apps/store/store-checkout.js [test-import]`
- `tests/store-checkout-no-actor-fc049.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/store-checkout-no-actor-fc049.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/domain/droids/droid-size-presentation.js`

