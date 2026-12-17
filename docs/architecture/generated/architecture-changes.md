# Architecture changes since the previous published snapshot

Previous source tree `9e94392636bb15c4…` → `f5cfb48d0c718a46…`

| Change | Count |
|---|---:|
| Files added | 8 |
| Files removed | 0 |
| Files modified | 88 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 29 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/architecture-remediation-tracker.md`
- `docs/audits/ui-microcopy-cleanup-closeout.md`
- `docs/audits/ui-microcopy-engine-references-register.md`
- `docs/audits/ui-microcopy-phase1-followups-and-smoke-test.md`
- `docs/audits/ui-microcopy-phase1-unused-lang-keys.md`
- `docs/audits/ui-microcopy-phase2-renames.md`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md`
- `docs/audits/ui-microcopy-phase3a-record.md`

## Files modified

- `CLAUDE.md`
- `lang/en.json`
- `scripts/apps/progression-framework/shell/footer-explanation.js`
- `scripts/sheets/v2/character-sheet/concept-context.js`
- `scripts/ui/shell/gm/controllers/GMApprovalsSurfaceController.js`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/character/v2-concept/partials/frame/hud-bar.hbs`
- `templates/actors/character/v2-concept/partials/frame/sidebar.hbs`
- `templates/actors/character/v2-concept/partials/panels/abilities-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/bio-profile-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/class-features-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs`
- `templates/actors/character/v2-concept/partials/panels/dark-side-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/dossier-summary-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/feats-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/second-wind-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/skills-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/status-feed-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/summary-hero-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/talents-known-panel.hbs`
- `templates/actors/character/v2-concept/partials/panels/xp-panel.hbs`
- `templates/actors/character/v2-concept/partials/tabs/abilities-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/biography-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/force-suite-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/summary-tab.hbs`
- `templates/actors/character/v2-concept/partials/tabs/talents-tab.hbs`
- `templates/actors/npc/v2/partials/npc-concept-content.hbs`
- `templates/actors/npc/v2/partials/npc-mode-panel.hbs`
- `templates/actors/npc/v2/partials/npc-owner-panel.hbs`
- `templates/actors/npc/v2/partials/npc-profile-panel.hbs`
- `templates/actors/npc/v2/partials/npc-statblock-editor-panel.hbs`
- `templates/actors/shared/partials/current-conditions-panel.hbs`
- `templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-attack-reference-panel.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-schema-panel.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs`
- `templates/apps/force-alchemy/force-alchemy-workbench.hbs`
- `templates/apps/gm-datapad/partials/sidebar.hbs`
- `templates/apps/gm-datapad/surfaces/approvals.hbs`
- `templates/apps/gm-datapad/surfaces/approvals/queue.hbs`
- `templates/apps/gm-datapad/surfaces/bulletin.hbs`
- `templates/apps/gm-datapad/surfaces/bulletin/events-panel.hbs`
- `templates/apps/gm-datapad/surfaces/bulletin/holonews-panel.hbs`
- `templates/apps/gm-datapad/surfaces/factions.hbs`
- `templates/apps/gm-datapad/surfaces/healing.hbs`
- `templates/apps/gm-datapad/surfaces/home.hbs`
- `templates/apps/gm-datapad/surfaces/intel.hbs`
- `templates/apps/gm-datapad/surfaces/jobs.hbs`
- `templates/apps/gm-datapad/surfaces/jobs/contract-wizard.hbs`
- `templates/apps/gm-datapad/surfaces/jobs/kanban-and-detail.hbs`
- `templates/apps/gm-datapad/surfaces/locations.hbs`
- `templates/apps/gm-datapad/surfaces/settings.hbs`
- `templates/apps/gm-datapad/surfaces/store.hbs`
- `templates/apps/gm-datapad/surfaces/store/inventory-tab.hbs`
- `templates/apps/gm-datapad/surfaces/store/options-tab.hbs`
- `templates/apps/gm-datapad/surfaces/store/transactions-tab.hbs`
- `templates/apps/gm-datapad/surfaces/trade.hbs`
- `templates/apps/gm-datapad/surfaces/trade/economy-repair.hbs`
- `templates/apps/gm-datapad/surfaces/trade/trade-board.hbs`
- … 28 more

## Dependency edges added

- `CLAUDE.md -> docs/audits/architecture-remediation-tracker.md [source-string-reference]`
- `CLAUDE.md -> docs/audits/h1-module-disposition-review.md [source-string-reference]`
- `docs/audits/architecture-remediation-tracker.md -> docs/audits/h1-module-disposition-review.md [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> lang/en.json [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/actors/npc/v2/partials/npc-concept-content.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/apps/gm-datapad/surfaces/trade.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/apps/gm-grant-dialog.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/apps/gm-store-dashboard.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/apps/meta-tuning-config.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/apps/vehicle-import-wizard.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/dialogs/entity/parts/body-item.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/dialogs/entity/parts/validation-panel.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/dialogs/welcome-dialog.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/gm/suggestion-panel-content.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-engine-references-register.md -> templates/shell/partials/shell-overlay-layer.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase1-followups-and-smoke-test.md -> templates/actors/character/v2-concept/partials/frame/hud-bar.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase1-followups-and-smoke-test.md -> templates/actors/character/v2-concept/partials/panels/abilities-summary-panel.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase1-followups-and-smoke-test.md -> templates/apps/gm-datapad/surfaces/locations.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase1-followups-and-smoke-test.md -> templates/apps/unified-customization-workbench.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase1-followups-and-smoke-test.md -> templates/apps/vehicle-import-wizard.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase1-unused-lang-keys.md -> templates/actors/character/v2-concept/partials/panels/abilities-summary-panel.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase2-renames.md -> lang/en.json [source-string-reference]`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md -> templates/actors/vehicle/v2/partials/vehicle-attack-reference-panel.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md -> templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md -> templates/apps/force-alchemy/force-alchemy-workbench.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md -> templates/apps/gm-datapad/surfaces/bulletin/holonews-panel.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md -> templates/apps/gm-datapad/surfaces/trade.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md -> templates/apps/progression-framework/steps/galactic-profile-review-work-surface.hbs [source-string-reference]`
- `docs/audits/ui-microcopy-phase3a-keep-rule-wording.md -> templates/apps/skill-modifier-breakdown.hbs [source-string-reference]`

