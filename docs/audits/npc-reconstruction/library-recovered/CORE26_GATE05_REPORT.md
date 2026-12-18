# Core Rulebook — Gate 05: choice integrity and minion-rule convergence

**Date:** 2026-12-11  
**Pinned repository:** `docflowGM/foundryvtt-swse` / PR #1200 / `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`  
**Evidence:** uploaded Core Rulebook p.210 and pp.261–284; official WotC October 2008 errata; prior Core26 first and independent second-pass JSONs; live GitHub connector readback of current feat/talent packs and V2 source files. No GitHub or production mutations.

## Corrected prior audit issue — 59 underreported choice/scope checks

The previous rolling Core26 crosswalk flagged a grant as needing owned Item choice resolution only when there were multiple printed scopes or a repeated acquisition. It falsely classified **45 single-scope grants** (such as `Double Attack (lightsabers)`, `Skill Focus (Use the Force)`, and `Weapon Focus (lightsabers)`) as needing no choice review. A single choice is still a choice, and requires a structured owned Item binding.

The pinned `packs/feats.db` contains **24** feats for which `system.choiceMeta.required` is true. Mapping those IDs onto the 315 published clauses captures **18 additional unscoped printed clauses** where a choice remains required at the source/Item boundary (including Force Training, whose power selections are a separate entitlement mechanism). Accounting for overlap, this produces **59 false negatives overall**.

| Category | Count | Interpretation |
|---|---:|---|
| Core NPC records | 26 | Source cohort unchanged |
| Errata-effective feat/talent clauses | 315 | Historical identity matches retained |
| Scope-bearing printed clauses | 79 | Source syntax carries one or more scopes |
| Single-scope clauses missed by previous heuristic | 45 | Corrected readiness flag |
| Feat clauses whose pinned Item requires choices | 84 | Source-to-choice contract now tracked |
| Required-choice feat clauses with no printed scope | 18 | Must not invent a scope from the Item name |
| Prior falsely cleared clauses | **59** | Includes overlap between categories |
| Clauses now requiring scope/choice/repeat review | **97** | Not proof of 97 created Items |
| Expanded source selection intents | **388** | Retained; not conflated with feat slots or Items |

**Caution:** The correct storage mechanism may be a scoped canonical Item record, a selected feat choice, a pending entitlement (e.g., Force Training), or a specific repeated talent instance. The `requiresScopePreservation` flag cannot by itself decide among them. The whole grant lineage and class feat slot must be validated.

## Verified Core content defect — Attract Minion

Printed p.210 gives the minion's Nonheroic class level as three-quarters of the owner's *character level*, rounded down. The pinned talent Item (`2b31cb2ea7ad64b9`) in `packs/talents.db` incorrectly uses `heroic level - 2 (minimum 1)` in benefit, description, and summary. The same invalid formula appears in `scripts/engine/crew/follower-talent-config.js` and `scripts/apps/minion-creator.js`, including the owner-level resynchronization path and saved progression metadata.

| Owner character level | Printed Core minion level | Existing two-level lag when all levels heroic |
|---:|---:|---:|
| 8 | 6 | 6 |
| 10 | 7 | 8 |
| 12 | 9 | 10 |
| 16 | 12 | 14 |
| 20 | 15 | 18 |

This is a real mechanics error, not cosmetic copy. The erroneous formula must be corrected in **one canonical rule implementation** and consumed consistently by both initial dependent-NPC creation and later level synchronization. A guarded non-mutating patch-candidate generator is included. Its unit tests pass; it has **not** been applied or tested inside a live Foundry session. The non-Core `Attract Privateer` and `Attract Superior Minion` talent rules must be audited against their own books before any shared generalized formula is imposed.

## Skill Focus skill arithmetic cross-check

Core Skill Focus applies +5 to a skill in which the character is trained. The five characters with printed `Skill Focus (Use the Force)` claims have the following baseline values (half character level + Charisma modifier +5 trained +5 focused):

| NPC | Printed Use the Force | Trained + focused predicted | Difference |
|---|---:|---:|---:|
| Darth Vader (Episode IV) | +17 | +21 | -4 |
| Obi-Wan Kenobi (Episode III) | +19 | +19 | 0 |
| Luke Skywalker (Episode VI) | +16 | +17 | -1 |
| Yoda (Episode III) | +24 | +24 | 0 |
| Emperor Palpatine (Episode III) | +24 | +24 | 0 |

This sharpened comparison does not authorize changing the published numbers. It flags two concrete source/mechanical tensions requiring adjudication and later an explicit statblock-preservation versus progression-authority decision.

## Structural V2 gap

The pinned `scripts/engine/import/npc-template-importer-engine.js` creates synthetic feat/talent Items from statblock names. It does not demonstrate that those Items are cloned from the canonical pack with correct choice storage, embedded unique ownership, repeat acquisitions, and valid execution metadata. It also initializes imported NPCs under `statblock` authority, as documented in `scripts/actors/npc/npc-mode-adapter.js`. Correct displayed numbers in that mode **must not** be mistaken for the same numbers generated by progression authorities.

The new `CORE26_V2_ACTOR_ACCEPTANCE_FIXTURES.json` is a test oracle for all 26 known Actors. It retains each errata-effective printed BAB, defenses, HP, threshold, skill line, attack variant, and named source-grant clause. The oracle does not inject arbitrary residual corrections, and marks all runtime assertions `UNTESTED` until an actual V2 harness executes them.

## Remaining certification gates (fail-closed)

1. Adjudicate the earlier seven source-numeric exception NPCs, General Grievous' printed BAB and the Thug Cleave prerequisite; preserve printed exceptions where the publication itself is inconsistent.
2. Complete source-visual verification for every OCR-assisted attack, skill, and equipment row (source ledger explicitly indicates not all complete-field manual checks have been performed).
3. Correct the Core Attract Minion authority and test creation, owner level changes, reload persistence, talent repeat slots, and minion XP rules.
4. Reconstruct legal acquisition channel for every feat/talent choice (class starting grants, general feats, bonus feats, talents, species access, and repeats); test the 97 marked rows and ensure the other 218 are also genuine owned Items.
5. Execute deterministic V2 Actor creation/import from the 26 acceptance vectors and compare derived values, attacks, selection state, and equipment under the explicit statblock/progression calculation mode contract.
6. Run a live Foundry V13 reload/combat acceptance pass for all 26 and regression tests against previous 7/7 nonheroic numeric fixtures.

**Status:** offline audit hardening complete for this gate; **0/26 V2 Actors certified**, **0/26 Foundry runtime certified**. Do not move to the next book on this evidence alone.