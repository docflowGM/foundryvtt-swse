# Architecture changes since the previous published snapshot

Previous source tree `1169de08ba62db78…` → `5a4ae9829dacadb1…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 1 |
| Doctor findings new / resolved | 3 / 0 |

## Files modified

- `scripts/engine/force/force-executor.js`
- `scripts/engine/force/phase6-force-direct-damage.js`
- `scripts/engine/progression/utils/chargen-completion.js`
- `scripts/sheets/v2/character-sheet/force-roll-dialog.js`
- `system.json`
- `templates/chat/holo-roll.hbs`
- `tests/chargen-completion-guard.test.mjs`
- `tests/force-targeting-regression.test.mjs`

## Dependency edges added

- `scripts/engine/force/force-executor.js -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/chat/swse-chat.js [import:static]`

## Dependency edges removed

- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/combat/damage-system.js [import:static]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/engine/force/force-executor.js /systems/foundryvtt-swse/scripts/engine/force/force-damage-offer.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/force/phase6-force-direct-damage.js /systems/foundryvtt-swse/scripts/engine/force/force-damage-offer.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-sheet/force-roll-dialog.js /systems/foundryvtt-swse/scripts/engine/force/force-damage-offer.js`

