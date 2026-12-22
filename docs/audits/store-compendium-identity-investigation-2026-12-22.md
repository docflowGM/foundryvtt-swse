# Store / compendium document identities — repository-side investigation (2026-12-22, PR #1254)

**Status: root cause strongly indicated but NOT live-confirmed. Merge-relevant: live Store purchasing from the affected packs is expected to fail closed until confirmed and migrated.** No migration has been performed; one needs owner approval.

## 1. Census (from the committed NeDB sources, `system.json` packs)

| | Count |
|---|---|
| Item / actor packs read | 68 declared (66 NeDB, 2 LevelDB source dirs) |
| Top-level documents | 6,232 |
| Ids that are not Foundry's 16-character alphanumeric form | **1,229** in **33 packs** |
| Embedded items in actor packs (`npc`, `heroic`, `nonheroic`) | 35,258, all with valid ids |
| Repository occurrences of an affected id | ~33,700 tokens of 811 distinct ids: data, audits, generated docs, tests, actor-pack source references |

Affected packs, all ids invalid unless a fraction is given:
- every weapon, armor and equipment pack;
- `species` (161);
- `forcepowers` 41/65;
- `talents` 9/1,187 and `talent_trees` 1/177 (32-character hex ids);
- lightsaber crystals and accessories, `vehicle-weapons`, `vehicle-weapon-ranges`, `special-abilities`, `medicalsecrets`, `extraskilluses` 5/145, `sample-active-abilities`.

Examples: `weapon-war-sword`, `species-twi-lek`, `fp_ballistakinesis`, `9fe73a3703fa45fca628fd43cae6bf7f`.

## 2. Evidence chain

1. `tools/release/build-packs.mjs` compiles each `packs/<name>.db` into LevelDB with Foundry's own CLI, keyed by the source id (`!items!weapon-war-sword`). So the slug reaches Foundry unchanged; Foundry's runtime document validation decides what happens to it.
2. Foundry's data model (v13 type definitions, `@league-of-foundry-developers/foundry-vtt-types` 13.346): `_id` is a `DocumentIdField` with initial value `null`, nullable, validated as a "valid 16 character UID" (`foundry.data.validators.isValidId`).
3. The live error (Foundry 14.361) reports the War Sword index entry with an `_id` **field present but no usable value**, and no Collection key (`STORE_CATALOG_INDEX_ENTRY_WITHOUT_ID ... key n/a, fields: _id,name,...`). That is what a validator that nulls an invalid id would produce. War Sword was simply the first entry the old atomic loader met.
4. `SpeciesRegistry._loadFromCompendium` already counts species with a **NULL id** (`nullIdCount`) and falls back to indexing by name. That's why species selection keeps working while every species id is a slug.
5. Packs with valid ids (classes, feats, most talents) load normally in the same live session; Knack resolves as `Compendium.foundryvtt-swse.talents.Item.ac6baadb9d65ff7f`.

**Not established from here:** the exact Foundry code path that nulls the id (the docs site is not reachable from this environment), or whether v13 behaves the same as v14.

## 3. Impact if confirmed

- **Store:** every weapon, armor and equipment source reports its identities as unreliable. With PR #1254's fault isolation the Store opens and other sources stay purchasable, but stock from those packs cannot be bought (fail closed, by design). **That is most of the Store.**
- **Galactic Profiles / starting equipment:** item references into those packs resolve by pack + id. They can fail the same way, or fall back where a name fallback exists.
- **Actor packs:** source references to slug ids (`Compendium.foundryvtt-swse.weapons.Item.<slug>`) would not resolve.
- **Species, force powers:** keep working through name fallbacks where those exist; any id-keyed lookup is fragile.
- **Code literals keyed by slug,** e.g. `SPEED_RESTRICTION_EXEMPT_ARMOR['armor-cortosis-gauntlet']` (matched against the item's source id), must follow any migration.

## 4. Live confirmation procedure (Foundry console, GM, v13 and v14 separately)

```js
const p = game.packs.get('foundryvtt-swse.weapons-simple');
const idx = await p.getIndex();
console.table(idx.contents.slice(0, 5).map(e => ({ _id: e._id, name: e.name, uuid: e.uuid })));
console.log('index size', idx.size, 'keys', [...idx.keys()].slice(0, 5), 'invalid', p.invalidDocumentIds?.size);
console.log('isValidId(slug)', foundry.data.validators.isValidId('weapon-war-sword'));
const sp = game.packs.get('foundryvtt-swse.species'); const si = await sp.getIndex();
console.log('species sample', si.contents.slice(0, 3).map(e => e._id));
```

| Result | Meaning |
|---|---|
| `_id` null/undefined and `isValidId` false | **Confirmed.** Approve the migration in §5. |
| `_id` equals the slug | Root cause is elsewhere: capture the exact error, re-open the investigation. |

## 5. Migration plan (prepared, NOT executed; owner approval required)

1. **Deterministic new ids:** `newId = base62(sha256("foundryvtt-swse:" + pack + ":" + oldId))`, first 16 characters. Fail the build on any collision, across packs too. Reproducible and reviewable.
2. **Keep provenance:** store the old id on each document (`flags.foundryvtt-swse.legacyId`, kept for one major version) and commit the full mapping table `data/migrations/compendium-id-map-<date>.json`.
3. **Rewrite references in the repository**, driven by the mapping table, never by text heuristics:
   - pack sources (top-level `_id`; `Compendium.foundryvtt-swse.<pack>.Item.<old>` UUIDs inside actor packs);
   - `data/**` (canonical, store, galactic-profiles, weapons, nonheroic);
   - code literals (e.g. `SPEED_RESTRICTION_EXEMPT_ARMOR`);
   - test fixtures.
   
   Generated docs are regenerated, not hand-edited.
4. **Existing worlds:** a world migration (existing migration framework, GM only, versioned) rewrites `_stats.compendiumSource` / `flags.core.sourceId` on world actors' items and world items through the mapping table. Embedded documents keep their own ids. Prompt for a world backup first; the migration refuses to run without the mapping table.
5. **Rollback:** the mapping table is two-way. A reverse world migration restores the old source references; the release can be reverted to the previous pack build.
6. **Tests:**
   - build fails on any invalid id or collision;
   - every reference in the repository resolves through the map;
   - Store catalog health reports zero unreliable sources on a Foundry-shaped index;
   - a world-migration round trip on a fixture actor;
   - the existing Store, Galactic Profile and species suites still pass.
7. **Scope:** about 1,229 documents and about 33,700 token occurrences (811 distinct ids). This is a dedicated, owner-approved workstream and PR, not part of PR #1254.

## 6. What PR #1254 already guarantees

- Fault-isolated catalog: one bad source does not blank the Store.
- Fail-closed purchasing: no unverified identity is ever sold; no invented ids.
- The catalog health view names the unreliable sources for the GM.
- Automated tests cover purchases from unaffected sources (`store-v2-*`, `store-catalog-*`).

## 8. Live result supplied by the owner (Foundry 14.361), added after this investigation

`weapons-pistols` / `weapon-heavy-blaster-pistol`: index id and UUID carry the slug; every document retrieval route returns `id: null, uuid: null`.
This confirms the index-to-document identity failure for that record. The validator mechanism is still inferred. See `compendium-identity-recovery-plan.md`.
