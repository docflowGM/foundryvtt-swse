# Architecture changes since the previous published snapshot

Previous source tree `e5facf50d98ee7f4…` → `aa0570b280bbe735…`

| Change | Count |
|---|---:|
| Files added | 6 |
| Files removed | 0 |
| Files modified | 21 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 27 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/alpha-release-5.0.2-steps.md`
- `docs/audits/post-1294/alpha-release-5.0.2-system-json.patch`
- `scripts/houserules/merged-settings.js`
- `tests/battle-meditation-attack-intent.test.mjs`
- `tests/custom-skill-companion-context.test.mjs`
- `tests/houserule-merged-settings.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/system/HouseRuleService.js`
- `scripts/engine/talent/consular-talent-actions.js`
- `scripts/houserules/house-rule-grant-table.js`
- `scripts/houserules/houserule-settings.js`
- `scripts/houserules/houserules-manifest.js`
- `scripts/rolls/custom-skill-roller.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/custom-skills-ui.js`
- `scripts/ui/shell/gm/GMHouseRulesSurfaceService.js`
- `scripts/ui/shell/gm/controllers/GMHouseRulesSurfaceController.js`
- `scripts/ui/shell/roll-companion.js`
- `scripts/utils/settings-defaults.js`
- `templates/apps/gm-datapad/surfaces/house-rules.hbs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `scripts/engine/system/HouseRuleService.js -> scripts/houserules/merged-settings.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/engine/system/HouseRuleService.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/houserules/merged-settings.js [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/effects/modifiers/ModifierEngine.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [import:dynamic]`
- `tests/battle-meditation-attack-intent.test.mjs -> scripts/engine/talent/consular-talent-actions.js [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/battle-meditation-attack-intent.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/custom-skill-companion-context.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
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

