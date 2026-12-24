# Architecture changes since the previous published snapshot

Previous source tree `5dbd376a6488f9ae…` → `b342bf45e8aac5ef…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 34 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `docs/audits/functional-coverage/README.md`
- `docs/audits/functional-coverage/context-specific-transaction-gaps.md`
- `docs/audits/functional-coverage/contextual-entry-point-registry.json`
- `docs/audits/functional-coverage/contextual-journey-matrix.md`
- `docs/audits/functional-coverage/contextual-live-test-checklist.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/investigation-summary.md`
- `docs/audits/functional-coverage/lifecycle-certification-matrix.md`
- `docs/audits/functional-coverage/lifecycle-certification-summary.md`
- `docs/audits/functional-coverage/lifecycle-defects.md`
- `docs/audits/functional-coverage/lifecycle-live-test-plan.md`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md`
- `docs/audits/functional-coverage/lifecycle-traces/force.md`
- `docs/audits/functional-coverage/lifecycle-traces/games.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/functional-coverage/player-journey-completion-matrix.md`
- `docs/audits/functional-coverage/player-journey-cross-system-gaps.md`
- `docs/audits/functional-coverage/player-journey-executive-summary.md`
- `docs/audits/functional-coverage/player-journey-live-test-plan.md`
- `docs/audits/functional-coverage/player-journey-registry.json`
- `tools/functional-coverage/audit-reports.mjs`
- `tools/functional-coverage/catalog.mjs`
- `tools/functional-coverage/certification.mjs`
- `tools/functional-coverage/findings-phase3.mjs`
- `tools/functional-coverage/findings.mjs`
- `tools/functional-coverage/journeys.mjs`

## Dependency edges added

- `docs/audits/functional-coverage/functional-registry.json -> templates/actors/character/v2-concept/partials/tabs/biography-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/actors/character/v2-concept/partials/tabs/biography-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md -> templates/actors/character/v2-concept/partials/tabs/biography-tab.hbs [source-string-reference]`
- `tools/functional-coverage/catalog.mjs -> templates/actors/character/v2-concept/partials/tabs/biography-tab.hbs [source-string-reference]`
- `tools/functional-coverage/findings-phase3.mjs -> templates/actors/character/v2-concept/partials/tabs/biography-tab.hbs [source-string-reference]`

