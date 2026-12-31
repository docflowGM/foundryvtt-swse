# Architecture changes since the previous published snapshot

Previous source tree `b92c41b447747b2a…` → `4a37071d8abdfde5…`

| Change | Count |
|---|---:|
| Files added | 6 |
| Files removed | 0 |
| Files modified | 29 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 27 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/alpha-release-5.0.2-steps.md`
- `docs/audits/post-1294/alpha-release-5.0.2-system-json.patch`
- `scripts/houserules/merged-settings.js`
- `tests/aid-another-attack-declared-input.test.mjs`
- `tests/houserule-merged-settings.test.mjs`
- `tests/houserule-store-sheet-visibility.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/engine/system/HouseRuleService.js`
- `scripts/houserules/house-rule-grant-table.js`
- `scripts/houserules/houserule-settings.js`
- `scripts/houserules/houserules-manifest.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/ui/shell/gm/GMHouseRulesSurfaceService.js`
- `scripts/ui/shell/gm/controllers/GMHouseRulesSurfaceController.js`
- `scripts/ui/shell/roll-companion.js`
- `scripts/utils/settings-defaults.js`
- `templates/apps/gm-datapad/surfaces/house-rules.hbs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/talent-granted-abilities.json [source-string-reference]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/skills/skill-feat-resolver.js [import:static]`
- `scripts/engine/system/HouseRuleService.js -> scripts/houserules/merged-settings.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/engine/system/HouseRuleService.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/houserules/merged-settings.js [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [import:dynamic]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [test-import]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/houserule-merged-settings.test.mjs -> scripts/engine/system/HouseRuleService.js [import:dynamic]`
- `tests/houserule-merged-settings.test.mjs -> scripts/engine/system/HouseRuleService.js [test-import]`
- `tests/houserule-merged-settings.test.mjs -> scripts/houserules/houserules-manifest.js [import:dynamic]`
- `tests/houserule-merged-settings.test.mjs -> scripts/houserules/houserules-manifest.js [test-import]`
- `tests/houserule-merged-settings.test.mjs -> scripts/houserules/merged-settings.js [import:dynamic]`
- `tests/houserule-merged-settings.test.mjs -> scripts/houserules/merged-settings.js [test-import]`
- `tests/houserule-merged-settings.test.mjs -> scripts/utils/settings-defaults.js [import:dynamic]`
- `tests/houserule-merged-settings.test.mjs -> scripts/utils/settings-defaults.js [test-import]`
- `tests/houserule-merged-settings.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/houserule-merged-settings.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/houserule-merged-settings.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/houserule-merged-settings.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/houserule-store-sheet-visibility.test.mjs -> scripts/houserules/houserule-settings.js [import:dynamic]`
- `tests/houserule-store-sheet-visibility.test.mjs -> scripts/houserules/houserule-settings.js [test-import]`
- `tests/houserule-store-sheet-visibility.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/houserule-store-sheet-visibility.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/houserule-store-sheet-visibility.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/houserule-store-sheet-visibility.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `docs/audits/functional-coverage/lifecycle-traces/skills.md -> templates/actors/npc/v2/partials/npc-concept-content.hbs [source-string-reference]`

