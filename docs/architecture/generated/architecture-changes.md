# Architecture changes since the previous published snapshot

Previous source tree `b92c41b447747b2a…` → `0fcbd450cd323b4e…`

| Change | Count |
|---|---:|
| Files added | 6 |
| Files removed | 0 |
| Files modified | 19 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 24 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/alpha-release-5.0.2-steps.md`
- `docs/audits/post-1294/alpha-release-5.0.2-system-json.patch`
- `scripts/engine/force/force-damage-offer.js`
- `scripts/houserules/merged-settings.js`
- `tests/force-damage-roll-card.test.mjs`
- `tests/houserule-merged-settings.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/force/force-executor.js`
- `scripts/engine/force/phase6-force-direct-damage.js`
- `scripts/engine/system/HouseRuleService.js`
- `scripts/houserules/house-rule-grant-table.js`
- `scripts/houserules/houserule-settings.js`
- `scripts/houserules/houserules-manifest.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/force-roll-dialog.js`
- `scripts/ui/shell/gm/GMHouseRulesSurfaceService.js`
- `scripts/ui/shell/gm/controllers/GMHouseRulesSurfaceController.js`
- `scripts/ui/shell/roll-companion.js`
- `scripts/utils/settings-defaults.js`
- `templates/apps/gm-datapad/surfaces/house-rules.hbs`
- `templates/chat/holo-roll.hbs`
- `tests/force-targeting-regression.test.mjs`

## Dependency edges added

- `scripts/engine/force/force-executor.js -> scripts/engine/force/force-damage-offer.js [import:static]`
- `scripts/engine/force/force-executor.js -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/chat/swse-chat.js [import:static]`
- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/engine/force/force-damage-offer.js [import:static]`
- `scripts/engine/system/HouseRuleService.js -> scripts/houserules/merged-settings.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/engine/system/HouseRuleService.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/houserules/merged-settings.js [import:static]`
- `scripts/sheets/v2/character-sheet/force-roll-dialog.js -> scripts/engine/force/force-damage-offer.js [import:static]`
- `tests/force-damage-roll-card.test.mjs -> scripts/engine/force/force-damage-offer.js [import:static]`
- `tests/force-damage-roll-card.test.mjs -> scripts/engine/force/force-damage-offer.js [test-import]`
- `tests/force-damage-roll-card.test.mjs -> templates/chat/holo-roll.hbs [source-string-reference]`
- `tests/force-damage-roll-card.test.mjs -> templates/chat/holo-roll.hbs [template-reference]`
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

## Dependency edges removed

- `scripts/engine/force/phase6-force-direct-damage.js -> scripts/combat/damage-system.js [import:static]`

