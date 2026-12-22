# Architecture changes since the previous published snapshot

Previous source tree `b2a5606212ed72ca…` → `46481b12887d2558…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 9 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 7 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/academic-untrained-knowledge-bonus.test.mjs`
- `tests/helpers/background-step-harness.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/steps/background-step.js`
- `scripts/engine/progression/backgrounds/background-class-skills.js`
- `scripts/engine/progression/helpers/apply-canonical-backgrounds-to-actor.js`
- `tests/background-and-knowledge-class-skills.test.mjs`
- `tests/background-knowledge-specialty.test.mjs`

## Dependency edges added

- `tests/academic-untrained-knowledge-bonus.test.mjs -> tests/helpers/background-step-harness.mjs [import:static]`
- `tests/academic-untrained-knowledge-bonus.test.mjs -> tests/helpers/background-step-harness.mjs [test-import]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/background-step-harness.mjs [import:static]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/background-step-harness.mjs [test-import]`
- `tests/helpers/background-step-harness.mjs -> data/backgrounds.json [source-string-reference]`
- `tests/helpers/background-step-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/helpers/background-step-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/helpers/background-step-harness.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/helpers/background-step-harness.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/helpers/background-step-harness.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/helpers/background-step-harness.mjs -> tests/helpers/recon-fixture.mjs [test-import]`

## Dependency edges removed

- `tests/background-knowledge-specialty.test.mjs -> data/backgrounds.json [source-string-reference]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/background-knowledge-specialty.test.mjs -> tests/helpers/recon-fixture.mjs [test-import]`

