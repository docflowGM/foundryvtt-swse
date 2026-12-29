# Architecture changes since the previous published snapshot

Previous source tree `70758704deed34c4…` → `3b7a7a992bd052a0…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 20 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/sheets/v2/character-sheet/combat-action-dispatch.js`
- `tests/combat-action-explicit-dispatch.test.mjs`

## Files modified

- `scripts/apps/combat-action-browser.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `tests/combat-action-eligibility-coverage.test.mjs`

## Dependency edges added

- `scripts/sheets/v2/character-like-sheet.js -> scripts/sheets/v2/character-sheet/combat-action-dispatch.js [import:static]`
- `tests/combat-action-explicit-dispatch.test.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/apps/combat-action-browser.js [import:dynamic]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/apps/combat-action-browser.js [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/combat/active-effects-manager.js [import:dynamic]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/combat/active-effects-manager.js [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/combat/utils/combat-actions-mapper.js [import:dynamic]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/combat/utils/combat-actions-mapper.js [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/sheets/v2/character-like-sheet.js [import:dynamic]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/sheets/v2/character-like-sheet.js [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/sheets/v2/character-sheet/combat-action-dispatch.js [import:dynamic]`
- `tests/combat-action-explicit-dispatch.test.mjs -> scripts/sheets/v2/character-sheet/combat-action-dispatch.js [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/combat-action-explicit-dispatch.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/combat-action-explicit-dispatch.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/combat-action-explicit-dispatch.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/apps/combat-action-browser.js -> scripts/combat/systems/enhanced-combat-system.js [import:static]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/combat-action-dispatch.js`

