# Compendium identity recovery: manifest and impact (2026-12-22)

Follows `store-compendium-identity-investigation-2026-12-22.md`. **Update:** the owner authorized the source-only migration on
2026-12-22; it is implemented and described in `compendium-id-migration-2026-12-22.md`. The text below is the pre-migration plan.

## Live evidence supplied by the owner (Foundry 14.361)
`foundryvtt-swse.weapons-pistols`, source `weapon-heavy-blaster-pistol` ("Blaster Pistol, Heavy"): the index keeps the slug as id and in its UUID,
but direct retrieval, retrieval by the generated `.Item.` UUID and by the Store UUID all return a document with `id: null`, `uuid: null`.

- **Confirmed:** index-to-document identity is lost for this document; correcting UUID shape alone does not help.
- **Inferred, not confirmed:** Foundry's 16-character id validator is what nulls it (`foundry.data.validators.isValidId` has not been run live).
- **Not tested:** other packs, Foundry v13.

## Did the recent regeneration cause it?
No for the two records traced. `weapon-heavy-blaster-pistol` is present in `packs/weapons.db` at `9c105c67f` (2025-11-18) and `species-cathar`
carries that id well before the current rebuild work. The release builder keeps source ids unchanged. A record-by-record history of all
1,229 ids was not done.

## Manifest
`data/migrations/compendium-id-map.json` (`node tools/compendium-identity-map.mjs --write | --check`; `tests/compendium-identity-map.test.mjs`).
6,290 top-level documents (NeDB sources plus generated canonical vehicles), **1,229 invalid ids in 33 packs**, 811 distinct old ids.
New id = base62(SHA-256("foundryvtt-swse:pack:oldId")), 16 characters; no collisions. Reverse mapping is `newId -> (pack, oldId)`.

**418 old ids occur in more than one pack.** A reference without a pack name cannot be rewritten from the id alone.

## Tracked references to affected ids (token matches, upper bound)
| Area | Files | Tokens |
|---|---:|---:|
| data | 259 | 17,463 |
| packs | 48 | 9,921 |
| tests | 137 | 2,641 |
| scripts | 35 | 460 |

A token match is **not** proof of a document reference. Many code literals (vehicle modification, ammunition, range and implant tables,
location population profiles) may use the same string as a canonical content key, which must stay stable. Each needs classifying before any rewrite.

## Identity rule
Canonical content identity (stays), Foundry `_id` (changes), UUID (derived from `_id`), legacy id (kept in `flags.foundryvtt-swse.legacyId`
and in the manifest). Names are never an identity authority.

## Consumers
| Consumer | Identity read today | Required before migration is applied |
|---|---|---|
| Store (`store-catalog.js`) | index `_id`; UUID built without `.Item.` | Resolve native id; decide UUID shape together with `resale-authority.js` / acquisition records, which compare stored UUIDs exactly |
| Species registry and follower creation | registry entry id, then `pack.getDocument` | Migration; a preflight before actor creation meanwhile |
| Class auto grants, chargen finalizer, starting equipment (`bridge-to-starting-equipment.js`, `progression-finalizer.js`) | literal ids / names | Classify the literals |
| Vehicle domain tables, `ImplantEffectRules.js` | string keys equal to old ids | Keep as content keys, or map through legacy id |
| Location and planet population profiles | 255 literal tokens | Rewrite or resolve through the map |
| NPC / actor packs | `Compendium.…` source references | Rewrite from the map |
| Existing worlds | `_stats.compendiumSource`, `flags.core.sourceId`, Store history | GM-run world migration (not written) |

## Vehicles (separate cause)
`system.json` declares LevelDB directories. Canonical vehicle packs exist only in the output of `tools/release/build-packs.mjs`; the repository
holds the legacy 85-record `packs/vehicles-starfighters.db`. The published `v4.3.0` release predates `data/canonical/vehicles/vehicles.json`.
So an install made from repository sources, or from that release, cannot contain the 132 canonical starfighters. How this installation was
deployed is not known. Correction: build with the release builder and install that output with Foundry closed, keeping a backup of the old folder.

## Still open
- Mentor class lookup reports no class items although the exported actor has one (`ActorItemIndex` → `ClassesDB.get`); cause not traced, and not shown to be id related.
- The 18 excluded Store items have not been listed.
- World migration tool, reference rewriter and build-failure gate are not written; they follow approval of this mapping.

## Decisions needed from the owner
1. Approve this mapping scheme and the source rewrite (a dedicated PR).
2. Approve writing the GM-run world migration; it runs only when you start it, after a world backup.
