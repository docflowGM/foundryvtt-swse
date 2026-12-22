# Architecture changes since the previous published snapshot

Previous source tree `511adfbef306b6a2…` → `b2a5606212ed72ca…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 12 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/background-knowledge-specialty.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/background-step.js`
- `scripts/apps/progression-framework/steps/skills-step.js`
- `scripts/engine/progression/backgrounds/background-class-skills.js`
- `scripts/engine/progression/helpers/apply-canonical-backgrounds-to-actor.js`
- `scripts/engine/progression/skills/skill-state.js`
- `scripts/engine/progression/utils/chargen-legality-gate.js`

## Dependency edges added

- `scripts/apps/progression-framework/steps/background-step.js -> scripts/engine/progression/backgrounds/background-class-skills.js [import:static]`
- `scripts/apps/progression-framework/steps/background-step.js -> scripts/utils/skill-normalization.js [import:static]`
- `scripts/engine/progression/utils/chargen-legality-gate.js -> scripts/engine/progression/backgrounds/background-class-skills.js [import:static]`
- `tests/background-knowledge-specialty.test.mjs -> data/backgrounds.json [source-string-reference]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/recon-fixture.mjs [test-import]`

