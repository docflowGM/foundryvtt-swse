# Architecture changes since the previous published snapshot

Previous source tree `e2a7eff958a58a83…` → `511adfbef306b6a2…`

| Change | Count |
|---|---:|
| Files added | 51 |
| Files removed | 0 |
| Files modified | 320 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 576 / 38 |
| Doctor findings new / resolved | 6 / 0 |

## Files added

- `data/audits/modification-v2-shakedown-status.json`
- `data/migrations/compendium-id-map.json`
- `data/migrations/compendium-id-reference-report.json`
- `docs/audits/compendium-id-migration-2026-12-22.md`
- `docs/audits/compendium-identity-recovery-plan.md`
- `docs/audits/feat-species-prerequisites-2026-12-22.md`
- `docs/testing/modification-v2-shakedown.md`
- `scripts/apps/progression-framework/shell/mutation/acquisition-levels.js`
- `scripts/apps/progression-framework/shell/shell-modal-controller.js`
- `scripts/apps/progression-framework/shell/shell-root.js`
- `scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js`
- `scripts/engine/progression/backgrounds/background-class-skills.js`
- `scripts/sheets/v2/character-sheet/grapple-workflow.js`
- `scripts/sheets/v2/character-sheet/skills-tools-ui.js`
- `scripts/utils/compendium-content-key.js`
- `scripts/utils/drag-data.js`
- `tests/ability-scores-legacy-mirror-readers.test.mjs`
- `tests/archetype-registry-readiness.test.mjs`
- `tests/attack-refused-before-action-spend.test.mjs`
- `tests/attribute-build-differentiation.test.mjs`
- `tests/background-and-knowledge-class-skills.test.mjs`
- `tests/class-starting-feat-invariant.test.mjs`
- `tests/combat-feature-rage-badge.test.mjs`
- `tests/compendium-identity-map.test.mjs`
- `tests/conditional-starting-feat-grants.test.mjs`
- `tests/datapad-step-controls.test.mjs`
- `tests/equipment-gear-hand-workflow.test.mjs`
- `tests/equipment-journal-persistence.test.mjs`
- `tests/feat-species-trait-prerequisites.test.mjs`
- `tests/follower-slot-stale-recovery.test.mjs`
- `tests/grapple-target-optional.test.mjs`
- `tests/helpers/level-chain.mjs`
- `tests/mentor-reveal-survives-remount.test.mjs`
- `tests/modification-v2-shakedown.test.mjs`
- `tests/multiclass-scoped-starting-feats.test.mjs`
- `tests/multiclass-starting-feat-across-levels.test.mjs`
- `tests/pending-skill-training-dependency.test.mjs`
- `tests/progression-presentation-fixes.test.mjs`
- `tests/roll-async-option-removed.test.mjs`
- `tests/sentinel-compendium-tracing-opt-in.test.mjs`
- `tests/skill-training-across-levels.test.mjs`
- `tests/skills-tab-filters-quick-rolls.test.mjs`
- `tests/talent-detail-rail.test.mjs`
- `tests/talent-step-toolbar.test.mjs`
- `tests/unarmed-strike-dialog-provenance.test.mjs`
- `tests/unified-sheet-no-modes.test.mjs`
- `tests/weapon-editor-base-range.test.mjs`
- `tools/compendium-identity-map.mjs`
- `tools/lib/compendium-document-id.mjs`
- `tools/lib/pre-migration-view.mjs`
- `tools/macros/repair-skill-training.js`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-authority-classification.json`
- `data/audits/skill-engine/skill-data-ledger.json`
- `data/audits/talent-phase-12-force-talent-census.json`
- `data/audits/talent-scope/effect-rows-F01-F11.json`
- `data/audits/talent-scope/talent-family-crosswalk.json`
- `data/audits/weapon-v2-3gate-field-consumers.json`
- `data/audits/weapon-v2-3gate-gate-a-crosswalk.json`
- `data/character-templates.json`
- `data/fixes/talent-trees.registry.json`
- `data/galactic-profiles/v3/galactic-profiles.json`
- `data/generated/canonical-prerequisite-index.json`
- `data/generated/talent-trees.registry.json`
- `data/nonheroic-templates.json`
- `data/nonheroic/generated/nonheroic-weapon-damage-candidates.nonheroic.json`
- `data/nonheroic/generated/nonheroic-weapon-damage-candidates.npc.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.bulk-lane-a-pass-1.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.bulk-lane-a-pass-2.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.bulk-lane-a-pass-3.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.bulk-lane-a-pass-4.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.bulk-lane-a-pass-5.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.nh1-droids.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.nh3-galaxy-of-intrigue.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.nh4-unknown-regions.json`
- `data/nonheroic/nonheroic-weapon-damage-profiles.nh5-scavengers-guide-droids.json`
- `data/weapons/canonical-weapon-registry.json`
- `docs/audits/compendium-interaction-forensics-2026-08.md`
- `docs/audits/feat-mechanical-matrix.md`
- `docs/audits/generated/feat-inventory-report.json`
- `docs/audits/generated/feat-inventory-report.md`
- `docs/audits/generated/nonheroic-profile-weapon-uuid-audit.json`
- `docs/audits/generated/nonheroic-profile-weapon-uuid-audit.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-authority-classification.md`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/store-compendium-identity-investigation-2026-12-22.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `docs/testing/swse-playtest-bot.md`
- `packs/armor-heavy.db`
- `packs/armor-light.db`
- `packs/armor-medium.db`
- `packs/armor-shields.db`
- `packs/armor.db`
- `packs/classes.db`
- `packs/equipment-comlinks.db`
- `packs/equipment-medical.db`
- `packs/equipment-other.db`
- `packs/equipment-security.db`
- `packs/equipment-survival.db`
- `packs/equipment-tech.db`
- `packs/equipment-tools.db`
- `packs/equipment.db`
- `packs/extraskilluses.db`
- `packs/forcepowers.db`
- `packs/heroic.db`
- `packs/lightsaber-accessories.db`
- `packs/lightsaber-crystals.db`
- … 260 more

## Directories added

- `tools/macros/`

## Dependency edges added

- `data/audits/phase-5c-authority-classification.json -> data/audits/modification-v2-shakedown-status.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/archetypes.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/canonical/armor.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/canonical/equipment.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/canonical/feats.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/canonical/talents.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/canonical/vehicles/vehicles.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/canonical/weapons.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/character-templates.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/combat/damage-profiles.vehicle-weapon.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/feat-catalog.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/feat-choice-options.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/force-powers.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/force-v2/definitions.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/forcepowers-ability-datashape.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/galactic-profiles/v3/SWSE_Galactic_Profiles_Source_Archive.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/galactic-profiles/v3/SWSE_Galactic_Profiles_v3.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/galactic-profiles/v3/droids/SWSE_Eight_Droid_Galactic_Profiles_v3.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/galactic-profiles/v3/galactic-profiles.evidence.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/galactic-profiles/v3/galactic-profiles.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/implants/implant-effects.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/implants/implant-reference-catalog.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/implants/sample-implant-items.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/lightsaber-components.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/nonheroic/generated/nonheroic-weapon-damage-candidates.nonheroic.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/species-traits-migrated.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/species-traits.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/store/armor-store-descriptions.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/store/equipment-store-descriptions.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/store/implant-store-descriptions.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/store/modification-store-descriptions.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/store/weapon-store-descriptions.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/talent-granted-abilities.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/vehicle-modifications/certification-p6a.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/vehicle-modifications/weapon-systems.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/vehicle-weapon-ranges.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/vehicle-weapons.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> data/weapons/canonical-weapon-registry.json [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/armor-heavy.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/armor-light.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/armor-medium.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/armor-shields.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/armor.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/droids.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment-comlinks.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment-medical.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment-other.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment-security.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment-survival.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment-tech.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment-tools.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/equipment.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/extraskilluses.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/feats.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/forcepowers.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/lightsaber-accessories.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/lightsaber-crystals.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/medicalsecrets.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/sample-active-abilities.db [source-string-reference]`
- `data/migrations/compendium-id-reference-report.json -> packs/special-abilities.db [source-string-reference]`
- … 516 more

## Dependency edges removed

- `docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md -> packs/talent_trees.db [source-string-reference]`
- `docs/audits/archetype-phase-12a-runtime-ssot.md -> data/canonical/talents.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/CORE26_GATE15_REPORT.md -> packs/feats.db [source-string-reference]`
- `docs/audits/feat-phase-0-canonical-census.md -> data/feat-catalog.json [source-string-reference]`
- `docs/audits/generated/nonheroic-profile-promotion-pass-4.md -> data/nonheroic/generated/nonheroic-weapon-damage-candidates.nonheroic.json [source-string-reference]`
- `docs/audits/item-canonicalization-rolling-authority.md -> packs/weapons.db [source-string-reference]`
- `docs/audits/item-phase-0-ssot-census.md -> packs/weapons.db [source-string-reference]`
- `docs/audits/species-audit-recovery-provenance.md -> packs/species.db [source-string-reference]`
- `docs/handoffs/SWSE-V2-COMBAT-FEATS-TALENTS-HANDOFF.md -> data/canonical/feats.json [source-string-reference]`
- `scripts/engine/progression/feats/feat-choice-resolver.js -> scripts/engine/progression/engine/autogrants/class-autogrants.js [import:static]`
- `scripts/engine/progression/utils/nonheroic-class-model.js -> data/feat-choice-options.json [source-string-reference]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/combat/systems/grappling-system.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/combat/grapple-legality-engine.js [import:static]`
- `templates/actors/character/v2-concept/character-sheet.hbs -> templates/actors/character/v2-concept/partials/frame/resource-strip.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/frame/sheet-surface.hbs -> templates/actors/character/v2-concept/partials/frame/resource-strip.hbs [source-string-reference]`
- `templates/actors/character/v2-concept/partials/frame/tabs-bar.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:toggle-sheet-mode]`
- `templates/actors/character/v2-concept/partials/frame/tabs-bar.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:toggle-sheet-mode]`
- `templates/actors/character/v2-concept/partials/panels/skills-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:filter-skills]`
- `templates/actors/character/v2-concept/partials/panels/skills-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:reset-skills-tools]`
- `templates/actors/character/v2-concept/partials/panels/skills-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:sort-skills]`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:filter-skills]`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:reset-skills-tools]`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:set-skills-filter]`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:sort-skills]`
- `templates/actors/character/v2/partials/skills-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:filter-skills]`
- `templates/actors/character/v2/partials/skills-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:reset-skills-tools]`
- `templates/actors/character/v2/partials/skills-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:sort-skills]`
- `templates/apps/progression-framework/steps/talent-tree-graph.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:exit-tree]`
- `templates/apps/progression-framework/steps/talent-tree-graph.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:fit-talent-tree]`
- `templates/apps/progression-framework/steps/talent-tree-graph.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:set-talent-view]`
- `tests/archetype-phase-12b-overlay.test.mjs -> data/archetypes.json [source-string-reference]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [import:static]`
- `tests/species-neimoidian-base-reconciliation.test.mjs -> data/species-traits.json [source-string-reference]`
- `tests/weapon-phase-5d-i-d-f-ammo-power-reload.test.mjs -> data/canonical/weapons.json [source-string-reference]`
- `tools/audit-damage-profiles.mjs -> packs/forcepowers.db [source-string-reference]`
- `tools/census-weapon-phase-5d-i-a-inputs.mjs -> data/weapons/canonical-weapon-registry.json [source-string-reference]`
- `tools/census-weapon-phase-5d-i-b-inputs.mjs -> data/weapons/canonical-weapon-registry.json [source-string-reference]`
- `tools/check-system-manifest.mjs -> data/canonical/vehicles/vehicles.json [source-string-reference]`

## New Doctor findings

- `BROKEN_IMPORT tests/class-starting-feat-invariant.test.mjs /systems/foundryvtt-swse/scripts/registries/classes-registry.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/prerequisites/legacy-prereq-registry.js`
- `UNUSED_EXPORT_CANDIDATE scripts/items/weapon-range-profile-resolver.js`
- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/combat-feature-sheet-adapter.js`
- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/grapple-workflow.js`

