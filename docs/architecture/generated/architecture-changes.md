# Architecture changes since the previous published snapshot

<<<<<<< Updated upstream
Previous source tree `73f84842af09a6c1…` → `1d0ded8aa9436883…`
=======
Previous source tree `fc7ba1ee1f4a8ed3…` → `535754984a92af4c…`
>>>>>>> Stashed changes

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
<<<<<<< Updated upstream
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 1 |
| Doctor findings new / resolved | 2 / 0 |

## Files added

- `docs/audits/functional-coverage/consolidated-report.md`

## Files modified

- `docs/audits/functional-coverage/README.md`
- `docs/audits/functional-coverage/contextual-live-test-checklist.md`
- `docs/audits/functional-coverage/cross-application-context-integrity.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/investigation-summary.md`
- `docs/audits/functional-coverage/lifecycle-defects.md`
- `docs/audits/functional-coverage/lifecycle-live-test-plan.md`
- `docs/audits/functional-coverage/player-journey-executive-summary.md`
- `docs/audits/functional-coverage/player-journey-live-test-plan.md`
- `tools/functional-coverage/audit-reports.mjs`
- `tools/functional-coverage/findings-phase3.mjs`

## Dependency edges added

- `docs/audits/functional-coverage/lifecycle-defects.md -> data/force-v2/coverage-matrix.json [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> docs/audits/command-system-architecture.md [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> docs/audits/equipment-ecosystem-e4c1-wp5-checkpoint.md [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> docs/audits/equipment-workspace-post-redesign-review.md [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> docs/audits/h1-module-disposition-review.md [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/actors/character/v2-concept/partials/panels/hp-condition-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/actors/character/v2/partials/feats-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/actors/character/v2/partials/languages-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/actors/droid/v2/partials/droid-build-status-card.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/apps/customization/partials/customization-bay-content.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/shell/partials/surface-mentor.hbs [source-string-reference]`

## Dependency edges removed

- `tools/functional-coverage/audit-reports.mjs -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./live-tests.mjs`
- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./master-report.mjs`
=======
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp16-allies-forms-and-assignment-modal.test.mjs`

## Files modified

- `scripts/holonet/subsystems/holonet-messenger-service.js`

## Dependency edges added

- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> scripts/apps/allies/ally-assignment-modal.js [import:dynamic]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> scripts/apps/allies/ally-assignment-modal.js [test-import]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-base-card.hbs [source-string-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-base-card.hbs [template-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-faction-card.hbs [source-string-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-faction-card.hbs [template-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-organization-card.hbs [source-string-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-organization-card.hbs [template-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
>>>>>>> Stashed changes

