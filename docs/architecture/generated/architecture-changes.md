# Architecture changes since the previous published snapshot

Previous source tree `4723f2cbe1adf97b…` → `cad1da013eb26da4…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 4 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `scripts/sheets/v2/character-sheet/resource-editor.js`
- `styles/sheets/v2-concept-sheet.css`
- `styles/system/app-responsive-character-sheet.css`
- `templates/actors/character/v2-concept/character-sheet.hbs`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs`
- `templates/actors/character/v2-concept/partials/frame/resource-strip.hbs`
- `templates/actors/character/v2-concept/partials/frame/sheet-surface.hbs`
- `tests/progression-presentation-fixes.test.mjs`
- `tests/sheet-header-duplicate-resources.test.mjs`

## Dependency edges added

- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> templates/actors/character/v2-concept/partials/frame/resource-strip.hbs [source-string-reference]`
- `tests/progression-presentation-fixes.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/progression-presentation-fixes.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`

## Dependency edges removed

- `templates/actors/character/v2-concept/character-sheet.hbs -> templates/actors/character/v2-concept/partials/frame/resource-strip.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/frame/sheet-surface.hbs -> templates/actors/character/v2-concept/partials/frame/resource-strip.hbs [source-string-reference]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [template-reference]`

