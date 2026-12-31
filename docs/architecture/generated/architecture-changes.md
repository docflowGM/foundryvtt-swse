# Architecture changes since the previous published snapshot

Previous source tree `8986848ad38bea36…` → `fd9d874a2f8a4198…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/battle-meditation-attack-intent.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/talent/consular-talent-actions.js`

## Dependency edges added

- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

