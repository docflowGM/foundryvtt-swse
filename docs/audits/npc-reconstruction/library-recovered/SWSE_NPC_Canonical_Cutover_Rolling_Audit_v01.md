# SWSE V2 - NPC Canonicalization and Clean-Cutover Program

**Rolling audit and Claude implementation handoff: v0.1**  
**Prepared:** 2026-11-27  
**Repository:** `docflowGM/foundryvtt-swse`  
**Audited ref:** `refactor/v2-architectural-realignment` (read-only GitHub connector fetches)  
**Related PR:** #1186, stacked on #1185, both still open at inspection  
**Status:** Preliminary Phase 0 source-data and architecture audit; NOT a complete sourcebook or active-LevelDB census; no changes pushed, no tests run, no Foundry testing.

> **Important for Claude:** The refactor branch is being edited concurrently. Re-check the ref and current HEAD before acting. The code search tool searched `main`; all file-level assertions below were rechecked by fetching the specified paths from the refactor branch. This plan is evidence, not authorization to overwrite Claude's active architectural work or to edit production packs. Add dated checkpoints instead of overwriting unresolved findings.

## Executive recommendation

Rebuild **published NPC data** from primary SWSE sourcebooks, without writing a second class, feat, talent, equipment, combat, skill, derived-stat, or actor engine. Preserve the existing **published statblock versus calculated progression** distinction. Use one canonical published-NPC source registry, produce runtime compendium records as generated artifacts, and perform a controlled cutover only when completeness, mechanics, and live Foundry behavior have separate evidence.

**Do not patch 839 old JSON records piecemeal as if they were truth.** Use them as discovery and regression inputs. Do not throw away prior verified weapon-profile evidence or V2 NPC progression fixes.

## 0. Snapshot and limits

- `main` is the default branch. The refactor branch existed on inspection.
- `compare main...refactor/v2-architectural-realignment` returned `ahead_by=203`, `behind_by=0`. This is a moving branch; counts can change.
- Current-HEAD SHA was not obtained from the available connector. File-level blob SHAs were obtained via `fetch_file` with explicit ref.
- Source JSONs were parsed directly from the refactor branch by the GitHub connector.
- No direct inspection of the running Foundry LevelDB packs was possible in this session. Historical `.db` audits are not a reliable substitute.
- The uploaded TXT books are useful for search. Printed PDF pages remain the primary authority for final per-field certification; book-by-book PDF review is **not** performed in this document.

## 1. Measured JSON source census (verified in refactor branch)

| Measure | `data/heroic.json` | `data/nonheroic.json` |
|---|---:|---:|
| Top-level entries | **405** | **434** |
| Unique normalized names within file | 405 | 434 |
| Entries with any positive `Class Levels` value | 393 | 311 |
| Entries with positive `Nonheroic Level` | 50 | 250 |
| Entries with BOTH class levels and nonheroic levels | 39 | 152 |
| Entries with class keys including descriptive words such as `Medium`/`Human` | 4 | 153 |
| Entries lacking one or more of the six **fields** by key presence | 0 | 25 |
| Entries without any populated melee/ranged weapon fields | 3 | 25 |
| Entries without any populated feat list | 0 | 25 |
| Entries with populated talents | 392 | 309 |
| Entries with populated gear | 399 | 431 |
| Entries with populated Force powers | 151 | 69 |
| Entries with `Feats :` in a feat list element | **405** | 0 |
| Entries with `Talents :` in a talent list element | **392** | 0 |
| Entries with `Skills :` in trained skill list | **403** | 0 |
| Feat *rows* with nested parentheses | 136 | 78 |
| Entries with populated `Base Attack Bonus` key | 403 | 0 |
| Top-level `Source` or `source` keys | 0 | 0 |

**Interpretation guardrails:**
- The numbers describe these **two JSONs only**, not all published SWSE NPCs, and not necessarily what currently exists in LevelDB.
- The 311 `Class Levels` records in a file called `nonheroic.json` are **not necessarily illegal**. They demonstrate that file location is an unreliable classification authority. Some actors intentionally combine Nonheroic with heroic classes; others may be badly scraped or mislabeled. Resolve from the actual printed class progression.
- A missing Constitution for a droid can be mechanically correct. Never auto-fill to 10 merely because the six-field completeness test fails.
- An NPC without listed weapons, talents, or feats may be valid; report absence against source, not as an automatic error.
- No normalized cross-catalog name duplicates appeared in these two JSON files, but this does not rule out same-person variants, reprints, duplicate compendium documents, or duplicates with different names.

**Additional discovery source:** `data/nonheroic/nonheroic_templates.json` contains 125 entries (separate data source; do not naively add to the 839 as unique published NPCs). At least some entries carry `swse.fandom.com` URLs; such material is useful for discovery but is **not primary published authority**. `data/nonheroic-templates.json` provides starter templates and should not be mixed with the published-NPC registry.

### Concrete problematic records / parsing evidence

- `181st Imperial Pilot` is in `data/nonheroic.json` with `Class Levels: {"Medium Human Soldier":7,"Ace Pilot":5}` and `Nonheroic Level:0`. This is a clear sign that class text needs structured extraction and a book-page check; the file/category cannot authorize a Nonheroic identity.
- `501st Legion Stormtrooper` is also in the nonheroic JSON and combines `Nonheroic Level:9` with `Soldier:1` and `Elite Trooper:2`. A correct model must support mixed advancement; it must not erase either track.
- `"Bantha" Rawk` has `Feats : Deadeye` and `Talents : Disruptive` as first array entries. The present importer does not generally remove those prefixes before canonical matching.
- `Skill Training (Knowledge (Bureaucracy))` appears in source arrays. A single-level parenthetical regex is insufficient to reliably parse nested feat choices.
- `181st Imperial Pilot` has several distinct attack clauses including Rapid Shot and Double Attack, which must not be compressed into one generic weapon item or one generic attack formula.

## 2. Current V2 paths and responsibility audit

All links below target the inspected branch. Line references should be revalidated after new commits.

| Responsibility | Observed source | Finding / needed action |
|---|---|---|
| Registered compendium packs | [`system.json` L802-867](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/system.json#L802-L867) | `heroic`, `nonheroic`, `npc`, `droids`, `beasts` are registered Actor packs using **directory** paths (`packs/heroic`, etc.). Verify real LevelDB records and build output, not just `.db` text. |
| Live JSON browsing | [`npc-template-data-loader.js` L55-133](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/core/npc-template-data-loader.js#L55-L133) | Nonheroic loader reads `data/nonheroic.json` and labels every entry nonheroic; heroic loader reads `data/heroic.json` and labels every entry heroic. Template IDs are `nonheroic-${index}` / `heroic-${index}` (unstable when ordering changes). |
| NPC world import | [`npc-template-importer-engine.js` L289-395](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/import/npc-template-importer-engine.js#L289-L395) | Builds actor from raw JSON, applies generic defaults, directly `Actor.create()`s it; uses ActorEngine for embedded item creation. Review governed creation and cleanup boundary. |
| Ability fallback | [`npc-template-importer-engine.js` L397-448](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/import/npc-template-importer-engine.js#L397-L448) | Missing scores become 10 in both attributes and abilities; prospective source certification must explicitly flag missing/inapplicable rather than fabricate. |
| Level & defense fallback | [`npc-template-importer-engine.js` L449-487](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/import/npc-template-importer-engine.js#L449-L487) | Imported class history is a descriptive label; unknown level defaults to 1; defenses default to 10. This is not a certified V2 progression history. |
| Feat, talent, skill, gear materialization | [`npc-template-importer-engine.js` L492-745](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/import/npc-template-importer-engine.js#L492-L745) | Imports weapon attack strings and reference-only feat/talent/power/gear items. Some feat choice metadata is looked up by name; no trained-skill materialization is shown in this path. Needs exact canonical IDs, benefits, scope and validation. |
| Attack profile hydration | [`nonheroic-damage-profile-hydrator.js` L1-330](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/import/nonheroic-damage-profile-hydrator.js#L1-L330) | Reuse the existing attack profile pipeline, but its matching needs stronger source-identity and exact-attack-clause disambiguation. Some `manualRequired` Lane A records are intentionally wireable under strict shape restrictions; do not confuse that with page certification. |
| World-actor damage repair | [`npc-damage-hydration-hooks.js`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/import/npc-damage-hydration-hooks.js) | Existing fallback chain: source-backed profile, exact compendium weapon override, Force/bespoke fallback. Audit which paths are runtime-active and whether missing information becomes silent success. |
| NPC mode authority | [`npc-mode-adapter.js`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/actors/npc/npc-mode-adapter.js) | Already models explicit statblock vs progression authority, identity conflicts and mixed class tracks. Preserve rather than replace. |
| NPC legal review | [`NpcLegalReviewEngine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/npc-legal-review/NpcLegalReviewEngine.js) | Read-only usability vs legality review. Extend certification results here, not through new NPC-specific rules calculators. |
| Safe repair / GM approval | [`NpcReviewRepairEngine.js`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/engine/npc-legal-review/NpcReviewRepairEngine.js) | Supports controlled review, requires approval for rebuilding progression skeletons; must retain source-preservation. |
| V2 NPC derived dispatch | [`npc-actor.js`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/actors/v2/npc-actor.js) | Delegates derived work to shared character computation. Do not create separate NPC math. Verify statblock overlays are honored by actual dispatch/resolvers in Foundry. |
| Alternative import surface | [`nonheroic-units-browser.js`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/scripts/apps/nonheroic-units-browser.js) | Loads a *third* JSON: `data/nonheroic/nonheroic_units.json`; supports import-to-compendium. Must be included in consumer migration and authority retirement. |
| Source attribution tool | [`audit-npc-source-attribution.mjs`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/tools/audit-npc-source-attribution.mjs) | Its Actor-pack inputs are `packs/*.db`; refresh to authoritative registered LevelDB/export source before reusing for a current census. Generated output files were not found under the expected paths on this branch. |
| Sourcebook weapon work | [`nonheroic-lane-b-remainder.md`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/docs/audits/nonheroic-lane-b-remainder.md), [`nonheroic-lane-a-identity-tightening.md`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/docs/audits/nonheroic-lane-a-identity-tightening.md) | Strong reusable groundwork; records historical unresolved lanes and actor+weapon name collisions, including reprints/duplicates across pack copies. |

### Existing important verified behaviors to preserve

[`npc-v2-convergence-report.md`](https://github.com/docflowGM/foundryvtt-swse/blob/refactor/v2-architectural-realignment/docs/audits/npc-v2-convergence-report.md) documents previous fixes to Nonheroic class seeding, three starting feats, scoped repeatable feats, pending-INT skill entitlement, class-level accounting, transition safeguards, and imported-statblock conversion/reversion. That report explicitly certifies **offline tests at most**, not Foundry.

**Do not reimplement the nonheroic starting-feat rules.** The existing model/validator is the rules authority for generated Nonheroic NPCs, with any pending rules decisions tracked separately. **Do not force printed statblock NPCs into legal level-one character creation** in order to reproduce an author-entered attack bonus.

### Pack format and stale-evidence hazard

The current branch's `system.json` uses LevelDB directory paths. Fetches of `packs/heroic.db`, `packs/nonheroic.db`, and `packs/npc.db` returned zero-length content on the inspected ref; the `droids.db` and `beasts.db` legacy files still contain NeDB records. A June 2026 diagnostic describes large populated `.db` and LevelDB packs then, but that older picture is demonstrably not an authoritative snapshot of the **current** refactor branch. The generated July nonheroic coverage report also predates later profile promotions; its `covered=4` statistic is historical, not an accurate current runtime coverage number.

**Gate for new census:** inspect real registered LevelDB content via a Foundry-compatible export or the repository's current pack build pipeline; reconcile generated source -> exported pack -> active Foundry pack by stable ID and count. Do not use legacy `.db` file size as proof of content presence or absence.

## 3. Confirmed integration defects / risks

| ID | Priority | Finding | Evidence level | Required resolution |
|---|---|---|---|---|
| NPC-DATA-001 | Critical | Published identities have no structured book/page provenance in the 839 main JSON records | Direct parsed JSON | Sourcebook index and per-record evidence; no auto-certified anonymous entries. |
| NPC-DATA-002 | Critical | File grouping is used as NPC kind; mixed/heroic-class records exist in nonheroic JSON | Direct parsed JSON + loader code | Infer class track only from source-certified structured levels; pack/category is presentation, not truth. |
| NPC-MECH-003 | Critical | Imported talents and gear are reference-only; feats often reference-only and can fail registry matching | Importer code | Resolve canonical identities and attach functional rule data/links or explicitly block mechanic certification. |
| NPC-MECH-004 | High | Trained skill selections are not materialized in examined JSON import path | Importer code and source fields | Canonical trained-skill grants and validation; no separate skill calculator. |
| NPC-MECH-005 | High | Raw prefixes and nested scope text risk failed feat/talent identity | JSON census + importer regex | Source normalization with lossless raw retention; canonical ID and scoped choice resolution. |
| NPC-STAT-006 | High | Missing values become generic 10/1/0/HP defaults without provenance | Importer code | Replace certification-critical defaults with typed missing/inapplicable/unknown outcomes. |
| NPC-ATK-007 | Critical | Distinct attack clauses/modes may be collapsed or hydrated through coarse raw-name matching | Existing historical audits + runtime hydrator | Stable source attack-row identity, explicit mode/variant/weapon-instance linkage, exact matching, fail closed on ambiguity. |
| NPC-SSOT-008 | High | Import uses direct `Actor.create()` and `actor.delete()` while embedded updates use ActorEngine | Importer code; architectural boundary not yet finalized | Review and route world creation/cleanup through current governed actor/transaction contract, without inventing a competing actor mutation API. |
| NPC-PACK-009 | Critical | Historical `.db` census is misaligned with current `system.json` LevelDB registrations | Direct branch inspection | New authoritative pack census and reproducible compendium build. |
| NPC-CONS-010 | High | Separate importer/browsers and JSON sources can remain competing live catalogs | Source/consumer trace | One canonical source with generated projections; migrate every consumer, then retire old paths. |
| NPC-MODE-011 | High | Published-statblock and generated progression mode can drift | Existing mode system, live behavior unverified | Tests for exact print preservation, progression legality and explicit conversion/reversion. |
| NPC-SCOPE-012 | Medium | Official publication vs community/wiki/adventure content are intermingled in discovery sources | `nonheroic_templates.json` URLs and historic audit buckets | Classify provenance and source eligibility; separate unofficial/homebrew. |

`Critical` prioritizes cutover blockers; these are **not all confirmed runtime failures**. Evidence that a path can fail is different from proof that a given live actor has failed. Preserve this classification in follow-up work.

## 4. Source identity and provenance contract (proposed)

**One canonical NPC source registry** under a new, explicitly approved data path (suggest `data/npc-canonical/`). The registry stores source facts, not copied derived actor documents. Compendium LevelDB packs and browse-index JSON are generated outputs, not second edit authorities.

Required identities:

1. **Publication identity (`sourceStatblockId`)**: stable identifier for book/printing/printed page/entry and variant discriminator. Not just name, JSON row index, or Foundry `_id`.
2. **Fictional identity (`entityId`)**: optional grouping for e.g. one character printed at several periods/levels. Same entity does not imply same mechanical statblock.
3. **Version/reprint relationship**: distinguishes verbatim reprints, corrected errata, different levels, alternate gear and era variants.
4. **Attack-row identity (`attackProfileId`)**: stable *within* a statblock; link weapon instance, original printed clause and local clause index. Multiple rows of the same weapon must remain separately addressable.
5. **Canonical mechanical identities**: actual exact feat/talent tree/feat choice/class/species/weapon/armor/Force IDs from their existing V2 authorities, never fuzzy-name fallback as certification evidence.
6. **Pack projection identity**: deterministic output ID and old-to-new crosswalk for compendium importers and optional existing world actors.

Every certified field should carry: `raw`/printed representation, parsed normalized value, `sourceRef` (book + printed page + entry + section/line locator), evidence type, verification status, optional errata reference, canonical identity reference, and a discrepancy/explanation if printed and derived values disagree.

Suggested statuses: `unreviewed`, `extracted`, `print_verified`, `identity_resolved`, `mechanics_reconciled`, `runtime_tested`, `blocked`. Do not collapse them into a single `certified` boolean. Explicitly distinguish `not_printed`, `inapplicable` (e.g. droid Constitution), `unknown`, `conflicting`, and `verified`.

### Proposed compact schema (illustrative; do not copy directly into production without schema reconciliation)

```json
{
  "sourceStatblockId": "publication-id:page:entry:variant",
  "entityId": "optional-common-identity",
  "publication": {
    "bookId": "canonical-book-id",
    "printedPage": null,
    "pdfLocator": null,
    "entryLabel": "printed heading",
    "officiality": "official-published"
  },
  "identity": {
    "name": "published NPC name",
    "speciesRef": null,
    "category": "heroic|nonheroic|mixed|special",
    "authorityMode": "published-statblock"
  },
  "mechanics": {
    "classLevels": [],
    "abilities": {},
    "trainedSkillRefs": [],
    "featSelections": [],
    "talentRefs": [],
    "forcePowerRefs": [],
    "ownedEquipment": [],
    "attackProfiles": []
  },
  "printedValues": {
    "hp": null,
    "defenses": {},
    "bab": null,
    "skills": {},
    "attackBonuses": []
  },
  "provenance": {
    "fields": {},
    "reprintOf": null,
    "errata": []
  },
  "audit": {
    "source": "unreviewed",
    "identities": "unreviewed",
    "mechanics": "unreviewed",
    "runtime": "unreviewed",
    "issues": []
  }
}
```

**Copyright hygiene:** preserve technical stats and compact locators; do not indiscriminately publish entire sourcebook pages or large verbatim text excerpts into repository data.

## 5. Authority architecture for published and generated NPCs

```mermaid
flowchart TD
  B[Primary SWSE books and errata] --> S[Canonical NPC source records]
  S --> R[Exact registry identity resolver]
  R --> P[Pack build and validator]
  P --> C[Generated LevelDB and browse projection]
  C --> I[Existing NPC importer]
  I --> A[Governed Actor creation and ActorEngine mutations]
  A --> M{Mode authority}
  M -->|Published statblock| O[Preserve printed baseline and explicit exceptions]
  M -->|Generated progression| D[Canonical progression and DerivedCalculator]
  O --> G[Shared skills, combat and Force resolvers]
  D --> G
```

- **Published statblock:** retains sourcebook HP, defenses, attacks and listed skill totals as printed baselines or explicit source-backed exceptions. Runtime combat still applies relevant temporary conditions, cover, feat/talent riders, and current state through canonical resolvers. Never alter global BAB/damage formulas just to match a single printed NPC.
- **Generated/leveled NPC:** uses canonical class advancement and prerequisites through ProgressionEngine, ActorEngine, DerivedCalculator and existing feature authorities. Nonheroic/heroic mixed advancement stays intact.
- **Converted published NPC:** conversion is an explicit GM action with immutable source snapshot, visible drift preview, confirmation, and reversible migration under the existing NPC mode adapter and review system.
- **Equipment:** raw printed attack clauses are not generic weapon properties. Associate canonical weapon inventory with 1:N attack-mode profiles. Initial published inventory is a source grant to ActorEngine, not a pretend purchase through TransactionEngine. Gameplay trades and paid customization use TransactionEngine -> ActorEngine.
- **NPC generation:** creative NPC generation is a separate consumer of canonical mechanics and NPC source templates. It must not silently alter the provenance or identity of a published NPC.
- **Beasts and droids:** maintain their specialized canonical catalogs; the NPC registry may cross-reference a published droid/beast NPC but must not duplicate a second mechanical record.

## 6. Phase roadmap and delivery gates

### Phase 0A - Freeze current implementation and authoritative census
- [ ] Record a specific immutable Git commit SHA; compare to concurrent Claude changes before every pass.
- [ ] Enumerate registered Actor packs and inspect real LevelDB records with a supported export; record actor counts, embedded items, schema versions, source references, and compendium hashes.
- [ ] Reconcile all discovery inputs: `data/heroic.json`, `data/nonheroic.json`, `data/nonheroic/nonheroic_templates.json`, `data/nonheroic/nonheroic_units.json`, starter templates, registered packs, other NPC sources, and any actual pack-build manifests.
- [ ] Inventory UI entry points, data loaders, compendium consumers, importers, automation hooks, and NPC generators. Identify each currently reachable path.
- [ ] Inventory previously published NPC records and all book/official-adventure/web entries; record missing published statblocks separately from repo deficiencies.
- [ ] Mark historical audits `historical`, `reproducible-current`, or `superseded` only with evidence. Preserve useful unfinished work.

**Gate 0A:** reproducible enumerations of source entries, active pack entries, duplicates, missing official entries, and all live consumers. Do not claim Phase 0 complete based on the 839 JSON count.

### Phase 0B - Canonical identity/authority specification
- [ ] Define authoritative book IDs and printed-page versus PDF-page mapping.
- [ ] Distinguish official published NPCs, official web/adventure NPCs, third-party/community, house rules, and user-generated NPCs.
- [ ] Define `sourceStatblockId`, `entityId`, `attackProfileId`, stable pack IDs and source relations.
- [ ] Adopt field-level provenance and typed missing/inapplicable/conflict statuses.
- [ ] Freeze ownership: no second rules engines; canonical records are source facts, generated packs are projections.

**Gate 0B:** no ambiguous authority or identity semantics remain before bulk extraction.

### Phase 1 - Sourcebook-by-sourcebook census and transcription
- [ ] Use TXT/OCR for locating entries; manually certify all ambiguous fields against PDF printed pages and official errata.
- [ ] Inventory all published heroic, nonheroic, mixed, droid, beast and special statblocks; classify which registry owns each.
- [ ] Extract abilities, class histories, skills, feats, talents, Force powers, defenses, HP, BAB, conditions, attacks, gear, and special qualities.
- [ ] Preserve raw attack clauses separately, including full-attack, Power Attack, Burst Fire, autofire, grenades, poison and special modes.
- [ ] Capture data discrepancies explicitly rather than editing printed numbers into mathematically plausible fiction.
- [ ] Commit each **fully audited book** with tests and provenance reports to an isolated audit branch, after owner-approved branching workflow.

**Gate 1:** 100% of scoped source claims inventoried, print-verified or blocked with an explicit reason. No invented missing feats or weapons.

### Phase 2 - Exact identity resolution
- [ ] Match every class, species, feat (including scoped repeatable choice), talent/tree, skill, power, technique, secret, equipment and armor to existing V2 registries.
- [ ] Resolve short names, alternate sourcebook names, errata, reprints and conflicts by exact scoped IDs rather than fuzzy match alone.
- [ ] Distinguish a reported author exception from a broken repository item or an actual rules conflict.
- [ ] Raise missing canonical items as separate existing-domain work, not as newly invented NPC-only item definitions.

**Gate 2:** zero unreviewed mechanically relevant references among cutover candidates; unresolved references must block mechanics certification.

### Phase 3 - Attack profiles and inventory
- [ ] Preserve `weapon-instance` versus `attack-mode/attack-row` as separate concepts. Do not create duplicate physical blasters just because the book lists Rapid Shot and regular attack rows.
- [ ] Reconcile the existing NH Lane A/Lane B and missing weapon identity audits; do not blindly trust the stale raw-marker coverage algorithm.
- [ ] Represent damage dice, attack bonuses, type, area shape, multiattack clauses, ammo, stun/ion, condition-track and status riders explicitly.
- [ ] Treat unarmed/natural attacks and innate special actions as typed mechanics rather than faking equipment items.
- [ ] Avoid runtime name-only fallback for published certified records; ambiguous matches fail closed and receive GM-readable diagnostics.

**Gate 3:** each printed attack clause has a stable identity and correct resolver behavior or a documented unsupported rule, never a fabricated generic weapon.

### Phase 4 - Generated records and runtime bridge
- [ ] Build deterministic generated NPC compendium source and browse projections from canonical NPC records.
- [ ] Replace reference-only feat/talent/gear import with canonical references and functional embedded items, preserving statblock-mode printed overrides.
- [ ] Materialize trained skills through canonical skill authority; avoid separate NPC-specific skill math.
- [ ] Use governed actor creation/mutation/rollback and idempotency on import; no partially created actors or duplicate embedded items on retry.
- [ ] Wire `NpcLegalReviewEngine`, `NpcReviewRepairEngine`, NPC mode adapter, V2 sheets and combat resolvers to certified provenance and error flags.
- [ ] Define explicit behavior for missing source-derived mechanics; never call placeholder-only NPCs fully certified.

**Gate 4:** source actor -> imported world actor parity across abilities, skills, classes, feats, talents, Force, gear, attacks, defenses and source flags.

### Phase 5 - Independent certifications and regression tests
- [ ] **Source fidelity**: exact printed/source-backed values and citations.
- [ ] **Registry integrity**: no invalid canonical IDs or unresolved scopes; talent tree identity is right.
- [ ] **Progression legality**: generated NPC routes obey acquisition/prerequisites; printed exceptions remain explicit.
- [ ] **Runtime behavior**: attacks, areas, damage, skills, Force, modifiers, conditions, equipment and sheet actions actually work.
- [ ] **V13**: LevelDB pack load, duplicate IDs, actor world instantiation, export/import and permissions verified in actual Foundry.

**Gate 5:** every published entry has a passed/blocked record, with 100% reviewed; no substituted blanket pass from a small sample. Live Foundry passes are recorded separately from offline tests.

### Phase 6 - Shadow publishing, clean cutover, and retirement
- [ ] Generate shadow NPC compendiums and a source -> output manifest with counts, checksums, ID maps and unresolved list.
- [ ] Validate all consumer entry points against shadow packs. Compare representative raw versus new actors, then run the entire automated per-NPC validator.
- [ ] Decide one release-wide switch of active published NPC authority; keep prior packs as archived evidence, never as active competing production fallback.
- [ ] Preserve a controlled world-actor opt-in remap or clearly document that already-imported world actors stay unchanged.
- [ ] Retire obsolete JSON maintenance paths, direct source-file loaders, legacy flat JSON heuristics, stale marker matchers and duplicate producer scripts after consumer parity.
- [ ] Publish migration, roll-back, and provenance audit documentation.

**Gate 6:** one canonical source and generated pack pipeline, no competing live catalog, validated consumer coverage and a reversible operational cutover.

## 7. Book order

Choose based on the initial census; provisional order:

1. **Core Rulebook** - baseline Nonheroic and source/engine assumptions.
2. **Threats of the Galaxy** - dense heroic, nonheroic, creatures, and droids; broad test corpus.
3. **Clone Wars Campaign Guide** - military mixed-class and named characters.
4. **Knights of the Old Republic Campaign Guide** - Force classes, prestige and earlier eras.
5. **Force Unleashed Campaign Guide** - Imperial and Force use.
6. **Rebellion Era, Legacy Era, Jedi Academy, Scum and Villainy, Galaxy at War, Galaxy of Intrigue, Unknown Regions** - sequence by census coverage and dependency readiness.
7. **Starships of the Galaxy / Scavenger's Guide to Droids** - register relevant NPC claims with existing droid/vehicle authorities, avoiding duplicate materialization.
8. **Official web, adventures and other user-authorized sources** - distinct provenance classes; no wiki-only certification.

This is an execution order, not a claim that every book contains the same kind/number of NPCs. Each completed book gets a commit and a machine-readable coverage record.

## 8. Required regression suite (minimum)

1. Heroic JSON prefix case: `Feats : Deadeye` and `Talents : Disruptive` normalize to exact published identities, with original text retained for evidence.
2. Nested scoped feat: `Skill Training (Knowledge (Bureaucracy))` resolves to its base feat and exact selected skill, with no parenthetical truncation.
3. Nonheroic JSON with heroic class: `181st Imperial Pilot` is **not** forced to Nonheroic solely because of the catalog filename; malformed class labels are reported until print verification.
4. Mixed Nonheroic/heroic: `501st Legion Stormtrooper` retains all source-certified class levels, feat rules and statblock mode.
5. Missing droid Constitution remains `inapplicable` if mechanically appropriate, not a fabricated 10.
6. Raw `Trained Skills` selections survive import as correct canonical skill state and totals.
7. Printed feat/talent rules are runtime-recognized, not merely descriptive placeholder items.
8. One owned rifle can produce multiple printed attack profiles (standard, Rapid Shot, Burst Fire/Double Attack) without duplicate physical inventory.
9. Grenade and autofire metadata includes area/attack shape and effect riders; no loss of damage-vs-condition semantics.
10. Same-name NPC reprint and alternate-level version remain separate source records but linked by `entityId`.
11. Published NPC plays using printed statblock baselines; generated NPC uses canonical derived math; explicit conversion previews drift and reverts exactly.
12. Actor creation failure after some embedded item writes leaves no silent partial world actor; retry is idempotent.
13. Packs generated from certified source data match manifest IDs, count and digest; V13 loads correct registered LevelDB packs.
14. JSON reorder does not change canonical NPC IDs or break importer references.
15. No live consumer reads the obsolete parallel catalog after cutover; fail-closed on missing canonical record.
16. Source fidelity, mechanics completeness and runtime certification are tracked independently per record.
17. All 839 legacy JSON records are explicitly crosswalked, retired, or classified out of scope; no silent record loss.
18. Combat, actor, inventory, Force, skills and money operations continue to obey their existing V2 SSOT ownership boundaries.

## 9. Pending decisions (owner input only where truly necessary)

- Scope: official published books only, or also official adventures, web enhancements, and licensed digital supplements? Community wiki is discovery evidence, not independent authority.
- Handling printed authorial errors: preserve printed value, apply official erratum, or create opt-in GM correction? Proposed default: preserve printed/errata authority and record discrepancies.
- Published versus generated NPC default selection in UI. Proposed default for official catalog: `published-statblock` with explicit conversion prompt.
- Duplicate named NPCs: separate published versions and group by fictional entity; never silently overwrite versions.
- Existing world actors: leave unchanged until explicit opt-in migration or produce a controlled link remap after pack cutover.
- Specialty boundaries: published droids and beasts should be owned by their already canonical catalog; prevent second NPC-definition copies.
- V2 branch coordination: do not modify files in active Claude refactor without an agreed parallel branch integration plan.

## 10. Immediate next action for Claude (audit only)

1. Record current immutable refactor HEAD and `system.json` Actor pack declarations.
2. Export/list active LevelDB NPC Actor packs and reconcile legacy `.db` and source JSON.
3. Run or refresh the NPC source attribution tool against **authoritative active pack source** and add `data/heroic.json` / `data/nonheroic.json` (currently excluded from its JSON input list).
4. Produce `sourceStatblockId` candidates for every published sourcebook entry and a crosswalk to the 839 JSON entries and active packs.
5. Produce a **per-book missing/duplicate/unsupported status matrix**. Do not mutate production actors or compendiums.
6. Trace exact importers and consumers including NPC Template Importer, Nonheroic Units Browser, Galactic Records (verify current-branch existence), drag-drop, sidebar actions, GM tools, and generators.
7. Report all unresolved identity/authority ambiguities with exact `file:line` and sourcebook page evidence.
8. Only after owner review, request authorization for the schema and first book's source-certified production pass.

**Deliverables:** `npc-source-census.json`, `npc-pack-manifest.json`, `npc-provenance-map.json`, `npc-import-consumer-matrix.md`, `npc-identity-discrepancy-register.md`, and the updated rolling handoff. Suggested audit paths under `data/audits/npc-canonicalization/` and `docs/audits/`, but check the repo's current conventions before creation.

## 11. Rolling checkpoint log

| Date | Phase | Evidence | Tests | Status |
|---|---|---|---|---|
| 2026-11-27 | P0 preliminary | Current refactor branch JSONs, importer, registry and NPC audit documents inspected; 839 records parsed; historical weapon issues reviewed | Not run | **PARTIAL** - no live LevelDB/book-wide census, no sourcebook page certifications, no repository writes |

### Completion definition

A full clean cutover is complete **only** when every official in-scope published NPC has a stable page-backed identity, every mechanical reference is mapped or explicitly blocked, every attack clause and item has correct provenance, the production compendiums are generated from one authority, the V2 runtime uses existing engines, and the old competing catalogs/consumers are retired. Passing tests alone does not establish completeness.