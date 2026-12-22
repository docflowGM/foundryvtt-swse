# Architecture changes since the previous published snapshot

Previous source tree `46481b12887d2558…` → `aa18568a9093fa86…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/background-replacement-reconciliation.md`
- `scripts/engine/progression/backgrounds/background-reconciliation.js`
- `tests/background-replacement-reconciliation.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/engine/progression/content/progression-content-authority.js`
- `scripts/engine/progression/helpers/apply-canonical-backgrounds-to-actor.js`
- `tests/helpers/background-step-harness.mjs`

## Dependency edges added

- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js -> scripts/engine/progression/backgrounds/background-reconciliation.js [import:static]`
- `scripts/engine/progression/content/progression-content-authority.js -> scripts/engine/progression/backgrounds/background-grant-ledger-builder.js [import:static]`
- `scripts/engine/progression/content/progression-content-authority.js -> scripts/engine/progression/backgrounds/background-pending-context-builder.js [import:static]`
- `scripts/engine/progression/helpers/apply-canonical-backgrounds-to-actor.js -> scripts/engine/progression/backgrounds/background-reconciliation.js [import:static]`
- `tests/background-replacement-reconciliation.test.mjs -> packs/backgrounds.db [source-string-reference]`
- `tests/background-replacement-reconciliation.test.mjs -> tests/helpers/background-step-harness.mjs [import:static]`
- `tests/background-replacement-reconciliation.test.mjs -> tests/helpers/background-step-harness.mjs [test-import]`

