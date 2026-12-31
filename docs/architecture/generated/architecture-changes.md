# Architecture changes since the previous published snapshot

Previous source tree `d54aef8255ec4116…` → `b808b3b031636c08…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 4 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/custom-skill-companion-context.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/rolls/custom-skill-roller.js`
- `scripts/sheets/v2/character-sheet/custom-skills-ui.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

