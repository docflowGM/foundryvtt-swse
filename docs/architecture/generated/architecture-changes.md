# Architecture changes since the previous published snapshot

Previous source tree `39846647a59e631e…` → `7d3f8ccaa9441280…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 24 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 9 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/sheets/v2/character-sheet/character-reset-service.js`
- `tests/fc143-character-reset-repair.test.mjs`
- `tests/helpers/reset-sim-world.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/core/settings.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `system.json`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `tests/shell-wp13-reset-containment.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `scripts/sheets/v2/actor-sheet-base.js -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-sheet/character-reset-service.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:reconcile-character-reset]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:request-character-reset]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [test-import]`
- `tests/fc143-character-reset-repair.test.mjs -> tests/helpers/reset-sim-world.mjs [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> tests/helpers/reset-sim-world.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/character-reset-service.js`

