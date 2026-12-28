# Architecture changes since the previous published snapshot

Previous source tree `86f647124bb29537…` → `7e8f3ac5540be4d0…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/species-less-actor-repair/README.md`
- `docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json`
- `tests/eq1-species-repair.test.mjs`

## Files modified

- `data/heroic.json`
- `packs/heroic.db`
- `packs/npc.db`

## Directories added

- `docs/audits/species-less-actor-repair/`

## Dependency edges added

- `docs/audits/species-less-actor-repair/README.md -> data/heroic.json [source-string-reference]`
- `docs/audits/species-less-actor-repair/README.md -> data/nonheroic.json [source-string-reference]`
- `docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json -> data/heroic.json [source-string-reference]`
- `docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json -> data/nonheroic.json [source-string-reference]`
- `tests/eq1-species-repair.test.mjs -> data/heroic.json [source-string-reference]`
- `tests/eq1-species-repair.test.mjs -> data/nonheroic.json [source-string-reference]`
- `tests/eq1-species-repair.test.mjs -> docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json [source-string-reference]`

