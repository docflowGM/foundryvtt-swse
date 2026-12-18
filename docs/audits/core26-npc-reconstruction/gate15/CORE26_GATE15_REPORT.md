# Core Rulebook 26 NPCs - Gate 15: Force Power and Linguist Entitlement Reconciliation

**Completed:** 2026-12-17  | **Status:** Source and entitlement COUNT reconciliation completed. Catalog names/IDs crosswalked; **no real V2 Actor certification**.  
**Repository:** `docflowGM/foundryvtt-swse`  
**Historical local-audit reference:** `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`  
**Current `main` examined:** `b7b3d6c67510a9553a8d292256fcce7be1406f07` (PR #1236, merged 2026-12-17). 

## Executive outcome

This Gate finishes the missing *printed-list, entitlement arithmetic and catalog-name* part of the Core 26 Force and language work. It **does not** close the full NPC reconstruction program, install power/language grants into Actors, or prove the V2 progression runtime consumes every selection. The canonical ownership decision remains: **the book determines what the NPC owns; the shared V2 engine calculates the derived statistics; any mismatch is diagnostic evidence rather than a reason to add fake modifiers.**

- **26/26** historical NPC identities preserved in a joined Gate 15 master queue.
- **14** printed Force Training acquisition instances in **six** NPCs.
- **60** printed power suite instances, all mapped by printed power name to a currently indexed canonical Force Item identity, with repeated powers represented as separate planned instances.
- **5** printed Linguist acquisitions in **five** NPCs, each generating `1 + INT modifier` choices, totaling **17** Linguist-granted slots.
- **34** printed Known Language entries across these five NPCs: five Basic species languages + twelve starting INT selections + seventeen Linguist selections. **29** are named, of which three need source-to-catalog alias adjudication; **five** Crime Lord names were not printed.
- **30/30** new Gate 15 offline unit tests pass; replay of **22/22** Gate 14 tests passes. These assertions validate inputs and deterministic plans, not Foundry runtime.
- **0/26** rebuilt V2 Actors, **0** production pack mutations, **0** GitHub writes and **0** Foundry live tests.

## Source rules and interpretation

The source corpus is the actual *Saga Edition Core Rulebook* PDF with SHA-256 `509c4a701a83cebf00ba91574eec88d60d1ea96d4849d22d2c5f1f176bc32fd9`. The TXT quick-search layer has SHA-256 `54c817eac7d40a2b1465e5e95a7ba75d46f162de80f039cceffb758dc7fa91c7`. Relevant printed statblocks were compared to page images; for this PDF, printed page `N` is one-based physical page `N+1`. Source assertions preserve exact power names and repeat counts, and language list clauses, with both the printed page and a locator label.

- **Force Training, Core p.85; Force Powers, p.95:** every acquisition grants `max(1, 1 + Wisdom modifier)` power selections. The p.85 Special paragraph's conflicting shorter wording is resolved by the published feat benefit, p.95 example and the printed NPC totals; the handoff's separate feat errata authority also uses `1 + WIS`. This is the same per-acquisition formula used by current `FeatGrantEntitlementResolver.getForceTrainingSlotsPerInstance`.
- **Repeated powers, Core p.95:** identical power names with `(2)`, `(3)`, `(4)` are distinct uses/instances, not upgrades or duplicate feat ownership. Do not turn one `Force Lightning (4)` into a single `uses.max=4` value without an explicit V2 authority authorizing that representation.
- **Known Languages, Core p.22:** Basic and any automatic species tongue are free; each point of positive INT modifier supplies one starting additional language.
- **Linguist, Core p.86:** every owned Linguist feat grants `max(1, 1 + INT modifier)` additional known-language choices. The five relevant NPCs are Humans. `system.languages` and `system.languageIds` are persistence fields, not automatically embedded language Items.

## Six Force-power source comparisons

| NPC (printed page) | WIS | Force Training | Per feat | Printed powers | Expected | Diagnostic |
|---|---:|---:|---:|---:|---:|---|
| Darth Vader (Episode IV) (p.261) | 14 | 3 | 3 | 9 | 9 | MATCH |
| Obi-Wan Kenobi (Episode III) (p.262) | 14 | 3 | 3 | 9 | 9 | MATCH |
| Luke Skywalker (Episode VI) (p.264) | 14 | 1 | 3 | 3 | 3 | MATCH |
| Yoda (Episode III) (p.268) | 21 | 3 | 6 | 18 | 18 | MATCH |
| Emperor Palpatine (Episode III) (p.269) | 20 | 3 | 6 | 18 | 18 | MATCH |
| Dark Side Marauder (p.284) | 14 | 1 | 3 | 3 | 3 | MATCH |

All **60/60** powers match the current core Force catalog by canonical name. The power-instance ledger includes the original printed clauses, source page, repetition number, catalog `_id`, candidate UUID, and unique deterministic *proposed* embedded ID. Each power also carries the complete set of the NPC's Force Training owned feat IDs, plus a deterministic bookkeeping assignment to one of those feat acquisitions. This bookkeeping assignment is **not** claimed to be source-specified.

### Repetition and schema watch

- **Yoda:** Rebuke ×3, plus repeated Battle Strike, Force Slam, Mind Trick, Move Object and Surge; all copies remain independently represented.
- **Palpatine:** Force Lightning ×4, Move Object ×3, Rebuke ×2, Surge ×3.
- **Obi-Wan:** Force Slam ×2 and Mind Trick ×2.
- **Dark Side Marauder:** Dark Rage ×2.
- **Canonical Dark Rage risk:** `packs/forcepowers.db` contains `_id: "fp_darkrage"` (not the typical 16-character ID), with a missing source page. This is *not proof of runtime failure*, but it impacts three planned copies across Palpatine and Marauder. Verify actual pack `getDocument`, canonical UUID, clone, and embedded-document creation. Do not substitute another similarly named power.
- **Canonical Force Grip metadata:** core record `b318fc3d5dadd9f3` has no `system.page` in the fetched catalog. Name/sourcebook identity is established, but page metadata should be repaired separately after verifying its full primary-source rule text.

## Five Linguist / Known Languages source comparisons

| NPC (printed page) | INT | Basic | INT picks | Linguist picks | Total expected | Total printed | Caveats |
|---|---:|---:|---:|---:|---:|---:|---|
| Senator Padmé Amidala (Episode III) (p.263) | 15 | 1 | 2 | 3 | 6 | 6 | 1 printed alias |
| Leia Organa (Episode VI) (p.264) | 15 | 1 | 2 | 3 | 6 | 6 | 1 printed alias |
| Emperor Palpatine (Episode III) (p.269) | 18 | 1 | 4 | 5 | 10 | 10 | 1 printed alias |
| Imperial Officer (p.280) | 12 | 1 | 1 | 2 | 4 | 4 | No identity ambiguity |
| Crime Lord (p.283) | 17 | 1 | 3 | 4 | 8 | 8 | 5 unnamed |

There is an important *provenance limit*: apart from **Basic** being automatic for these Humans, the statblocks **do not identify which named extra languages came from starting INT picks and which from Linguist**. We preserve each language in the printed order but label its acquisition source as `INT_OR_LINGUIST_UNATTRIBUTED_SELECTION_POOL`. That source allocation must remain unclaimed, even though the numerical entitlement is proven.

Language catalog followups, **not automatic normalization decisions**:

1. **Padmé:** printed `Gungan` -> canonical candidate `Gunganese`. Core's common-language table calls it Gunganese; the V2 language pack has `Gunganese`, not `Gungan`.
2. **Leia and Palpatine:** each prints `Bothan` -> canonical candidate `Bothese`. Core's language table and the V2 catalog use Bothese; preserve the printed word until the alias rule is formally approved.
3. **Crime Lord:** printed `Basic, High Galactic, Huttese, plus 5 other languages`. The five unnamed selections are real source-entitled slots but have no printable identities. They remain `PRINTED_UNNAMED_LANGUAGE_SELECTION_PENDING`, with no invented defaults.

This produces **29 named** languages in the five lists; **26** exactly match the current language catalog and **three** require the explicit alias policy. There are also **five unnamed** printed slots. One catalog record per language is a definition/lookup, **not** evidence that a language Item is physically owned by an NPC.

## GitHub drift and authority inspection

The GitHub repository was read through its connected API, not a local cloned checkout. The historical commit exists; the `main` branch was **236 commits ahead and zero behind** that pin when compared. The current main HEAD and the key pack blob fingerprints were verified as follows:

| Source | Historical blob | `main` blob | Drift |
|---|---|---|---|
| `packs/forcepowers.db` | `38464dcb0b950fd4f18369a86cf967f21757b51e` | same | No |
| `packs/languages.db` | `f0fae5b02da9b5f2da0954b2cb1e59a3783212e7` | same | No |
| `data/force-powers.json` | `610eed00e279c73e58954ce882a4290c926783c0` | same | No |
| `data/languages.json` | `e694a855dcf7ee7ce74ca8f105506ac53612c93c` | same | No |
| `packs/feats.db` | `bde912592fb08037543f53d899ea08093f443efe` | `a1b58f8be0e0756cc83dab0f4f3aa9a0b3ea02a4` | Yes |
| `packs/talents.db` | `02df9d0d169076136229f1478ecd0ae673471052` | `499eb9b23bb263aba639b984c0d1e3ab8144e605` | Yes |

The **current** pack records for both entitlement feats are `Force Training` (`9b7b869a86f39190`) and `Linguist` (`5afd91fb081e576b`). Their canonical IDs are present. This does **not** certify the whole Gate 14 canonical feat/talent map against the changed packs; a proper full checkout and SHA-guarded hydration pass is still required.

Read-only current V2 implementation observations:

- `scripts/engine/progression/feats/feat-grant-entitlement-resolver.js`: `getForceTrainingSlotsPerInstance` calculates `max(1, 1 + configured ability modifier)`; `getLinguistSlotsPerInstance` calculates `max(1, 1 + INT modifier)`. Grants are entitlements, not choices.
- `scripts/engine/progression/engine/language-engine.js` and `scripts/apps/progression-framework/shell/mutation/skills-languages-plan-builder.js`: `system.languages` and `system.languageIds` are the Actor persistence contract. The language engine also contains legacy/placeholder dialogue methods, so the end-to-end path remains unproven.
- `scripts/utils/force-power-manager.js`: selection now launches the V2 Force step; actual granted force powers are created through `ActorEngine`. Separately, `scripts/engine/force/suite-instance-recovery.js` models spent powers as distinct owned Items via `system.discarded` and handles recovery with verified event proofs.
- The canonical stored `Force Training`/`Linguist` **feat Items** must remain separate from the downstream owned power copies/known-language selections. Count modifiers, stored slot grants and finalization must not double-grant on reload, multiclass, or pending session re-entry.

## Blockers, risks and non-certification

The Gate 15 blocker ledger has **11 occurrence rows** from **three root categories**: 3 Dark Rage ID-shape hydration checks, 3 printed language alias identities and 5 unnamed Crime Lord language choices. These do not replace or silently resolve the **10 previously recorded Gate 14 immediate feature blockers**, the Gate 09 installation/attachment intents, or the two Gate 11 BAB discrepancies (Vader printed +17 versus class preflight +18; Grievous printed +13 versus preflight +14). No numerical overrides were added.

**Evidence tiers:** The original print lists and entitlement formulas are PDF source verified; catalog IDs and V2 module code are GitHub connector verified at the named current-main snapshot; execution of live pack `getDocument`/`ActorEngine.createEmbeddedDocuments`, end-to-end progression/session persistence, and actual derived V2 numbers remain **unverified**. Actual V2 Actor certification is still **0/26**.

## Reproduction, tests and acceptance for the next gate

Run from the extracted `gate15` folder, with the original `gate14` extraction placed as its sibling:

```bash
python tools/build_gate15.py --gate14-root ../gate14 --out output
python -m unittest discover -s tests -p 'test*.py' -v
```

When the book PDFs and local checkout are available, use `--source-pdf`, `--source-txt`, and `--repo` for strict SHA guards. The builder refuses to consume a changed Gate 14 manifest or a checkout not pinned to the verified current-main snapshot. This package includes `test-results.txt` (30 pass) and `gate14-replay-test-results.txt` (22 pass), totaling **52 local offline passing tests**. This counts regression assertions, not individual live characters certified.

The next implementation/certification work should establish, in order:

1. Explicit source alias policy for `Gungan` and `Bothan`, with no silent catalog rename; decide how GMs can make the Crime Lord's five unprinted language selections without misrepresenting published authorship.
2. Resolve the Dark Rage nonstandard Item `_id` through an actual full-checkout compendium read and Item creation dry run. Audit current `Force Training` and `Linguist` granted entitlement consumers to ensure **independent repeatable feat instances** and **independent owned power copies**.
3. Verify all changed feat/talent catalogs against Gate 14's exact source ownership, and resolve the earlier 10 feature blockers as separate decisions. Recover Gate 06 source/choice evidence if accessible.
4. Complete physical weapon/armor/equipment/attachment and Grievous installed-system reconciliation using shared V2 authorities and correct class/species histories; preserve the 64 weapons/12 armor/55 equipment claims.
5. Assemble fully hydrated 26-Actor payloads **outside production packs**, without fabricated modifiers. Then compute and compare published / independent RAW / shared V2 numbers; certify ownership separately from calculated mechanics.
6. Execute live Foundry v13 tests **last**, once all earlier ownership and calculation gates pass. Do not enable calculated NPC mode for incomplete Actors.

**Publication ownership remains intact; mechanical outcome is not certified. No live-system changes were made.**
