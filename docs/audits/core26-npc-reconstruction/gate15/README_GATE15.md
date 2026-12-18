# Core 26 - Gate 15 transfer package

**Scope:** Source-verified Force-power and Linguist entitlement reconciliation for the 26 non-droid Core Rulebook NPCs. **Evidence only.** No production compendium, Actor or GitHub mutation and no claimed Foundry runtime certification.

## Inputs

- **Required:** The previously supplied Gate 14 ZIP, extracted alongside this package as a directory named `gate14`. The builder consumes `gate14/output/CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json` and requires its SHA-256 to be exactly `fccad8ba3950690bd3eed91510fca62f759063579af6e0db28bd78b656d87f41`.
- Gate 15 `data/core26_gate15_source_assertions.json`: verified printed Core Rulebook excerpts, powers/repeat counts, known languages, and published scores. PDF page = printed page + 1 for these source pages.
- Gate 15 `data/core26_gate15_verified_catalog_index.json`: read-only current GitHub pack identity index, matching source names to canonical Item names and IDs; records historical/main blob SHAs. This index **is not** the full canonical Items.
- Optional Core PDF (`Star Wars Saga Edition.pdf`) and OCR TXT (`Core Rulebook_djvu.txt`) for source hash verification.

## Rebuild (from the `gate15` directory)

```bash
python tools/build_gate15.py --gate14-root ../gate14 --out output
python -m unittest discover -s tests -p 'test*.py' -v
```

With your original Core sources attached:

```bash
python tools/build_gate15.py --gate14-root ../gate14 --source-pdf '/path/to/Star Wars Saga Edition.pdf' --source-txt '/path/to/Core Rulebook_djvu.txt' --out output
```

With a **full local checkout pinned exactly to the verified December 17 main commit**, also pass `--repo /path/to/foundryvtt-swse`. The guard checks Git HEAD and exact Git blob hashes for the six watched pack/data files. This is **only** a read-only consistency check, **not** live Actor hydration.

Example Windows repository location:

```text
C:\Users\Owner\Documents\GitHub\foundryvtt-swse
```

## Output files

- `CORE26_GATE15_FORCE_ENTITLEMENTS.json` - six Actor-level feat grant quotas and printed suite source clauses.
- `CORE26_GATE15_FORCE_INSTANCES.json` / `.csv` - all **60** individual Force-power suite instances, including repeat copies and their canonical pack identities. Every candidate embedded owned ID is deterministic, but nothing has been materialized into an Actor.
- `CORE26_GATE15_LANGUAGE_ENTITLEMENTS.json` - five Linguist Actor-level profiles and aggregate grant accounting.
- `CORE26_GATE15_LANGUAGE_ENTRIES.csv` - all **34** printed known-language slots, including **five unnamed** and **three source-language alias proposals**. Languages persist to `system.languages`/`system.languageIds`; no owned language Items should be forged.
- `CORE26_GATE15_MASTER_QUEUE.json` / `.csv` - 26-Actor Gate 14 summary plus new Gate 15 readiness fields. This extends, **does not replace**, the full Gate 14 source-of-truth queue.
- `CORE26_GATE15_BLOCKER_LEDGER.json` - 11 source/catalog review rows: 3 Dark Rage instances needing ID-shape hydration validation, 3 language alias instances, 5 unspecified language choices. These do **not** overwrite the previous 10 Gate 14 feature blockers.
- `CORE26_GATE15_REPO_DRIFT.json` - historical vs verified `main` SHAs and guard status.

## Fail-closed limits

1. The original Gate 14 manifest is read-only and fingerprint-checked. The script never creates/edits a Foundry Actor or changes a compendium.
2. A full raw sourcebook PDF hash comparison can be performed with the `--source-pdf` argument. Source records were manually checked against rendered relevant pages, not automatically reconstructed from OCR.
3. Exact mapping from a printed power suite *to a particular repeat of Force Training* is not stated by the book. `bookkeepingAssignedFeatOwnedId` is a deterministic staging allocation. Do not treat it as a source-proven historical feat choice.
4. Source power names matching current catalog definitions does not prove that `Compendium.foundryvtt-swse.forcepowers.<id>` can be hydrated in Foundry. Particularly, the current Dark Rage `_id` is `fp_darkrage`.
5. Source Known Languages can be counted, but printed `Bothan` and `Gungan` do not exactly match the catalog's `Bothese` and `Gunganese`, and Crime Lord's five extra language names are unstated.
6. Existing planned feat/talent ownership, physical ownership, BAB diagnostics, and unresolved feature blockers stay untouched. Do not activate `system.npcProfile.calculationMode='progression'` before actual Actor construction is certified.

See `CORE26_GATE15_REPORT.md` for full findings and regression/next-gate acceptance criteria.
