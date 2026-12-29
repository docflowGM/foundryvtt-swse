# Architecture changes since the previous published snapshot

Previous source tree `fefa460e88955d20…` → `de996d2aa2d5c61b…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 19 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 25 / 0 |
| Doctor findings new / resolved | 2 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-29.md`
- `node_modules`
- `scripts/ui/combat/combat-outcome-presenter.js`
- `tests/combat-workflow-outcome-status.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/combat-action-browser.js`
- `scripts/engine/combat/workflow/combat-workflow-registry.js`
- `scripts/engine/combat/workflow/combat-workflow-result.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `tests/equipment-e4c1-wp5-c3-trust-boundaries.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`
- `tests/weapon-phase-5d-i-d-f-ammo-power-reload.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-29.md [source-string-reference]`
- `scripts/apps/combat-action-browser.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/apps/combat-action-browser.js -> scripts/ui/combat/combat-outcome-presenter.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/ui/combat/combat-outcome-presenter.js [import:static]`
- `scripts/ui/combat/combat-outcome-presenter.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `tests/combat-workflow-outcome-status.test.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/apps/combat-action-browser.js [import:dynamic]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/apps/combat-action-browser.js [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/combat/utils/combat-actions-mapper.js [import:dynamic]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/combat/utils/combat-actions-mapper.js [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/engine/combat/workflow/combat-workflow-registry.js [import:dynamic]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/engine/combat/workflow/combat-workflow-registry.js [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/engine/combat/workflow/combat-workflow-result.js [import:dynamic]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/engine/combat/workflow/combat-workflow-result.js [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/sheets/v2/character-like-sheet.js [import:dynamic]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/sheets/v2/character-like-sheet.js [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/ui/combat/combat-outcome-presenter.js [import:dynamic]`
- `tests/combat-workflow-outcome-status.test.mjs -> scripts/ui/combat/combat-outcome-presenter.js [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/combat-workflow-outcome-status.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/combat-workflow-outcome-status.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/combat-workflow-outcome-status.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/combat/workflow/combat-workflow-result.js`
- `UNUSED_EXPORT_CANDIDATE scripts/ui/combat/combat-outcome-presenter.js`

