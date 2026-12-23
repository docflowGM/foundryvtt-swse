# Architecture changes since the previous published snapshot

Previous source tree `2204cb9a9c5035c7…` → `7a8e31460c922590…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/applications/lightsaber/lightsaber-attunement-flow.js`
- `tests/lightsaber-attunement-provenance.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/applications/lightsaber/miraj-attunement-app.js`
- `scripts/engine/crafting/lightsaber-construction-engine.js`
- `scripts/engine/force/ability-option-contracts.js`
- `templates/applications/lightsaber/miraj-attunement.hbs`
- `tests/class-force-v2-attunement-cutover.test.mjs`

## Dependency edges added

- `scripts/applications/lightsaber/lightsaber-attunement-flow.js -> scripts/engine/combat/action/action-economy-consumption.js [import:static]`
- `scripts/applications/lightsaber/lightsaber-attunement-flow.js -> scripts/engine/combat/weapons-engine.js [import:static]`
- `scripts/applications/lightsaber/lightsaber-attunement-flow.js -> scripts/engine/force/force-points-service.js [import:static]`
- `scripts/applications/lightsaber/miraj-attunement-app.js -> scripts/applications/lightsaber/lightsaber-attunement-flow.js [import:static]`
- `tests/class-force-v2-attunement-cutover.test.mjs -> scripts/engine/force/force-points-service.js [import:dynamic]`
- `tests/class-force-v2-attunement-cutover.test.mjs -> scripts/engine/force/force-points-service.js [test-import]`
- `tests/lightsaber-attunement-provenance.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/lightsaber-attunement-provenance.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/lightsaber-attunement-provenance.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/lightsaber-attunement-provenance.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/lightsaber-attunement-provenance.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/lightsaber-attunement-provenance.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`

## Dependency edges removed

- `scripts/applications/lightsaber/miraj-attunement-app.js -> scripts/engine/combat/weapons-engine.js [import:static]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/applications/lightsaber/lightsaber-attunement-flow.js`

