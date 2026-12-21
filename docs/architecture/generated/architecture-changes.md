# Architecture changes since the previous published snapshot

Previous source tree `dc338cd841142cd6…` → `a21c21bf589f992f…`

| Change | Count |
|---|---:|
| Files added | 11 |
| Files removed | 0 |
| Files modified | 33 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 58 / 0 |
| Doctor findings new / resolved | 3 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-22.md`
- `docs/audits/store-catalog-fault-isolation-2026-12-21.md`
- `docs/audits/unified-misc-display-coverage-2026-12-21.md`
- `scripts/sheets/v2/context/misc-column.js`
- `templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs`
- `tests/ability-check-pre-roll-dialog.test.mjs`
- `tests/occupation-untrained-competence-ledger.test.mjs`
- `tests/sheet-header-duplicate-resources.test.mjs`
- `tests/sheet-talent-tree-grouping.test.mjs`
- `tests/store-catalog-fault-isolation.test.mjs`
- `tests/unified-misc-column.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/actors/derived/defense-calculator.js`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/engine/effects/modifiers/ModifierEngine.js`
- `scripts/engine/store/store-catalog.js`
- `scripts/load-templates.js`
- `scripts/rolls/roll-config.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/combat-loadout-context.js`
- `scripts/sheets/v2/character-sheet/concept-context.js`
- `scripts/sheets/v2/context/PanelContextBuilder.js`
- `scripts/sheets/v2/vehicle-actor-sheet.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `styles/sheets/v2-concept-sheet.css`
- `styles/system/store-surface.css`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/character/v2-concept/partials/frame/resource-strip.hbs`
- `templates/actors/character/v2-concept/partials/panels/abilities-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/combat-attacks-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs`
- `templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/resources-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/skills-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/talents-known-panel.hbs`
- `templates/actors/character/v2-concept/partials/tabs/abilities-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/talents-tab.hbs`
- `templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs`
- `templates/shell/partials/surface-store.hbs`
- `tests/store-catalog-required-packs-and-refresh.test.mjs`

## Dependency edges added

- `docs/audits/unified-misc-display-coverage-2026-12-21.md -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `scripts/load-templates.js -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `scripts/load-templates.js -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [template-reference]`
- `scripts/rolls/roll-config.js -> styles/system/secondary-surfaces.css [source-string-reference]`
- `scripts/sheets/v2/character-sheet/concept-context.js -> scripts/sheets/v2/context/misc-column.js [import:static]`
- `scripts/sheets/v2/context/PanelContextBuilder.js -> scripts/data/talent-source-identity.js [import:static]`
- `scripts/sheets/v2/context/PanelContextBuilder.js -> scripts/data/talent-tree-db.js [import:static]`
- `scripts/sheets/v2/context/PanelContextBuilder.js -> scripts/sheets/v2/context/misc-column.js [import:static]`
- `templates/actors/character/v2-concept/partials/panels/abilities-panel.hbs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/panels/skills-panel.hbs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/tabs/abilities-tab.hbs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/apps/dialogs/swse-dialog-v2.js [import:dynamic]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/apps/dialogs/swse-dialog-v2.js [test-import]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/engine/roll/roll-core.js [import:dynamic]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/engine/roll/roll-core.js [test-import]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/rolls/roll-config.js [import:dynamic]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> scripts/rolls/roll-config.js [test-import]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> styles/system/secondary-surfaces.css [source-string-reference]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/ability-check-pre-roll-dialog.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/occupation-untrained-competence-ledger.test.mjs -> scripts/actors/derived/derived-calculator.js [import:dynamic]`
- `tests/occupation-untrained-competence-ledger.test.mjs -> scripts/actors/derived/derived-calculator.js [test-import]`
- `tests/occupation-untrained-competence-ledger.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/occupation-untrained-competence-ledger.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/occupation-untrained-competence-ledger.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/occupation-untrained-competence-ledger.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/sheet-talent-tree-grouping.test.mjs -> scripts/data/talent-tree-db.js [import:dynamic]`
- `tests/sheet-talent-tree-grouping.test.mjs -> scripts/data/talent-tree-db.js [test-import]`
- `tests/sheet-talent-tree-grouping.test.mjs -> scripts/sheets/v2/context/PanelContextBuilder.js [import:dynamic]`
- `tests/sheet-talent-tree-grouping.test.mjs -> scripts/sheets/v2/context/PanelContextBuilder.js [test-import]`
- `tests/sheet-talent-tree-grouping.test.mjs -> tools/census-talent-prerequisite-identity.mjs [import:static]`
- `tests/sheet-talent-tree-grouping.test.mjs -> tools/census-talent-prerequisite-identity.mjs [test-import]`
- `tests/store-catalog-fault-isolation.test.mjs -> scripts/engine/store/store-catalog.js [import:dynamic]`
- `tests/store-catalog-fault-isolation.test.mjs -> scripts/engine/store/store-catalog.js [test-import]`
- `tests/store-catalog-fault-isolation.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [import:dynamic]`
- `tests/store-catalog-fault-isolation.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [test-import]`
- `tests/store-catalog-fault-isolation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/store-catalog-fault-isolation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/store-catalog-fault-isolation.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/store-catalog-fault-isolation.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/unified-misc-column.test.mjs -> scripts/actors/derived/derived-calculator.js [import:dynamic]`
- `tests/unified-misc-column.test.mjs -> scripts/actors/derived/derived-calculator.js [test-import]`
- `tests/unified-misc-column.test.mjs -> scripts/engine/skills/contract/skill-ledger.js [import:dynamic]`
- `tests/unified-misc-column.test.mjs -> scripts/engine/skills/contract/skill-ledger.js [test-import]`
- `tests/unified-misc-column.test.mjs -> scripts/sheets/v2/context/misc-column.js [import:dynamic]`
- `tests/unified-misc-column.test.mjs -> scripts/sheets/v2/context/misc-column.js [test-import]`
- `tests/unified-misc-column.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/unified-misc-column.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/unified-misc-column.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/unified-misc-column.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/context/PanelContextBuilder.js`
- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/context/misc-column.js`
- `UNUSED_EXPORT_CANDIDATE scripts/ui/shell/StoreSurfaceService.js`

