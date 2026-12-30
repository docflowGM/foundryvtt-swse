# Architecture changes since the previous published snapshot

Previous source tree `2e1c094a24a124c9…` → `f022937a0d0279d0…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/engine/progression/reset/character-reset-service.js`
- `tests/fc143-character-reset-repair.test.mjs`
- `tests/helpers/reset-sim-world.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/core/settings.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `tests/shell-wp13-reset-containment.test.mjs`

## Directories added

- `scripts/engine/progression/reset/`

## Dependency edges added

- `scripts/engine/progression/reset/character-reset-service.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `scripts/sheets/v2/actor-sheet-base.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:static]`
- `scripts/sheets/v2/actor-sheet-base.js -> scripts/engine/progression/reset/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/progression/reset/character-reset-service.js [import:static]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:reconcile-character-reset]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:request-character-reset]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/engine/progression/reset/character-reset-service.js [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/engine/progression/reset/character-reset-service.js [test-import]`
- `tests/fc143-character-reset-repair.test.mjs -> tests/helpers/reset-sim-world.mjs [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> tests/helpers/reset-sim-world.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/reset/character-reset-service.js`

