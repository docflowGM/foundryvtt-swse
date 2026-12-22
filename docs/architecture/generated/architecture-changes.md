# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `9923a92967c6ae57…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 2 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/sheets/v2/character-sheet/grapple-workflow.js`
- `tests/grapple-target-optional.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/character-like-sheet.js`

## Dependency edges added

- `scripts/sheets/v2/character-like-sheet.js -> scripts/sheets/v2/character-sheet/grapple-workflow.js [import:static]`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:static]`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js -> scripts/chat/swse-chat.js [import:static]`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js -> scripts/combat/rolls/enhanced-rolls.js [import:static]`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js -> scripts/combat/systems/grappling-system.js [import:static]`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js -> scripts/engine/combat/grapple-legality-engine.js [import:static]`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js -> scripts/items/weapon-runtime/ability-selector.js [import:static]`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js -> scripts/items/weapon-runtime/control-rules.js [import:static]`
- `tests/grapple-target-optional.test.mjs -> data/combat-actions.json [source-string-reference]`
- `tests/grapple-target-optional.test.mjs -> tests/helpers/grapple-maneuver-harness.mjs [import:static]`
- `tests/grapple-target-optional.test.mjs -> tests/helpers/grapple-maneuver-harness.mjs [test-import]`

## Dependency edges removed

- `scripts/sheets/v2/character-like-sheet.js -> scripts/combat/systems/grappling-system.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/combat/grapple-legality-engine.js [import:static]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/grapple-workflow.js`

