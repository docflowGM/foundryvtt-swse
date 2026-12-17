# Core Rulebook NPCs — complete 26-record source-mechanics backcheck

**Checkpoint:** comprehensive closeout of the offline *inventory and reconciliation pass* (2026-12-11). **This is not full V2 Actor or live Foundry certification.**

**Operating mode:** read-only, no GitHub commit, no production compendium or Foundry Actor mutation. Source authority: user-provided *Star Wars Saga Edition Core Rulebook* PDF, official Core errata, and user-provided OCR as a secondary extraction layer. Repo snapshot: `docflowGM/foundryvtt-swse` PR #1200 HEAD `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`.

## Scope and result

| Gate | Verified offline result | Status |
|---|---:|---|
| Non-droid NPCs in Core source census | **26/26** | Source population inventoried |
| Errata-affected NPCs | **12** | Applied to effective source projection |
| Base attack bonus vs class table | **25/26** | One printed inconsistency retained |
| Static defenses individually accounted for | **73/78** | Five unexplained entries |
| Whole Ref/Fort/Will triples accounted for | **21/26** | Five NPCs carry a static defense difference |
| Flat-footed Reflex accounting | **24/26** | Two residuals |
| Damage thresholds | **25/26** | Vader residual retained |
| Skill lines recorded | **132** | 128 have simple training + possible gear arithmetic; four unresolved |
| Attack variants recorded | **96** | Including errata replacement, multiattack, and unbonused grenade |
| Possession clauses recorded | **119** | Item identities and equipment effects not hydrated |
| NPCs listing Force power suites | **6** | Selection count and Item effects not hydrated |
| Errata-effective feat/talent grant clauses | **315** | All mapped to existing pinned canonical Item IDs |
| Scoped selection intents before repeat-count expansion | **378** | 32 composite clauses |
| Scoped selection intents after repeats | **388** | 6 repeated clauses; not 388 owned Items |
| Fully certified offline executable V2 Actors | **0/26** | Requires actual V2 construction and calculation tests |
| Fully certified Foundry V13 Actors | **0/26** | Requires live Foundry tests |

**Crucial interpretation:** An exact existing Item ID, a printed numeric match, or an attack line reproduced in an audit JSON is not proof of a legal entitlement, resolved choice, embedded owned Item, modifier effect, successful import, or functioning attack. These remain separate downstream gates.

## One-row backcheck for every Core non-droid NPC

| NPC | p. | BAB | Defense residuals (R/F/W) | Flat Ref Δ | Threshold Δ | Skills | Attacks | Grant intents |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| Darth Vader (Episode IV) | 261 | 18 | 0/0/0 | +0 | -1 | 5 | 5 | 24 |
| Obi-Wan Kenobi (Episode III) | 262 | 14 | 0/0/0 | +0 | +0 | 3 | 3 | 20 |
| Senator Padmé Amidala (Episode III) | 263 | 7 | 0/0/0 | +0 | +0 | 8 | 3 | 18 |
| Luke Skywalker (Episode VI) | 264 | 9 | 0/0/0 | +0 | +0 | 7 | 3 | 20 |
| Leia Organa (Episode VI) | 264 | 8 | 0/0/0 | +0 | +0 | 8 | 3 | 19 |
| Han Solo (Episode VI) | 265 | 9 | 0/0/-1 | +0 | +0 | 6 | 3 | 20 |
| Chewbacca (Episode VI) | 266 | 7 | 0/+1/0 | +0 | +0 | 8 | 4 | 19 |
| Lando Calrissian (Episode VI) | 267 | 6 | 0/0/0 | +0 | +0 | 6 | 3 | 15 |
| Yoda (Episode III) | 268 | 20 | 0/0/0 | +0 | +0 | 5 | 4 | 26 |
| Emperor Palpatine (Episode III) | 269 | 18 | 0/0/0 | +0 | +0 | 10 | 4 | 26 |
| Boba Fett (Episode IV) | 270 | 14 | 0/0/0 | +0 | +0 | 8 | 8 | 22 |
| General Grievous | 271 | 13 | 0/0/0 | +1 | +0 | 7 | 5 | 23 |
| Stormtrooper | 279 | 3 | 0/0/0 | +0 | +0 | 2 | 3 | 6 |
| Scout Trooper | 279 | 4 | 0/0/0 | +0 | +0 | 3 | 4 | 7 |
| Heavy Stormtrooper | 279 | 6 | 0/0/0 | +0 | +0 | 3 | 4 | 7 |
| Imperial Officer | 280 | 6 | 0/0/-1 | +0 | +0 | 5 | 2 | 12 |
| Rebel Trooper | 280 | 2 | 0/0/0 | +0 | +0 | 2 | 3 | 6 |
| Elite Rebel Trooper | 281 | 4 | 0/0/0 | +0 | +0 | 2 | 3 | 7 |
| Clone Trooper | 281 | 4 | 0/0/0 | +0 | +0 | 2 | 2 | 7 |
| Clone Trooper Commander | 282 | 7 | 0/0/0 | +0 | +0 | 5 | 4 | 12 |
| ARC Trooper | 282 | 10 | 0/+2/0 | +0 | +0 | 3 | 7 | 15 |
| Assassin | 282 | 3 | 0/0/0 | +0 | +0 | 7 | 3 | 10 |
| Bounty Hunter | 283 | 8 | -1/0/0 | +1 | +0 | 4 | 5 | 14 |
| Crime Lord | 283 | 5 | 0/0/0 | +0 | +0 | 8 | 3 | 16 |
| Dark Side Marauder | 284 | 4 | 0/0/0 | +0 | +0 | 3 | 3 | 12 |
| Thug | 284 | 1 | 0/0/0 | +0 | +0 | 2 | 2 | 5 |

Residual Δ = printed value minus Core static calculation, except the base attack column which is the official-errata-effective printed value. A nonzero residual is a **blocked verification finding**, not permission to insert a compensating field. BAB exception: Grievous printed +13 against +14 from his classes.

## Exceptions surfaced by the independent backcheck

- **Darth Vader (Episode IV) (p. 261)** — DAMAGE_THRESHOLD_RESIDUAL_-1. Printed statistics are retained pending adjudication.
- **Han Solo (Episode VI) (p. 265)** — WILL_UNEXPLAINED_-1. Printed statistics are retained pending adjudication.
- **Chewbacca (Episode VI) (p. 266)** — FORTITUDE_UNEXPLAINED_+1. Printed statistics are retained pending adjudication.
- **General Grievous (p. 271)** — FLAT_FOOTED_REFLEX_UNEXPLAINED_1. Printed statistics are retained pending adjudication.
- **Imperial Officer (p. 280)** — WILL_UNEXPLAINED_-1. Printed statistics are retained pending adjudication.
- **ARC Trooper (p. 282)** — FORTITUDE_UNEXPLAINED_+2. Printed statistics are retained pending adjudication.
- **Bounty Hunter (p. 283)** — REFLEX_UNEXPLAINED_-1, FLAT_FOOTED_REFLEX_UNEXPLAINED_1. Printed statistics are retained pending adjudication.
- **General Grievous** — printed BAB +13 while Soldier 8/Elite Trooper 3/Officer 3 totals +14; official errata did not explicitly fix BAB. Do not silently modify BAB.
- **Thug** — published Cleave lacks listed Power Attack prerequisite. Preserve as a published statblock legality exception; do not manufacture a Power Attack feat.
- **Crime Lord / Attract Minion (Core p. 210)** — printed talent grants a minion with Nonheroic level **floor(0.75 × character level)**, whereas pinned `packs/talents.db` Attract Minion Item states **heroic level − 2 (minimum 1)**. These are not equivalent rules, even if the printed CR 8 Crime Lord happens to have a level-six minion under both formulas.
- **Vader** — printed damage threshold 36 while errata-effective Fortitude is 37. Keep both source values; derived threshold arithmetic has one point of tension.

### Skill arithmetic exceptions after gear candidates

Most of the 132 printed skill bonuses are consistent with half **character level** plus ability plus a possible +5 training/+5 Skill Focus, with printed helmet/sensor equipment bonuses applied where present. However, without reconstructed progression histories this cannot certify which choices were purchased.

- **Darth Vader (Episode IV) — Use the Force +17**: residual beyond simple training/focus/known gear candidate is +6. A printed contextual modifier or editorial discrepancy needs review.
- **Luke Skywalker (Episode VI) — Use the Force +16**: residual beyond simple training/focus/known gear candidate is +9. A printed contextual modifier or editorial discrepancy needs review.
- **Chewbacca (Episode VI) — Climb +10**: residual beyond simple training/focus/known gear candidate is +1. A printed contextual modifier or editorial discrepancy needs review.
- **Emperor Palpatine (Episode III) — Initiative +16**: residual beyond simple training/focus/known gear candidate is +4. A printed contextual modifier or editorial discrepancy needs review.

### Defense reconstruction methodology

Apply 10 + **heroic levels** + best applicable **class defense bonus** + relevant ability modifier + printed armor, feat, talent, species and equipment contributions. Nonheroic levels do **not** add heroic-level defense; **skills** instead use half total character level. For Reflex, worn armor replaces heroic level unless Armored Defense / Improved Armored Defense changes this, and armor may cap Dexterity. Core p. 132 supplies armor values; the pinned `packs/classes.db` supplies class-defense maxima. Martial Arts I/II/III and Improved Defenses are treated as static bonuses when explicitly listed. The remaining nonzero residuals are real audit blockers.

### Attack and equipment preservation

The 96 distinct source attack variants preserve changes to Double Attack, Triple Attack, Rapid Strike/Shot, Burst Fire, autofire/brace, dual-wielding, area effects, and one Scout Trooper frag grenade for which no modifier is printed. Attack results are **not** backsolved into undocumented active effects or asserted as legal combat workflows. Equipment entries preserve references to R2-D2, the Millennium Falcon and a speeder bike as companion/vehicle references rather than improperly creating them as the 27th NPC or unverified Inventory Items. The 6 Force power suites are print inventory; selection entitlement and repeat-power ownership are outstanding.

## Source and implementation evidence for next gate

- **Current class bonuses:** `packs/classes.db` on pinned commit, blob SHA `01df7af88d34ec2e170f540aa139d7d82aad5b95`.
- **Feat pack:** `packs/feats.db` blob SHA `bde912592fb08037543f53d899ea08093f443efe`.
- **Talent pack:** `packs/talents.db` blob SHA `02df9d0d169076136229f1478ecd0ae673471052`.
- **Importer gap:** `scripts/engine/import/npc-template-importer-engine.js`, notably `_addItemsToActor`, `_createFeatItem`, `_createTalentItem`: statblock strings become newly created synthetic Items; exact canonical Item hydration and repeated scoped picks are not demonstrated. This is not a V2 Actor mechanical certificate.
- **Statblock vs progression mode:** `scripts/actors/npc/npc-mode-adapter.js` `resolveNpcCalculationMode`. Preserve print-source mode, do not assume it executed progression-class derivation.
- **Defense computation:** `scripts/actors/derived/defense-calculator.js`; its live behavior was not executed by this checkpoint.
- **Existing class audit:** `scripts/apps/progression-framework/shell/progression-reconciler.js` and `tests/progression-derived-class-stat-audit-contract.test.mjs`; they are evidence of partial authority and fail-closed validation, not proof of this NPC cohort.

## Certification gates still open (not silently marked PASS)

1. **Source editorial closeout:** Resolve, accept as printed exceptions, or document explicit GM rulings for the 7 NPCs with static numeric residuals, plus Grievous BAB and Thug Cleave. Verify all remaining OCR-assisted attack/damage and skill wording against primary-source page images before claiming every printed field is certified.
2. **Choice and entitlement legality:** Reconstruct the 388 individual scope/repeat intents against class starting grants, feat slots, skill accessibility, species grants, actual talent-tree access, prerequisites, Force Training and repeated talent rules. Do not treat a single `(pistols, rifles, simple weapons)` text clause as one unscoped feat.
3. **Correct canonical content:** Adjudicate and fix Attract Minion at its existing authority; do not create a parallel calculation. Source editorial exceptions should remain separate from executable V2 defects.
4. **Item materialization:** Prove actual owned class, feat, talent, weapon, equipment and Force-power Items use canonical IDs and structured selections, retain repeats, and activate correct runtime effect hooks.
5. **Executable isolated V2:** Instantiate all 26 deterministically under a supported Foundry test harness, compare derived abilities, BAB, defenses, skills, HP/DT, attacks and action variants. A printed hit point total need not be reverse-engineered into unstated dice rolls.
6. **Live Foundry V13 acceptance:** Import all 26, reopen/recalculate them, exercise actions, verify modifier and equipment state, and confirm no regressions with the previous nonheroic fixtures. Only after this is `FoundryRuntimeCertified` ever true.

## Source integrity and repeatability

- Source PDF SHA-256: `509c4a701a83cebf00ba91574eec88d60d1ea96d4849d22d2c5f1f176bc32fd9`.
- Source OCR SHA-256: `54c817eac7d40a2b1465e5e95a7ba75d46f162de80f039cceffb758dc7fa91c7`.
- The prior checkpoint ledgers are read-only inputs. This package contains only newly built analysis outputs and reusable code; it does not silently overwrite Checkpoint 01–04 files.
- `build_core_26_final_audit.py` creates the first-pass source/stat calculations from restored checkpoints. `finalize_core26_backcheck.py` produces the independently annotated second-pass matrix and scope expansion; `build_core26_equipment_force.py` adds inventories.
- `test_core26_final.py` rechecks source fingerprints, all 26 identities against the pinned source ledger, nonheroic skill math, scope/repeat identities, attack supersession and runtime noncertification.
- All data outputs are evidence files only; none is a legal NPC Actor import or a production pack mutation.

**Completion statement:** Whole-cohort Core *offline review and backcheck* done; source facts are inventoried and numerically scrutinized. **Fully legal, operational V2 Actor certification is not complete** (0/26). Reporting 26/26 V2 certified would be incorrect.
