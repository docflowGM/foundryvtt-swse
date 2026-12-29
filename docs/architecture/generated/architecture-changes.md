# Architecture changes since the previous published snapshot

Previous source tree `c6d4ac4296c6705d…` → `a1177d2423dc6784…`

| Change | Count |
|---|---:|
| Files added | 7 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 43 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/wave20/amendment-FC-032-coup-de-grace-DRAFT.md`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs`
- `tests/pending-defects/wave20/coup-de-grace/cdg-attack-outcome.mjs`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-destruction.mjs`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-persistence.mjs`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs`
- `tests/pending-defects/wave20/coup-de-grace/cdg-sheet-route.mjs`

## Files modified

- `docs/audits/swse-rules-decisions-pending.md`

## Directories added

- `tests/pending-defects/wave20/coup-de-grace/`

## Dependency edges added

- `docs/audits/post-1294/wave20/amendment-FC-032-coup-de-grace-DRAFT.md -> packs/combat-actions.db [source-string-reference]`
- `docs/audits/swse-rules-decisions-pending.md -> docs/audits/post-1294/wave20/amendment-FC-032-coup-de-grace-DRAFT.md [source-string-reference]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/combat/utils/combat-actions-mapper.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/combat/utils/combat-actions-mapper.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/sheets/v2/character-like-sheet.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> scripts/sheets/v2/character-like-sheet.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/wave20/coup-de-grace/_harness.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-attack-outcome.mjs -> scripts/engine/combat/attack-outcome-resolver.js [import:static]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-attack-outcome.mjs -> scripts/engine/combat/attack-outcome-resolver.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-destruction.mjs -> scripts/engine/combat/damage-resolution-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-destruction.mjs -> scripts/engine/combat/damage-resolution-engine.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-destruction.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [import:static]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-destruction.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-persistence.mjs -> scripts/governance/actor-engine/damage-condition-orchestration.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-persistence.mjs -> scripts/governance/actor-engine/damage-condition-orchestration.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-persistence.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [import:static]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-death-persistence.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/damage-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/damage-engine.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/reactions/reaction-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/reactions/reaction-engine.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/threshold-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/threshold-engine.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [import:static]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [test-import]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-sheet-route.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [import:static]`
- `tests/pending-defects/wave20/coup-de-grace/cdg-sheet-route.mjs -> tests/pending-defects/wave20/coup-de-grace/_harness.mjs [test-import]`

