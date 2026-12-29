# Architecture changes since the previous published snapshot

Previous source tree `64301e7ef64362e7…` → `f5e429274df99221…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`

## Dependency edges added

- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/near-human-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md -> templates/actors/droid/v2/partials/droid-build-status-card.hbs [source-string-reference]`

## Dependency edges removed

- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/species-work-surface.hbs [source-string-reference]`

