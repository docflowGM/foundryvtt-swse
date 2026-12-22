# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `1874b9eb6f05ac3a…`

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

- `tests/sentinel-compendium-tracing-opt-in.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/compendium-interaction-forensics-2026-08.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/core/settings.js`
- `scripts/governance/sentinel/sentinel-compendium-forensics.js`
- `scripts/governance/sentinel/sentinel-core.js`
- `tests/sentinel-compendium-forensics-invariants.test.mjs`

## Dependency edges added

- `scripts/governance/sentinel/sentinel-compendium-forensics.js -> scripts/utils/settings-helper.js [import:static]`
- `tests/sentinel-compendium-tracing-opt-in.test.mjs -> tests/helpers/foundry-shim/fakes/mini-dom.fake.mjs [import:dynamic]`
- `tests/sentinel-compendium-tracing-opt-in.test.mjs -> tests/helpers/foundry-shim/fakes/mini-dom.fake.mjs [test-import]`
- `tests/sentinel-compendium-tracing-opt-in.test.mjs -> tests/helpers/session-harness.mjs [import:dynamic]`
- `tests/sentinel-compendium-tracing-opt-in.test.mjs -> tests/helpers/session-harness.mjs [test-import]`

