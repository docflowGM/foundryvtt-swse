# Architecture changes since the previous published snapshot

Previous source tree `64dc2f74e289462e…` → `33c2a85e3fa5896b…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 47 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 47 / 0 |
| Doctor findings new / resolved | 3 / 0 |

## Files added

- `docs/audits/post-1294/droid-size-followup-fc028-fc144.md`
- `scripts/domain/droids/droid-size-rules.js`
- `scripts/engine/droids/droid-size-override.js`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs`
- `tests/droid-size-unresolved-safety.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/contextual-entry-point-registry.json`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/investigation-summary.md`
- `docs/audits/functional-coverage/lifecycle-certification-matrix.md`
- `docs/audits/functional-coverage/lifecycle-certification-summary.md`
- `docs/audits/functional-coverage/lifecycle-defects.md`
- `docs/audits/functional-coverage/lifecycle-live-test-plan.md`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/player-journey-registry.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/actors/v2/character-actor.js`
- `scripts/apps/gm-datapad.js`
- `scripts/apps/progression-framework/adapters/default-subtypes.js`
- `scripts/apps/progression-framework/steps/droid-builder-adapter.js`
- `scripts/apps/progression-framework/steps/droid-builder-step.js`
- `scripts/apps/progression-framework/steps/droid-builder-view-model.js`
- `scripts/apps/progression-framework/steps/final-droid-configuration-step.js`
- `scripts/data/droid-part-schema.js`
- `scripts/domain/droids/droid-build-quote.js`
- `scripts/domain/droids/droid-draft-builder.js`
- `scripts/domain/droids/droid-size-presentation.js`
- `scripts/engine/encumbrance/EncumbranceEngine.js`
- `scripts/engine/progression/droids/droid-trait-rules.js`
- `scripts/patches/runtime-bugfix-hotfixes.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/droid-actor-sheet.js`
- `scripts/sheets/v2/droid-sheet/context-builder.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `templates/actors/droid/v2/partials/droid-systems-panel.hbs`
- `templates/actors/droid/v2/partials/droid-systems-summary-strip.hbs`
- `templates/shell/partials/surface-store.hbs`
- `tests/droid-size-unresolved-presentation.test.mjs`
- `tools/functional-coverage/catalog.mjs`
- `tools/functional-coverage/certification.mjs`
- `tools/functional-coverage/journeys.mjs`

## Dependency edges added

- `docs/audits/post-1294/droid-size-followup-fc028-fc144.md -> data/audits/droids/stock-droid-size-sourcing.json [source-string-reference]`
- `docs/audits/post-1294/droid-size-followup-fc028-fc144.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `docs/audits/swse-rules-decisions-pending.md -> docs/audits/post-1294/droid-size-followup-fc028-fc144.md [source-string-reference]`
- `scripts/apps/progression-framework/steps/droid-builder-step.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/apps/progression-framework/steps/droid-builder-view-model.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/data/droid-part-schema.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/domain/droids/droid-build-quote.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/domain/droids/droid-draft-builder.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/domain/droids/droid-size-presentation.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/engine/droids/droid-size-override.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/engine/droids/droid-size-override.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/engine/encumbrance/EncumbranceEngine.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/engine/progression/droids/droid-trait-rules.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/patches/runtime-bugfix-hotfixes.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/sheets/v2/droid-actor-sheet.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/sheets/v2/droid-actor-sheet.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/sheets/v2/droid-actor-sheet.js -> scripts/engine/droids/droid-size-override.js [import:static]`
- `templates/actors/droid/v2/partials/droid-systems-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:droid-size-override]`
- `templates/actors/droid/v2/partials/droid-systems-summary-strip.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:droid-size-override]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> scripts/apps/progression-framework/steps/droid-builder-step.js [import:dynamic]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> scripts/apps/progression-framework/steps/droid-builder-step.js [test-import]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> scripts/apps/progression-framework/steps/droid-builder-view-model.js [import:dynamic]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> scripts/apps/progression-framework/steps/droid-builder-view-model.js [test-import]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> scripts/engine/progression/droids/droid-trait-rules.js [import:dynamic]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> scripts/engine/progression/droids/droid-trait-rules.js [test-import]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/droid-builder-size-locomotion-d5-d6.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/data/droid-part-schema.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/data/droid-part-schema.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/data/droid-systems.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/data/droid-systems.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/domain/droids/droid-build-quote.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/domain/droids/droid-build-quote.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/domain/droids/droid-size-presentation.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/domain/droids/droid-size-presentation.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/domain/droids/droid-size-rules.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/domain/droids/droid-size-rules.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/engine/droids/droid-size-override.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/engine/droids/droid-size-override.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/engine/encumbrance/EncumbranceEngine.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/engine/encumbrance/EncumbranceEngine.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/engine/progression/droids/droid-trait-rules.js [import:dynamic]`
- `tests/droid-size-unresolved-safety.test.mjs -> scripts/engine/progression/droids/droid-trait-rules.js [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/droid-size-unresolved-safety.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/droid-size-unresolved-safety.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/droid-size-unresolved-safety.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/apps/progression-framework/steps/droid-builder-step.js`
- `UNUSED_EXPORT_CANDIDATE scripts/domain/droids/droid-size-rules.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/droids/droid-size-override.js`

