# Architecture changes since the previous published snapshot

Previous source tree `c867fbfcaca26e0f…` → `e7f7e88eb551434d…`

| Change | Count |
|---|---:|
| Files added | 27 |
| Files removed | 3 |
| Files modified | 95 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 204 / 54 |
| Doctor findings new / resolved | 4 / 5 |

## Files added

- `docs/audits/post-1294/wave20/amendment-42-condition-track-houserule-readers-DRAFT.md`
- `docs/audits/proposed-p5c-ratchet-amendment-36.md`
- `docs/audits/shipyard-retirement-d3-d4-status.md`
- `docs/audits/wp23-foundry-checklist.md`
- `scripts/engine/store/settlement/job-entitlements.js`
- `scripts/ui/shell/canonical-shipyard-route.js`
- `scripts/utils/reflex-defense-incomplete.js`
- `tests/amend-28-39-shield-integration.test.mjs`
- `tests/amend-39-guided-projectile-null-hit.test.mjs`
- `tests/amend-39-hit-consumers-null.test.mjs`
- `tests/amend-39-ion-bomb-null-hit.test.mjs`
- `tests/amend-39-shield-class-attack-stop.test.mjs`
- `tests/amend-39-vehicle-weapon-extras-null-hit.test.mjs`
- `tests/droid-size-amend-d-derived-sizes.test.mjs`
- `tests/droid-size-amend-d-incomplete-not-authoritative.test.mjs`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs`
- `tests/houserule-auto-remove-on-rest.test.mjs`
- `tests/shipyard-legacy-retirement-d3.test.mjs`
- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs`
- `tests/wp23-job-entitlements.test.mjs`
- `tests/wp23-job-gm-actions.test.mjs`
- `tests/wp23-job-payout-chain.test.mjs`
- `tests/wp23-job-settlement-view.test.mjs`
- `tests/wp23-party-fund-port.test.mjs`
- `tests/wp23-settlement-routing.test.mjs`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs`

## Files removed

- `scripts/apps/store/store-card-interactions.js`
- `templates/apps/store/store-card-grid.hbs`
- `templates/apps/store/store.hbs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/contextual-entry-point-registry.json`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/functional-coverage/player-journey-registry.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `docs/audits/wp23-slice1-live-test.md`
- `scripts/actors/derived/defense-calculator.js`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/applications/vehicle/vehicle-customization-router.js`
- `scripts/apps/customization/customization-bay-app.js`
- `scripts/apps/store/store-main.js`
- `scripts/combat/rolls/attacks.js`
- `scripts/combat/rolls/enhanced-rolls.js`
- `scripts/combat/systems/grappling-system.js`
- `scripts/combat/utils/combat-utils.js`
- `scripts/core/settings.js`
- `scripts/domain/droids/droid-size-presentation.js`
- `scripts/domain/droids/droid-size-rules.js`
- `scripts/drag-drop/drop-handler.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/grapple-legality-engine.js`
- `scripts/engine/combat/threshold-engine.js`
- `scripts/engine/combat/weapon-control-effects.js`
- `scripts/engine/customization/droid-customization-engine.js`
- `scripts/engine/progression/xp-engine.js`
- `scripts/engine/store/credit-settlements.js`
- `scripts/engine/store/gm-credit-edit.js`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/engine/store/settlement/slot-chain.js`
- `scripts/engine/store/transaction-engine.js`
- `scripts/engine/upgrades/UpgradeService.js`
- `scripts/engine/vehicles/vehicle-factory.js`
- `scripts/engine/vehicles/vehicle-installation-service.js`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js`
- `scripts/engine/vehicles/vehicle-logistics-service.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`
- `scripts/houserules/houserule-settings.js`
- `scripts/houserules/houserule-status-effects.js`
- `scripts/houserules/houserules-manifest.js`
- … 35 more

## Dependency edges added

- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/store/store-splash.hbs [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-36.md [source-string-reference]`
- `docs/audits/wp23-foundry-checklist.md -> docs/audits/wp23-slice1-live-test.md [source-string-reference]`
- `scripts/applications/vehicle/vehicle-customization-router.js -> scripts/ui/shell/canonical-shipyard-route.js [import:static]`
- `scripts/combat/rolls/attacks.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/combat/rolls/enhanced-rolls.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/combat/utils/combat-utils.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/utils/reflex-defense-incomplete.js [import:static]`
- `scripts/engine/combat/weapon-control-effects.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/engine/progression/xp-engine.js -> scripts/engine/store/settlement/foundry-adapters.js [import:dynamic]`
- `scripts/engine/progression/xp-engine.js -> scripts/engine/store/settlement/settlement-service.js [import:dynamic]`
- `scripts/engine/store/credit-settlements.js -> scripts/engine/store/settlement/settlement-service.js [import:static]`
- `scripts/engine/store/gm-credit-edit.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `scripts/engine/store/settlement/job-entitlements.js -> docs/audits/proposed-amendment-wp23-transaction-integrity.md [source-string-reference]`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/store/settlement/job-entitlements.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/houserules/houserule-status-effects.js [import:static]`
- `scripts/houserules/houserule-status-effects.js -> scripts/utils/responsible-gm.js [import:static]`
- `scripts/rolls/roll-config.js -> scripts/utils/reflex-defense-incomplete.js [import:static]`
- `scripts/sheets/v2/vehicle-actor-sheet.js -> scripts/ui/shell/canonical-shipyard-route.js [import:static]`
- `scripts/ui/shell/ShellHost.js -> scripts/ui/shell/canonical-shipyard-route.js [import:static]`
- `scripts/ui/shell/gm/GMJobBoardSurfaceService.js -> scripts/actors/derived/level-split.js [import:static]`
- `scripts/ui/shell/gm/GMJobBoardSurfaceService.js -> scripts/engine/shared/xp-system.js [import:static]`
- `scripts/ui/shell/gm/GMJobBoardSurfaceService.js -> scripts/engine/store/settlement/job-entitlements.js [import:static]`
- `scripts/ui/shell/gm/GMJobBoardSurfaceService.js -> scripts/holonet/subsystems/holonet-messenger-service.js [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-source-digest.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-source-digest.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-groups.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-groups.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-items.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-items.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-roll-math.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-roll-math.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-stat-rules.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-stat-rules.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ammunition-service.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ammunition-service.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-projectile-service.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-projectile-service.js [test-import]`
- … 144 more

## Dependency edges removed

- `assets/ui/UI-PHASE1-NOTES.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `assets/ui/UI-PHASE1-NOTES.md -> templates/apps/store/store.hbs [source-string-reference]`
- `data/audits/weapon-phase-5a-runtime-consumer-matrix.json -> templates/apps/store/store.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/apps/store/store.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `scripts/applications/vehicle/vehicle-customization-router.js -> scripts/ui/shell/ShellRouter.js [import:static]`
- `scripts/apps/store/STORE_VISUAL_CONTRACT.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `scripts/apps/store/store-main.js -> scripts/apps/base/base-swse-appv2.js [import:static]`
- `scripts/apps/store/store-main.js -> scripts/apps/store/store-card-interactions.js [import:static]`
- `scripts/apps/store/store-main.js -> scripts/apps/store/store-vehicle-ammunition.js [import:static]`
- `scripts/apps/store/store-main.js -> scripts/engine/store/store-catalog.js [import:dynamic]`
- `scripts/apps/store/store-main.js -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `scripts/apps/store/store-main.js -> templates/apps/store/store-card-grid.hbs [template-reference]`
- `scripts/engine/upgrades/UpgradeService.js -> scripts/engine/customization/vehicle-customization-engine.js [import:static]`
- `scripts/houserules/houserule-status-effects.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `scripts/validate-store.mjs -> templates/apps/store/store.hbs [source-string-reference]`
- `scripts/validate-store.mjs -> templates/apps/store/store.hbs [template-reference]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:category-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:clear-filters]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:detail-add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:detail-save-for-later]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:expand-product]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:family-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:remove-cart-row]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:show-browse]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:show-history]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:show-vehicle-ammunition]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:standalone-store-retry]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:subcategory-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:view-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-vehicle-ammunition.js [ui-action-candidate:action:vehicle-ammo-cancel]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-vehicle-ammunition.js [ui-action-candidate:action:vehicle-ammo-confirm]`
- `templates/apps/store/store-card-grid.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:category-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:category-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:clear-filters]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:detail-add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:expand-product]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:family-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:subcategory-nav]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:add-to-cart]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:category-nav]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:clear-filters]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:detail-add-to-cart]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:expand-product]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:family-nav]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:subcategory-nav]`
- `tests/legacy-store-window-retired.test.mjs -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `tests/legacy-store-window-retired.test.mjs -> templates/apps/store/store-card-grid.hbs [template-reference]`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs -> templates/apps/store/store-card-grid.hbs [template-reference]`
- `tests/vehicle-universal-phase4e-v2-rendering.test.mjs -> templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs [source-string-reference]`

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-28-39-shield-integration.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-hit-consumers-null.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-shield-class-attack-stop.test.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/ui/shell/canonical-shipyard-route.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige-q2.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-q6-evidence-identity.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-q6-method-inference.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-reflection.test.mjs`

