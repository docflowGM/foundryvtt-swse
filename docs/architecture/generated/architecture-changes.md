# Architecture changes since the previous published snapshot

Previous source tree `aa18568a9093fa86…` → `78492d6910a4e49b…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/chargen-skill-training-revalidation.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/background-replacement-reconciliation.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/skills-step.js`
- `scripts/engine/progression/utils/chargen-legality-gate.js`

## Dependency edges added

- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/apps/progression-framework/steps/skills-step.js [import:dynamic]`
- `tests/chargen-skill-training-revalidation.test.mjs -> data/skills.json [source-string-reference]`
- `tests/chargen-skill-training-revalidation.test.mjs -> packs/skills.db [source-string-reference]`
- `tests/chargen-skill-training-revalidation.test.mjs -> tests/helpers/background-step-harness.mjs [import:static]`
- `tests/chargen-skill-training-revalidation.test.mjs -> tests/helpers/background-step-harness.mjs [test-import]`

