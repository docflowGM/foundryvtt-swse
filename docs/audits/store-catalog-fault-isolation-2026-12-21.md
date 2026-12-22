# Store catalog fault isolation and the War Sword failure (2026-12-21)

## Live symptom
`STORE_CATALOG_INDEX_ENTRY_WITHOUT_ID: foundryvtt-swse.weapons-simple (entry "War Sword", key n/a, fields: _id,name,type,img,folder,sort,uuid,system)`
on Foundry 14.361. The loader threw on the first unverifiable entry, so the whole Store closed.

## Fix in this PR (owner direction: fault isolation)
- `partitionIndexEntries` resolves each entry independently. An entry without a verifiable identity is quarantined with
  `{ pack, name, code, reason, sourceIdentity }`, and the rest of its pack loads. Two entries claiming one identity are both excluded.
  Nothing is renamed, re-identified or matched by name.
- `isSystemicIndexFailure` judges a pack's failure to be systemic when nothing verified, or when at least half the entries failed
  (minimum two). A systemic pack is marked `unavailable` and none of it is offered. A healthy pack with silently missing stock is never
  shown.
- Missing or wrong-type packs, a failed `getIndex`, or unavailable droid certification each make that source `unavailable`. Only when
  no source loads is the catalog unavailable (`STORE_CATALOG_UNAVAILABLE`).
- `metadata.sources`, `metadata.quarantined` and `metadata.health` (`ok` / `partial` / `degraded`) feed a compact notice on the Holopad
  Store surface. Players see counts and Retry. The GM also gets the per-source reason and the excluded items, plus a one-time
  notification.
- Purchase identity is unchanged: `hydrateStoreListing` still refuses a source record whose id, type or name differs.

## Suspected root cause (needs one live check)
The key is `n/a` and the `_id` field is present but unusable. That is consistent with Foundry rejecting the pack's slug document ids
(`weapon-war-sword`; Foundry ids are 16 alphanumeric characters) and nulling them in the index. Every entry then collapses onto a
`null` key, and the last one written survives, which would be War Sword. If that is what happens, the new loader reports
`weapons-simple` as **unavailable: identities unreliable** instead of crashing. The other packs load only if their ids survive.

1,229 documents in 35 packs use slug ids (all species, every weapon, armor and equipment pack, and others). Re-identifying them is a
canonical identity migration: every UUID reference in data, profiles, Store certification and existing world actors changes. It
needs owner approval and is **not** done here.

Run this in the Foundry console (read-only) to confirm or refute:

```js
const p = game.packs.get('foundryvtt-swse.weapons-simple'); const idx = await p.getIndex();
console.log(game.version, idx.size, [...idx.keys()].slice(0, 5), [...idx.values()].slice(0, 3).map(e => e._id));
```

If `idx.size` is 1, or the keys or `_id` values are `null`, the slug-id hypothesis holds and the id migration is the real repair.
