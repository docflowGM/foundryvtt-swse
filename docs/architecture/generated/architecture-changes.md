# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `96abf3736012aaf6…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 22 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `scripts/apps/progression-framework/shell/mutation/acquisition-levels.js`
- `scripts/engine/progression/backgrounds/background-class-skills.js`
- `tests/background-and-knowledge-class-skills.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/skills-step.js`
- `scripts/engine/progression/helpers/apply-canonical-backgrounds-to-actor.js`
- `scripts/engine/progression/skills/skill-state.js`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js`
- `scripts/engine/skills/skill-resolution-layer.js`
- `scripts/utils/skill-normalization.js`

## Dependency edges added

- `docs/audits/swse-rules-decisions-pending.md -> data/backgrounds.json [source-string-reference]`
- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js -> scripts/engine/chargen/ChargenRules.js [import:static]`
- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js -> scripts/engine/progression/backgrounds/background-class-skills.js [import:static]`
- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js -> scripts/engine/progression/utils/levelup-entitlement-manifest.js [import:static]`
- `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js -> scripts/utils/skill-normalization.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/apps/progression-framework/shell/mutation/acquisition-levels.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/backgrounds/background-class-skills.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/utils/skill-normalization.js [import:static]`
- `scripts/apps/progression-framework/steps/skills-step.js -> scripts/engine/progression/skills/skill-state.js [import:static]`
- `scripts/apps/progression-framework/steps/skills-step.js -> scripts/utils/skill-normalization.js [import:static]`
- `scripts/engine/progression/backgrounds/background-class-skills.js -> scripts/utils/skill-normalization.js [import:static]`
- `scripts/engine/progression/helpers/apply-canonical-backgrounds-to-actor.js -> scripts/engine/progression/backgrounds/background-class-skills.js [import:static]`
- `scripts/engine/progression/helpers/apply-canonical-backgrounds-to-actor.js -> scripts/utils/skill-normalization.js [import:static]`
- `scripts/engine/progression/skills/skill-state.js -> scripts/engine/progression/backgrounds/background-class-skills.js [import:static]`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js -> scripts/utils/skill-normalization.js [import:static]`
- `tests/background-and-knowledge-class-skills.test.mjs -> data/backgrounds.json [source-string-reference]`
- `tests/background-and-knowledge-class-skills.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/background-and-knowledge-class-skills.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/background-and-knowledge-class-skills.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/background-and-knowledge-class-skills.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/background-and-knowledge-class-skills.test.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/background-and-knowledge-class-skills.test.mjs -> tests/helpers/recon-fixture.mjs [test-import]`

