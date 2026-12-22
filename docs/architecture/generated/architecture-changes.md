# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `d43c3a4d1c82dbec…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 39 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 35 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/ability-scores-legacy-mirror-readers.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/progression-framework/adapters/beast-subtype-adapter.js`
- `scripts/apps/progression-framework/shell/footer-explanation.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/shell/projection-engine.js`
- `scripts/apps/progression-framework/steps/language-step.js`
- `scripts/apps/progression-framework/steps/summary-step.js`
- `scripts/engine/feats/core-attack-option-runtime-patches.js`
- `scripts/engine/feats/core-combat-reaction-runtime-patches.js`
- `scripts/engine/feats/droid-combat-runtime-patches.js`
- `scripts/engine/feats/grapple-feat-actions.js`
- `scripts/engine/feats/meta-resource-feat-resolver.js`
- `scripts/engine/feats/return-fire-runtime-patches.js`
- `scripts/engine/feats/second-wind-rider-runtime-patches.js`
- `scripts/engine/feats/unknown-regions-combat-runtime-patches.js`
- `scripts/engine/feats/weapon-armor-rider-runtime-patches.js`
- `scripts/engine/force/force-executor.js`
- `scripts/engine/progression/content/progression-content-authority.js`
- `scripts/engine/progression/engine/force-authority-engine.js`
- `scripts/engine/progression/utils/trained-skill-allowance.js`
- `scripts/engine/species/rage-engine.js`
- `scripts/engine/species/species-activated-ability-engine.js`
- `scripts/engine/suggestion/AttributeIncreaseScorer.js`
- `scripts/engine/suggestion/BuildIntent.js`
- `scripts/engine/suggestion/ClassSuggestionEngine.js`
- `scripts/engine/suggestion/SuggestionEngine.js`
- `scripts/engine/suggestion/SuggestionService.js`
- `scripts/engine/suggestion/build-route-confidence-profile.js`
- `scripts/engine/suggestion/equipment/scoring/armor-benefit-simulator.js`
- `scripts/engine/suggestion/equipment/weapon-scoring-engine.js`
- `scripts/engine/suggestion/force-rule-adapter.js`
- `scripts/engine/suggestion/identity/identity-engine.js`
- `scripts/engine/suggestion/tag-signal-engine.js`
- `scripts/engine/talent/consular-talent-actions.js`
- `scripts/engine/talent/sentinel-talent-actions.js`
- `scripts/sheets/v2/character-sheet/chargen-onboarding.js`
- `scripts/sheets/v2/droid-sheet/context-builder.js`

## Dependency edges added

- `scripts/apps/progression-framework/adapters/beast-subtype-adapter.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/apps/progression-framework/shell/footer-explanation.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/apps/progression-framework/shell/projection-engine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/apps/progression-framework/steps/language-step.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/apps/progression-framework/steps/summary-step.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/core-attack-option-runtime-patches.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/core-combat-reaction-runtime-patches.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/droid-combat-runtime-patches.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/grapple-feat-actions.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/meta-resource-feat-resolver.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/return-fire-runtime-patches.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/second-wind-rider-runtime-patches.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/unknown-regions-combat-runtime-patches.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/feats/weapon-armor-rider-runtime-patches.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/progression/content/progression-content-authority.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/progression/engine/force-authority-engine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/species/species-activated-ability-engine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/BuildIntent.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/ClassSuggestionEngine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/SuggestionEngine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/SuggestionService.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/build-route-confidence-profile.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/equipment/scoring/armor-benefit-simulator.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/equipment/weapon-scoring-engine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/force-rule-adapter.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/identity/identity-engine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/suggestion/tag-signal-engine.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/engine/talent/sentinel-talent-actions.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/sheets/v2/character-sheet/chargen-onboarding.js -> scripts/utils/schema-adapters.js [import:static]`
- `scripts/sheets/v2/droid-sheet/context-builder.js -> scripts/utils/schema-adapters.js [import:static]`
- `tests/ability-scores-legacy-mirror-readers.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/ability-scores-legacy-mirror-readers.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/ability-scores-legacy-mirror-readers.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/ability-scores-legacy-mirror-readers.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

