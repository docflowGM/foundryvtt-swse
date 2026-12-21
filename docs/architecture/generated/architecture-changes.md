# Architecture changes since the previous published snapshot

Previous source tree `a21c21bf589f992f…` → `72ed616c4db70e4d…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 26 / 2 |
| Doctor findings new / resolved | 0 / 1 |

## Files added

- `templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs`
- `tests/dsp-tracker-capacity-gradient.test.mjs`
- `tests/resource-gauges.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/force/ForceTrainingEngine.js`
- `scripts/load-templates.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/context.js`
- `scripts/sheets/v2/context/dark-side-panel-context.js`
- `scripts/sheets/v2/context/misc-column.js`
- `scripts/sheets/v2/shared/resource-bar-animations.js`
- `styles/sheets/v2-concept-sheet.css`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/character/v2-concept/partials/frame/resource-strip.hbs`
- `templates/actors/character/v2-concept/partials/panels/dark-side-panel.hbs`
- `tests/sheet-header-duplicate-resources.test.mjs`

## Dependency edges added

- `scripts/engine/force/ForceTrainingEngine.js -> scripts/engine/darkside/dsp-engine.js [import:static]`
- `scripts/load-templates.js -> templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs [source-string-reference]`
- `scripts/load-templates.js -> templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs [template-reference]`
- `templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:gain-force-point]`
- `templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:spend-force-point]`
- `templates/actors/character/v2-concept/partials/frame/resource-strip.hbs -> templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs [source-string-reference]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> scripts/engine/darkside/dsp-engine.js [import:dynamic]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> scripts/engine/darkside/dsp-engine.js [test-import]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> scripts/engine/force/ForceTrainingEngine.js [import:dynamic]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> scripts/engine/force/ForceTrainingEngine.js [test-import]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> scripts/sheets/v2/context/dark-side-panel-context.js [import:dynamic]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> scripts/sheets/v2/context/dark-side-panel-context.js [test-import]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> styles/sheets/v2-concept-sheet.css [source-string-reference]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> templates/actors/character/v2-concept/partials/panels/dark-side-panel.hbs [source-string-reference]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/dsp-tracker-capacity-gradient.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/resource-gauges.test.mjs -> scripts/sheets/v2/character-sheet/context.js [import:dynamic]`
- `tests/resource-gauges.test.mjs -> scripts/sheets/v2/character-sheet/context.js [test-import]`
- `tests/resource-gauges.test.mjs -> styles/sheets/v2-concept-sheet.css [source-string-reference]`
- `tests/resource-gauges.test.mjs -> templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs [source-string-reference]`
- `tests/resource-gauges.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/resource-gauges.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/resource-gauges.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/resource-gauges.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:gain-force-point]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:spend-force-point]`

## Resolved Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/context/misc-column.js`

