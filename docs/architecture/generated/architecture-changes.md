# Architecture changes since the previous published snapshot

Previous source tree `806c9fc60a208d63…` → `44880eef085fd3e7…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/battle-meditation-attack-intent.test.mjs`
- `tests/custom-skill-companion-context.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/talent/consular-talent-actions.js`
- `scripts/rolls/custom-skill-roller.js`
- `scripts/sheets/v2/character-sheet/custom-skills-ui.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

