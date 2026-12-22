# Architecture changes since the previous published snapshot

Previous source tree `ac91eb205c4b3844…` → `62472f4edc4e260c…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 21 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 4 / 2 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/unified-sheet-no-modes.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/actor-sheet-mode.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-context.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-ui.js`
- `styles/sheets/v2-concept-sheet.css`
- `styles/system/app-responsive-character-sheet.css`
- `templates/actors/character/v2-concept/partials/frame/tabs-bar.hbs`
- `templates/actors/character/v2-concept/partials/panels/abilities-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/combat-attacks-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs`
- `templates/actors/character/v2-concept/partials/panels/force-powers-known-panel.hbs`
- `templates/actors/character/v2-concept/partials/tabs/abilities-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/gear-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/starship-suite-tab.hbs`
- `templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs`
- `tests/equipment-possessions-browser.test.mjs`

## Dependency edges added

- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs -> scripts/sheets/v2/character-sheet/equipment-workspace-ui.js [ui-action-candidate:selector:data-eqw-draw-label]`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs -> scripts/sheets/v2/character-sheet/equipment-workspace-ui.js [ui-action-candidate:selector:data-eqw-draw]`
- `tests/unified-sheet-no-modes.test.mjs -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [source-string-reference]`
- `tests/unified-sheet-no-modes.test.mjs -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [template-reference]`

## Dependency edges removed

- `templates/actors/character/v2-concept/partials/frame/tabs-bar.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:toggle-sheet-mode]`
- `templates/actors/character/v2-concept/partials/frame/tabs-bar.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:toggle-sheet-mode]`

