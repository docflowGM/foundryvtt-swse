# Architecture changes since the previous published snapshot

Previous source tree `ed58703a684f0f31…` → `7293cc0597aa864c…`

| Change | Count |
|---|---:|
| Files added | 6 |
| Files removed | 0 |
| Files modified | 28 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 20 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `.github/workflows/release-package.yml`
- `scripts/sheets/v2/character-sheet/character-reset-service.js`
- `tests/fc143-character-reset-repair.test.mjs`
- `tests/fc143-cross-client-review.test.mjs`
- `tests/fc143-reset-recovery-hardening.test.mjs`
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
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/core/settings.js`
- `scripts/infrastructure/hooks/follower-hooks.js`
- `scripts/infrastructure/hooks/force-power-hooks.js`
- `scripts/infrastructure/hooks/starship-maneuver-hooks.js`
- `scripts/infrastructure/hooks/talent-effects-hooks.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `system.json`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `tests/class-force-v2-direct-fp-writer-classification.test.mjs`
- `tests/compendium-identity-map.test.mjs`
- `tests/shell-wp13-reset-containment.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `scripts/sheets/v2/actor-sheet-base.js -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/utils/responsible-gm.js [import:static]`
- `scripts/sheets/v2/character-sheet/character-reset-service.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/character-reset-service.js -> scripts/utils/responsible-gm.js [import:dynamic]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:reconcile-character-reset]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:request-character-reset]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [test-import]`
- `tests/fc143-character-reset-repair.test.mjs -> tests/helpers/reset-sim-world.mjs [import:static]`
- `tests/fc143-character-reset-repair.test.mjs -> tests/helpers/reset-sim-world.mjs [test-import]`
- `tests/fc143-cross-client-review.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `tests/fc143-cross-client-review.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [test-import]`
- `tests/fc143-cross-client-review.test.mjs -> tests/helpers/reset-sim-world.mjs [import:static]`
- `tests/fc143-cross-client-review.test.mjs -> tests/helpers/reset-sim-world.mjs [test-import]`
- `tests/fc143-reset-recovery-hardening.test.mjs -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `tests/fc143-reset-recovery-hardening.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [import:static]`
- `tests/fc143-reset-recovery-hardening.test.mjs -> scripts/sheets/v2/character-sheet/character-reset-service.js [test-import]`
- `tests/fc143-reset-recovery-hardening.test.mjs -> tests/helpers/reset-sim-world.mjs [import:static]`
- `tests/fc143-reset-recovery-hardening.test.mjs -> tests/helpers/reset-sim-world.mjs [test-import]`

