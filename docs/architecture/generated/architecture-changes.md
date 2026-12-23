# Architecture changes since the previous published snapshot

Previous source tree `07e4dc3a8b68beb8…` → `b2b4a6dce75ab768…`

| Change | Count |
|---|---:|
| Files added | 8 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 2 / 0 |
| Dependency edges added / removed | 435 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/functional-coverage/README.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `tests/functional-coverage-registry.test.mjs`
- `tools/functional-coverage/build.mjs`
- `tools/functional-coverage/catalog.mjs`
- `tools/functional-coverage/findings.mjs`
- `tools/functional-coverage/scan.mjs`

## Files modified

- `docs/testing/live-ui-regression-matrix.md`

## Directories added

- `docs/audits/functional-coverage/`
- `tools/functional-coverage/`

## Dependency edges added

- `docs/audits/functional-coverage/README.md -> docs/audits/h1-module-disposition-review.md [source-string-reference]`
- `docs/audits/functional-coverage/README.md -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> data/force-v2/coverage-matrix.json [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> docs/audits/architectural-completion-handoff.md [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> docs/audits/command-system-architecture.md [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> docs/audits/equipment-ecosystem-e4c1-wp5-checkpoint.md [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> docs/audits/equipment-workspace-post-redesign-review.md [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> docs/audits/h1-module-disposition-review.md [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/tabs/starship-maneuvers-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/character-sheet.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/frame/sheet-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/frame/sidebar.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/frame/tabs-bar.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/abilities-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/abilities-summary-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/action-economy-strip.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/bio-profile-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/bio-snapshot-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/biography-log-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/character-record-header.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/class-features-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/combat-action-library.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/combat-advanced-reference.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/combat-attacks-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/combat-features-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/combat-stats-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/custom-skills-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/dark-side-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/dossier-summary-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/feats-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/force-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/force-powers-known-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/force-regimen-card.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/force-secrets-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/force-suite-card.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/force-techniques-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/hp-condition-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/identity-strip.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/initiative-control.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/languages-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/notes-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/portrait-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/profile-beliefs-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/racial-ability-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/relationships-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/relationships-summary-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/resources-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/second-wind-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/skills-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/skills-summary-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/special-combat-actions-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/starship-maneuvers-known-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/starship-suite-card.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/panels/status-feed-panel.hbs [source-string-reference]`
- … 375 more

