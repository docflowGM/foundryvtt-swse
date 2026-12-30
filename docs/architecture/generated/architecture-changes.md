# Architecture changes since the previous published snapshot

Previous source tree `573a7f3297cdc1bd…` → `12fffd54d8dd6255…`

| Change | Count |
|---|---:|
| Files added | 22 |
| Files removed | 0 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 2 / 0 |
| Dependency edges added / removed | 102 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/architectural-status-report-2026-12-29.md`
- `docs/audits/post-1294/owner-decisions-d8-d14-2026-12-29.md`
- `docs/audits/post-1294/reconciliation-ledger.json`
- `docs/audits/post-1294/reconciliation-ledger.md`
- `docs/audits/post-1294/wave20/amendment-FC-083-personal-shield-DRAFT.md`
- `docs/audits/post-1294/wave20/amendment-FC-085-second-wind-DRAFT.md`
- `docs/audits/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md`
- `docs/audits/post-1294/wave20/fc083-personal-shield-source-review.md`
- `docs/audits/post-1294/wave20/fc083-shield-rules-decision-package.md`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md`
- `docs/audits/wp23-foundry-checklist.md`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs`
- `tests/pending-defects/wave20/combat-tab/d9-ship-fire-declared-target.mjs`
- `tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs`
- `tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs`
- `tests/pending-defects/wave20/combat-tab/fc033-combat-tab-remainder.mjs`
- `tests/pending-defects/wave20/fc083/01-activation-and-state.mjs`
- `tests/pending-defects/wave20/fc083/02-mitigation.mjs`
- `tests/pending-defects/wave20/fc083/03-proficiency-droid-vehicle-combos.mjs`
- `tests/pending-defects/wave20/fc083/_harness.mjs`
- `tests/wp23-job-settlement-view.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs`

## Directories added

- `tests/pending-defects/wave20/combat-tab/`
- `tests/pending-defects/wave20/fc083/`

## Dependency edges added

- `docs/audits/post-1294/reconciliation-ledger.json -> docs/audits/post-1294/droid-size-followup-fc028-fc144.md [source-string-reference]`
- `docs/audits/post-1294/reconciliation-ledger.md -> docs/audits/post-1294/droid-size-followup-fc028-fc144.md [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md -> packs/combat-actions.db [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md -> packs/ship-combat-actions.db [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md -> scripts/build/populate-combat-actions.py [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> lang/en.json [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> styles/apps/store-card-grid.css [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> styles/apps/store-cards.css [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> styles/apps/store.css [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> styles/system/app-responsive-store.css [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> templates/apps/store/store-splash.hbs [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> templates/apps/store/store.hbs [source-string-reference]`
- `docs/audits/post-1294/wave20/store-shipyard-retirement-inventory.md -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `docs/audits/wp23-foundry-checklist.md -> docs/audits/wp23-slice1-live-test.md [source-string-reference]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/combat/utils/combat-actions-mapper.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/combat/utils/combat-actions-mapper.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/sheets/v2/character-like-sheet.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> scripts/sheets/v2/character-like-sheet.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/damage-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/damage-engine.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/reactions/reaction-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/reactions/reaction-engine.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/threshold-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/threshold-engine.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs [import:static]`
- `tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs -> tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs [test-import]`
- `tests/pending-defects/wave20/combat-tab/d9-ship-fire-declared-target.mjs -> tests/helpers/vehicle-weapon-world.mjs [import:static]`
- `tests/pending-defects/wave20/combat-tab/d9-ship-fire-declared-target.mjs -> tests/helpers/vehicle-weapon-world.mjs [test-import]`
- `tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs -> packs/ship-combat-actions.db [source-string-reference]`
- `tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs -> scripts/apps/combat-action-browser.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs -> scripts/apps/combat-action-browser.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs -> tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs [import:static]`
- `tests/pending-defects/wave20/combat-tab/fc005-hud-ship-actions.mjs -> tests/pending-defects/wave20/combat-tab/_sheet-harness.mjs [test-import]`
- `tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-commander.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-commander.js [test-import]`
- `tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-engineer.js [import:dynamic]`
- `tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-engineer.js [test-import]`
- … 42 more

