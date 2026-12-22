# Architecture changes since the previous published snapshot

Previous source tree `4938f77b9d527683…` → `dc86375038edf998…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `tests/galactic-profile-back-to-setup.test.mjs`

## Files modified

- `scripts/apps/progression-framework/steps/galactic-profile-step.js`
- `scripts/apps/progression-framework/steps/intro-step.js`
- `styles/progression-framework/steps/intro.css`
- `templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs`
- `tests/galactic-profile-gallery-ux.test.mjs`

## Dependency edges added

- `templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs -> scripts/apps/progression-framework/steps/galactic-profile-step.js [ui-action-candidate:action:profile-back-to-setup]`
- `tests/galactic-profile-back-to-setup.test.mjs -> scripts/apps/progression-framework/chargen-shell.js [import:dynamic]`
- `tests/galactic-profile-back-to-setup.test.mjs -> scripts/apps/progression-framework/chargen-shell.js [test-import]`
- `tests/galactic-profile-back-to-setup.test.mjs -> scripts/apps/progression-framework/shell/session-storage.js [import:dynamic]`
- `tests/galactic-profile-back-to-setup.test.mjs -> scripts/apps/progression-framework/shell/session-storage.js [test-import]`
- `tests/galactic-profile-back-to-setup.test.mjs -> scripts/apps/progression-framework/steps/galactic-profile-step.js [import:dynamic]`
- `tests/galactic-profile-back-to-setup.test.mjs -> scripts/apps/progression-framework/steps/galactic-profile-step.js [test-import]`
- `tests/galactic-profile-back-to-setup.test.mjs -> templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs [source-string-reference]`
- `tests/galactic-profile-back-to-setup.test.mjs -> tests/helpers/pack-shim.mjs [import:static]`
- `tests/galactic-profile-back-to-setup.test.mjs -> tests/helpers/pack-shim.mjs [test-import]`
- `tests/galactic-profile-back-to-setup.test.mjs -> tests/helpers/session-harness.mjs [import:static]`
- `tests/galactic-profile-back-to-setup.test.mjs -> tests/helpers/session-harness.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/apps/progression-framework/steps/galactic-profile-step.js`

