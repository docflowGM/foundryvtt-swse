# Architecture changes since the previous published snapshot

Previous source tree `2d3687a6f5b37331…` → `255b4675a3345c08…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 19 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 3 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/shell-wp10-single-wiring-authority.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/customization/item-customization-workbench.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/ui/shell/ShellHost.js`
- `scripts/ui/shell/WorkbenchSurfaceAdapter.js`
- `tests/holonet-home-feed-integration.test.mjs`
- `tests/mentor-hologram-contract.test.mjs`

## Dependency edges added

- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/sheets/v2/actor-sheet-base.js [import:dynamic]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/sheets/v2/actor-sheet-base.js [test-import]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/ui/shell/ShellHost.js [import:dynamic]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/ui/shell/ShellHost.js [test-import]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/ui/shell/ShellHost.js -> scripts/engine/core/CommandBus.js [import:dynamic]`
- `scripts/ui/shell/ShellHost.js -> scripts/ui/shell/StoreSurfaceController.js [import:dynamic]`
- `templates/apps/upgrade/partials/upgrade-footer.hbs -> scripts/ui/shell/ShellHost.js [ui-action-candidate:action:finalize-upgrades]`

