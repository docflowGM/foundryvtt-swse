# Architecture changes since the previous published snapshot

Previous source tree `5a4ae9829dacadb1…` → `8986848ad38bea36…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 3 |

## Files added

- `scripts/engine/force/force-damage-offer.js`
- `tests/force-damage-roll-card.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`

## Dependency edges added

- `scripts/engine/force/force-executor.js -> scripts/engine/force/force-damage-offer.js [import:static]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/engine/force/force-damage-offer.js [import:static]`
- `scripts/sheets/v2/character-sheet/force-roll-dialog.js -> scripts/engine/force/force-damage-offer.js [import:static]`
- `tests/force-damage-roll-card.test.mjs -> scripts/engine/force/force-damage-offer.js [import:static]`
- `tests/force-damage-roll-card.test.mjs -> scripts/engine/force/force-damage-offer.js [test-import]`
- `tests/force-damage-roll-card.test.mjs -> templates/chat/holo-roll.hbs [source-string-reference]`
- `tests/force-damage-roll-card.test.mjs -> templates/chat/holo-roll.hbs [template-reference]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/engine/force/force-executor.js /systems/foundryvtt-swse/scripts/engine/force/force-damage-offer.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/force/phase6-force-direct-damage.js /systems/foundryvtt-swse/scripts/engine/force/force-damage-offer.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-sheet/force-roll-dialog.js /systems/foundryvtt-swse/scripts/engine/force/force-damage-offer.js`

