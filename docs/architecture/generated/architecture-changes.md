# Architecture changes since the previous published snapshot

Previous source tree `b92c41b447747b2a…` → `47c9dcb78185be5d…`

| Change | Count |
|---|---:|
| Files added | 8 |
| Files removed | 0 |
| Files modified | 32 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 32 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `docs/audits/post-1294/alpha-release-5.0.2-steps.md`
- `docs/audits/post-1294/alpha-release-5.0.2-system-json.patch`
- `scripts/engine/actions/aid-another/aid-another-binding.js`
- `scripts/engine/actions/aid-another/aid-another-records.js`
- `scripts/houserules/merged-settings.js`
- `tests/aid-another-attack-declared-input.test.mjs`
- `tests/amend-44-aid-another-binding.test.mjs`
- `tests/houserule-merged-settings.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/feat-normalization-semantic-reconciliation.md`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/combat/rolls/attacks.js`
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

## Directories added

- `scripts/engine/actions/aid-another/`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/talent-granted-abilities.json [source-string-reference]`
- `scripts/combat/rolls/attacks.js -> scripts/engine/actions/aid-another/aid-another-binding.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/engine/actions/aid-another/aid-another-records.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/engine/combat/attack-outcome-resolver.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/actions/aid-another/aid-another-records.js [import:static]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/skills/skill-feat-resolver.js [import:static]`
- `scripts/engine/system/HouseRuleService.js -> scripts/houserules/merged-settings.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/engine/system/HouseRuleService.js [import:static]`
- `scripts/houserules/houserule-settings.js -> scripts/houserules/merged-settings.js [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [import:dynamic]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [test-import]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/actions/aid-another/aid-another-binding.js [import:dynamic]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/actions/aid-another/aid-another-binding.js [test-import]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/amend-44-aid-another-binding.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/amend-44-aid-another-binding.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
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

- `docs/audits/functional-coverage/lifecycle-traces/skills.md -> templates/actors/npc/v2/partials/npc-concept-content.hbs [source-string-reference]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/actions/aid-another/aid-another-binding.js`

