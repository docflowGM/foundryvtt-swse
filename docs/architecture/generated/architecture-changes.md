# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `7ab460d94f5d55c8…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `tests/combat-feature-rage-badge.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/feat-mechanical-matrix.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/character-sheet/combat-feature-sheet-adapter.js`
- `templates/actors/character/v2-concept/partials/panels/combat-features-panel.hbs`

## Dependency edges added

- `scripts/sheets/v2/character-sheet/combat-feature-sheet-adapter.js -> scripts/engine/species/rage-engine.js [import:static]`
- `tests/combat-feature-rage-badge.test.mjs -> templates/actors/character/v2-concept/partials/panels/combat-features-panel.hbs [source-string-reference]`
- `tests/combat-feature-rage-badge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/combat-feature-rage-badge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/combat-feature-rage-badge.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/combat-feature-rage-badge.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/combat-feature-sheet-adapter.js`

