# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `bdda37afc1b05852…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 3 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/talent-step-toolbar.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/progression-framework/shell/progression-shell.js`
- `scripts/apps/progression-framework/steps/talent-step.js`
- `styles/progression-framework/steps/talent-step.css`
- `styles/progression-framework/utility-bar.css`
- `templates/apps/progression-framework/progression-shell.hbs`
- `templates/apps/progression-framework/steps/talent-tree-browser.hbs`
- `templates/apps/progression-framework/steps/talent-tree-graph.hbs`
- `templates/apps/progression-framework/utility-bar.hbs`

## Dependency edges added

- `tests/talent-step-toolbar.test.mjs -> lang/en.json [source-string-reference]`
- `tests/talent-step-toolbar.test.mjs -> scripts/apps/progression-framework/steps/talent-step.js [import:dynamic]`
- `tests/talent-step-toolbar.test.mjs -> scripts/apps/progression-framework/steps/talent-step.js [test-import]`
- `tests/talent-step-toolbar.test.mjs -> styles/progression-framework/steps/talent-step.css [source-string-reference]`
- `tests/talent-step-toolbar.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/talent-step-toolbar.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/talent-step-toolbar.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/talent-step-toolbar.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `templates/apps/progression-framework/steps/talent-tree-graph.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:exit-tree]`
- `templates/apps/progression-framework/steps/talent-tree-graph.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:fit-talent-tree]`
- `templates/apps/progression-framework/steps/talent-tree-graph.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:set-talent-view]`

