# Architecture changes since the previous published snapshot

Previous source tree `1711941e025f5500…` → `1169de08ba62db78…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 26 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 3 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `scripts/ui/shell/store-rail-splitter.js`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/store/store-glyph-map.js`
- `scripts/apps/store/store-main.js`
- `scripts/dev/sheet-action-registry.mjs`
- `scripts/engine/execution/rules/rule-definitions.js`
- `scripts/engine/execution/rules/rule-enum.js`
- `scripts/engine/store/store-taxonomy.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/concept-context.js`
- `scripts/sheets/v2/npc-actor-sheet.js`
- `scripts/sheets/v2/npc/follower-sheet-parity.js`
- `scripts/ui/shell/StoreSurfaceController.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `styles/system/store-surface.css`
- `templates/actors/npc/v2/partials/npc-concept-content.hbs`
- `templates/shell/partials/surface-store.hbs`
- `tests/equipment-actor-parity.test.mjs`
- `tests/equipment-follower-capability-parity.test.mjs`
- `tests/npc-concept-layout-skip.test.mjs`
- `tests/store-launcher-routing-wp32.test.mjs`
- `tests/store-v2-s1-catalog.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `scripts/sheets/v2/npc-actor-sheet.js -> scripts/engine/encumbrance/EncumbranceEngine.js [import:static]`
- `scripts/ui/shell/StoreSurfaceController.js -> scripts/ui/shell/store-rail-splitter.js [import:static]`
- `templates/actors/npc/v2/partials/npc-concept-content.hbs -> templates/actors/character/v2-concept/partials/tabs/gear-tab.hbs [source-string-reference]`
- `templates/actors/npc/v2/partials/npc-concept-content.hbs -> templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs [source-string-reference]`
- `templates/shell/partials/surface-store.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:set-view-mode]`

## Dependency edges removed

- `templates/actors/npc/v2/partials/npc-concept-content.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:roll-skill]`
- `templates/actors/npc/v2/partials/npc-concept-content.hbs -> scripts/sheets/v2/npc-actor-sheet.js [ui-action-candidate:action:roll-skill]`
- `templates/actors/npc/v2/partials/npc-concept-content.hbs -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [source-string-reference]`

