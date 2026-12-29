# Architecture changes since the previous published snapshot

Previous source tree `be1f095dfe2811ec…` → `f414507518c57b22…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 22 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 9 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-26.md`
- `tests/fc001-damage-receipt.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/ui/chat/chat-interaction-bridge.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`
- `tests/phase4-damage-application-receipt.test.mjs`

## Dependency edges added

- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/near-human-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md -> templates/actors/droid/v2/partials/droid-build-status-card.hbs [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-26.md [source-string-reference]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/combat/damage-system.js [import:dynamic]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/combat/damage-system.js [test-import]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [import:dynamic]`
- `tests/fc001-damage-receipt.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [test-import]`
- `tests/fc001-damage-receipt.test.mjs -> tests/helpers/foundry-shim/preload.mjs [import:dynamic]`
- `tests/fc001-damage-receipt.test.mjs -> tests/helpers/foundry-shim/preload.mjs [test-import]`

## Dependency edges removed

- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/species-work-surface.hbs [source-string-reference]`

