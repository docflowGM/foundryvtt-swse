# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `dc27697f9116e6e4…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 25 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 26 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `scripts/apps/progression-framework/shell/shell-root.js`
- `tests/datapad-step-controls.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/progression-framework/shell/mentor-choice-reaction-router.js`
- `scripts/apps/progression-framework/shell/progression-shell.js`
- `scripts/apps/progression-framework/steps/background-step.js`
- `scripts/apps/progression-framework/steps/class-step.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/apps/progression-framework/steps/force-power-step.js`
- `scripts/apps/progression-framework/steps/force-regimen-step.js`
- `scripts/apps/progression-framework/steps/force-secret-step.js`
- `scripts/apps/progression-framework/steps/force-technique-step.js`
- `scripts/apps/progression-framework/steps/galactic-profile-step.js`
- `scripts/apps/progression-framework/steps/language-step.js`
- `scripts/apps/progression-framework/steps/medical-secret-step.js`
- `scripts/apps/progression-framework/steps/mentor-survey-step.js`
- `scripts/apps/progression-framework/steps/name-step.js`
- `scripts/apps/progression-framework/steps/nonheroic-starting-feats-step.js`
- `scripts/apps/progression-framework/steps/skills-step.js`
- `scripts/apps/progression-framework/steps/species-step.js`
- `scripts/apps/progression-framework/steps/starship-maneuver-step.js`
- `scripts/apps/progression-framework/steps/summary-step.js`
- `scripts/apps/progression-framework/steps/talent-step.js`
- `scripts/apps/progression-framework/ux/progression-recovery-manager.js`

## Dependency edges added

- `scripts/apps/progression-framework/shell/mentor-choice-reaction-router.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/background-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/class-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/feat-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/force-power-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/force-regimen-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/force-secret-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/force-technique-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/galactic-profile-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/language-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/medical-secret-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/mentor-survey-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/name-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/nonheroic-starting-feats-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/skills-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/species-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/starship-maneuver-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/summary-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/steps/talent-step.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `scripts/apps/progression-framework/ux/progression-recovery-manager.js -> scripts/apps/progression-framework/shell/shell-root.js [import:static]`
- `tests/datapad-step-controls.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [import:dynamic]`
- `tests/datapad-step-controls.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [test-import]`
- `tests/datapad-step-controls.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/datapad-step-controls.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/datapad-step-controls.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/datapad-step-controls.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

