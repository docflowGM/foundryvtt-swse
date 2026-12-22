# Compendium document-id migration (source packs only), 2026-12-22

Owner authorization: 2026-12-22, repository sources, references, build tooling and tests only. **No Foundry world is read or changed, and nothing
runs at startup.** Not verified in a live Foundry (v13 or v14): Foundry is not available to the development environment.

## Result
| | Count |
|---|---:|
| Packs / documents | 68 / 6,290 (unchanged) |
| Documents given a valid id | 1,229 in 33 packs |
| Invalid top-level ids left | 0 |
| Compendium UUIDs rewritten in packs | 4,960 (heroic 1,281, nonheroic 1,198, npc 2,479, talents 2) |
| Compendium UUIDs rewritten in `data/nonheroic` | 1,224 |
| Talent / talent-tree id references rewritten in packs | 22 |
| Template (pack, id) pairs rewritten | 154 |
| Galactic Profile equipment references | 156 (regenerated) |

Mapping every new id back reproduces each hand-maintained and generated pack **byte for byte** (`tools/lib/pre-migration-view.mjs`), so no name, rule,
description or statistic changed.

## Identity rule
- **Document id** (`_id`): 16 characters, pack-scoped, only used to load a document. The same weapon has a different id in `weapons` and `weapons-simple`.
- **Content key** (`weapon-axe`, `species-cathar`): unchanged. It names content in rules, archetypes, population tables, store descriptions, force
  definitions and saved drafts, and is kept on each document as `flags.foundryvtt-swse.legacyId`.
- `data/canonical/*.json` still holds content keys; the pack generators derive the document ids.
- `data/migrations/compendium-id-map.json` is now history and is not regenerated.

## References
`data/migrations/compendium-id-reference-report.json` lists every remaining use of an old id by rule and file. These are content keys and stay.
Every rewrite was qualified by its pack, or used an opaque id that exists in one pack only.

Needs a person's decision (left unchanged):
| Reference | Why |
|---|---|
| `data/character-templates.json`: four `equipment[]` entries, including one `weapon-lightsaber` | the pack each names has never contained that id |
| `data/character-templates.json`: many feat, talent, background and class ids | already unresolved slugs before this change |
| `packs/classes.db` Independent Droid `talentTreeUuids` | dashed UUID that never resolved |
| `packs/talents.db` `droid-jammer` | an action id that equals an equipment key; not a reference |
| 8,704 embedded item and effect ids in `heroic`, `nonheroic` and `npc` | dashed ids; outside the authorized 1,229 top-level documents |

## Runtime changes
Species and Force registries keep the content key as `id` and load by a new `documentId`. The species grant ledger and the starter lightsaber resolve a
content key through the pack index (`scripts/utils/compendium-content-key.js`). Encumbrance, force definitions and talent identity read the key first.
The weapon registry's id index lists both the content key and the new ids, so an item copied from either pack copy keeps its canonical identity.

## Guards
- `node tools/compendium-identity-map.mjs --check`: ids, provenance, counts and stale references.
- `tools/release/build-packs.mjs` refuses a pack with an id Foundry would drop.
- `tests/compendium-identity-map.test.mjs`: loads species, force powers, every Store item, profile equipment and NPC sources through a pack shim that
  drops ids Foundry would drop, and creates a Cathar follower.

Historical certifications compare content through the pre-migration view, so their pinned hashes are unchanged.

## Existing worlds (needs a separate approved plan with backup, dry run and rollback)
- Owned items keep working, but links to an old compendium id do not resolve: `_stats.compendiumSource`, `flags.core.sourceId`.
- Store resale compares the recorded source exactly, so an item bought before the change may need GM appraisal.
- Nine talents owned before the change still name their old id.

## Live checks (Foundry v13, then v14)
For `species-cathar`, Heavy Blaster Pistol, one armor, one equipment item and one Force power: open it from the compendium, then confirm in the console that
`(await pack.getDocument(id)).id` is not null. Then create a Cathar follower, buy a weapon, armor and an equipment item, and apply a Galactic Profile.
