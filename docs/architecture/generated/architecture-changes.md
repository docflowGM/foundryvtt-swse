# Architecture changes since the previous published snapshot

Previous source tree `d6ad4ff1768d08ba…` → `b2631c8830cd4d16…`

| Change | Count |
|---|---:|
| Files added | 9 |
| Files removed | 0 |
| Files modified | 24 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/functional-coverage/application-sweeps/alchemy.md`
- `docs/audits/functional-coverage/application-sweeps/allies-factions.md`
- `docs/audits/functional-coverage/application-sweeps/atlas.md`
- `docs/audits/functional-coverage/application-sweeps/character-sheet.md`
- `docs/audits/functional-coverage/application-sweeps/droid-garage.md`
- `docs/audits/functional-coverage/application-sweeps/progression.md`
- `docs/audits/functional-coverage/application-sweeps/shipyard.md`
- `docs/audits/functional-coverage/application-sweeps/store.md`
- `docs/audits/functional-coverage/application-sweeps/workbench.md`

## Files modified

- `docs/audits/functional-coverage/README.md`
- `docs/audits/functional-coverage/context-specific-transaction-gaps.md`
- `docs/audits/functional-coverage/contextual-entry-point-registry.json`
- `docs/audits/functional-coverage/contextual-journey-matrix.md`
- `docs/audits/functional-coverage/contextual-live-test-checklist.md`
- `docs/audits/functional-coverage/cross-application-context-integrity.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/investigation-summary.md`
- `docs/audits/functional-coverage/lifecycle-certification-matrix.md`
- `docs/audits/functional-coverage/lifecycle-certification-summary.md`
- `docs/audits/functional-coverage/lifecycle-defects.md`
- `docs/audits/functional-coverage/lifecycle-live-test-plan.md`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md`
- `docs/audits/functional-coverage/lifecycle-traces/force.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/functional-coverage/player-journey-completion-matrix.md`
- `docs/audits/functional-coverage/player-journey-cross-system-gaps.md`
- `docs/audits/functional-coverage/player-journey-executive-summary.md`
- `docs/audits/functional-coverage/player-journey-registry.json`
- `tools/functional-coverage/certification.mjs`
- `tools/functional-coverage/findings-phase3.mjs`
- `tools/functional-coverage/findings.mjs`
- `tools/functional-coverage/journeys.mjs`

## Directories added

- `docs/audits/functional-coverage/application-sweeps/`

## Dependency edges added

- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/apps/force-alchemy/force-alchemy-workbench.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/shell/partials/surface-allies-faction-card.hbs [source-string-reference]`
- `tools/functional-coverage/findings-phase3.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tools/functional-coverage/findings-phase3.mjs -> templates/apps/force-alchemy/force-alchemy-workbench.hbs [source-string-reference]`
- `tools/functional-coverage/findings-phase3.mjs -> templates/shell/partials/surface-allies-faction-card.hbs [source-string-reference]`

