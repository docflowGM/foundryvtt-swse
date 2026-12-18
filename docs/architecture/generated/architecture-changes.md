# Architecture changes since the previous published snapshot

Previous source tree `0daeb6680b7b3fa6…` → `7b30905f03b02f7d…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 17 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 19 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `docs/audits/SWSE_Galactic_Profiles_v3_Softlock_Repair.md`
- `docs/audits/galactic-profiles-v3-audit-scripts/pre-repair-status.json`
- `scripts/engine/progression/profile/galactic-profile-diagnostics.js`
- `tests/galactic-profile-softlock-repair.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/SWSE_Galactic_Profiles_v3_Certification_Matrix.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/steps/galactic-profile-step.js`
- `scripts/engine/progression/profile/galactic-profile-apply.js`
- `scripts/engine/progression/profile/galactic-profile-compiler.js`
- `scripts/engine/progression/profile/galactic-profile-service.js`
- `styles/progression-framework/steps/intro.css`
- `templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs`
- `templates/apps/progression-framework/steps/galactic-profile-review-work-surface.hbs`
- `tests/galactic-profile-compiler.test.mjs`
- `tests/galactic-profile-end-to-end.test.mjs`
- `tests/galactic-profile-service-integration.test.mjs`
- `tests/galactic-profile-session-apply.test.mjs`
- `tests/galactic-profile-step.test.mjs`
- `tools/report-galactic-profile-status.mjs`

## Dependency edges added

- `scripts/apps/progression-framework/steps/galactic-profile-step.js -> scripts/engine/progression/profile/galactic-profile-diagnostics.js [import:static]`
- `scripts/engine/progression/profile/galactic-profile-diagnostics.js -> scripts/utils/logger.js [import:static]`
- `scripts/engine/progression/profile/galactic-profile-service.js -> scripts/engine/progression/profile/galactic-profile-diagnostics.js [import:static]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/apps/progression-framework/steps/galactic-profile-step.js [import:dynamic]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/apps/progression-framework/steps/galactic-profile-step.js [test-import]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-compiler.js [import:dynamic]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-compiler.js [test-import]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-diagnostics.js [import:dynamic]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-diagnostics.js [test-import]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-registry.js [import:dynamic]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-registry.js [test-import]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-service.js [import:dynamic]`
- `tests/galactic-profile-softlock-repair.test.mjs -> scripts/engine/progression/profile/galactic-profile-service.js [test-import]`
- `tests/galactic-profile-softlock-repair.test.mjs -> templates/apps/progression-framework/steps/galactic-profile-review-work-surface.hbs [source-string-reference]`
- `tests/galactic-profile-softlock-repair.test.mjs -> tests/helpers/galactic-profile-fixtures.mjs [import:static]`
- `tests/galactic-profile-softlock-repair.test.mjs -> tests/helpers/galactic-profile-fixtures.mjs [test-import]`
- `tests/galactic-profile-softlock-repair.test.mjs -> tests/helpers/session-harness.mjs [import:static]`
- `tests/galactic-profile-softlock-repair.test.mjs -> tests/helpers/session-harness.mjs [test-import]`
- `tools/report-galactic-profile-status.mjs -> docs/audits/galactic-profiles-v3-audit-scripts/pre-repair-status.json [source-string-reference]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/profile/galactic-profile-diagnostics.js`

