# SWSE Core Rulebook 26 NPCs — Fresh Conversation Handoff

**Prepared:** 2026-12-16  
**Project:** Star Wars Saga Edition system for Foundry VTT v13, migrating to V2 canonical mechanics  
**Repository:** `docflowGM/foundryvtt-swse`  
**Historical audit pin (NOT a claim about current HEAD):** `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`  
**Status at handoff:** Gates 08–14 have local source/ownership/calculation audit artifacts. Gate 15 was initiated but **not completed**. No production compendium/Actor edits, GitHub commits or Foundry runtime certifications resulted from this Core 26 audit stream.

## 1. Assignment and project philosophy

Continue rebuilding the **26 non-droid NPCs from the Saga Edition Core Rulebook** so a GM can drag an NPC from a compendium and use the same V2 systems as a player Actor. Begin by verifying the current repository/branch and inspecting existing files; do not treat the historical pinned commit as today's branch HEAD. Use printed SWSE Core PDF as source authority and canonical V2 repository/compendium content as implementation authority. Source `.txt` is fast-search evidence; verify ambiguity against the actual printed PDF.

The user explicitly established this division:

- **Published ownership is authoritative.** Every printed class, feat, talent, Force power, weapon, armor, gear, and special system must be preserved, including selected scope, repeats, specific physical quantity, printed exceptions and prerequisite violations. Do not delete a listed feat simply because the book's build is technically illegal; flag the violation. Do not fabricate a rule when the printed book names an undefined talent.
- **V2 calculated numbers are authoritative.** BAB, defenses, skills, attacks/damage and applicable modifiers should come from the **same V2 calculation authorities used by PCs**, using correctly owned/equipped canonical Items. The printed statblock is an immutable comparison reference, not an override target. Preserve published HP as an initial resource unless intentionally rebuilt. Do not add artificial modifiers just to make numbers match a potentially incorrect statblock.
- **Disagreements are diagnostic signals.** Track separately: `(1) published`, `(2) independently established rules-as-written expected`, `(3) V2-calculated` and classify differences as source error, missing/incorrect ownership, V2 engine defect, legitimate exception, or unresolved. Never presume V2 is right simply because it calculates a number.
- **One physical weapon = one owned weapon Item.** Multiple attacks/Double Attack/Triple Attack are action options, not duplicate physical weapon Items. Virtual unarmed attacks are not owned Items. Accessories and installed systems use real V2 install/attachment authorities rather than duplicate weapons or generic substitute armor.
- **Fail closed.** Never claim an Actor ownership-complete, stat-calculation certified, import-ready or live-tested based solely on synthetic tests or a source plan. Avoid introducing a second NPC combat engine. A GM may retain a published statblock reference or explicitly selected legacy mode, but reconstructed NPCs should default to calculated mechanics **only after** certified ownership is complete.
- **Workflow:** User has asked repeatedly to continue the audit, but prior Gate reports explicitly performed local staging/review with **no production GitHub edits**. Continue analysis and produce a reviewable changed-files package; do not silently mutate production packs. Defer Foundry runtime checks to the final gate, as requested.

## 2. Completed gate progression

| Gate | Verified achievement | Critical limitation |
|---|---|---|
| 08 | Physical inventory/combat ownership plan and synthetic stager. | No real pack mutation. Original Gate 08 ZIP required by Gate 09 stager. |
| 09 | 26 identities; 64 physical weapons; 12 armor; 55 equipment claims (60 units); 8 attachment relationship intents; 7 Grievous cyborg system categories. Luke/Grievous issues diagnosed; 33/33 synthetic tests passed. | Attachments and installed systems are intents, not executed installations. No actual V2 Actor. |
| 10 | Pure calculated-authority transition helper and test. Preserves published reference/HP; makes `system.npcProfile.calculationMode='progression'` distinct from NPC level-up `mode='play'`. | Not integrated into complete V2 consumers or applied to Actors; requires independently certified ownership. |
| 11 | 26/26 independent class-progression BAB preflight; 24 printed values match; 2 discrepancies. | Not execution of shared V2 derived-stat engine. |
| 12 | Joined all 26 Gate 09 inventory identities with Gate 11 calculations; per-NPC work queue. | Ownership intent, not embedded V2 Item certification. |
| 13 | Resolved multiple missing feature identity lookups against canonical Core talent Items; documented metadata defects. | Undefined printed talent and choice semantics remain. |
| 14 | Reproducible **387 feat/talent ownership intents** (274 feat instances + 113 talent claims), 26-NPC master queue, canonical ID map, repeat/choice expansion and 22/22 synthetic tests. | One undefined talent has no canonical Item; 10 scoped/source blockers plus 19 downstream Force/language entitlements. Real pinned-pack hydration and actual Actor assembly NOT run. |
| 15 | Initiated Force-power/language source review; a source-page index montage and copies of Gate 14 reports were prepared. | **No completed Gate 15 report, Force-power crosswalk, language entitlement manifest, new tests or ZIP. Resume here.** |

### Exact Gate 14 numbers and their meanings

- Printed feat clauses: **198**, including five `Armor Proficiency (light, medium)` split into distinct canonical feats for **203 claim rows**.
- After expanding selected weapon groups, Skill Focus/Training choices and repeated Force Training: **274 planned feat owned instances**.
- Printed talent clauses: **110**; expanded repeated `Multiattack Proficiency (lightsabers x2)` and `Sneak Attack +2d6` to **113 planned talent claims**. One of these is the undefined `Wanted Alive`, so at most **112 talent claims** have a presently known canonical Item identity.
- Combined: **387 feature ownership intents**, **not 387 installed Items**. Gate 14 reports **357** mapped without a known immediate blocking selection/identity issue; this is still not gameplay certification.
- **10 blocking instances across seven NPCs** plus **19 deferred selection entitlements** (14 Force Training acquisitions + 5 Linguist acquisitions).
- Gate 14's 22 tests use synthetic canonical fixtures. Current production Actor certification: **0/26**.

## 3. Specific unresolved source and repository findings

### A. Gate 14 scoped choices (10 blockers)

1. **Padmé Amidala — Wanted Alive:** Appears in her printed talent list, but prior repo census `tools/census-talent-source-discovery.mjs` classifies it as `PRINTED_REFERENCE_WITHOUT_RULE_DEFINITION`. Keep the printed claim; do not invent a talent Item or benefit.
2. **Leia Organa — Double Attack:** Unspecified weapon scope in printed feat clause.
3. **Lando Calrissian — Double Attack:** Unspecified scope.
4. **Yoda — Double Attack and Triple Attack:** Two unspecified feat scopes.
5. **Palpatine — Double Attack and Triple Attack:** Two unspecified feat scopes.
6. **Boba Fett — Double Attack:** Unspecified feat scope.
7. **Boba Fett — Exotic Weapon Proficiency (flamethrower):** Proposed structured V2 choice `{group:'exotic', category:'ranged', weapon:'Flamethrower'}`; registry confirms ranged exotic category, but integration across consumers remains unverified.
8. **Stormtrooper — Weapon Focus (blaster rifles):** Printed scope is narrower than the V2 registry's generic `rifles` scope; **do not silently broaden it**. Find a canonical exact-weapon category or document a guarded special case.

There are seven unspecified Double/Triple choices + one undefined talent + one Stormtrooper scope + one Boba exotic nested choice = **10**. Determine permissible scope from primary-source attack variants and rules; never guess or turn printed attacks into new weapon Items.

### B. Force power and language entitlement work — NEXT GATE

- **14 Force Training acquisitions** across the source NPCs; each grant is a separate feat acquisition, not one feat with a flattened aggregate. The corresponding Force-power suite picks, including duplicate powers, must be reconciled against the printed statblock and the V2 Force catalog/selection storage. Validate expected counts under the printed Force Training grant rule, and distinguish feats, suite power Item copies, and uses/refresh rules. No fake selections to satisfy numerical quotas.
- **5 Linguist feat acquisitions**, with extra-language entitlements to reconcile against each actor's printed Known Languages and species/class defaults. Do not assume every listed language came from Linguist, or create phantom language Item instances if the V2 language subsystem uses flags/fields instead. Distinguish the feat entitlement, entitlement consumption, and total languages actually known.
- Verify V2 Force Item schemas and consumers (likely `packs/forcepowers.db`, `data/force-powers.json`, `scripts/engine/force`, progression Force entitlement handlers). Use exact canonical identities, explicit grant source, and repeat counts.

### C. Specific canonical Item and runtime metadata inconsistencies

- **Attract Minion** printed Core Mastermind rule on p.210 uses **three-quarters character level rounded down**; pinned Core Item `2b31cb2ea7ad64b9` says `heroic level - 2`. Correct the canonical Item and dependent/minion creation service together in a separately reviewed change, not a Crime Lord-only hack. Crime Lord's printed `Minion` is strongly corroborated as shorthand for **Attract Minion**, while retaining the literal printed label.
- **Yoda/Palpatine Multiattack Proficiency (lightsabers x2)** = two owned copies of Core talent `317400e9ea2b66c7`; distinguish ranks/copies and do not multiply the bonus twice in the multiattack scanner.
- **Boba Multiattack Proficiency (rifles)** = Core talent `5ec84c7e500601e4`, not the Legacy Era duplicate; its pinned `abilityMeta.mechanicsMode='choice_required'`, `requiresSelectedChoice=true` contradict its already-fixed rifle scope and should be examined across the V2 consumers.
- **Boba Notorious** = Bounty Hunter tree Item `c67cbd59abd1cc53`, **not** same-named Crime Lord talent.
- **Han Keep It Together** = Core Item `b7d5a1bc3d40b964`, not same-named Scum and Villainy talent.
- **Assassin Sneak Attack +2d6** = two legitimate owned canonical `Sneak Attack` talent grants, not a fictional upgraded Item.
- Many pinned feat records (`Coordinated Attack`, `Dodge`, `Quick Draw`, `Rapid Shot`, `Rapid Strike`, `Extra Rage`) have `abilityMeta.requiresSelectedChoice=true` in contexts that likely conflate **acquisition-time** choices with **action-time target/options**. Audit consumers before editing. `Skill Focus`, `Skill Training`, `Weapon Focus`, `Double/Triple Attack`, scoped `Weapon Proficiency`, and talent `Weapon Specialization` require correct structured persistent choices.
- Printed starred bonus feat or trained skill marks should not create extra Items. **Thug has Cleave without Power Attack**; preserve printed Cleave and flag illegality, never fabricate Power Attack.

### D. Physical inventory blockers and source interpretation

- **Luke (Episode VI), Core pp.137/264:** Ordinary **Flight Suit** is a canonical `equipment` Item (`life-flight-suit`) and grants **+1 equipment Fortitude**, plus life support; pinned Item lacked encoded Fortitude bonus. Do not substitute Padded Flight Suit armor or hand-patch Luke's defense.
- **General Grievous, Core p.271:** Printed `Systems` are distinct from Possessions. Four physical lightsabers, one heavy blaster pistol and cloak; structural/installed cyborg systems: walking locomotion, climbing claws, jump servos, **six** hand appendages, unique **+8 armor**, improved sensor package and darkvision. Never substitute generic Battle Armor with spurious Fortitude modifiers. Resolve through V2 installed system/chassis authority; distinguish structural traits from inventory Items. Printed Reflex **30** versus stored historical Actor 35 needs adjudication.
- **Eight attachment relationship intents**, not completed installs: Vader helmet→custom Armored Flight Suit; Han scope→heavy blaster pistol; Boba helmet→Battle Armor, grenade launcher→Blaster Carbine; Scout helmet→Combat Jumpsuit, scope→Blaster Rifle; Assassin enhanced scope→Blaster Rifle; Bounty Hunter helmet→Corellian Powersuit. Use actual V2 equipment installation authority; no duplicate effects.
- Vader custom armor +8 must synchronize existing `system.defenseBonus`, `system.reflexBonus` and `system.defense.reflexBonus` mirrors, along with equipped state. Gate 09 synthetic stager has this check; test against current schemas before deployment.

### E. Numeric discrepancy policy and current BAB data

The independent Gate 11 BAB calculation matches printed for **24/26**. Exceptions:

| NPC | Printed BAB | Class-derived BAB | Status |
|---|---:|---:|---|
| Darth Vader (Episode IV) | +17 | +18 | Open: not yet proven source or V2 defect |
| General Grievous | +13 | +14 | Open: not yet proven source or V2 defect |

Do **not** add -1 compensating modifiers. Calculate independently from class-level authoritative rows, verify source/class histories, and later run shared V2. Defenses, skill values and attack modifiers have **not** undergone a completed 26-Actor shared V2 regression pass.

## 4. Exact repository/V2 implementation references

Historical pinned commit: `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`.

- `scripts/actors/npc/npc-mode-adapter.js`: `resolveNpcCalculationMode()` recognizes `progression | statblock | follower` with explicit `system.npcProfile.calculationMode` precedence; `mode='play'` is a different NPC UI/advancement concept. `usesFlatStatblockAttacks()` exists and must not remain an active competing authority for calculated NPCs.
- `scripts/engine/import/npc-template-importer-engine.js`: historical importer stamps `calculationMode='statblock'` with overrides for BAB, defenses, skills and attacks; full handoff must deliberately use calculation mode after ownership readiness.
- `scripts/actors/derived/bab-calculator.js`, `scripts/engine/progression/utils/class-bab-table.js`, `packs/classes.db`: class-based BAB SSOT / exact rows; watch for startup-deferred/estimated paths (not certified).
- `scripts/apps/progression-framework/shell/mutation/feat-talent-plan-builder.js`: existing progression compiler provides rank/source/choice patterns for real owned Items.
- `scripts/engine/progression/feats/feat-choice-resolver.js`, `scripts/engine/progression/feats/feat-shape.js`, `scripts/engine/progression/feats/choice-candidates.js`, `scripts/engine/feat/scoped-combat-feat-resolver.js`: choice semantics and storage. Dominant persisted `system.selectedChoice`, `system.choiceResolved`, `system.choiceResolvedAt` with historical multi-field compatibility; verify today before copy/stamping.
- `scripts/combat/multi-attack.js`: repeatable multiattack penalty reduction reads copies/quantity/rank; avoid accidental double application with separately owned repeated talent copies.
- `scripts/data/droid-systems.js`, `scripts/domain/droids/droid-installed-component-resolver.js`: V2 structural-vs-installed system authority for Grievous.
- `packs/feats.db`, `packs/talents.db`, `data/feat-choice-options.json`, `packs/forcepowers.db`, `packs/equipment.db`, `packs/armor.db`, `packs/weapons.db`, `packs/heroic.db`, `packs/nonheroic.db`: source compendium ledgers.
- `tools/census-talent-source-discovery.mjs`: authoritative repository census classifying printed undefined `Wanted Alive`.

Verified historical blob SHAs: `packs/feats.db` `bde912592fb08037543f53d899ea08093f443efe`; `packs/talents.db` `02df9d0d169076136229f1478ecd0ae673471052`; `data/feat-choice-options.json` `8637411574a812fba9f8067fa932c002c2d8a0c9`; `packs/armor.db` `91f6faef6422ba0ae1ac8a1843d22b6b93e51876`; `packs/equipment.db` `e515f96e5d90b52f0719a37c203bf0cab97cf4a8`; `packs/heroic.db` `6055d2a583d085d83ab93389b59e68fea529e1e6`; `packs/nonheroic.db` `5b2e9ce0eb4ba494a3e534e83bf8caffdbc35182`; `packs/weapons.db` `ca57ea50d4e18c69aad78b594df6250fc01dd303`. If HEAD changed, compare and rebase methodically rather than assuming these SHA guards still apply.

Prior repository access used the **GitHub connector**, since the working container could not clone the repository over its network. No live checkout was successfully staged in that setup. The Core rolling mechanical audit source (`CORE_26_V2_MECHANICAL_CERTIFICATION_ROLLING_20261211.json`, approximately 55 KB) was searchable/readable via Files/Library but its raw bytes could not be materialized in that session; Gate 14's package contains a complete compact 26-record transcribed source clause TSV, authoritative pinned feature ID crosswalk and plans.

## 5. Deliverables already created — transfer these into the new chat

The attached transfer bundle includes the named ZIPs from Gate 08 onward, in chronological dependency order. Most important for immediate work is **Gate 14 ZIP**.

1. `SWSE_Core26_Physical_Inventory_Combat_Derived_Gate08_20261211(1).zip` — base Gate 08 inventory plan and synthetic stager.
2. `SWSE_Core26_Gate09_Source_Verified_Ownership_Changed_Files.zip` — delta; **requires Gate 08 inputs** for builder.
3. `SWSE_Core26_Gate10_Calculated_Authority_Changed_Files.zip` — calculated-mode helper; do not activate prematurely.
4. `SWSE_Core26_Gate11_BAB_Diagnostic_Preflight.zip` — 26 BAB comparison and builder.
5. `SWSE_Core26_Gate12_Ownership_Reconciliation_Queue.zip` — 26-NPC ownership queue.
6. `SWSE_Core26_Gate13_Feature_Identity_Triage.zip` — printed talent identity reconciliation.
7. `SWSE_Core26_Gate14_Canonical_Feature_Ownership.zip` — **17 files**: `data/core26_printed_grant_clauses.tsv`, `data/pinned_canonical_feature_ids.tsv`, `tools/build_gate14.py`, `tools/build_gate14_master.py`, `tests/test_gate14.py`, `output/CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json`, `output/CORE26_GATE14_CHOICE_REPEAT_MATRIX.csv`, `output/CORE26_GATE14_MASTER_OWNERSHIP_STATUS.json` and `.csv`, report/README/tests. Read this ZIP first.
8. The project context contains `Star Wars Saga Edition.pdf` and `Core Rulebook_djvu.txt`, as well as other Saga Edition sourcebooks; transfer/re-attach as needed if they are not available automatically in the new chat.

Gate 14 reproducibility commands (run from extracted ZIP root):

```bash
python tools/build_gate14.py --out output
python tools/build_gate14_master.py --out output
python -m unittest discover -s tests -p 'test*.py' -v
```

Exact-pin **real** canonical Item hydration is supported by `python tools/build_gate14.py --repo /path/to/foundryvtt-swse --out /outside-repo/output`, but was **not executed** in the prior turn; run only after verifying full repo and SHA guards. Gate 09's JS staging similarly requires the base Gate 08 files and real pinned pack records; synthetic-only `--fixture` is never an acceptable substitute for production hydration.

## 6. What the next conversation must do (start at Gate 15)

**Immediate first action:** Inspect the Gate 14 handoff archive, especially `CORE26_GATE14_REPORT.md`, `output/CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json`, and `data/core26_printed_grant_clauses.tsv`; check the actual repository/branch/pack hashes. If current work differs from historical pin, create a drift report and rebase, not an unguarded edit.

**Gate 15 — Force-power and Linguist entitlement reconciliation:**

1. Enumerate every Core NPC's published Force power suite and known languages **from the actual PDF pages 261–284** using the provided TXT for lookup and printed PDF for resolving ambiguity. Gate 15 is unfinished; do not treat prior source-page montage as a completed source review.
2. Map each printed Force power name to the exact canonical V2 `forcepower` Item, verify repeated powers and acquisition count, and distinguish Force Training feat grants from power-suite owned Items. Preserve any printed discrepancy as a diagnostic. Validate 14 feat entitlements against Wisdom modifiers and V2 rules without inventing missing powers.
3. Resolve the 5 Linguist grant entitlements against printed languages, base species/class language rules, and the actual V2 language persistence model; keep provenance and unresolved slots.
4. Produce per-NPC source records with PDF page, explicit source text locator, V2 ID/UUID, quantity/repeat count, mechanical status, blocker reason and independently verifiable acceptance tests. Use fail-closed choices and source hashes.
5. Reconcile those new Force/language claims into the **Gate 14 26-Actor master ownership queue**, producing a Gate 15 ZIP and a human-readable report. Run offline tests and state exact pass/coverage counts. Do not claim full Actor assembly.

**After Gate 15:** Complete seven unresolved feat weapon scopes; Boba nested exotic choice; Stormtrooper narrow Focus; Padmé undefined talent policy; Flight Suit Fortitude metadata; Grievous installed systems; 8 real attachment installs; and canonical class/species histories. Recover Gate 06 source/choice material if available, compare against the reconstructed Gate 14 claims and resolve drift. Then hydrate full pinned canonical Items, assemble 26 actual NPC Actor payloads in a **separate staging output outside production packs**. Run offline V2-derived BAB/defense/skill/attack regressions against an independent RAW expectation and published values. Certify ownership separately from calculations. Foundry V13 runtime certification **last**.

## 7. Critical success criteria / non-goals

- Do not interpret a printed numerical mismatch as permission to discard an owned source feat/talent/equipment.
- Do not patch an NPC's derived BAB/defense/skills/attack to fit a printed typo; fix only demonstrable content/model/runtime defects.
- Do not declare 26 completed Actors based on a manifest, an internal text projection or synthetic tests.
- Do not create new talent/feat Items by merely parsing names; reuse exact canonical IDs with correct source/tree and preserved metadata, active effects and choice structures.
- Do not confuse **source claims** (printed lines), **acquisition instances** (expanded owned grants), **Item definitions** (canonical catalog identities), and **installed embedded Items** (actual Actors).
- Preserve special published features even when an engine cannot yet execute them: keep a source-backed blocker/ledger, never a made-up mechanical benefit.
- Never fabricate physical Item copies from printed attack variants; never double-count item quantities or ranks.
- Do not alter the production repository without explicit authorization and a reviewable patch.

**User's latest instruction:** “Okay keep going,” meaning continue substantive Gate 15 source/rules/implementation work. The subsequent request for this handoff pauses active Gate 15 processing. The fresh conversation should continue Gate 15, not restart earlier phases, and should report grounded, verifiable progress with downloadable artifacts.
