# Architecture changes since the previous published snapshot

Previous source tree `6c17bd4084f06e58…` → `3d76560f2ac4efe8…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 21 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 31 / 3 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `tests/mentor-aurebesh-typography.test.mjs`
- `tests/progression-attribute-footer-rail.test.mjs`
- `tests/progression-global-ask-mentor-footer.test.mjs`
- `tools/verify-mentor-dialogue-typography.mjs`

## Files modified

- `scripts/apps/progression-framework/dialogs/attribute-mentor-dialog.js`
- `scripts/apps/progression-framework/shell/action-footer.js`
- `scripts/apps/progression-framework/shell/progression-shell.js`
- `scripts/apps/progression-framework/steps/attribute-step.js`
- `scripts/apps/progression-framework/steps/mentor-survey-step.js`
- `scripts/mentor/mentor-translation-integration.js`
- `scripts/ui/dialogue/aurebesh-translator.js`
- `scripts/ui/dialogue/dialogue-effects.css`
- `styles/progression-framework/mentor-rail.css`
- `styles/progression-framework/shell/footer.css`
- `styles/progression-framework/shell/rails.css`
- `styles/progression-framework/steps/attribute-step.css`
- `styles/progression-framework/steps/mentor-survey-step.css`
- `templates/apps/progression-framework/action-footer.hbs`
- `templates/apps/progression-framework/mentor-rail.hbs`
- `templates/apps/progression-framework/steps/attribute-work-surface.hbs`
- `templates/apps/progression-framework/steps/mentor-survey-work-surface.hbs`
- `tests/attribute-mentor-accordion.test.mjs`
- `tests/mentor-survey-step.test.mjs`
- `tests/progression-attribute-viewport-density.test.mjs`
- `tests/store-catalog-foundry-index-identity.test.mjs`

## Dependency edges added

- `templates/apps/progression-framework/action-footer.hbs -> scripts/apps/progression-framework/steps/attribute-step.js [ui-action-candidate:action:attribute-auto-assign]`
- `templates/apps/progression-framework/action-footer.hbs -> scripts/ui/shell/ProgressionSurfaceAdapter.js [ui-action-candidate:action:ask-mentor]`
- `tests/mentor-aurebesh-typography.test.mjs -> scripts/ui/dialogue/aurebesh-translator.js [import:dynamic]`
- `tests/mentor-aurebesh-typography.test.mjs -> scripts/ui/dialogue/aurebesh-translator.js [test-import]`
- `tests/mentor-aurebesh-typography.test.mjs -> scripts/ui/dialogue/dialogue-effects.css [source-string-reference]`
- `tests/mentor-aurebesh-typography.test.mjs -> styles/progression-framework/shell/rails.css [source-string-reference]`
- `tests/mentor-aurebesh-typography.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:dynamic]`
- `tests/mentor-aurebesh-typography.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/mentor-survey-step.test.mjs -> templates/apps/progression-framework/steps/mentor-survey-details.hbs [source-string-reference]`
- `tests/mentor-survey-step.test.mjs -> templates/apps/progression-framework/steps/mentor-survey-details.hbs [template-reference]`
- `tests/progression-attribute-footer-rail.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [import:dynamic]`
- `tests/progression-attribute-footer-rail.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [test-import]`
- `tests/progression-attribute-viewport-density.test.mjs -> styles/progression-framework/shell/footer.css [source-string-reference]`
- `tests/progression-attribute-viewport-density.test.mjs -> templates/apps/progression-framework/action-footer.hbs [source-string-reference]`
- `tests/progression-attribute-viewport-density.test.mjs -> templates/apps/progression-framework/action-footer.hbs [template-reference]`
- `tests/progression-attribute-viewport-density.test.mjs -> templates/apps/progression-framework/mentor-rail.hbs [source-string-reference]`
- `tests/progression-attribute-viewport-density.test.mjs -> templates/apps/progression-framework/mentor-rail.hbs [template-reference]`
- `tests/progression-attribute-viewport-density.test.mjs -> templates/apps/progression-framework/progression-shell.hbs [source-string-reference]`
- `tests/progression-attribute-viewport-density.test.mjs -> templates/apps/progression-framework/progression-shell.hbs [template-reference]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [import:static]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [test-import]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> styles/progression-framework/mentor-rail.css [source-string-reference]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> styles/progression-framework/shell/footer.css [source-string-reference]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> templates/apps/progression-framework/action-footer.hbs [source-string-reference]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> templates/apps/progression-framework/action-footer.hbs [template-reference]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> templates/apps/progression-framework/mentor-rail.hbs [source-string-reference]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> templates/apps/progression-framework/mentor-rail.hbs [template-reference]`
- `tools/verify-mentor-dialogue-typography.mjs -> scripts/ui/dialogue/dialogue-effects.css [source-string-reference]`
- `tools/verify-mentor-dialogue-typography.mjs -> styles/progression-framework/mentor-rail-stability.css [source-string-reference]`
- `tools/verify-mentor-dialogue-typography.mjs -> styles/progression-framework/mentor-rail.css [source-string-reference]`
- `tools/verify-mentor-dialogue-typography.mjs -> styles/progression-framework/shell/rails.css [source-string-reference]`

## Dependency edges removed

- `templates/apps/progression-framework/mentor-rail.hbs -> scripts/ui/shell/ProgressionSurfaceAdapter.js [ui-action-candidate:action:ask-mentor]`
- `templates/apps/progression-framework/steps/attribute-work-surface.hbs -> scripts/apps/progression-framework/steps/attribute-step.js [ui-action-candidate:action:attribute-override-species-fixed]`
- `templates/apps/progression-framework/steps/mentor-survey-work-surface.hbs -> scripts/apps/progression-framework/steps/mentor-survey-step.js [ui-action-candidate:action:msurvey-skip-survey]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/apps/progression-framework/steps/mentor-survey-step.js`

