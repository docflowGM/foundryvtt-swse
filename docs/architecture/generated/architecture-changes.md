# Architecture changes since the previous published snapshot

Previous source tree `624cd977d213f85c…` → `1035930747e4342c…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 17 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 21 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-23.md`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs`
- `tests/talent-step-ux-cleanup.test.mjs`

## Files modified

- `docs/audits/unified-misc-display-coverage-2026-12-21.md`
- `lang/en.json`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/summary-step.js`
- `scripts/apps/progression-framework/steps/talent-step.js`
- `scripts/engine/abilities/passive/derived-override-engine.js`
- `scripts/engine/progression/skills/skill-display.js`
- `scripts/sheets/v2/context/PanelContextBuilder.js`
- `scripts/sheets/v2/context/misc-column.js`
- `styles/progression-framework/steps/summary-step.css`
- `styles/progression-framework/steps/talent-step.css`
- `templates/actors/character/v2-concept/partials/panels/resources-panel.hbs`
- `templates/apps/progression-framework/details-panel/summary-business-details.hbs`
- `templates/apps/progression-framework/details-panel/talent-details.hbs`
- `templates/apps/progression-framework/steps/talent-tree-graph.hbs`
- `tests/unified-misc-column.test.mjs`

## Dependency edges added

- `docs/audits/proposed-p5c-ratchet-amendment-23.md -> docs/audits/shakedown-backlog-2026-12-22.md [source-string-reference]`
- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/store-catalog-fault-isolation-2026-12-21.md [source-string-reference]`
- `scripts/sheets/v2/context/misc-column.js -> docs/audits/shakedown-backlog-2026-12-22.md [source-string-reference]`
- `templates/apps/progression-framework/details-panel/summary-business-details.hbs -> scripts/apps/progression-framework/steps/summary-step.js [ui-action-candidate:action:summary-choose-portrait]`
- `templates/apps/progression-framework/details-panel/summary-business-details.hbs -> scripts/apps/progression-framework/steps/summary-step.js [ui-action-candidate:action:summary-clear-portrait]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> scripts/apps/progression-framework/steps/summary-step.js [import:dynamic]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> scripts/apps/progression-framework/steps/summary-step.js [test-import]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> scripts/engine/progression/skills/skill-display.js [import:dynamic]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> scripts/engine/progression/skills/skill-display.js [test-import]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> templates/apps/progression-framework/details-panel/summary-business-details.hbs [source-string-reference]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/summary-step-readiness-portrait-knowledge.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/talent-step-ux-cleanup.test.mjs -> lang/en.json [source-string-reference]`
- `tests/talent-step-ux-cleanup.test.mjs -> scripts/apps/progression-framework/steps/talent-step.js [import:dynamic]`
- `tests/talent-step-ux-cleanup.test.mjs -> scripts/apps/progression-framework/steps/talent-step.js [test-import]`
- `tests/talent-step-ux-cleanup.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/talent-step-ux-cleanup.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/talent-step-ux-cleanup.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/talent-step-ux-cleanup.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/apps/progression-framework/steps/talent-step.js`

