# Architecture changes since the previous published snapshot

Previous source tree `3430cf8e4e43ccb6…` → `cb4b46e5b9e700d9…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 29 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `tests/weapon-editor-base-range.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/dialogs/entity-dialog/context-builder.js`
- `scripts/engine/customization/modification-v2-runtime/modification-effects.js`
- `scripts/items/item-defaults.js`
- `scripts/items/swse-item-sheet.js`
- `scripts/items/weapon-data-resolver.js`
- `scripts/items/weapon-range-profile-resolver.js`
- `scripts/sheets/v2/character-sheet/concept-context.js`
- `styles/dialogs/entity-dialog.css`
- `templates/dialogs/entity/parts/body-weapon.hbs`
- `templates/dialogs/entity/parts/header.hbs`

## Dependency edges added

- `scripts/dialogs/entity-dialog/context-builder.js -> scripts/engine/customization/modification-v2-runtime/modification-effects.js [import:static]`
- `scripts/dialogs/entity-dialog/context-builder.js -> scripts/items/weapon-range-profile-resolver.js [import:static]`
- `scripts/items/item-defaults.js -> scripts/items/weapon-runtime/attack-consumer.js [import:static]`
- `scripts/items/item-defaults.js -> scripts/items/weapon-runtime/attack-form-options.js [import:static]`
- `scripts/items/item-defaults.js -> scripts/items/weapon-runtime/weapon-authority-registry.js [import:static]`
- `scripts/items/weapon-range-profile-resolver.js -> scripts/items/item-defaults.js [import:static]`
- `scripts/sheets/v2/character-sheet/concept-context.js -> scripts/items/weapon-range-profile-resolver.js [import:static]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/dialogs/entity-dialog/context-builder.js [import:dynamic]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/dialogs/entity-dialog/context-builder.js [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-data-store.js [import:dynamic]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/engine/customization/modification-v2-runtime/modification-data-store.js [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/swse-item-sheet.js [import:dynamic]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/swse-item-sheet.js [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/weapon-data-resolver.js [import:dynamic]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/weapon-data-resolver.js [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/weapon-range-profile-resolver.js [import:dynamic]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/weapon-range-profile-resolver.js [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/weapon-runtime/index.js [import:dynamic]`
- `tests/weapon-editor-base-range.test.mjs -> scripts/items/weapon-runtime/index.js [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> templates/dialogs/entity/parts/body-weapon.hbs [source-string-reference]`
- `tests/weapon-editor-base-range.test.mjs -> templates/dialogs/entity/parts/body-weapon.hbs [template-reference]`
- `tests/weapon-editor-base-range.test.mjs -> templates/dialogs/entity/parts/header.hbs [source-string-reference]`
- `tests/weapon-editor-base-range.test.mjs -> templates/dialogs/entity/parts/header.hbs [template-reference]`
- `tests/weapon-editor-base-range.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/weapon-editor-base-range.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/weapon-editor-base-range.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/weapon-editor-base-range.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [import:dynamic]`
- `tests/weapon-editor-base-range.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/items/weapon-range-profile-resolver.js`

