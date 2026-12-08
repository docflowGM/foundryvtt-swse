# SWSE Skill Ecosystem - Canonical Audit, Rules Ledger, and Claude Implementation Handoff

**Working document:** local, cumulative, implementation deferred.  
**Started:** 2026-11-23  
**Repository:** `docflowGM/foundryvtt-swse`  
**Read-only GitHub baseline:** `main` @ `82c2b083c9a03273863c0a35a7acd59a29427740`  
**Branch selection for eventual merge:** NOT DECIDED. `main` is the currently inspected default branch, not an instruction to commit there.  
**Local audit file:** `SWSE_Skill_Ecosystem_Canonical_Audit_Master.md`  
**Status:** Phase 0 IN PROGRESS (**215 numbered findings**, including the V2 owner/pack census, skill-use discrepancies, skill challenge rule catalog, species/feat permissions, Rebellion backgrounds, environmental hazards, battlestation DCs, and independent equipment checks; full runtime import-graph and Foundry feat execution still OPEN; Checkpoint 15 353-feat and 94-module static census added). Phase 1 IN PROGRESS (25 canonical skill identities/properties, all printed core skill pages reviewed, application-family matrix and 25 original short summaries added in Checkpoint 10; exact full player-facing published descriptions OPEN). Phase 2 expansion use/sourcebook research IN PROGRESS AS A PRE-AUDIT (not yet an exhaustive use-by-use certification). Phases 3-7 NOT STARTED.  
**Code mutation / git push:** NONE. No repository files were changed.
**Roll architecture milestone:** Checkpoint 14 adds 27 numbered verified-code/design findings (P0-159–P0-185), 34 proposed tests (T-127–T-160), live/candidate roll entry matrix, and draft unified check-result/typed bonus ledger; all implementation gates remain CLOSED.
**Exhaustive feat interface milestone:** Checkpoint 15 adds 30 numbered findings (P0-186–P0-215), 40 proposed tests (T-161–T-200), all 353 canonical feat identities listed individually (119 tagged feat routing rows plus 234 non-tagged source rows), source-qualified roster checksums, and a 94/94 feat-directory module reachability-candidate ledger. Full 353-feat runtime certification and actor pack materialization remain OPEN.
**Schema architecture milestone:** V2 schema design **0.3.0 PROPOSED** (Checkpoints 11–13). All 22 proposed schemas, including the central SkillInteractionContract, complete example fixtures and design validator are embedded below; no approval or implementation implied.

## Operating contract

1. This file is the cumulative audit and future implementation handoff, not a claim that Phase 0 or Phase 1 is complete. Append findings and decisions in subsequent passes; preserve evidence history.
2. Use SWSE sourcebooks **plus applicable official errata** as published rules authority (errata supersedes conflicting book printing; PDF page/layout wins over the noisy DJVU TXT), current repository as current implementation evidence, and the project's V2 class/feat/talent/derived authorities as integration references.
3. Mark every conclusion `VERIFIED`, `SUSPECTED`, `PROPOSED`, `OPEN`, or `SUPERSEDED`. Do not turn an untested code path into an observed runtime defect. **Official October 2008 Core Errata supersedes conflicting first-print Core text and is the highest-confidence skill/class correction authority in this document (Checkpoint 10).**
4. No schema migrations, compatibility shims, dual calculations, or crosswalks in the final chosen V2 design. Do not delete existing paths merely because they look old: establish live reachability and test consumers first. House-rule variations are not canonical core skills.
5. **Do not implement or push until the user explicitly authorizes final implementation** after the canonization audit and reviews this handoff. No mid-audit pushes.
6. Keep distinct: content certification, legality/access eligibility, skill-derived math, conditional rule effects, recommendations/semantic tags, and GM-controlled Skill Challenges.
7. **GM time policy (DECISION-001):** Published action costs and elapsed time/duration are required metadata; the GM adjudicates time. Do not auto-start timers, advance world time, or automatically complete a use from its duration. Keep action-economy mechanics distinct from elapsed-time clocks.
8. Canonical rules text in actor-facing content requires exact primary-source verification. Original summaries below are deliberately paraphrased for identification only; they are NOT approved published descriptions.

## Source/evidence index

| ID | Authority / path | Evidence state | Scope |
|---|---|---|---|
| CRB-SKILL-TABLE | User supplied `Star Wars Saga Edition.pdf`, **printed p. 62**, PDF page 63, Table 4-2 | VERIFIED visually for first printing; **Jedi Jump/Mechanics class marks SUPERSEDED by ERRATA-2008** | 18 base skill rows, abilities, untrained applicability, armor check penalty, five heroic class lists, footnotes |
| ERRATA-2008 | *Star Wars Saga Edition - Errata*, **Updated October 2008**, p.1-2 and p.5: https://terceiraterra.com/wp-content/uploads/2025/01/SW_errata_A4_Out2008.pdf | VERIFIED visually from published errata scans (third-party archival mirror; provenance remains an official-formatted errata document) | Jedi Jump/Mechanics class skills; Acrobatics, Jump, Mechanics, Stealth, Pilot/vehicle speed, Force feat changes; **supersedes conflicting first-print statements** |
| CRB-SKILL-RULES | Same PDF, printed pp. 58-62 (PDF pp. 59-63); `Core Rulebook_djvu.txt` search layer | VERIFIED basic rule text; exact passage wording not transcribed | Training, level scaling, take 10/20, cooperation, circumstance modifiers |
| CRB-SKILL-DETAILS | Same PDF, printed pp. 62-77 (PDF pp. 63-78) | PARTIALLY VERIFIED visually; full 140+ application crosswalk pending | Individual skill applications, DCs, trained-only uses, time/cost/requirements |
| CRB-CLASS | Same PDF class sections pp. 38, 43, 45, 48, 51; `tools/lib/core-class-skills-authority.mjs` | VERIFIED against table and existing build-time authority for five starting class lists | Class-skill/trained-count truth |
| CRB-FEATS | Same PDF feat chapter, especially Force Sensitivity, Force Training, Skill Focus, Skill Training | VERIFIED using TXT and scanned rulebook table cross-check; full feat-specific source review pending | Feat gates and bonuses |
| GIT-BASE | GitHub connector default-branch files at commit above | VERIFIED connector file reads; this is NOT a locally cloned/git-tested checkout | Existing code and data state |
| LEGACY-SKILLS | `Star Wars Saga Edition - Legacy Era Campaign Guide.pdf`, printed pp.31-34, PDF pp.32-35 | VERIFIED visually, section-specific, Checkpoint 6 | Biotech Mechanics/Treat Injury, electronic devices, Vong Force restrictions; not full book |
| GOI-CHALLENGE-PLAY | `Galaxy of Intrigue.pdf`, printed pp.33-35, PDF pp.34-36 | VERIFIED visually, section-specific, Checkpoint 6 | Contribution, trained Aid Another, +10 cap, non-count checks, nonskill actions; full design chapter pending |
| OTHER-BOOKS | All project sourcebook PDFs and searchable DJVU text files | AVAILABLE, NOT YET CERTIFIED IN THIS PASS | Expansion skill applications, talents, feats, skill challenges, variant rules |

**Important handling:** The uploaded Core Rulebook PDF is image-only and the companion DJVU TXT has OCR/column defects. Canonical wording must be read from the PDF pages before writing full descriptions. Do not copy OCR artifacts into production data as if canonical.

---

# Phase 0 - Skill ecosystem implementation census

## 0A. Boundary and dependency inventory (initial pass)

| Boundary | Repository owners/consumers found | Source of truth concern | State |
|---|---|---|---|
| Skill content and identities | `packs/skills.db`, `data/skills.json`, `scripts/utils/skill-normalization.js`, `scripts/engine/progression/skills/skill-registry.js`, `scripts/config/skills.js` | 19 pack records vs 25 JSON skill identities; hardcoded skill definitions and caches | VERIFIED |
| Skill custom-item editing | `scripts/items/item-defaults.js`, `scripts/items/skill-data-resolver.js`, `templates/dialogs/entity/parts/body-custom-skill.hbs` | Skill fields (including synergies) are editable, but schema presence is not rules authority | VERIFIED |
| Base class eligibility | `packs/classes.db`, `tools/lib/core-class-skills-authority.mjs`, `scripts/engine/progression/skills/skill-validator.js`, `scripts/engine/skills/skill-resolution-layer.js` | **Errata-corrected** class pack should own eligibility: current Jedi class pack and build authority omit legal Jump/Mechanics; skill pack flags are CORRECT for those two; Scout Ride flag still wrong | VERIFIED, revised Checkpoint 10 |
| Character progression | `scripts/apps/progression-framework/steps/skills-step.js`, `scripts/engine/progression/skills/skill-engine.js`, `.../skill-state.js`, `.../skill-validator.js`, `scripts/engine/progression/utils/trained-skill-allowance.js` | Skill training has multiple state paths and validation paths; complete call graph pending | VERIFIED paths; reachability OPEN |
| Derived skill math | `scripts/actors/derived/derived-calculator.js`, `scripts/rolls/skills.js`, `scripts/utils/skill-normalization.js` | Derived totals implement +5 trained; other modules compute fallback totals or a conflicting +3 formula | VERIFIED code; impact OPEN |
| Roll eligibility | `scripts/engine/skills/skill-enforcement-engine.js`, `scripts/engine/skills/rules/training-rule.js`, `scripts/utils/skill-use-filter.js` | Skill-wide gates and application-specific requirements are not uniformly owned | VERIFIED code; runtime effect OPEN |
| Extra Skill Uses | `data/extraskilluses.json`, `packs/extraskilluses.db`, `scripts/utils/extra-skill-use-registry.js`, `scripts/engine/skills/extra-skill-use-registry.js` | 140 JSON vs 138 pack records; two differently scoped registries | VERIFIED counts; equivalence OPEN |
| Skill feats, substitutions and rerolls | `scripts/engine/skills/skill-feat-resolver.js`, `scripts/engine/skills/skill-feat-rule-resolver.js`, `scripts/engine/feats/skill-feat-runtime-patches.js`, `.../skill-feat-normalization-hooks.js` and book-specific variants | Multiple rule shapes and runtime hooks need typed ownership/cross-check | VERIFIED paths; exhaustive effect inventory OPEN |
| Talents and semantic mappings | `scripts/engine/talent/talents.js`, `docs/audits/talent-feat-pass3a-skill-sweep.md`, `docs/audits/talent-feat-phase3-final-semantic-authority.md` | Lexical tag association is not a mechanical rule; final 190-tag audit says NOT applied to production at its snapshot | VERIFIED report content; latest application OPEN |
| Mechanical synergies | `scripts/items/skill-data-resolver.js`, `scripts/items/item-defaults.js`, custom skill editor `system.synergies` | Editable `{name,bonus}` does not prove a published fixed synergy bonus | VERIFIED shape; RAW certification OPEN |
| Advisory/build synergies | `scripts/engine/suggestion/SynergyEvaluator.js`, `scripts/engine/suggestion/Level1SkillSuggestionEngine.js`, suggestion/tag systems | Recommendations must remain non-mechanical | VERIFIED separation in code intent; quality OPEN |
| Skill Challenges | `scripts/engine/skill-challenges/{SkillChallengeEngine,SkillChallengeRules,SkillChallengeState,SkillChallengeStore,SkillChallengeEffectResolver,SkillChallengeRollAdapter,SkillChallengeFeatHooks}.js`, GM surface, chat templates | Existing implemented Phase 3.5A-F must be reconciled, not discarded; no duplicate skill math | VERIFIED existence/structural report; live/RAW certification OPEN |
| Vehicle/operator/droid | `scripts/sheets/v2/vehicle-sheet/crew-skill-router.js`, vehicle-specific skill tests, droid actor rules, legacy `scripts/skills/skill-uses.js` | Operator identity, droid training, situational bonuses need end-to-end rules/consumer census | DISCOVERED; OPEN |
| House rules | `scripts/engine/progression/skills/skill-registry.js` Athletics consolidation, ranked skill modules | Optional Athletics/ranked modes cannot contaminate core 25 authority | VERIFIED presence; policy OPEN |
| Tests/audits | `tests/progression-data-jedi-class-skills.test.mjs`, `tests/class-phase-6f12-saboteur-skill-dispatch.test.mjs`, `tests/shield-recharge-skill-dispatch-authority.test.mjs`, `scripts/dev/audit-skill-challenge-complete.mjs` | Existing tests cover pieces; cross-domain V2 skill certification suite missing from this review | DISCOVERED; test execution NOT RUN |

## 0B. Counts and document-state checks

| Data source / audited area | Current evidence |
|---|---|
| `data/skills.json` | 25 records with exact individual keys; short summaries but no certified full published bodies |
| `packs/skills.db` | 19 records: 18 generic core skills plus one undivided `Knowledge`; **19/19 empty `system.description`** |
| Individual Knowledge in `packs/skills.db` | 0 of 7; runtime registry injects 7 from `data/skills.json` instead |
| `data/extraskilluses.json` | 140 records |
| `packs/extraskilluses.db` | 138 records; sampled records use generic `sourcebook: "Saga Edition"`, `page: null` |
| Class base rules | Five base class starting trained skills: Jedi 2, Noble 6, Scoundrel 4, Scout 5, Soldier 3, plus Intelligence modifier with minimum 1 overall |
| Skill Challenge historical structural report | `docs/audits/generated/skill-challenge-complete-report.md` dated 2026-06-30 says 47 OK / 0 errors; NOT rerun in this audit |
| Phase 3 skill-tag semantic report | `docs/audits/talent-feat-phase3-final-semantic-authority.md` states 353 feats, 1,187 talents, 190 tags; NOT yet proof of current production application |

## 0C. Verified architectural defects/conflicts to resolve

- **P0-001 [VERIFIED] Competing skill identity authorities.** `SkillRegistry.build()` skips generic Knowledge in the skill pack and fetches seven Knowledge subdivisions from JSON (`scripts/engine/progression/skills/skill-registry.js:33-75`). Its injected Knowledge entries have `classes: {}` and no source document. Risk: eligibility and metadata depend on consumer. Decision PROPOSED: one 25-entry canonical skill catalog; class eligibility derived from canonical class pack, not mutable duplicate skill-item class flags.
- **P0-002 [VERIFIED] Incorrect independent skill formula.** `scripts/engine/progression/skills/skill-validator.js:79-103` calculates +3 if class skill and +3 trained, omitting half-level and Skill Focus. **This is not Saga Edition RAW.** `scripts/actors/derived/derived-calculator.js:479-762` has the substantially correct +5 trained/+5 Focus/half-level logic. Do not merely patch the +3 numbers: eliminate/delegate the unauthorized calculator after proving callers.
- **P0-003 [VERIFIED] Incomplete trainability check.** `SkillValidator.canTrain()` (`:20-40`) verifies existence/already trained but does not verify class eligibility or all prerequisites. The comment for prerequisites is a placeholder. Runtime entry-point reachability remains to be traced.
- **P0-004 [VERIFIED] Self-contradictory trained-skill validator.** `SkillValidator.validateAllTrained()` (`:108-123`) calls `canTrain` on skills which are already trained, while `canTrain` rejects already-trained skills, producing warnings against otherwise legitimate choices whenever invoked. Fix algorithm by validating the current selection, not attempting to train it again.
- **P0-005 [VERIFIED] Non-atomic training state write.** `SkillEngine.train()` (`:24-67`) first writes `system.skills.<key>.trained` and subsequently `system.progression.trainedSkills` via `SkillState`; second failure can leave divergent state. Determine canonical writable field and transact once.
- **P0-006 [VERIFIED] Separate roll fallback formulas.** `scripts/rolls/skills.js:96-105,216-222` can compute skill values when derived totals are absent. Reconcile as a single derived resolver boundary, without silent divergent fallbacks. The legacy `legacyStaticTotal` branch in `derived-calculator.js:563-587` needs explicit droid/NPC cutover disposition, not blind deletion.
- **P0-007 [VERIFIED] Wrong/unprotected skill gates.** `scripts/utils/skill-normalization.js` marks Mechanics untrained-use allowed (`:28`) against CRB p.62's `No`, while all seven Knowledge disciplines are marked untrained-use disallowed (`:21-27`) against CRB `Yes` with trained-only Expert Knowledge. `training-rule.js:24-44` defaults an unknown skill to untrained allowed and does not handle individual application requirements.
- **P0-008 [VERIFIED] Extra-use access filtering is incomplete as a universal boundary.** `scripts/utils/skill-use-filter.js:51-84` returns true for structured non-Force skill uses after limited droid/shield requirements without looking at each record's trained-only field. Downstream checks may still block: mark complete-enforcement outcome OPEN until call flow proven.
- **P0-009 [VERIFIED] Trainability config conflates concepts.** `scripts/config/skills.js:61-66` labels `trainable` as `!s.untrained`, which is not the criterion for selection of a trainable class skill; any permitted class skill can be trained, including those with ordinary untrained uses. Trace consumers before editing.
- **P0-010 [VERIFIED] Multiple contexts for the word `synergy`.** `system.synergies` is an editor record (`name`, `bonus`; default `+2`) and `SynergyEvaluator.js` is an advisory weighted scorer. No published automatic skill-to-skill bonus has been certified from those schemas. Do NOT infer mechanical bonuses from suggestion relevance.
- **P0-011 [VERIFIED] Historical challenge model status drift.** `data/skill-challenges/skill-challenge-system-model.json` still says `foundation_only` even though the historical implementation report contains later GM tracker/roll/feat hook wiring. Reconcile docs/schema and live implementation in Phase 5.
- **P0-012 [VERIFIED] Legacy/house-rule branching exists.** Athletics consolidation is implemented by replacing Acrobatics/Climb/Jump/Swim in the registry (`skill-registry.js:84-117`). V2 canonical core must retain all 25 standard identities and isolate house-rule transformations.

## 0D. Open questions / remaining census work

- [ ] Establish complete active call graph and dynamic dispatch for `SkillEngine`, `SkillValidator`, `SkillState`, old `scripts/skills/skill-uses.js`, extra-use registries, and skill-feat resolvers. Classify ACTIVE / DEAD / TEST ONLY / LEGACY / CONFIGURABLE.
- [ ] Inventory all skill-dependent item and automation handlers, including vehicle crew, droid degree/training, species, backgrounds, healing, combat, defenses, equipment, condition track, and Force.
- [ ] Establish exact root of `CONFIG.SWSE.skills` and all skill registry caches, plus when actor derived state recalculates after feats/talents/items.
- [ ] Identify published optional skill modes, character types (heroic/nonheroic), and starting vs level-up entitlements. Certify against all pertinent books, not only CRB.
- [ ] Reconcile 140 JSON uses vs 138 pack uses by stable identity, provenance, scope, and actual sourcebook. Different record models mean two-count discrepancy does not necessarily indicate exactly two missing canonical uses.
- [ ] Determine which skill-feat rules execute at roll time and which are metadata/advisory only. Validate stacking, consumption, reroll provenance, substitutions, action economy, and use-specific DCs.
- [ ] Rerun existing tests and historical challenge audits on the approved current branch in a real checkout/Foundry v13 runtime (not possible via connector-only read environment here).

---

# Phase 1 - Canonical Core Skills

## 1A. Identity and core property certification

**VERIFIED identity authority:** Core Rulebook printed p.62 Table 4-2 **as corrected by October 2008 official errata** (Jedi Jump/Mechanics), with the seven disciplines separately enumerated under `Knowledge (Int)` on printed p.68. Therefore 18 generic core skill types + seven Knowledge specializations = 25 independently selectable training identities. The generic `Knowledge` row is a grouping, **not** a selectable universal skill that grants training in all disciplines.

**Read table carefully:** `Yes` in the untrained column means the skill permits untrained use *subject to footnotes, special restrictions, and application-specific trained-only requirements*. It does **not** grant every use of that skill to an untrained character. `Use the Force` is feat-gated. `Mechanics` is not allowed untrained at all. `ACP` is a penalty only under the published armor rules, not a blanket reduction for all armor users.

The following key/ability/class/ACP/untrained matrix has been checked against the primary printed table **and October 2008 official errata**. The one-line scopes are original paraphrases, not canonical benefit text.

| Canonical key | Published skill | Ability | Untrained skill checks | ACP? | Base-class access | Recognition summary (derived) |
|---|---|---|---|---|---|---|
| `acrobatics` | Acrobatics | DEX | Yes; application exceptions | Yes | Jedi, Scoundrel | Balance, tumble, fall mitigation, escape maneuvers |
| `climb` | Climb | STR | Yes | Yes | Scout, Soldier | Climb surfaces; risk of falling on failed checks |
| `deception` | Deception | CHA | Yes | No | Noble, Scoundrel | Mislead, disguise, feint, and deceive |
| `endurance` | Endurance | CON | Yes | Yes | Jedi, Scout, Soldier | Resist exertion, harsh conditions, and fatigue |
| `gatherInformation` | Gather Information | CHA | Yes | No | Noble, Scoundrel | Acquire rumors and intelligence through contacts |
| `initiative` | Initiative | DEX | Yes | Yes | All five base classes | Determine acting order; avoid feints |
| `jump` | Jump | STR | Yes | Yes | Jedi, Scout, Soldier | Long jumps, high jumps, and controlled descents |
| `knowledgeBureaucracy` | Knowledge (Bureaucracy) | INT | Yes; Expert Knowledge trained | No | Jedi, Noble, Scoundrel, Scout | Laws, business, institutions, and regulations |
| `knowledgeGalacticLore` | Knowledge (Galactic Lore) | INT | Yes; Expert Knowledge trained | No | Jedi, Noble, Scoundrel, Scout | Planets, history, sectors, and Force lore |
| `knowledgeLifeSciences` | Knowledge (Life Sciences) | INT | Yes; Expert Knowledge trained | No | Jedi, Noble, Scoundrel, Scout | Biology, medicine, and living systems |
| `knowledgePhysicalSciences` | Knowledge (Physical Sciences) | INT | Yes; Expert Knowledge trained | No | Jedi, Noble, Scoundrel, Scout | Astrogation, physics, chemistry, and engineering |
| `knowledgeSocialSciences` | Knowledge (Social Sciences) | INT | Yes; Expert Knowledge trained | No | Jedi, Noble, Scoundrel, Scout | Societies, philosophy, psychology, and culture |
| `knowledgeTactics` | Knowledge (Tactics) | INT | Yes; Expert Knowledge trained | No | All five base classes | Military strategy and movement of forces |
| `knowledgeTechnology` | Knowledge (Technology) | INT | Yes; Expert Knowledge trained | No | Jedi, Noble, Scoundrel, Scout | Devices, technology, and current advancements |
| `mechanics` | Mechanics | INT | NO; skill trained-only (untrained Aid Another permitted by errata) | No | Jedi, Scoundrel, Scout, Soldier | Disable and repair devices; explosives and droids |
| `perception` | Perception | WIS | Yes; application exceptions | No | All five base classes | Spot, search, sense, and listen |
| `persuasion` | Persuasion | CHA | Yes | No | Noble, Scoundrel | Alter attitudes, influence, and negotiate |
| `pilot` | Pilot | DEX | Yes; application exceptions | No | All five base classes | Control vehicles and starships |
| `ride` | Ride | DEX | Yes | Yes | Noble, Scout | Control and guide mounts |
| `stealth` | Stealth | DEX | Yes | Yes | Scoundrel, Scout | Hide and move unnoticed |
| `survival` | Survival | WIS | Yes | No | Scout | Track, navigate, and obtain resources in the wild |
| `swim` | Swim | STR | Yes | Yes | Scout, Soldier | Move through and survive in water |
| `treatInjury` | Treat Injury | WIS | Yes; application exceptions | No | Noble, Soldier | First aid, healing, surgery, and medical treatment |
| `useComputer` | Use Computer | INT | Yes; application exceptions | No | Noble, Scoundrel, Soldier | Access data, security, commands, and droid programming |
| `useTheForce` | Use the Force | CHA | Default feat-gated; explicit per-use exceptions (e.g., Empath Telepathy); individual uses may require training | No | Jedi, or any class with Force Sensitivity | Use Force applications; separate feat eligibility gate and rule-granted exceptions |

**Source note:** `Knowledge (Tactics)` is on the Soldier class list; the other six Knowledge disciplines are not Soldier class skills by default (CRB Table 4-2 footnote 2). Multiclass class lists combine; Force Sensitivity can independently grant Use the Force as a class skill. This table covers only base classes; other source-backed class-skill grants must be resolved separately.

## 1B. Core mechanics, verified against primary source

| Rule | Canonical statement / expected engine behavior | Evidence |
|---|---|---|
| Check total | `d20 + floor(character level / 2) + key ability modifier + 5 if trained + applicable modifiers` | CRB printed p.58; PDF page 59 |
| Class skill | Grants eligibility to select training, **not** a universal `+3` bonus to skill checks | CRB pp.58,62; multiclass section |
| Minimum starting training | Starting class trained count + INT modifier, minimum 1 | CRB pp.58 and class sections |
| Training bonus | Exactly `+5` to checks of the trained skill, except expressly overridden house rules | CRB p.58 |
| Skill Focus | `+5 competence` bonus for one already trained selected skill; multiple selections must affect different skills; same selection does not stack | CRB feat section printed p.88 |
| Skill Training | Train one currently untrained skill from one of the character's class skill lists; multiclass may combine class lists | CRB printed pp.54/58/88 (verify final page for precise multiclass section) |
| Knowledge identity | Each discipline trained separately; basic Common Knowledge DC 10 accessible untrained; Expert Knowledge requires trained, swift action, variable DC | CRB printed p.68 |
| Mechanics | The entire skill is `Trained Only` | CRB pp.62 and 68-70 |
| Use the Force | **Default Core rule:** Force Sensitivity grants check permission and class-skill eligibility, **not** automatic training. Some applications require training. **Specific printed exceptions exist**, notably near-human Empath permitting untrained Telepathy without the feat; see Checkpoint 8. | CRB pp.62, 77 and Force Sensitivity / Force Training feats; *Unknown Regions* p.18 |
| Force Training | Requires both Force Sensitivity and training in Use the Force (distinguishes permission from training) | CRB feat chapter printed p.85 |
| Armor check penalty | For a skill whose ACP column is Yes, when wearing armor without applicable proficiency: light -2, medium -5, heavy -10; respect other rule overrides | CRB printed pp.62 and skill chapter intro |
| Take 10 | Normally requires no rush/threat/distraction and a trained skill; exceptions may be granted by GM or specific abilities | CRB printed p.61 |
| Take 20 | Only when sufficient time and no consequence for failure; consumes 20 times normal effort, with application-specific restrictions | CRB printed p.61 |
| Skill assistance | Helpers may attempt DC 10; qualifying help gives the acting character +2 circumstance; GM determines meaningful number/type of helpers | CRB printed p.61 |
| Opposed check tie | Compare skill modifiers; if still tied, reroll | CRB printed p.59 |
| Retry | Per application, not a blanket `retry: true` for every use | CRB skill descriptions pp.62-77 |
| Skill application restrictions | Must enforce separately from base skill permission: trained-only, feats, gear/kits, target, time, opposed defenses, circumstances, resource costs, and special DC/effect logic | CRB skill descriptions pp.62-77 |

**Caveat:** The OCR text in the introductory rules uses the phrase "some skills (such as Use the Force) can't be used untrained," while the printed Table 4-2 explicitly lists Use the Force `Yes` with note 3 and the feat text permits checks through Force Sensitivity. The final model follows the table plus Force Sensitivity prerequisite and per-application trained-only restrictions. Flag any surviving ambiguity for rule-owner adjudication before shipping (no silent interpretation). This preserves distinctions the source explicitly makes.

## 1C. Certified class-skill mismatch ledger

| Skill pack record | `packs/skills.db` currently | CRB table / class pack | Required disposition |
|---|---|---|---|
| Mechanics / Jedi | `true` | **Official 2008 errata ADDS Mechanics to Jedi class skills.** Current pack skill flag is right; Jedi `packs/classes.db` list and build authority omit it. | **Keep skill pack flag**; correct canonical Jedi class authority and test. Earlier recommendation SUPERSEDED. |
| Jump / Jedi | `true` | **Official 2008 errata ADDS Jump to Jedi class skills.** Current pack skill flag is right; Jedi class pack and build authority omit it. | **Keep skill pack flag**; correct canonical Jedi class authority and test. Earlier recommendation SUPERSEDED. |
| Ride / Scout | `false` | Scout class skill | Correct source-aligned class eligibility |
| Use the Force / Jedi | `"Requires Force Sensitivity"` | Jedi class skill and Force Sensitivity gate is distinct | Separate base-class eligibility from actor/feat skill-use gate; do not flatten to a single boolean in rule logic |

The remaining skill-pack class flags have **not** been certified field-by-field as error-free merely because these discrepancies were specifically found; this is the first identified delta set. The existing five base class lists in `tools/lib/core-class-skills-authority.mjs` and `packs/classes.db` match the **uncorrected printing**, but need official errata corrections to Jedi Jump and Mechanics before they can be canonical anchors. Prestige classes, species, backgrounds, and special class sources remain separate review targets.

## 1D. Proposed canonical data design - NOT yet approved for implementation

- The corrected V2 `packs/classes.db` should be the **class-skill eligibility authority**; **the current Jedi list is deficient** under official errata. It should include the five heroic class lists and other canonical class grants. Do not duplicate class truth inside 25 skill documents as independently editable runtime authority.
- The skill catalog holds one record per skill identity: `key`, `name`, `ability`, `description.fullRulesText`, `description.summary`, `sourcebook`, `page`, `baseUntrainedAllowed`, `armorCheckPenaltyApplies`, `requirements`, and typed application references. Use existing V2 field naming where already canonical; field names here are an implementation concept, not a new imposed schema.
- Skill-use records own discrete actions: `skillKey`, stable `useId`, source/page, `trainedRequired`, feat/Force/gear/resource prerequisites, action timing, retry/take10/take20 handling, target/defense, DC calculation, opposed check rules, outcome, and once-per-X/resource consumption where applicable.
- Actor writable skill state should have **one** canonical source for `trained`, `focused`, `selectedAbility`, and player adjustment; derived totals are **read-only computed**. Eliminate semantically redundant progression training maps after reachability audit and cutover plan.
- Conditional feat/talent/species/equipment skill effects are owned by their source items as typed rules and consumed in one roll/modifier path; do not copy their effects into canonical skill definitions.
- Skill Challenges consume resulting validated checks and then own encounter-level success/failure/GM permission state. No duplicate skill math.
- Semantic tags, mentor recommendations, and build synergy scores remain advisory and cannot authorize training or modify DCs.
- Rule variants such as Athletics consolidation and ranked skills remain explicit *house-rule* overlays, disabled when canonical core is selected; never silently replace the standard 25.

## 1E. Level 1 / progression legality assertions for eventual tests

1. A first-level Jedi has 2 + INT modifier trained choices (minimum 1) and **MAY select Jump and Mechanics as Jedi class skills under the October 2008 official errata**; Use the Force selection still requires meeting actual feat/prerequisite policy. Earlier exclusion SUPERSEDED.
2. A Scout can select Ride as trained; Scoundrel can select Mechanics; Knowledge (Tactics) is Soldier-class eligible while the other six are not unless another grant allows them.
3. Seven Knowledge disciplines are independent for training, Skill Focus, prerequisites, and checks: training in Technology does not train Tactics.
4. Multiclass does not automatically grant newly trained skills, but expands eligible class skill lists for later Skill Training choices.
5. Non-Force-sensitive actors cannot roll Use the Force, even if malformed actor skill flags say `trained: true`; Force-sensitive but untrained actors are not automatically eligible for trained-only Force applications or Force Training.
6. A nontrained character cannot roll Mechanics; can attempt basic Common Knowledge; cannot attempt Expert Knowledge.
7. Test droids, nonheroic NPCs, species, careers, and optional rules against their specific published rule sources before claiming completeness.
8. Skill totals at character levels 1/2/3, INT- or CHA-based examples, focused/trained and untrained, armored/unarmored, with/without situational modifiers, must match one V2 derived calculator and roll preview.
9. A training selection must either be fully committed to its single authorized actor field or not committed at all; rejected attempts should not partially mutate actor data.
10. Disabled/inaccessible uses must explain the **specific** failed requirement (training, feat, equipment, action, target, scene) rather than mislabeling all denials as untrained.

## 1F. Initial individual application/source exceptions certified in this pass

These are **selected** primary-source checks, not a declaration that the full skill-use corpus is reconciled. Their purpose is to prevent the Phase 1 metadata model from flattening skill-specific rules while later Phase 2 inventories every application. Page references are printed book pages, not PDF indices.

| Published skill/application | Certified rule fact | Source | Consequence for V2 |
|---|---|---|---|
| Acrobatics / Cross Difficult Terrain | A trained-only Acrobatics application with DC 15 | CRB p.63, PDF p.64, visually read | `trainedRequired` belongs to the use, not whole skill |
| Acrobatics / Fall Prone; Reduce Falling Damage; Stand Up from Prone; Tumble | Each is separately marked trained-only in the Acrobatics description | CRB p.63, PDF p.64, visually read | Model distinct use permissions and action/consequence rules |
| Acrobatics / generic Take 10/20 | Acrobatics specifically disallows both Take 10 and Take 20 | CRB p.63, PDF p.64, visually read | Do not set global `takeTen: true` merely because character is trained |
| Acrobatics / Fighting Defensively | **Official 2008 errata replaces the misprinted +2 with +5**; Combat p.152 specifies +5 for trained Acrobatics or +10 if foregoing all attacks (not additive with base bonus) | CRB pp.63,152 as corrected by 2008 errata pp.1-2 | This is a combat-action defense override, not a skill-roll modifier; prior +2 assertion SUPERSEDED |
| Knowledge / Common Knowledge | Basic check DC 10 and knowledge field context; no training requirement listed | CRB p.68, PDF p.69, visually read | Base skill remains usable untrained |
| Knowledge / Expert Knowledge | Trained-only, swift action, DC according to difficulty | CRB p.68, PDF p.69, visually read | Use-specific gate; preserve seven distinct fields |
| Mechanics / every skill check | Entire skill explicitly `Trained Only` | CRB p.68, PDF p.69, visually read | `baseUntrainedAllowed: false` |
| Use Computer / Reprogram Droid | Trained-only and tool kit required | CRB p.75, PDF p.76, DJVU support; verify detailed action/DC at Phase 2 | Permissions must combine training + equipment + target droid |
| Treat Injury / Surgery, Revivify, treating diseases/poison/radiation | Multiple medical applications carry their own trained-only and kit requirements; actual damage/cost/timing vary | CRB pp.74-75, PDF pp.75-76; DJVU support | Distinct application records, not one generic `Treat Injury` action |
| Use the Force / Activate Force Power | Explicitly trained-only | CRB p.77, PDF p.78, visually read | A Force-sensitive but untrained user does not gain Force power activation |
| Use the Force / Force Sensitivity prerequisite | No Use the Force check without the Force Sensitivity feat; the feat confers class-skill status, not automatic training | CRB p.77; feat chapter | Use separate feat-permission and skill-training predicates |

**Additional test requirement:** The source-backed trained-Acrobatics defensive bonus must be audited against both the current derived defense and the fighting-defensively combat action pipeline; this is a concrete example of why the Skill Ecosystem audit cannot stop at skill-roll math.

## 1G. Phase 1 outstanding work before certification closeout

- [ ] For all **25 skills**, transcribe/verify the full printed description and player-facing short summary from the PDF, including Retry, Special, Time, default take10/20, ACP, and every published basic application; distinguish transcription from authored summary. This is not done merely by documenting identities.
- [ ] Verify sourcebook/page citations *per record*, not the generic `Saga Edition` metadata in pack skill-uses.
- [ ] Source-verify additional published skill applications in supplemental books; these are Phase 2 plus Phase 1 core-use interface dependencies.
- [ ] Audit the complete Knowledge discipline mapping in prerequisites, ranks, classes, UI, feat selection, and skill challenges.
- [ ] Certify all five class lists/initial training counts in current `packs/classes.db` plus nonheroic/prestige rules and grants from backgrounds/species/feats.
- [ ] Separate canonical skill-wide gates and application-wide gates in code contract; adjudicate any rulebook/errata ambiguity explicitly.
- [ ] Write red/green unit tests before retiring `SkillValidator` math or any old registries; test static import reachability and actual Foundry v13 flows.
- [ ] Rerun strict tests after final implementation. No tests have been executed in this connector-only Phase 0-1 pass.

---

# Continuation checkpoint 2 - Phase 0 dependency and skill-use identity convergence (2026-11-23)

**Evidence basis:** Live GitHub connector file reads pinned to `main` commit `82c2b083c9a03273863c0a35a7acd59a29427740`; supplied searchable sourcebook TXT and rendered Core PDF printed pp.68-69, 71-72, 75-76. No local repository checkout or execution of Foundry/tests. All findings below are audit observations, not implementation changes.

## 0E. Skill-use data parity: exact 140/138 result

Two complete read-only datasets were compared by normalizing `application` (case and punctuation insensitive), rather than assuming row position or matching guessed IDs.

| Test | Result / qualification |
|---|---|
| Source `data/extraskilluses.json` | **140 records / 140 distinct normalized application labels** |
| Source `packs/extraskilluses.db` | **138 records / 138 distinct normalized application labels** |
| Pack applications without JSON label equivalent | **0** |
| JSON applications without pack label equivalent | **2** |
| JSON-only #1 | `Situational modifiers` (intimidation modifier table, not necessarily a standalone action) |
| JSON-only #2 | `Saber Lock (Requires Block Talent)` (optional lightsaber combat rule, not necessarily a normal skill application) |
| `system.page` absent in packed records | **137/138** |
| Sole populated packed page | `Restore Shields (Droid)`, `Saga Edition Core Rulebook`, p.197 |
| `page` absent in JSON records | **139/140** |
| `skill` property absent in JSON records | **117/140** (many depend on text inference) |
| `trainedOnly` property absent in JSON records | **128/140** (not proof of permission) |
| `system.trainedOnly === true` in pack | **44/138**, while access must also honor parent-skill restrictions |
| `system.actionType` across pack | **138/138 are `standard`** despite diverse `actionTypeRaw` descriptions |
| Stored packed `system.skill === 'knowledge'` | **4** (invalid as a single trainable discipline under the certified 25-identity model) |

**VERIFIED:** Matching all 138 labels does NOT prove the underlying rule details are equivalent. The JSON and pack have different schemas; pack-only normalization fields can introduce incorrect permissions, and JSON fields often omit skill ownership and training flags. **No more than two label-level omissions exist under this comparison, but full printed-source completeness is NOT established.**

**Disposition of the two JSON-only entries:**

1. `Situational modifiers` describes circumstances for **Persuasion / Intimidate**, not an independent action. **PROPOSED:** encode the source-backed circumstance table under the Intimidate application, with a GM context/choice; do not create a meaningless generic button. Verify the exact p.71 modifiers and rule labels in the PDF.
2. `Saber Lock` occurs in **Jedi Academy Training Manual**, under **Message from the Faculty: Saber Locks**. The searchable source explicitly calls it **an optional rule**, triggered when a character's Block talent exactly negates an incoming attack; the parties then make opposed Initiative checks, with a resulting unarmed attack opportunity. **PROPOSED:** optional combat/Block reaction hook, not an always-available standalone Use the Force application. **OPEN:** render/check the JATM page and its exact page number before certification; determine whether the house/optional-rule setting is active. The lack of a pack row is not automatically a missing required canonical action.

## 0F. New high-priority data/contract defects

| ID | State | Exact location / observed condition | Proposed correction and required regression |
|---|---|---|---|
| **P0-013** | VERIFIED | `packs/extraskilluses.db` has `system.actionType: 'standard'` for **all 138** applications, even those whose own `actionTypeRaw` says `move action`, `swift action`, `full-round`, `reaction`, `1 hour`, `8 hours`, or variable | Represent action economy and elapsed time as distinct canonical typed metadata fields; dispatcher displays time, **GM adjudicates elapsed duration under DECISION-001**, while existing action-resource checks are reviewed separately. E.g. Pilot/Increase Vehicle Speed must be swift, Treat Injury/Surgery 1 hour, Use Computer/Access Information 1 min to 1 day by tier. Do not treat all 138 as errors without source verification; the field is demonstrably uninformative. |
| **P0-014** | VERIFIED | `packs/extraskilluses.db` `Knowledge (expert/trained)` has `trainedOnly:false`, `actionType:'standard'`, `actionTypeRaw:'instant'`, and `skill:'knowledge'`. **Core p.68** specifies Expert Knowledge as **trained-only** and **swift action**. | Reauthor the common/expert application as one typed rule usable by the **selected Knowledge discipline**; prevent cross-discipline training inheritance. Test trained vs untrained, swift action, and field-specific DC 15-25. |
| **P0-015** | VERIFIED | `packs/extraskilluses.db` `Anticipate Enemy Strategy (Knowledge Tactics, trained)` has `skill:'knowledge'`, `trainedOnly:false`, `actionType:'standard'`, `actionTypeRaw:'move action'`, `dc:null`, generic `sourcebook:'Saga Edition'`. **Clone Wars Campaign Guide** TXT Skills / Knowledge (Tactics) explicitly defines trained-only, move action, DC = target Will Defense (or 10 + CL without Will). | Attach to **`knowledgeTactics`**, source-back to Clone Wars, make DC computed against target, and enforce range/line of sight, trained access, GM outcome, move action. Final book page/layout check OPEN. |
| **P0-016** | VERIFIED | `packs/extraskilluses.db` `Increase vehicle speed (trained, swift)` is `trainedOnly:false`, `actionType:'standard'` despite `actionTypeRaw:'swift'`; Core p.72 states trained-only, DC20, swift action; failure moves vehicle -1 condition track. | Correct trained/access/action/DC and model both failure penalty and success scaling (+1 square per 5 over DC). Test character Pilot ownership and vehicle operator identity. |
| **P0-017** | VERIFIED; clarified in checkpoint 3 | `packs/extraskilluses.db` `Climb at full speed (accelerated)` uses `dc:5`, while the **printed Core p.64** instead applies **-5 to the Climb CHECK** against the original surface DC. Treating this as a fixed DC 5 is definitively wrong. A +5 adjustment to the DC is arithmetically equivalent in a simple check but is not the exact printed mechanic or an interchangeable representation for all modifier systems. | Represent the **-5 check penalty**, preserve the normal terrain/surface DC and full-speed movement/action details; do not encode `dc:5`. Source certified from PDF printed p.64 / PDF page 65. Test multiple surface DCs, condition modifiers and one-time application. |
| **P0-018** | VERIFIED | `packs/extraskilluses.db` `Perform Surgery (trained, surgery kit, 1 hour)` has `actionType:'standard'` / raw `1 hour`. Printed Core pp.74-75 establishes one uninterrupted hour and kit/training requirements. | Separate published `elapsedTime` metadata from combat action cost. Validate surgeon/target/kit/feat subtype and distinct procedure DC/effect checks; **GM adjudicates completion of the one-hour narrative requirement, with no automatic timer**. Avoid treating every procedure as the same action. |
| **P0-019** | VERIFIED | `scripts/utils/extra-skill-use-registry.js:60-83` hydrates **pack first**, uses JSON **only if pack has zero documents**. Thus 140 JSON does not simply augment 138 in a normal successful pack load. `:510-569` normalizes fallback names and `trainedOnly`; missing explicit `skill` invokes name inference. | One certified source only after cutover; all 25 canonical skill keys explicit, no silent skill-name guessing in the production authority. Tests for missing/corrupt pack, duplicate IDs, invalid keys, and no unreviewed fallback. |
| **P0-020** | VERIFIED | `scripts/rolls/skills.js:429-451` exports a **third** `calculateSkillModifier` formula with +5 trained/+5 focus/ACP but **no half-level**. In addition to `SkillValidator.calculateSkillModifier`'s +3 formula and the roll's inline fallback. | Delete or delegate unauthorized calculators after validating call graph. Static search showed no external direct named call to this helper, but dynamic reachability/Foundry usage is still OPEN. |
| **P0-021** | **PARTIALLY SUPERSEDED** | `packs/classes.db` matches the **uncorrected** Core heroic class lists and correct 2/6/4/5/3 starting counts, but **Jedi Jump and Mechanics must be added under official 2008 errata**. The class references mix pack skill IDs with a textual `Knowledge(all skills, taken individually)` wildcard and Soldier `Knowledge (Tactics)`. | Correct Jedi class skills before certifying five class lists; preserve correct starting counts; resolve the seven Knowledge identities without ambiguous string parsing. |
| **P0-022** | VERIFIED | `scripts/engine/progression/skills/skill-registry.js:130-160` computes pack entry keys from lowercased names, strips spaces/parentheses; `getClassSkills()` tests `Boolean(skill.classes[className])`. This would interpret any nonempty requirement string as true and injected Knowledge `classes:{}` as false. | Class-skill eligibility must query class authority, while skill registry only owns identity/rules. Test conditional grants explicitly rather than truthiness. Static active-use proof of `getClassSkills()` OPEN. |

The high-risk packed Knowledge applications are **all four**: `Identify item function`, `Anticipate Enemy Strategy`, `Knowledge (expert/trained)`, and `Knowledge (common)`. `Identify item function` needs source-identity verification; do not assume it is a universal Knowledge option until the exact book and field are found.

## 0G. Reachability tracing: verified import and consumer boundaries

| Path | Verified direct linkage | Reachability conclusion |
|---|---|---|
| `scripts/core/data-preloader.js:236-244` | `SkillRegistry.build()` startup/preload path; also called by `scripts/engine/progression/hooks/system-init-hooks.js` and `scripts/apps/progression-framework/steps/skills-step.js` | **ACTIVE BY STATIC WIRING**, Foundry behavior not yet observed |
| `scripts/apps/progression-framework/steps/skills-step.js` | Imports/uses registry for player selection; actor context and house rules | **ACTIVE LIKELY**; complete training commits pending trace |
| `scripts/engine/progression/engine/progression-engine-instance.js:12` | Imports `SkillEngine` | **IMPORT VERIFIED ONLY**; no `SkillEngine.train(` call found in targeted repository search; do not assume erroneous +3 calculator is active in current progression flow |
| `scripts/engine/progression/skills/skill-engine.js` | Calls `SkillValidator.canTrain`, `SkillState.addTrained`, `SkillValidator.calculateSkillModifier` | These paths execute **IF this SkillEngine is invoked**. Check dynamic actions/global registrations before removal. |
| `scripts/utils/extra-skill-use-registry.js:60-83` | Compendium-first, JSON fallback hydration for sheets and `SkillUseFilter` | **LIVE CONSUMER AUTHORITY BY CODE INTENT**, runtime tests pending |
| `scripts/engine/skills/extra-skill-use-registry.js` | Own comment says **feat-granted eligibility defaults**, separate from actual compendium-backed use list; consumed by `skill-feat-rule-resolver.js` | A **different responsibility** despite identical class name; compare overlapping defaults, do not conflate records. |
| `scripts/rolls/skills.js:225-380` | `SkillEnforcementEngine`, `SkillFeatResolver`, equipment/feat/special rules, `SWSEChat.postRoll` | **ACTIVE ROLL CANDIDATE** with broad static callers, canonical derived totals preferred, but fallback math and application authorization require review. |
| `scripts/engine/skill-challenges/SkillChallengeRollAdapter.js` and `scripts/ui/chat/chat-interaction-bridge.js` | Adapter defines GM-reviewed challenge ingestion; chat bridge references adapter | **STRUCTURAL WIRING**, historical 47-check report; must trace actual post-roll event path and prove GM-only mutation in Foundry 13. |
| `scripts/skills/skill-uses.js` | Repository tests and historical integration docs refer to module; no direct `JumpUses`/`KnowledgeUses` consumer identified in targeted search | **DELETION BLOCKED:** dynamic calls/test-only/old macros unresolved; no permission to remove yet. |

**Static-search limitation:** GitHub code search may miss dynamic imports/property access; absence of a direct textual call is NOT proof a function is dead. This checkpoint advances the census but Phase 0 is not complete until all direct and dynamic consumers are classified.

## 0H. New high-priority current-HEAD roll/challenge and feat-hook integration findings

### P0-023 — Skill Challenge roll producer has regressed since the historical 3.5 audit

**VERIFIED current-source mismatch; actual live Foundry reproduction still pending.**

- `scripts/dev/audit-skill-challenge-complete.mjs:75` checks that `scripts/rolls/skills.js` contains **both** `SkillChallengeRollAdapter` and `postRollReviewCardFromSkillRoll`.
- `scripts/dev/audit-skill-challenge-roll-integration.mjs:35-37` requires the roller to import that adapter, retain `skillRollMessage = await SWSEChat.postRoll(...)`, and call `postRollReviewCardFromSkillRoll` after creating the normal roll card.
- The inspected current `scripts/rolls/skills.js:340-427` posts a `SWSEChat.postRoll({...})` and ignores the returned message, with **no reference** to `SkillChallengeRollAdapter` or `postRollReviewCardFromSkillRoll`. Its `swse` flags include `skillRoll: true`/`skillKey`, but the earlier integration pass also expects the roll/message context.
- `scripts/chat/swse-chat.js:291-350` builds and posts the ordinary holo roll and returns its created message without calling the challenge adapter.
- `scripts/ui/chat/chat-interaction-bridge.js:738-745,793` still dynamically imports the adapter for **GM review-button resolution**, which is downstream of review-card creation, not a substitute for the absent initial producer.
- A repository-wide targeted search for `postRollReviewCardFromSkillRoll` finds the definition and audit/design text, **but no current source-code call site**.

**Consequence:** The historical `docs/audits/generated/skill-challenge-complete-report.md` result of **47 OK / 0 errors on 2026-06-30** is stale as evidence for current HEAD. The specific `skill-roll:wired` static assertion would fail against the currently fetched main-branch files. This does **not** prove the GM manual tracker or existing review-button click handler are broken; the normal-roll-to-review-card pathway must be restored/verified.

**Claude requirement:** Restore a **single** post-success, post-chat-message adapter invocation with a valid message/actor/skill/DC context; enforce correct GM visibility and duplicate submission prevention; explicitly test end-to-end in Foundry v13. Update the structural test to actually exercise a simulated roll/message handoff rather than relying exclusively on string inclusion.

### P0-024 — Skill feat runtime extensions currently monkeypatch method implementations

**VERIFIED code shape, registration reachability OPEN.** `scripts/engine/feats/skill-feat-runtime-patches.js:395-470` wraps and reassigns existing `SkillFeatResolver` methods (`getSkillRerollOptions`, `resolveChatRerollButton`, `resolveSkillUseSubstitution`) at runtime, merging `SkillFeatRuleResolver` rules and adding once-per-day consumption checks. A targeted search for `registerSkillFeatRuntimePatches` returned only its defining module, so active registration is not proved by this audit. The wrapper includes deduplication for reroll options, but this is not enough to certify equivalence or guard all bonus/substitution paths.

**PROPOSED clean-V2 disposition:** One explicit typed skill-effect rule router with direct registered consumers; no hidden method replacement, no source-key heuristic deduplication as a substitute for stable feat IDs, and no duplicated effect consumption across ModifierEngine and roll-time processors. **Test first** whether the patch is actually active, then create skill feat/talent fixtures for bonus, skill swap, ability swap, reroll, daily/encounter exhaustion, and re-entrant registration.

### P0-025 — No published skill-synergy bonus should be inferred from the custom editor

**VERIFIED source inventory; full mechanics audit OPEN.** The editor supports editable `system.synergies` entries and a default text bonus `+2`, but `packs/skills.db` currently provides no independently certified synergy relationships. Targeted code search for `system.synergies` found its skill-data presentation resolver and custom skill editor template, **not a demonstrated roll-calculation consumer**. `scripts/engine/suggestion/SynergyEvaluator.js` is expressly a weighted recommendation scorer, not a rules authority.

**PROPOSED:** Retain source-backed relationships only after identifying the exact published effect/feat/talent/item and its conditions. Keep advisory build relationships separate. If a mechanical synergy is published, apply it through the typed owner rule and test stacking; otherwise do not auto-generate `+2` from an empty/default editor field.

# Phase 1 continuation - core application specification and source-specific rulings

## 1H. Source-backed priority application contracts (not complete catalog)

These entries are **verified against the supplied Core Rulebook PDF page images** unless explicitly noted TXT-only. This is a compact implementation specification; the full player-facing published wording must be verified and handled separately.

| Parent skill and application | Canonical rule data | Evidence / implementation risk |
|---|---|---|
| Knowledge (any one discipline): Common Knowledge | DC 10 basic question; no trained gate. An independent Knowledge field is selected for every check. | Core printed p.68 / PDF p.69. Pack currently uses unspecialized `knowledge`. |
| Knowledge (a trained discipline): Expert Knowledge | **Trained only; swift action; DC 15 to 25** by question difficulty; GM may adjust. | Core p.68 / PDF p.69. Pack action and training fields wrong. |
| Mechanics / Disable Device | **Entire parent skill trained-only**; requires **security kit** for relevant disabling; task difficulty has distinct DCs (simple 15, tricky 20, complex 25); full-round action. Failure by 5+ may trigger hazardous consequences. | Core pp.68-69 / PDF pp.69-70. Do not equate kit, explosive and sabotage requirements blindly. |
| Mechanics / Set Detonator, Place Explosives, Disarm Explosive | Distinct applications; set detonator DC10, place against structure with check to maximize effect, disarm normally DC15 or set DC where higher; each has separate outcomes/failure thresholds. | Core printed p.69 / PDF p.70. Distinct effects should not collapse to generic Mechanics success. |
| Pilot / Increase Vehicle Speed | **Trained only, swift, DC20**; no Take10. Failure: vehicle -1 condition step; success grants +1 square speed, +1 additional square per 5 above DC **until the start of the pilot's next turn**. | Core p.72 / PDF p.73. Pack action and training wrong. |
| Pilot / Engage Enemy | **Trained only:** may roll Pilot instead of Initiative to determine combat order when piloting a vehicle. | Core p.72 / PDF p.73. This is an initiative substitution, not a permanent Pilot modifier. |
| Ride / Ride Mount and situational actions | Routine mount operation often no check; circumstances have different DCs; **fast mount/dismount as swift on successful DC20**, otherwise normal move, as specified. | Core p.72 / PDF p.73; avoid auto-rolling all mundane ride interactions. |
| Persuasion / Intimidate | **Full-round** and opposed against target's **Will Defense**; circumstance modifiers are part of the application. | Core p.71 / PDF p.72. JSON-only `Situational modifiers` belongs to this rule-context family. |
| Use Computer / Access Information | Information tiers: **general DC15/1 minute, specific DC20/10 minutes, private DC25/1 hour, secret DC30/1 day (8 h)**; secret information additionally requires computer attitude **helpful**. | Core p.76 / PDF p.77. Keep network/attitude prerequisites; pack `actionType:'standard'` is insufficient. |
| Use Computer / Improve Access | **Trained only, full-round**, opposed against computer **Will Defense**, with computer attitude modifiers; failure may worsen attitude, lock out, and notify administration. | Core p.76 / PDF p.77. Requires context-sensitive machine state and consequences, not fixed binary success. |
| Use Computer / Reprogram Droid | **Trained only; tool kit; 10 minutes; DC = target droid Will Defense**. Multiple operations (new master, copied data, trained skills, etc.) affect persistent droid data. | Core p.76 / PDF p.77. A mutation/authorization operation, not just a generic skill chat roll. |
| Treat Injury / Revivify | **Trained only; medical kit; full-round; DC25; reach target within 1 round of death**. | Core p.75 / PDF p.76. Must check death timing and equipment. |
| Treat Injury / Perform Surgery | **Trained only; surgery kit; uninterrupted 1 hour**; Heal Damage and Install Cybernetic Prosthesis have separate checks and prerequisite rules. | Core pp.74-75 / PDF pp.75-76. Pack loses elapsed time. |
| Treat Injury / Treat Disease, Poison, Radiation | **Each explicitly titled Trained Only and medical kit required**; disease/radiation checks need 8 hours; poison is full-round. | Core p.75 / PDF p.76. See editorial conflict noted below. |

**Primary-source ambiguity worth explicit adjudication:** Printed Core p.75 marks Treat Disease and Treat Radiation as **Trained Only**, but the following text in each application refers to serving one creature "if untrained" versus six if trained. That is internally inconsistent within the published paragraph; do not infer that untrained treatment is legal from the latter capacity sentence while ignoring the heading. **OPEN:** check official errata if available during final adjudication; preserve both pieces of evidence, and prefer the explicit trained-only header provisionally.

## 1I. Full Core skill-application review queue by skill (TXT search index, NOT certified list)

The following is a **working checklist** extracted by inspecting the supplied Core Rulebook searchable text, supplemented with printed-page images where indicated. These are headings/groups for later granular source checks, not a claim that every variant/DC/exception is correct or completely enumerated. Each family must ultimately be expanded into stable application identity, parameters, source page, and test fixture.

| Skill / printed Core location | Review these use families and important boundaries |
|---|---|
| Acrobatics, p.63 | Balance; Cross Difficult Terrain; Escape Bonds; Fall Prone; Reduce Falling Damage; Stand Up from Prone; Tumble; Fight Defensively trained defense bonus. Several individual uses trained-only, not the whole skill. |
| Climb, pp.63-64 | Climb Surface DC-by-terrain table; accelerate climb (+DC modifier); falling, failed check thresholds, carrying/assistance; retry/take10/take20 restrictions. |
| Deception, pp.64-65 | Deceptive Appearance/disguise; Deceptive Information/bluff; feint; hiding intent; opposed vs Perception; duration and retry. |
| Endurance, pp.65-66 | Forced march; sleep in armor; hold breath; hunger, thirst, swimming/treading; when a check is triggered and when effects begin. |
| Gather Information, pp.66-67 | News/rumors; locating a person; social costs and time; information availability; effects of a Persuasion-assisted reduction. |
| Initiative, p.68 | Start battle; avoid feint (opposed Deception); vehicle size effects; conditional Take10. |
| Jump, p.68 | Running long/high jump; DC from distance; run-up doubling rule; Jump Down; speed cap; Take20 only when no fall consequence. |
| Seven Knowledge disciplines, p.68 | Seven independent areas of expertise; Common Knowledge vs Expert Knowledge; trained gate and swift action; retry denial; each roll tied to selected discipline. |
| Mechanics, pp.68-70 | Disable device/lock/trap; explosives and detonator; jury-rig; repairs, droids, vehicles; security/tool kits; varying time/condition penalties. Parent trained-only. |
| Perception, pp.70-71 | Hearing/noticing; active Search; Sense Influence; opposed Stealth; concealment/range/cover; repeat-check limitations. |
| Persuasion, p.71 | Change Attitude, Haggle, Intimidate; Will Defense and attitude shifts; price adjustments; one-target retry restriction; circumstance table. |
| Pilot, pp.71-72 | Avoid Collision, Dogfight, Engage Enemy, Increase Vehicle Speed, Ram; vehicle size; reaction/substitution/condition penalties. |
| Ride, pp.72-73 | Routine riding; Control in Battle; Fast Mount/Dismount; Guide with Knees; Leap; Soft Fall; Stay in Saddle; Use Mount as Cover; per-task DC table. |
| Stealth, p.73 | Sneak; Conceal Item; size/speed/cover; observers and Perception; sniping and any trained-only options need exact review. |
| Survival, pp.73-74 | Finding food/water/shelter, navigation; **Track (Trained Only)**; terrain modifiers and repeated track checks; Take10/20. |
| Swim, p.74 | Swim/tread in water of differing severity; movement fractions, underwater failure, armor and Endurance interactions. |
| Treat Injury, pp.74-75 | First Aid, Long-Term Care, Perform Surgery/Heal Damage/Install Cybernetic Prosthesis, Revivify, Treat Disease, Treat Poison, Treat Radiation. Kits, different action times and once-per-day restrictions. |
| Use Computer, pp.75-76 | Access Information, Astrogate, Disable/Erase Program, Improve Access, Routine Commands, Reprogram Droid; computer attitude, network access and droid target context. |
| Use the Force, p.77 | Force Sensitivity check permission vs trained-only applications; activate Force Power, Move Light Object, Sense Force, Sense Surroundings, Search Your Feelings, Telepathy, Force Trance and related applications; Force-specific effects and requirements. |

**Source-location caveat:** Some headings span pages and the TXT has OCR defects. All details not explicitly captured in section 1H remain **INDEX / PENDING PDF certification**. A full sourcebook-by-sourcebook application census (including Clone Wars, Jedi Academy and later books) is Phase 2 and must not be mistaken for a fully certified 138-record catalog.

## 1J. Concrete next implementation tests (add to eventual suite)

1. `skills-identity-25`: no trainable generic Knowledge; 25 unique standard IDs, all seven fields independent, explicit non-core Athletics behind an opt-in rule.
2. `skills-starting-class-matrix`: all 5 **errata-corrected** base class lists and starting counts; 2/6/4/5/3 before INT; Soldier Tactics-only, Scout Ride yes, **Jedi Mechanics/Jump YES**. Earlier exclusion SUPERSEDED.
3. `extra-use-name-parity`: 138 pack labels map to 138 JSON labels; explicitly adjudicate the 2 JSON-only entries; no silent union/duplication.
4. `extra-use-no-ambiguous-action`: typed action cost/time not silently default `standard` for swift/move/full-round/minutes/hours; test example applications.
5. `knowledge-expert-vs-common`: basic DC10 untrained permitted; expert DC15-25 requires the *same* trained Knowledge field and consumes a swift action.
6. `clone-wars-anticipate`: trained Knowledge (Tactics), line of sight, move action, DC target Will or 10+CL, failure without information disclosure.
7. `pilot-vehicle-speed`: trained requirement, DC20, swift action, no Take10, speed scaling, failure condition step; only the actual vehicle operator's skill counts.
8. `mechanics-disable`: untrained character denied regardless of skill-use document `trainedOnly:false`; DC by task and security kit; failure consequences checked.
9. `computer-access-tiers`: general/specific/private/secret DC and time; helpful computer gate for secret; improve-access mutation is permissioned.
10. `treat-injury-kit-duration`: revivify timed/kit; surgery elapsed 1 hour vs standard action; no unapproved automatic surgery resource/actor mutations.
11. `skill-challenge-roll-ingest`: a normal validated skill roll can be submitted to at most one approved applicable challenge as allowed; GM acceptance changes encounter state only after authorization; no duplicate skill math.
12. `primary-source-citation-coverage`: every production skill and extra-use record has **real sourcebook, printed page, and proof state**; unresolved records block certification rather than gaining generic placeholder provenance.

## Status impact of checkpoint 2

- **Phase 0 remains IN PROGRESS:** initial and extended identity/registry/class/roll/challenge and skill-use consumer evidence recorded; dynamic handler reachability, cross-system consumers and actual tests remain.
- **Phase 1 remains IN PROGRESS:** core 25 identity matrix unchanged; 13 initial high-value application contracts source-checked; **Checkpoint 10 added full core chapter application-family index and errata corrections**; *full published text transcription*, exhaustive supplement parity and runtime certification remain.
- **Phase 2 is NOT STARTED as a complete source census**, but its 140/138 data parity problem and several high-risk source applications have been pre-audited.
- **Code changes and GitHub push:** NONE.


# Continuation checkpoint 3 - Cross-book parent skill correction, application provenance, and runtime metadata (2026-11-23)

**Evidence:** GitHub connector read-only at the same pinned commit, structured scan of all 138 compendium extra-use records, the user's Core Rulebook PDF rendered **printed pp.63-64 and 152** (PDF pages 64-65, 153), and Clone Wars Campaign Guide PDF rendered **printed pp.27-28** (PDF pages 28-29). The supplement's DJVU TXT was used only to locate the passages before visual confirmation. No code changes, GitHub write, test execution, or Foundry runtime invocation.

## 0I. Source-corrected parent-skill ownership and misclassified action families

| Finding | Pack entry / current parent | Published authority / correct parent | Required implementation disposition |
|---|---|---|---|
| **P0-026 [VERIFIED]** | `Reduce Falling Damage (Trained Only)` has `system.skill:'climb'`, `skillLabel:'Climb'`, and tag `climb`. | **Core Rulebook p.63**, skill **Acrobatics**: trained-only fall damage reduction, DC 15 for ordinary falling damage reduction; additional benefit by margin. | Move core use to `acrobatics` with stable canonical application ID, preserve certified effect and target type. Its record also mentions a DC20 long-distance landing adjustment, **not established as a Core p.63 rule**; source-review that claimed extension independently before shipping. |
| **P0-027 [VERIFIED]** | `Cross Difficult Terrain (Trained Only)` uses `system.skill:'survival'`. | **Core p.63**, **Acrobatics**, trained-only DC 15 to move through difficult terrain at normal speed. | Correct parent and movement-context permission; do not create a second Survival rule from this mislabeled record. Distinguish this use from other supplemental terrain-navigation activities. |
| **P0-028 [VERIFIED]** | `Fighting Defensively (Trained Only)` uses `system.skill:'stealth'`; effect text names Acrobatics. | **Core p.152**, combat action **Fight Defensively**; training in **Acrobatics** changes the resulting dodge defense. | **Do not model as a Stealth skill check** or a spurious independent skill-use roll. Combat action owns timing and attack restriction; Acrobatics trained state changes the applicable **replacement** bonus. Core p.152: normal +2 Reflex with -5 attack OR +5 Reflex when making no attacks; trained in Acrobatics **instead** +5 or +10, respectively. Never stack normal and enhanced values. |
| **P0-029 [VERIFIED]** | `Create defensive position (trained)` has `system.skill:'stealth'`, `skillLabel:'Stealth'`, and `tags:['stealth']`. | **Clone Wars Campaign Guide p.28**, **Survival (trained)**: 10-minute preparation, **DC20**, maximum 20 x 20 squares, contextual defensive benefits and duration until position abandoned. | Correct to `survival`; model preparation time, area size, allies, temporary +2 circumstance Reflex Defense, -5 Stealth for creatures within area, sleeping Perception exception, and expiry on abandonment as distinct rules. This is **not** a Stealth check merely because it changes Stealth modifiers. |
| **P0-030 [VERIFIED]** | `Anticipate Enemy Strategy (Knowledge Tactics, trained)` uses `system.skill:'knowledge'`, `trainedOnly:false`, and `actionType:'standard'`. | **Clone Wars p.27**, trained **Knowledge (Tactics)** only; **move action**, target in line of sight, DC target Will Defense or 10 + CL if no Will Defense. | Canonicalize to `knowledgeTactics` and enforce all specific requirements. Metadata parent/permission/action are all incorrect. An earlier finding already noted this (P0-014); this is the scanned-source proof and parent-key resolution. |
| **P0-031 [VERIFIED ABSENCE FROM PACK]** | No extra-use label `Battlefield Tactics` appears anywhere in the 138 packed applications or 140 JSON applications. | **Clone Wars p.27**, second additional **Knowledge (Tactics)** trained-only use: only a commander in a unit during mass combat; base DC20; requires **three swift actions on consecutive rounds** to activate, and grants actions to other unit characters under mass-combat rules (book p.95). | Add to canonical source completeness candidates with `sourceBook/printedPage`, `knowledgeTactics`, command/mass-combat conditions, DC and sequential action requirement. No generic personal-action button, and **do not automate extra unit actions until mass-combat engine owner is verified**. This is one independently proven missing published use; the 140/138 label parity is not a canonical content completeness guarantee. |

**Clarity on P0-028:** Core skill text p.63 has a brief Acrobatics benefit reference, but **Combat p.152** contains the operative choices and actual +2/+5 and trained +5/+10 bonuses. For character sheet display, explain that training modifies the combat action; do not assign a passive always-on Reflex bonus. Source-backed tests should cover both Fight Defensively choices (take attacks with -5 attack, or forgo attacks) and the trained/untrained variants.

## 0J. Extra-use metadata loss and incorrect source labels

| Finding | Evidence | Implication |
|---|---|---|
| **P0-032 [VERIFIED] No normalized use time** | All **138/138 packed extra uses** lack `system.time` (null/missing); all have `system.actionTypeRaw`. `scripts/utils/extra-skill-use-registry.js:538-557` returns `time: system.time ?? null` and does not ingest `actionTypeRaw` into that returned `time` property. | Unless another consumer explicitly reads `raw.actionTypeRaw`, normalized extra-use listings lose source time/duration. Canonical records need distinct structured `actionCost`, `elapsedDuration`, `timing` and explicit authority. A roll may still work; do not claim all UIs show the wrong duration until runtime checked. |
| **P0-033 [VERIFIED] Generic source labels conceal provenance** | Packed sourcebook counts: `Saga Edition` **133**, `Saga Edition Core Rulebook` **2**, `Galaxy of Intrigue` **1**, `Starships of the Galaxy / Saga Edition` **1**, `Galaxy at War` **1**. Nearly all records have no printed page. At least the Clone Wars uses listed above are labeled `Saga Edition` despite printed Clone Wars p.27-28. | Replace generic source placeholders with **exact named book + printed page** for every published application. Do not infer a rule is Core because it has `Saga Edition` as its current source. The mixed sources are already in the pack. |
| **P0-034 [VERIFIED] Four name-marked training requirements lost** | `trainedOnly:false` for `Increase vehicle speed (trained, swift)`, `Anticipate Enemy Strategy (Knowledge Tactics, trained)`, `Knowledge (expert/trained)`, and `Jury-rig (trained, temporary repair)`. `extra-skill-use-registry.js:549` recognizes only a narrow `'(trained)'` text form and `trained only` in description; the current pack has explicit false. | Training entitlement is **source-backed structured rules**, not a name substring parser. The core Mechanics parent gate still applies to Jury-rig, but a caller that filters only application flags can leak permission. Fix each field from source and remove regex-based authority. |
| **P0-035 [VERIFIED] Different skill-use layers can disagree about source owner and action** | `scripts/utils/extra-skill-use-registry.js` hydrates pack > JSON fallback; `scripts/engine/skills/extra-skill-use-registry.js` builds a separate feat-eligibility default set; `SkillUseFilter.canAccessSkillUse()` allows any structured non-Force application after its narrow predicates; per-use `actionType` is universally `standard`. | Consolidate into **one stable application authority** and **one typed entitlement/effect evaluation**. Keep source rule facts separate from grant/override contributions. Do not merge on fuzzy label alone or assume legacy action metadata is reliable. |

**Read-only extra-use parent distribution (current pack, not a canonical score):** `useComputer` 18, `mechanics` 17, `useTheForce` 16, `stealth` 11, `acrobatics` 10, `climb` 9, `deception` 9, `perception` 9, `treatInjury` 8, `endurance` 7, `knowledge` 4, `survival` 4, `persuasion` 4, `gatherInformation` 4, `initiative` 3, `pilot` 3, `swim` 1, `jump` 1. These counts reflect **incorrect current grouping**; at least four records above need reparenting or reclassification. The 25 core skill identities include several with zero listed applications, which does NOT mean no published applications exist.

## 1K. Additional application contracts certified against printed PDFs

| Source / printed page | Application | Canonical requirements and effect owner | Status |
|---|---|---|---|
| Core p.63 | Acrobatics / Cross Difficult Terrain | Trained only, DC15. Move through difficult terrain at normal speed; application as part of movement. | VERIFIED |
| Core p.63 | Acrobatics / Reduce Falling Damage | Trained only; DC15 to reduce effective falling distance by 3 m (2 squares); every 10 above the DC reduces 3 m further. If damage eliminated, land on feet. Separate falling-object mitigation: Acrobatics DC15 halves damage from falling object. | VERIFIED |
| Core p.63 | Acrobatics / Tumble | Trained only; DC15, traverse enemy threatened or occupied squares as part of move without opportunity attack; relevant squares count double movement. The skill also says no Take10/20 for Acrobatics checks. | VERIFIED |
| Core p.63 and p.152 | Combat / Fight Defensively (Acrobatics dependency) | Core combat action, not skill use; under the trained case, +5 or +10 dodge Reflex as replacement for +2 or +5 depending on whether character attacks. Conditional during the action's effect window only. | VERIFIED |
| Core p.64 | Climb / Accelerated Climbing | **-5 Climb CHECK penalty** against ordinary surface DC; full speed via full-round, half speed via move. Existing pack's `dc:5` is invalid. Taking 10 permitted where general conditions allow; taking 20 is not. | VERIFIED; earlier P0-017 `+5 DC` shorthand corrected to source-exact penalty |
| Core p.64 | Climb / Surface DC and failure | Surface DC table includes 0,5,10,15,20,25 plus additive surface modifiers. Normal movement half speed/full-round or quarter speed/move. Check failure by 5+ causes a fall; damage while climbing triggers another check. | VERIFIED |
| Clone Wars p.27 | Knowledge (Tactics) / Anticipate Enemy Strategy | Trained only; move; target visible; DC Will or 10+CL where no Will Defense; GM governs quality of predicted next actions. | VERIFIED |
| Clone Wars p.27 | Knowledge (Tactics) / Battlefield Tactics | Trained only; commanding a unit in mass combat; DC20 base; three consecutive swift actions; extra unit standard actions as specified by mass combat p.95. Pack/JSON missing as distinct use. | VERIFIED rule existence and primary metadata; downstream mass combat integration OPEN |
| Clone Wars p.27 | Perception / Long-Range Spotter | Trained only; electrobinoculars; DC10 Perception **in place of** an Aid Another attack roll. Ally must hear/understand, target visible through optics and 50+ squares from both spotter and ally. Pack parent correct, but provenance generic, no printed page. | VERIFIED |
| Clone Wars p.28 | Survival / Create Defensive Position | Trained only; 10 minutes, DC20, max 20x20 squares. Circumstance +2 Reflex to allies in area; -5 Stealth checks by creatures within; no penalty on Perception checks while sleeping in area; expires when abandoned. Pack incorrectly uses Stealth. | VERIFIED |
| Clone Wars p.28 | Use the Force / Move Light Object: intercept thrown weapon | Trained only; requires a readied action, weapon <=5 kg landing in reach, UTF check DC equal to thrown attack; move caught object up to 6 squares and possible immediate projectile attack. | VERIFIED as a book-specific variant; pack's label and fields need exact effect/cost certification |
| Clone Wars p.28 | Use the Force / Place Other in Force Trance | Trained only; full-round; touch willing adjacent ally; DC15, distinct trance/healing/exit constraints. | VERIFIED as a book-specific variant; target/consequences beyond duration require typed source effect |

**Source nomenclature rule:** `Sourcebook: Saga Edition` is **not** a sufficient citation when the actual mechanic is from Clone Wars, Scum and Villainy, Galaxy at War, Jedi Academy, etc. Source metadata must be checked at the level of the individual application, not inherited wholesale from the generic parent skill.

## 1L. Candidate extension discoveries - search layer only, not yet certified

The supplement text layer locates `Nimble Charge` and `Escape Artist` in `Scum and Villainy_djvu.txt`, while the current pack gives their sourcebook as `Saga Edition`. Their **book association is supported by searchable source text** but printed page and exact effects are **NOT YET PDF VERIFIED**; do not overwrite their mechanics with an unreviewed paraphrase. `Create Defensive Position`, `Long-Range Spotter`, and `Anticipate Enemy Strategy` have advanced beyond this index-only state to PDF source certification above.

Priority future supplement checklist: Scum and Villainy skill expansion pages; Galaxy at War movement/skills and mass combat; Jedi Academy optional Saber Locks; Starships of the Galaxy operator/vehicle skill uses; Galaxy of Intrigue Skill Challenges; Force/specialized uses from other books. For every named use, prove (1) publication, (2) printed page, (3) owner skill, (4) action + elapsed time, (5) training and gear, (6) DC or comparison, (7) state mutation or effect owner, and (8) regression fixture.

## 1M. Proposed typed contract and regression additions - design ONLY

Do **not** implement this without approving the authority map. A canonical application record needs explicit source/proof and separate dimensions, for example: `id`, `parentSkillKey` (one of 25), `label`, `sourceBook`, `printedPage`, `certification`, `trainedOnly`, `requiresFeat`, `requiresGear`, `contextRestrictions`, `actionCost`, `elapsedDuration`, `check.kind` (`fixedDC`, `relativeDC`, `opposedCheck`, `defenseThreshold`, `none`), `check.dc` or `check.formula`, `checkModifier`, `take10`, `take20`, `retries`, `effectOwner` (`skill`, `combat`, `vehicle`, `encounter`, `droid`, `GM`), `resultBranches`, `sourceNotes`, `linkedFeatTalentIds`, `tagsForDiscovery` (non-mechanical only). The sourcebook decides which fields actually exist; do not assign arbitrary defaults or use guesses to complete rows.

Examples showing why separate dimensions matter:

- Accelerated Climb: base **surface DC** still applies; add **-5 to the check**; movement mode changes; not DC5.
- Fighting Defensively: **combat action** with an Acrobatics **trained-state dependency**, no roll of Stealth or Acrobatics.
- Long-Range Spotter: **Perception check substitutes** for Aid Another **attack roll**, and its result is applied to a different actor's attack; not a static Perception check bonus.
- Create Defensive Position: **Survival check** creates temporary area modifiers and an expiry condition; not a personal Stealth modifier.
- Battlefield Tactics: 3 **sequential swift actions** and mass-combat permission; not three unrelated checks or an ordinary character action button.
- Anticipate Enemy Strategy: static `trainedOnly` is insufficient by itself; **which Knowledge discipline** and the target/visible/defense/context requirements matter.

**Additional proposed tests (future Claude suite):**

1. `extra-skill-use-parent-canonical`: assert correct `acrobatics` owner for Reduce Falling Damage and Cross Difficult Terrain; correct `survival` for Create Defensive Position; no `stealth` Fight Defensively roll.
2. `acrobatics-defensive-combat-matrix`: 2x2 trained/untrained x attacks/no-attacks yields dodge +5/+10 or +2/+5 respectively, with attack penalty where applicable; no double stacking and expire at start of next turn.
3. `climb-accelerated-check-modifier`: at least two distinct surface DCs demonstrate -5 check penalty rather than fixed DC5, action mode and fall-on-failure thresholds.
4. `clone-wars-source-uses`: Tactics Anticipate DC/line of sight/training; Battlefield Tactics mass-combat gating and three consecutive swifts; Perception Long-Range Spotter electrobinoculars and 50-square gate; Survival defensive position modifiers/expiry.
5. `extra-skill-use-time-complete`: every active published record has typed action and elapsed time where applicable; all legacy default `standard` and absent `time` values rejected as certified content.
6. `extra-use-sourcebook-page-coverage`: no generic `Saga Edition` placeholder for a supplement rule; printed page required, exact 25-skill parent, source evidence status and no inferred training.
7. `extra-use-no-heuristic-entitlement`: trained-only uses with parenthetical words do not bypass structured training checks, including names `Knowledge (expert/trained)` and `Increase vehicle speed (trained, swift)`.
8. `skill-effect-context-no-passive-bonus`: applying an application that affects Reflex Defense, an ally's attack, a challenge tracker or a defensive area does not create a permanent general skill or defense modifier.

## Status impact of checkpoint 3

- **Phase 0 still IN PROGRESS:** deeper source-owned parent crosswalk and high-risk pack metadata checked; full dynamic call graph/consumer ownership still open.
- **Phase 1 still IN PROGRESS:** 25 base skills are identified, and more Core plus Clone Wars application contracts are now primary-source certified. **No full set of 25 player-facing canonical descriptions or exhaustive published application census has been approved.**
- **Phase 2 NOT formally started:** these cases are sourcebook spot checks and discovery, not a comprehensive book sweep.
- **Implementation/code/git:** none. Continue adding only evidence until final approved Claude cutover.


# Continuation checkpoint 4 - Scum and Villainy complete printed Skills section (2026-11-23)

**Source verification method:** Inspected the uploaded *Scum and Villainy* **printed pp.19-20** in PDF image form (PDF pages 20-21), after using its DJVU TXT to find the section. Direct GitHub connector read of the pinned `packs/extraskilluses.db` verified names and mechanical field mismatches. These 17 expanded uses comprise **this specific two-page printed Skills section**, not a declaration that every skill use in the entire Scum supplement has been certified. The data pack's generic `Saga Edition` provenance is inadequate for all these sourcebook-specific applications.

## 0K. Scum printed application-to-pack coverage ledger

| Scum printed source | Source-defined parent skill | Application | Pack status and exact observations |
|---|---|---|---|
| p.19 | Acrobatics | Catch Item | PRESENT under Acrobatics; trained only, DC20, free after successful disarm, at least one free hand; source page absent in pack. |
| p.19 | Acrobatics | Escape Artist | PRESENT but `dc:10` is **not** a standalone fixed DC. Source raises **Escape Bonds DC by 10** to accelerate the escape time. |
| p.19 | Acrobatics | Nimble Charge | PRESENT, trained DC25; printed combination with **Cross Difficult Terrain** raises the DC to **35**. Combination missing from simplified pack text. |
| p.19 | Deception | Alternate Story | PRESENT, trained, immediate second Deception check after failed deception at **-10** to avert suspicion. |
| p.19 | Deception | Cheat | PRESENT, trained, Deception versus an opponent's Perception; vs house also tests house security DC15/25/35 by venue. |
| p.19 | Deception | Group Feint | PRESENT **incorrect** `trainedOnly:false`, `dc:5`. It is **trained only**, full-round, one Deception roll **versus each target's Initiative**, at **-5 per target beyond the first**, within 6 squares. No fixed DC5. |
| p.19 | Deception | Innuendo | PRESENT, trained; secret messages to another trained Deception user. Source DC scales by complexity (10, 15, potentially 25); Perception may decipher as opposed to sender's Deception. Pack `dc:10` covers only simplest tier. |
| pp.19-20 | Gather Information | Find a Good Score | **MISSING** from pack and JSON label inventory. Trained-only check to locate profitable work, base DC **10 + character level**, takes **1 hour**; benefit/failure tiers affect compensation and availability. |
| p.20 | Gather Information | Identify | **PRESENT BUT MISASSIGNED TO GENERIC KNOWLEDGE** as `Identify item function`. The published application is Gather Information: DC20 for a basic item's function, plus one item fact per +5 over result. Expert source knowledge/contacts do not make it the generic Knowledge skill. |
| p.20 | Gather Information | Quick Intel | PRESENT, trained, declare before roll; **+10 to the Gather Information DC** halves time required. Preserve the underlying use's variable time. |
| p.20 | Mechanics | Booby Trap | **MISSING**. Trained, tool kit; modifies an underlying sabotage Mechanics task with higher DC based on desired d4 damage and creates a later triggered trap attack/effect. Exact formula from printed page must remain typed and verified before applying damage. |
| p.20 | Mechanics | Hot Shot | **MISSING**. Trained, tool kit, **1 hour**, Mechanics **DC20 +5 per weapon-size category above Tiny**; grants +3 damage to an energy weapon with mishap and explosion risks. Distinct from a permanent equipment upgrade. |
| p.20 | Perception | Quick Search | **MISSING**. Trained, full-round, **-10 on Perception check** to quickly search **5-square-meter volume/area**; action is time-for-check-penalty tradeoff, not a new DC. |
| p.20 | Pilot | Fly Casual | **MISSING**. Trained Pilot may substitute Pilot for a Deception check used to create a deceptive appearance while piloting a ship/vehicle; required credentials and plausible context remain GM adjudication. |
| p.20 | Stealth | Drop | PRESENT, but pack `dc:20` is unsupported by source; source is **Stealth opposed by each observer's Perception**. No universal DC20 is printed for the action. |
| p.20 | Use Computer | Backtrail | PRESENT, trained, **DC25** to uncover the last user/what was accessed; computer attitude applies to difficulty. |
| p.20 | Use Computer | Cover Tracks | PRESENT, trained; increase your computer check DCs by **5** to hide activity; attempts to trace you incur **-5** to their Use Computer check. Contextual, not a generic +5 skill modifier. |

**Source subsection coverage:** 17 distinct uses; 12 currently recognizable by label or semantically direct label (one of these, Identify, under the wrong parent), 5 absent; several present records contain significant wrong training, DC, time or opposed-check information. No automatic union from the 140-row JSON can repair the five genuinely missing printed uses.

## 0L. Newly identified Scum defects and required dispositions

- **P0-036 [VERIFIED] Expanded sourcebook completeness gap:** Five printed p.19-20 uses (`Find a Good Score`, `Booby Trap`, `Hot Shot`, `Quick Search`, `Fly Casual`) have no packed or JSON label equivalents. The **pack/JSON 138/140 label parity is an internal dataset comparison, not a sourcebook census**. For each add certified identity, full rule contract, original player summary, book/page, and pending automation owner.
- **P0-037 [VERIFIED] Identify wrongly owns Knowledge:** `Identify item function` has `system.skill:'knowledge'` despite source Scum p.20 being **Gather Information**. This is one of the four problematic generic Knowledge extra uses, so remapping it to a Knowledge discipline would reproduce the error. Correct to `gatherInformation`; retain the printed DC20 and per-5 margin benefit.
- **P0-038 [VERIFIED] Group Feint changes rules:** The current pack stores `trainedOnly:false`, `dc:5`, whereas Scum p.19 specifies trained-only and **-5 Deception per additional target** in a contested Initiative check (full-round). Typed `checkModifier` and per-target opposed results needed.
- **P0-039 [VERIFIED] Escape Artist DC confusion:** The existing `dc:10` is a **+10 adjustment to the source Escape Bonds application DC**, not a fixed DC. Time acceleration depends on restraint category. Use `dcModifier:+10`, never replace the parent DC with 10.
- **P0-040 [VERIFIED] Drop check target confused:** Scum p.20 makes Stealth **opposed by observer Perception**. The current pack's `dc:20` is not the printed rule and should not be silently used as a default. Use opposed-check contract and named observers.
- **P0-041 [VERIFIED] Nimble Charge combination underrepresented:** Combined **Nimble Charge + Cross Difficult Terrain** uses the DC35 specified on Scum p.19. The baseline Nimble Charge DC25 alone is insufficient for the combined use. This also depends on repairing the **Acrobatics** parent of Cross Difficult Terrain.
- **P0-042 [VERIFIED] Structured timing and result branches required beyond source labels:** Scum's Quick Search changes a skill check modifier instead of DC, Hot Shot has an hour-long setup and mishap effects, Find a Good Score has scaling results, Fly Casual is an **alternate skill authorization**, and Cover Tracks creates a check/trace penalty. All need different effect types, not a universal `standard` skill roll.

## 1N. Source-certified Scum application regression fixtures

1. `scum-skill-applications-complete`: all 17 source section identities accounted for, including five absent candidates and the Gather Information Identify reparent.
2. `scum-group-feint`: trained Deception required, one full-round opposed check vs individual Initiative rolls, -5 per additional target, 6-square eligibility, no DC5 shortcut.
3. `scum-escape-artist`: baseline Escape Bonds DC X becomes X+10 under this use, while taking the category-specific faster action; no default DC10.
4. `scum-nimble-cross-terrain`: Nimble Charge trained DC25 alone, combination with Acrobatics Cross Difficult Terrain DC35, failed check prevents charge-end attack.
5. `scum-identify-by-contacts`: DC20 Gather Information, not Knowledge; additional facts per 5 points above DC, source and trained permissions unaffected by unrelated Knowledge selections.
6. `scum-drop-versus-perception`: compare Stealth to observer Perception, no fixed DC20.
7. `scum-quick-search`: Perception trained, full-round, -10 to check, defined search area, no arbitrary DC.
8. `scum-fly-casual`: only trained Pilot and vehicle disguise context allow Pilot-for-Deception substitution; no global Pilot substitution.
9. `scum-booby-trap-hotshot`: Mechanics trained, tool kit and required durations, source-based damage/attack/mishap branches; no unsafe free-form permanent equipment mutation.
10. `scum-find-good-score`: trained Gather Information, base DC 10 + level, 1 hour, result bands for earnings, not a flat success + generic reward.

**Stop condition:** Additional supplement skill chapters remain unreviewed. Do not claim the extra-use registry is exhaustive or mechanically certified from this checkpoint. Neither Phase 0 nor Phase 1 is complete.

# Future phases - reserved acceptance gates

- **Phase 2 - Extra Skill Uses:** Full sourcebook census and 140/138 reconciliation; individual application rules DC/time/training/kit/target/consequence; verify names, identity, citations and dispatcher.
- **Phase 3 - Synergies:** Classify all entries as published mechanical links, situational teamwork, semantic similarity, suggestion-only fit, or house rule. Reject unsupported automatic +2 and duplicate modifier ownership.
- **Phase 4 - Skill Feats and Talents:** Trace canonical feat/talent ids, supported application and prerequisites, typed bonuses, substitutions, rerolls, action overrides, stacking and resource tracking; keep tag ontology separate.
- **Phase 5 - Skill Challenges:** Preserve earlier 3.5A-F implementation; independently certify Galaxy of Intrigue challenge rules, DCs, complexity, GM-gated outcomes, effects, 3 challenge feats, history/persistence, and math integration; resolve old model metadata drift.
- **Phase 6 - V2 Runtime Cutover:** Explicit one-owner-per-boundary map; remove duplicate registries/calculators and old adapters only after tests prove replacements. No migrations, shims or crosswalks.
- **Phase 7 - E2E Certification:** Unit/contract/integration/runtime tests for character/multiclass/prestige/droid/NPC, equipment, vehicles, combat, skill and challenge UI, persistence, and performance. Verify actual Foundry 13 execution.

# Work log (append new sessions below; preserve earlier evidence)

## 2026-11-23 - Opening audit, repository `main` at 82c2b083c9a03273863c0a35a7acd59a29427740

- Read default-branch GitHub file content and selected generated reports through the GitHub connector. Verified baseline latest commit via repository commit listing. No repository clone was possible from this container (no GitHub DNS); code tests were NOT executed.
- Inspected uploaded `Core Rulebook_djvu.txt` as searchable layer and rendered original image-only `Star Wars Saga Edition.pdf` pages including Table 4-2 (printed p.62), Knowledge/Mechanics (p.68), and Use the Force (p.77). PDF visual table, not the DJVU OCR fragment, is the authority for class lists/ACP/untrained footnotes.
- Counted 25 JSON skills, 19 packed skill items with blank descriptions, 140 JSON extra-use entries and 138 packed extra-use entries; audited metadata samples.
- Established 25 canonical identity/property rows and checked selected trained-only applications and Acrobatics defensive interaction; initial class-list interpretation was **pre-errata** and is corrected in Checkpoint 10: Jedi Mechanics/Jump pack flags are correct; Scout Ride flag remains wrong. Encoded UTF eligibility needs separate handling.
- Logged the separate +3 skill validator calculation, broken `validateAllTrained()` premise, unvalidated training eligibility, non-atomic writes, overlapping normalizers/registries, misleading trainability filter and missing per-use gate at one filtering layer.
- Documented Phase 0 partial dependency inventory and Phase 1 source-backed core mechanical contract. Full skill-text transcription, supplemental uses, dynamic runtime call graph, complete book audit and test execution are **still pending**.
- **Implementation status:** audit-only; no local repository code changed and nothing pushed.

## 2026-11-23 - Continuation checkpoint 2 (expanded inventory, source-checked risk applications)

- Matched 140 JSON vs 138 packed extra uses by normalized application: all 138 pack labels have JSON equivalents; exactly two JSON-only labels (`Situational modifiers`, optional `Saber Lock`). Refrained from automatically classifying the two as missing standalone actions.
- Counted 137 packed uses missing source page, 117/140 JSON uses missing explicit skill, and 138/138 packed uses storing `actionType:standard` regardless of source timing text.
- Identified incorrect trained-only/timing/DC/parent-key records for Knowledge expert, Clone Wars Anticipate Enemy Strategy, Pilot Increase Speed, accelerated Climb, Surgery and other skill uses.
- Verified printed Core p.68, p.69, p.71-72, p.75-76 application rules visually against sourcebook page renders; identified the apparent Treat Disease/Radiation header-vs-body editorial conflict and preserved as OPEN.
- Decoded all five class pack lists against actual skill document IDs and confirmed the content lists and trained counts; found mixed literal Knowledge sentinels due to absence of seven Knowledge pack documents.
- Expanded static reachability and implementation test requirements. Subsequently verified a **current-source Skill Challenge roll-producer regression** relative to the historical passing 3.5 audit; flagged skill-feat monkeypatch registration and editorial synergy separation. No code/pack changes, git push or live test execution.


## 2026-11-23 - Continuation checkpoint 3 (skill parent corrections, supplemental source proof, metadata losses)

- Reopened the pinned GitHub extra-use pack and inspected every application name grouped by current parent skill; confirmed several wrong or non-skill-use ownerships.
- Viewed Core Rulebook printed pp.63-64 and 152 in the actual scanned PDF; certified Acrobatics falling/terrain uses, Fight Defensively trained bonus replacement, and accelerated Climb -5 check penalty. Corrected the earlier P0-017 wording explicitly rather than silently retaining an imprecise DC claim.
- Rendered Clone Wars printed pp.27-28 and certified four additional skill-use families plus the missing **Battlefield Tactics** (Knowledge Tactics) use. Demonstrated current `Create Defensive Position` is incorrectly grouped under Stealth, and printed p.28 proves Survival.
- Computed pack provenance counts (133 generic `Saga Edition`, only five other source labels), **138/138 missing normalized `time` fields**, and four training requirements lost by the name-heuristic/explicit metadata. Prepared typed owner/action/source contract and tests for Claude.
- No code changes, GitHub write, production data modification, or Foundry tests.


## 2026-11-23 - Continuation checkpoint 4 (Scum and Villainy application census)

- Visually inspected printed *Scum and Villainy* Skills section pp.19-20 in the uploaded scanned PDF; used TXT only to locate. Enumerated the full 17-use source subsection and compared each name/condition with the pinned GitHub extra-use pack.
- Confirmed five printed uses missing from both current extra-use inventories; identified `Identify` incorrectly under generic Knowledge, Group Feint missing trained gate and storing penalty as DC, Escape Artist +10 DC erroneously fixed, Drop improperly fixed DC, and Nimble Charge combination omitted.
- Added print citations, concrete typed-effect dispositions, and 10 regression fixtures. This is the beginning of Phase 2 cross-book completeness work, **not** a claim that all sourcebooks have been swept.
- No code edits, production data edits, tests, or GitHub push.

# Final Claude execution instructions - NOT YET RELEASED

This section becomes executable only after the user approves a complete final audit. Do not begin a broad refactor with the current partial evidence. Claude's eventual single implementation batch must (1) pin approved branch/commit, (2) use verified source-backed canonical ledger, (3) stage changes behind exact ownership map without shims, (4) run complete test and Foundry v13 acceptance suite, (5) provide changed files + report and one well-scoped commit/PR, (6) report all exceptions, and (7) refrain from inventing content for unresolved printed-rule fields. Preserve user approval as a prerequisite.


# Continuation checkpoint 5 - Three additional book sections, GM time policy (2026-11-23)

**Snapshot and method.** Repository reference remains `docflowGM/foundryvtt-swse` `main` at `82c2b083c9a03273863c0a35a7acd59a29427740`. Inspected actual uploaded **scanned PDF images** for *Knights of the Old Republic Campaign Guide* **printed p.30 (PDF page 31)**, *The Force Unleashed Campaign Guide* **printed pp.29-31 (PDF pages 30-32)** and *Starships of the Galaxy* **printed pp.18-19 (PDF pages 19-20)**. DJVU text was the search/navigation layer only. Matched application names and selected metadata to that pinned GitHub `packs/extraskilluses.db` record set. This covers these specific printed skills sections, **not all the respective books' scattered skill-relevant feats, talents, vehicles, equipment, or non-chapter uses**.

## DECISION-001 [USER APPROVED] - GM owns elapsed time and duration adjudication

**User direction:** Time/duration is abstract in actual play and is adjudicated by the GM, but its published value **must remain in metadata**.

**Binding implementation policy for all phases:**

1. Retain a **source-backed, human-readable published action cost and elapsed-time/duration** per skill application (examples: `swift action`, `full-round action`, `1 hour`, `per hour`, `variable`, `once per day`, or `a reaction to the triggering event`). Keep **action type** separate from **elapsed duration**, and keep **frequency/usage limits** separate from both.
2. Optionally keep structured normalized fields for sorting/display/tooltips (`actionEconomy`, `timeRequirement`, `duration`, `cadence`, `sourceTimeText`, `conditionalTimeNote`), but **do not infer a timer, start one, advance world time, count down, enforce a real-time duration, or auto-complete an action when a listed duration expires**. In particular, `1 hour` in Build Object or Hot Shot is descriptive/required RAW context, **not a Foundry timer trigger**.
3. The GM may waive, abstract, accelerate, pause, or require narrative completion of elapsed time. Present requirements and tradeoffs faithfully, but let the GM decide their table consequences. Where a choice changes an actual rules DC/effect (for example, spend longer to gain an Astrogate bonus), the system may calculate/display the proposed **mechanical** change after the choice; the GM still determines whether the time passage is satisfied.
4. Preserve action-economy categories and rules text, but do not make **automatic time tracking** the enforcement owner. Any existing combat action-resource integrations must be assessed separately; do not globally disable established action economy merely because clock durations are GM-owned.
5. For Skill Challenges, retain optional `timed` effects and metadata, but advancing a challenge clock/step remains **GM initiated/approved**, not a wall-clock or elapsed-scene scheduler. For `once per day` and similar feat/skill usage limits, preserve the authored use entitlement and existing resource governance; ask the GM about narrative rests/time instead of silently advancing the calendar.
6. Acceptance tests: a skill-use card shows original source time and action label; selecting it does not mutate world time or create a timer; GM can record a completed attempt; skill challenge timed effect does not advance on its own; action type `swift` never silently turns into `standard`; variable and conditional duration text survives compendium hydration.

**This decision supersedes any earlier audit wording implying the implementation must automatically consume or enforce a published hour, day, turn or real-time duration.** In prior findings, `time/actionType wrong` means **metadata misrepresentation**, not a mandate for an automatic clock.

## 0M. *The Force Unleashed Campaign Guide* pp.29-31 - printed Skills-section coverage

| Published parent | Published rule/entry | Pinned pack counterpart | Source-backed conclusion / correction |
|---|---|---|---|
| Acrobatics | Low and High Gravity Environments (trained) | `Low or High Gravity Environments (Trained Only)` | **PRESENT**, trained, DC20; effect negates gravity-related attack penalties; not a broad attack bonus. Correct provenance *Force Unleashed* p.29. |
| Acrobatics | Zero-Gravity Environments (trained) | `Zero-Gravity Environments (Trained Only)` | **PRESENT but compressed**: separate crossing/navigation check without penalty and **swift** DC20 to reduce attack/skill penalties from -5 to -2. Current normalized `actionType:'standard'` misstates the conditional swift action. |
| Climb | Extreme Conditions | **No named record** | **MISSING AS STRUCTURED CONTEXT**, not necessarily a button: extreme weather/altitude/temperature/surface can raise existing Climb DC by **+5 per condition**; proper specialized equipment can negate relevant penalties. Encode conditional modifier context, GM adjudication. |
| Deception | Creating a Diversion to Hide an Item | `Create a diversion to hide item (standard)` currently under **Stealth** | **WRONG PARENT/CHAIN**. Deception check against target **Will Defense** opens permission for a subsequent Stealth attempt. Preserve two independent skill-check responsibilities. |
| Deception | Feign Haywire (droids only) | **No named record** | **MISSING**. Droid only, **full-round** Deception vs each visible target's Will Defense, qualifying targets flat-footed against the droid for the limited deception window. No unconditional flat-footed status. |
| Gather Information | Analysis (trained) | `Analysis (trained)` | **PRESENT**. Once per day after underlying Gather Information results, DC15 adjusted by source reliability; success effectively adds **+10 to the earlier Gather Information results** for revealing information. Not a passive +10 to future checks. |
| Mechanics | Build Object (trained, tool kit) | `Build Object (Requires Tool Kit)` | **PRESENT but under-modeled**. Source requires tools/materials and a **check per hour of GM-adjudicated work**; category DCs **Simple 10 / Moderate 25 / Complex 40**; +1d8 completed HP per successful work interval; object-size factors and circumstance DC modifiers apply. Pack `dc:'GM-determined'` loses this explicit table and varying project state. |
| Persuasion | Bribery | `Bribery (officials)` | **PRESENT but fixed-DC shortcut**. Source risk tiers DC **10, 20, 30**, with modifier choices (danger +15; double bribe -10, quadruple -15, 10x or more -20). Pack `dc:10` applies only least-risk baseline. GM owns whether bribe/risk context applies. |
| Persuasion | Improvised Communication | **No named record** | **MISSING**. Move-action improvised nonverbal communication with sight contact; DC **20 - target Intelligence modifier**, and **-5 DC** if prearranged signals. GM controls what can plausibly be communicated. |
| Stealth | Conceal Large Items | `Conceal large item (in compartment)` | **PRESENT but DC suspect**. Source **full-round** attempt to hide a large item, detection by an observer's **Perception opposed to Stealth**; other contextual concealment and +10 bonus if observer immediately co-located are distinct from a flat DC10. Review exact interaction before automation. |
| Survival | Extended Survival (trained) | **No named record** | **MISSING**. Trained, **DC20** to establish shelter/campsite in uncivilized area for more than 48 hours; successful setup reduces relevant **basic Survival DCs by 5 for the next 5 days**. GM adjudicates elapsed setup/day progression; effect is neither an unconditional skill bonus nor an automatic 5-day timer. |

**Scoped census:** **11** named/section-defined applications or contextual rule families in the printed pp.29-31 section. **7 recognizable counterparts** in the pack (some erroneous), **4 without distinct named counterparts** (`Extreme Conditions`, `Feign Haywire`, `Improvised Communication`, `Extended Survival`). Because Extreme Conditions is a contextual DC rule, do not treat all four as missing clickable applications.

### Force Unleashed P0 findings

- **P0-043 [VERIFIED]** Deception diversion-to-hide-item is stored in Stealth. Source *Force Unleashed* p.29: primary Deception vs Will unlocks subsequent Stealth check. Implement source-parent chain, do not replace the Deception roll with Stealth.
- **P0-044 [VERIFIED]** Feign Haywire is missing as droid-only Deception application; source p.29, full-round, opposed against each target's Will, limited flat-footed duration.
- **P0-045 [VERIFIED]** Improvised Communication and Extended Survival are absent from the 138-use pack; source p.31, distinct Persuasion and Survival requirements. Durations are display metadata, not timers.
- **P0-046 [VERIFIED]** Extreme Conditions is absent from typed Climb context despite published +5-per-extreme-factor rule; source p.29. It should be a situational modifier, not necessarily standalone roll button.
- **P0-047 [VERIFIED]** Build Object DC and progress contracts are compressed to `GM-determined`; source p.30 prints DC10/25/40 plus materials, object size, and per-hour checks. Record structured project rules, GM controls elapsed work intervals.
- **P0-048 [VERIFIED]** Bribery DC10 pack value loses two higher-risk base DC tiers and contextual modifiers; source p.31. Do not apply a universal DC10.
- **P0-049 [VERIFIED]** Conceal Large Items has a questionable standalone `dc:10`; source p.31 requires observer Perception vs Stealth and contextual modifiers. Source proof does not justify treating 10 as an automatic success threshold.
- **P0-050 [VERIFIED]** Zero-Gravity and Analysis effects need typed conditional action/result behavior: swift DC20 gravity adjustment; once-daily retroactive data-analysis +10, respectively. Source pp.29-30.

## 0N. *Knights of the Old Republic Campaign Guide* p.30 - printed Skills-section coverage

| Parent | Rule | Pinned pack | Disposition |
|---|---|---|---|
| Acrobatics | Long Falls | No exact `Long Falls` record; `Reduce Falling Damage` is **incorrectly** under Climb and mentions long-distance guidance | **OVERLAP/COMPOSITE REVIEW REQUIRED**, not automatic additional duplicate. Printed KOTOR p.30 specifies **DC20 Acrobatics** (no trained-only restriction stated in that entry) to guide long fall into another landing square, **1 square per 60m fallen**, GM circumstance modifiers. Keep distinct from the Core trained Acrobatics reduction of falling damage; avoid converting the mislabeled Climb record into two conflicting duplications. |
| Climb | Climbing in Low or High Gravity | No named context record | **MISSING CONTEXT**: low gravity halves Climb DC and doubles climbing movement; high gravity doubles DC and halves movement (minimum one square). World gravity context is GM-selected. Cannot apply a constant +5 penalty in place of a multiplicative effect. |
| Use the Force | Breath Control (trained) | `Breath Control (Use the Force, Trained Only)` | **PRESENT**. Trained, **DC15**, breath-holding to **2 x Constitution score rounds** before Endurance checks. Also appears in *Jedi Academy Training Manual*; **one canonical application with multiple printed provenance claims**, not two independent menu entries. The GM adjudicates passage of rounds as agreed. |

- **P0-051 [VERIFIED]** KOTOR p.30 Long Falls must be owned by Acrobatics and distinguished from Core Acrobatics Reduce Falling Damage. Existing Climb composite metadata is not sufficient source identity.
- **P0-052 [VERIFIED]** KOTOR p.30 gravity-dependent Climb DC and movement **multipliers** are missing from structured context. Needs `(environment, skill use)` rule ownership, not fixed unconditional modifier.
- **P0-053 [VERIFIED]** Breath Control p.30 is overlapping printed provenance for existing UTF use; cross-book source attribution should preserve multiple citations and one runtime identity.

## 0O. *Starships of the Galaxy* pp.18-19 - Starship Skills section

These are **crew/vehicle context rules**. Applying them indiscriminately to character-scale rolls would be mechanically incorrect. The original book expressly allows a character in the appropriate onboard role to attempt applicable checks. Treat their **actor, vehicle, crew role, and scale** as part of each check's context, not optional presentation decoration.

| Printed rule | Canonical rule contract | Pack mapping/status |
|---|---|---|
| Deception while piloting | Pilot may attempt Deception to feint or create a diversion; applies **vehicle size and Dexterity modifiers**, and **-5 to check if not trained in Pilot**. Feinted target flat-footed against **pilot's first attack only**, not all vehicle gunners. | **CONTEXT RULE**, no named extra-use record. Requires vehicle/crew/attack owner; not a universal Deception bonus or replacement Pilot check. |
| Perception at starship scale | **-5 on Perception per starship-map square** range, rather than per ten squares at character scale. | **CONTEXT RULE**, no named extra-use record; must not be inserted into ordinary character-scale Perception. |
| Stealth while piloting | Pilot uses Stealth with vehicle size/Dex modifiers and **-5 if not Pilot-trained**; Stealth result establishes opposition DC for sensor Use Computer or normal Perception; cover/concealment needed, with specific large-hull hiding diversion exception. | **COMPOSITE/CONTEXT RULE** not represented by simple packed `Stealth` application. Avoid duplicating handling if existing V2 vehicle roll system already implements some rules. |
| Use Computer: Astrogate (trained, with navicomputer exception) | Trained-only general rule, **navicomputer explicitly permits untrained Astrogate** aboard suitable ship. Before rolling, higher check DC in increments of **+5** can shorten travel by a day (with minimum and halving limits); voluntarily doubling travel time confers **+5 circumstance check bonus**. | Two existing entries (`Astrogate (plot hyperspace route)` and `Astrogate — reduce travel time`), both `trainedOnly:false`; conditional navicomputer exception is lost and `dc:5` for the latter is a **DC adjustment**, not a fixed check DC. Source pp.19 and cross-reference starship navicomputer p.42. |
| Use Computer: Use Communications, hail | **Swift** DC5 Use Computer check to hail, or DC0 with shared IFF encryption; willing recipient's operator can open communications as a reaction. | **MISSING named use**. |
| Use Computer: Use Communications, secure | Both system operators make **move** Use Computer checks; the higher result is the DC to intercept. | **MISSING named use**. It is not the same as the pack's `Intercept Communications`. |
| Use Computer: Use Communications, intercept | **Standard** action, normally DC20; if secured, opposition DC is the higher secure-communications check result; encrypted system increases DC **+10**, with partial failure margin revealing protocol. | `Intercept Communications` **PRESENT but simplified** (packed `dc:20` only). Do not assume an always-fixed DC20. |
| Use Computer: Use Sensors | Sensor operator can detect, search, or avoid surprise with Use Computer in place of Perception, with **-5 per ten starship squares**, additional **-5 if target powered down**, and other obscuring technologies. First within-30-squares identify attempt can be **reaction**, later **move**; DC10 identifies size/shields, DC15 identifies make/weapons count if recognizable. | **MISSING named skill-use family**; may overlap existing vehicle sensor architecture, to be traced before adding new handler. |

- **P0-054 [VERIFIED]** Starship skill rules have a scope/crew-role contract absent from the generic skill application list; source SotG p.18. Do not apply pilot's size/Dex/-5 and gunner flat-footed results globally.
- **P0-055 [VERIFIED]** Starship Perception range changes **-5 per single starship square** (not per ten) and sensor Use Computer uses **-5 per ten**. Two different range formulas must remain separate. SotG pp.18-19.
- **P0-056 [VERIFIED]** The *Use Communications* hail and secure workflows and the *Use Sensors* family are missing from named pack uses (SotG p.19); source-checked entries should be integrated through crew/operator systems, not independent uncoupled generic rolls.
- **P0-057 [VERIFIED]** Astrogate `trainedOnly:false` loses **trained-only default with navicomputer exception**, while the reduce-travel record `dc:5` is an increment rather than a fixed DC; extra time/travel risk is GM adjudicated (SotG p.19).
- **P0-058 [VERIFIED]** Intercept Communications is not always DC20: secured/ encrypted channels have opposed-result/conditional DC rules and limited protocol discovery on near failure. SotG p.19.

## 0P. Canonical application field contract revised for GM-owned time

**Proposed illustrative data shape** (field names are design targets, not a claim these properties already exist in Foundry):

```json
{
  "id": "force-unleashed.persuasion.improvised-communication",
  "skillKey": "persuasion",
  "name": "Improvised Communication",
  "source": [{ "book": "Force Unleashed Campaign Guide", "page": 31 }],
  "trainedOnly": false,
  "requirements": ["target can see actor"],
  "actionEconomy": { "category": "move", "sourceText": "move action" },
  "time": { "sourceText": "move action", "gmAdjudicated": true, "automaticTimer": false },
  "check": { "type": "fixed_dc_formula", "expression": "20 - target.intModifier" },
  "modifiers": [{ "condition": "agreedSignals", "dcModifier": -5 }],
  "outcomeOwner": "gm",
  "automationPolicy": "display-and-propose; no elapsed-time enforcement"
}
```

**Design guardrails:** `time` is descriptive, not a timer. The actor/target requirements and skill check can still be validated; no code should automatically decide that an hour, day, or travel-time reduction has elapsed. Where specific actions already use the V2 action-economy system, preserve the canonical category but do not introduce a second clock. Keep `dcBase`, `dcModifier`, `checkModifier`, `opposedSkill`, `targetDefense`, `resultMargin`, and `duration` separately typed; never flatten a DC penalty into a fixed `dc` value. Sourcebook provenance is a plural field to accommodate cross-book overlap without duplicate runtime entries.

## 1O. Checkpoint 5 candidate certification tests

1. `skill-time-gm-policy`: time/duration/source text displayed faithfully; selecting any skill use never schedules a timer or advances Foundry world time; GM can manually acknowledge narrative completion.
2. `force-unleashed-feign-haywire`: droid-only, full-round descriptive metadata, Deception vs each sighted target's Will, flat-footed affects only qualified actors for the source-defined window.
3. `force-unleashed-diversion-item`: Deception vs Will creates subsequent Stealth permission; Stealth alone cannot be misrepresented as the initial deception check.
4. `force-unleashed-build-object`: category DC10/25/40, tools/materials and size factors; player/GM can record progress after each **GM-confirmed** work interval without an automated hour timer.
5. `force-unleashed-bribery`: choose correct risk tier and situational amount modifier; GM controls whether bribe is available.
6. `force-unleashed-improvised-communication`: DC20 - target INT mod, -5 for agreed signals, visible target and move-action metadata.
7. `force-unleashed-extended-survival`: trained Survival, DC20 shelter setup and source-described next-five-days DC relief; no five-day timer.
8. `kotor-gravity-climb`: low gravity halves DC/doubles movement, high gravity doubles DC/halves movement min 1 square; unaffected checks stay unchanged.
9. `kotor-long-falls`: KOTOR Acrobatics use (the printed entry does not itself say trained-only) versus the Core *trained-only* Acrobatics falling-damage reduction; keep each source-specific training gate and outcome separate, not Climb or duplicate descriptions.
10. `utf-breath-control-multiple-provenances`: one runtime use with both KOTOR p.30 and JAT source references, DC15 trained, 2 x CON score rounds, GM time adjudication.
11. `sotg-vehicle-deception-stealth`: Pilot training penalty and vehicle size/Dex context correctly scoped; pilot feint never grants all gunners automatic flat-footed attacks.
12. `sotg-starship-scale-range`: Perception -5 per square, sensors Use Computer -5 per ten squares plus powered-down target modifier; normal character-scale Perception unchanged.
13. `sotg-communications`: hail DC5/DC0 swift, shared IFF condition, secure comms opposed operators' checks as move; intercept DC20/secured derived DC + encryption +10; no universal DC20.
14. `sotg-sensors`: identify DC10/DC15 and first-time reaction vs later move; only eligible crew/vehicle contexts; GM approval on recognized make and obstacles.
15. `sotg-astrogate`: trained default, navicomputer contextual exception, per-five-DC travel tradeoff and voluntary longer-course +5 circumstance bonus; no automatic travel-time advancement.
16. `skill-uses-provenance-source-sweep`: every source-specific imported application has actual book/page and original description or approved player-readable paraphrase; no generic `Saga Edition` provenance for expansion-only rules.

## Checkpoint 5 disposition and stop rules

- **Phase 0:** 58 numbered P0 findings through section 0P (61 with JAT section 0Q below), plus binding `DECISION-001`. Structural source ownership, compendium records, and conditional use semantics are clearer, but full dynamic import/runtime call graph and end-to-end executions still **OPEN**.
- **Phase 1:** 25 canonical skill identities and several source-backed properties remain established; **published 25 full player-facing canonical rule descriptions not yet completed**.
- **Phase 2:** Supplemental-source census has now reviewed printed skill sections of *Clone Wars*, *Scum and Villainy*, *KOTOR*, *Force Unleashed*, *Starships of the Galaxy*, plus JAT p.10, but **not every skill-use section or embedded rule in the remaining books**. No assumption of completeness.
- **No code edits, Foundry executions, compendium changes, git commits or pushes**. Continue auditing, append to this local file, and secure user approval before final Claude implementation.

## Work log - 2026-11-23, continuation checkpoint 5

- Accepted GM-time adjudication as explicit cross-cutting project decision; separated visible source timing/action metadata from automatic time consumption and challenge timers.
- Used DJVU TXT only for source discovery and rendered actual scanned PDF pages for three more sourcebooks. Printed p.30 KOTOR; printed pp.29-31 Force Unleashed; printed pp.18-19 Starships.
- Matched candidate uses against pinned GitHub extra-use pack. Separated missing named applications, context-only mechanics, wrong skill ownership, wrong training gates, fixed-DC-vs-modifier errors, multi-step rule chains and cross-book provenance collisions.
- Added reproducible source page citations and 16 new targeted regressions. No implementation changes.

## 0Q. *Jedi Academy Training Manual* p.10 - source verification for Force applications and GM time

**Primary-source verification:** Rendered the uploaded scanned JAT **printed p.10 (PDF page 11)**. This page defines three trained Use the Force applications and the introduction to Force Regimens. JAT's timing is especially relevant to user-approved DECISION-001.

| JAT p.10 application | Pinned pack record | Certified correction / timed-effect boundary |
|---|---|---|
| Breath Control | PRESENT `Breath Control (Use the Force, Trained Only)` | Confirms **trained**, **DC15**, breath duration **twice the character's Constitution score in rounds** before subsequent Endurance checks; same rule also printed KOTOR p.30. A single application may cite both pages, with GM adjudicating the elapsed rounds. |
| Move Light Object (catch and redirect thrown object) | PRESENT `Move Light Object — Catch Thrown Weapon (Use the Force, Trained Only)` | Trained; **ready an action before the incoming thrown object**, mass at most **5kg**, within reach; **Use the Force DC equals the incoming thrown object's attack roll** (not fixed DC). On success redirect up to **6 squares** within line of sight, explosive detonation after relocation. Pack `dc:null` and normalized `actionType:'standard'` omit the triggering attack-roll DC/readied-action contract. Distinguish this reaction-like resolution from the source's actual readiness action; do not relabel arbitrarily. |
| Place Other in Force Trance | PRESENT `Place Other in Force Trance (Use the Force, Trained Only)` | Trained, **full-round**, willing adjacent touched ally, DC15. Target helpless; regenerates **character-level HP per hour**, rests fully after **4 consecutive hours**; removal by a swift touch, and air/food/water endurance x10. Pack stores the descriptive effect but `actionType:'standard'`. GM adjudicates each hour and four-hour narrative threshold; no automatic interval-based healing or real-time status expiration. |

The adjacent JAT **Force Regimens** rules are **not identical to ordinary freeform skill applications**. The printed section defines special learned regimens (via **Force Regimen Mastery**), setup times, and a restriction on benefiting from more than one regimen in a 24-hour period. These interactions deserve a separate feat/regimen resource-and-effect ledger in Phase 4. **Record time/duration and frequency as published metadata and GM-controlled fictional time**, without adding an autonomous 24-hour timer. This p.10 check is a discovered integration boundary, **not** certification of every regimen on subsequent pages.

- **P0-059 [VERIFIED]** The JAT thrown-object catch application's DC is **the incoming attack roll**, not a fixed value; the existing nullable DC and `standard` action cannot represent the readied-action trigger/redirect chain. JAT p.10.
- **P0-060 [VERIFIED]** Place Other in Force Trance is **full-round**, not the packed normalized `standard`, and has multiple GM-adjudicated elapsed thresholds (healing per hour and full rest after four hours). JAT p.10. Preserve source mechanics; never run an automatic hourly HP timer.
- **P0-061 [VERIFIED boundary, sourcebook audit still OPEN]** Force Regimens use learned feat eligibility, ritual setup time, 24-hour benefit constraints, and effect durations. Their time contracts need separate authority from ordinary extra-use roll buttons; the full regimen corpus has **not** been audited here. JAT p.10 and following regimen sections.

### Added JAT regression fixtures

17. `jat-breath-control-corpus-identity`: KOTOR p.30 and JAT p.10 share one runtime Breath Control with separate citations, trained DC15, 2 x CON score; no second menu duplicate.
18. `jat-catch-thrown-object`: ready action required, target thrown object <= 5kg and within reach, UTF DC equals triggering attack total, relocation at most 6 squares; grenade effect belongs to the relocated object and does not auto-fire without GM confirmation.
19. `jat-force-trance-manual-duration`: correct full-round setup and swift termination metadata, willing target and DC15; narrative completion of one-hour/four-hour thresholds and healed HP are GM-controlled; no background HP clock.
20. `jat-regimen-clock-boundary`: regimen setup/frequency/duration shown in rules metadata, with ownership by regimen/feat rules; selecting a regimen does not create any autonomous 24-hour scheduler.

**Checkpoint 5 supplementary stop condition:** All newly verified JAT facts are constrained to the printed section cited. Do not turn the discovered Force Regimens boundary into a claim that their full content or existing implementation is already certified.

---

# Continuation checkpoint 6 - Legacy biotechnology and Galaxy of Intrigue challenge adjudication (2026-11-23)

**Scope:** This checkpoint follows and preserves all findings through P0-061 and user-approved `DECISION-001`. It is a SOURCE/CODE AUDIT ONLY. No changes to implementation, registries, schemas, or GitHub. Sourcebook page numbers here are **printed page numbers**, paired with the scanned PDF page numbers for reproducibility. DJVU TXT was a discovery layer only; the listed pages were rendered from user-provided PDFs and visually checked.

## 0R. *Legacy Era Campaign Guide* printed pp.31-34 (PDF pp.32-35): exhaustive review of the named Skills section

**Source verification:** `Star Wars Saga Edition - Legacy Era Campaign Guide.pdf`: printed p.31/PDF32 introduces new Mechanics uses; printed p.32/PDF33 completes Mechanics and introduces Treat Injury and Use Computer; printed p.33/PDF34 confirms the security-level DC table and the Yuuzhan Vong-specific Force rules; printed p.34/PDF35 finishes the Force rules and begins the feat chapter. All four PDF pages were rendered and inspected. The following is a paraphrased mechanical crosswalk, **not** final canonical prose.

| Published application / ownership | Published mechanics and limits, source-checked | Pinned `main` extra-use pack status | Disposition |
|---|---|---|---|
| **Mechanics: Biotech Adaptation / Graft Technology**, trained; tool kit, p.31 | **DC25; one hour** to graft sensors, communications or tiny computer to a biotech device; thereafter ordinary Mechanics/Use Computer interactions can apply to the grafted unit as if a normal device. Does **not** permit Tech Specialist on biotech; use Biotech Specialist instead. | **Missing named application** from `packs/extraskilluses.db` (and matching `data/extraskilluses.json` names); `equipment-skill-hook-resolver.js` refers to `biotech-adaptation` elsewhere, which is **not** proof the use is implemented. | New canonical **conditional modification/application** record with trained/tool/access/feat boundaries; integrate existing modification/equipment authority rather than directly altering device data from an isolated skill button. Time metadata one hour, GM adjudicated. |
| **Mechanics: Biotech Adaptation / Mechanical Enhancements**, trained; tool kit, p.31 | **DC30; one hour**, requires successful prior Graft Technology. Attached device must be equal or smaller size; only one enhancement; **devices, not weapons or armor**, may be attached. | **Missing named sub-application.** | Distinct sub-operation sharing parent `biotech-adaptation`, prerequisite `graft-tech-complete` plus item-size/type/slot validation. Do not let a player bypass device modification/store rules. |
| **Mechanics: Refit Antiquated Vehicle or Weapon**, trained; tool kit, pp.31-32 | Raw material cost **20% of pre-template base value**. Size-specific work periods: Medium or smaller 1 day; Large 2; Huge 5; Gargantuan 10; Colossal 20; frigate 60; cruiser 180; station 360; each workday 8 continuous hours. Multiple trained workers divide the time, cap 20, minimum 1 day. Completion swaps antiquated for refitted template. | **Present**, `Refit antiquated vehicle/weapon`, but `trainedOnly:false`, generic `actionType:'standard'`, no source page, and insufficient structured size/crew constraints. | Correct training gate, raw cost basis, size/crew duration metadata, and GM-confirmed final modification; **no auto clock** (`DECISION-001`). |
| **Mechanics: Improvised Connection**, tool kit, p.32 | **DC20; one hour** to connect electronics/computers with makeshift materials when proper cables are unavailable. No printed trained-only qualifier on this application. | **Missing named extra use.** | New item-to-item connection application, with equipment/material context, GM-controlled hour, and DC20. Do not erroneously add trained-only. |
| **Treat Injury: Biotech Repair**, trained; biotech tool kit, p.32 | Treat living biotech objects/bioengineered creatures using first aid, heal damage, revivify, disease/poison/radiation treatment; normally **-5 on Treat Injury biotech repair**, eliminated by **Biotech Specialist** feat. The base medical use's own kit/requirements/results still apply. | **Missing named parent/application** from Extra Skill Uses. Existing non-pack references to biotech repair appear in healing/equipment audit files and feat hooks; ownership unresolved. | A **context modifier + permitted target-family** governing existing medical applications, not necessarily six duplicated buttons. Feat bypass must adjust only this penalty. Consumables/resources and outcomes stay with medical/healing authority. |
| **Treat Injury: Temporary Mending**, trained, p.32 | **Full-round; DC20**. On biotech object/vehicle, normally **-5 penalty** unless Biotech Specialist; biotech tool kit **+5 equipment bonus**. On success, move **+2 condition steps** and repair **1d8 HP**; at end of scene/encounter device moves **-5 condition steps** and becomes disabled. | **Missing named extra use**; other feat/audit references do not certify a runtime implementation. | GM-confirmed healing/condition-track operation on a biotech target; source-provenance for equipment bonus vs ordinary modifier; expiry at **GM-adjudicated scene end**, not an automatic background timer. |
| **Use Computer: Access and Reprogram Electronic Device**, p.32 | Device requires connection to indifferent/friendly/helpful computer (setup **full-round**); wireless uses normal network connection rules, wired may require cable or Improvised Connection. Use ordinary computer Access Information attitudes/DCs; device often lacks intrusion alarm/location-tracking behaviors. | **Present**, but compact record `Access/Reprogram Electronic Device` with `actionType:'standard'` and no page, incomplete connection and attitude constraints. | Compound access workflow; parameterize device, connection, computer attitude, any alarm consequences; preserve existing Use Computer check math. |
| **Use Computer: Copy or Reprogram Code Cylinder or Access Card**, p.32 | **10 minutes**, physical connection to indifferent/friendly/helpful computer. Security tier DCs: **civilian 20, encrypted military 30, encrypted Imperial military 35**. | **Present** packed label, but nullable `dc`, `actionType:'standard'`, missing DC table and page. | Correct typed security-tier DC table; GM owns elapsed ten minutes. |
| **Use the Force: Move Light Object against Yuuzhan Vong biotechnology**, p.33 | Ordinary application **cannot** affect Yuuzhan Vong living biotech disconnected from Force; after grafting standard technology, the exception can allow use against modified biotech. | Core Move Light Object exists; no typed target-condition exception in inspected packed record. | **Contextual targeting restriction** (not new standard roll). Reuse completed graft evidence and living-biotech target traits; Force immunity/targeting authority must own block. |
| **Use the Force: Sense Force — detect Yuuzhan Vong**, trained, p.33 | **Standard action, DC20**, detect number of Yuuzhan Vong within **1 km** by sensing a hole in the Force. | **Present** `Sense Force — Detect Yuuzhan Vong`, DC20/trained; generic `Saga Edition` and missing page. | Correct source identity to *Legacy Era Campaign Guide*, p.33; ensure target/count scope and radius. |
| **Use the Force: Sense Surroundings — Yuuzhan Vong**, trained, p.34 | **DC30** to detect Yuuzhan Vong targets; otherwise use base Sense Surroundings functionality. | **Present** `Sense Surroundings — Yuuzhan Vong`, DC30/trained; generic book source and missing page; action stored `standard` despite raw `swift`. | Correct printed p.34, canonical action economy as defined by base application, not global `standard`. |
| **Use the Force: Telepathy versus Yuuzhan Vong**, p.34 | Telepathy does **not** function against Yuuzhan Vong, even if willing. | Existing generic Telepathy variants present; no Yuuzhan-specific targeting predicate in named Telepathy records. | **Negative context permission** shared across Telepathy distances; no standalone Telepathy-use duplicate; do not infer ordinary telepathic communication is possible. |

**Cross-domain feat evidence:** The book's feat table and detail on pp.33-34 explicitly connect **Biotech Specialist** to Mechanics and **Biotech Surgery** to Treat Injury prerequisites. These are feat prerequisites and contextual effect permissions, not automatic training grants. Biotech Specialist's effect details require separate feat-rule certification in Phase 4. Existing `scripts/engine/equipment/equipment-skill-hook-resolver.js` contains `biotech-adaptation` textual mapping; `docs/audits/combat-phase-0j-healing-repair-rules-audit.md` already calls out biotech healing/repair integration risks. Reconcile those owners before adding item mutations, consumptions, HP/CT changes, or modification operations.

### Verified findings - continuation P0-062 through P0-071

- **P0-062 [VERIFIED data gap]** Biotech Adaptation **Graft Technology** and **Mechanical Enhancements** are missing from named Extra Skill Uses; these are **distinct trained Mechanics operations** DC25/DC30 with one-hour metadata, tool kit, prerequisite chain, and device compatibility rules. Legacy p.31.
- **P0-063 [VERIFIED data gap]** **Improvised Connection** DC20 one-hour Mechanics use (tool kit; no printed trained-only qualifier) is missing. Legacy p.32.
- **P0-064 [VERIFIED metadata error]** Existing Refit Antiquated record is `trainedOnly:false`, despite printed **trained-only**; 20%-base cost, table of workdays, 8-hour days and 20-worker cap must be represented as structured GM-adjudicated metadata. Legacy pp.31-32.
- **P0-065 [VERIFIED content/ownership gap]** Biotech Repair is a **trained Treat Injury contextual application** whose -5 biotech penalty is removed by Biotech Specialist and which reuses ordinary medical actions; missing from named-use catalog. Legacy p.32.
- **P0-066 [VERIFIED content/ownership gap]** Temporary Mending is a trained biotech Treat Injury application, full-round DC20, feat/kit modifiers, +2 condition steps and 1d8 HP, with -5 condition steps and disabled outcome at end of scene; missing from named-use catalog. Legacy p.32. GM decides scene end; no autonomous expiry timer.
- **P0-067 [VERIFIED incomplete packed metadata]** Existing Access/Reprogram Electronic Device uses a full-round device-to-computer connection and attitude/access restrictions, not a universal standalone `standard` roll. Legacy p.32.
- **P0-068 [VERIFIED incomplete packed DC data]** Code Cylinder/Access Card copy/reprogram requires **security-tier DC20/30/35** and ten minutes with connected acceptable computer; packed `dc:null` loses this. Legacy p.32.
- **P0-069 [VERIFIED rules gap in named-use representation; full runtime OPEN]** Yuuzhan Vong biotech disallows ordinary Move Light Object absent permitted graft, and disallows Telepathy even with willing recipient. Source p.33-34. Do not assert V2 runtime never enforces it without tracing Force target handling.
- **P0-070 [VERIFIED provenance defect]** Detect Yuuzhan Vong / Sense Surroundings Yuuzhan uses are present, but assigned generic `Saga Edition` source and no page; printed rules are **Legacy p.33/p.34**, respectively. Sense Surroundings action raw `swift` is lost in `actionType:'standard'`.
- **P0-071 [VERIFIED ownership boundary]** Biotech specialization spans Mechanics, Treat Injury, medical kits, device modification, Force targeting, feats, effects and item inventories. No single extra-use button is authorized to mutate all of these. **Proposed** one typed action plan with rule-owner delegates and a GM commit/acknowledgement step, never duplicate data stores.

## 0S. *Galaxy of Intrigue* - Skill Challenge participation and adjudication (printed pp.33-35 / PDF pp.34-36)

**Source verification:** Rendered the user's `Galaxy of Intrigue.pdf` PDF pp.34-36. The printed pages separate ordinary character actions, challenge success/failure accounting, Aid Another, noncontributing checks, ability checks, feat/talent/equipment contributions, and combat/Force actions. This section **does not** certify the entire Challenge Design chapter (printed p.40 onward), all example challenges, or every Challenge Effect.

| Published skill-challenge rule | Canonical requirement | Current pinned implementation evidence / resulting gap |
|---|---|---|
| **GM decides contributing actions** | Players describe what they try to accomplish. GM chooses valid skill/other method and appropriate DC based on situation. Results only accrue challenge progress if GM accepts them. | `SkillChallengeRules.resolveRollAgainstChallenge()` compares the given skill total/DC; `SkillChallengeRollAdapter` presents GM review and explicit confirmation. **P0-023 prior finding remains:** current `scripts/rolls/skills.js` lacks adapter call. Preserve GM review; rewire roll submission with no second math engine. |
| **Aid Another - special challenge rule** | **Only a character trained in the skill can use Aid Another for that skill in a challenge**, unlike ordinary aid. Sum of assistance **cannot exceed +10 for a single skill**, even when talents increase individuals' bonuses. | No explicit `aidAnother`/trained/cap handling found in examined `SkillChallengeRules.js`, `SkillChallengeEngine.js`, `SkillChallengeState.js`, `SkillChallengeRollAdapter.js`, `SkillChallengeEffectResolver.js`. This is a **verified gap in these inspected files**, **not** proof other encounter/roll modules cannot provide assistance. Trace all assist interfaces before implementing. |
| **Noncontributing checks** | A knowledge or exploratory check may help narratively but **must not add successes or failures** unless directly relevant to challenge's progress. | Existing `ignoreRoll` / GM-review actions can preserve history; the automatic comparator alone would count listed skill rolls when passed a total/DC. Add explicit **contribution intent/approval** to submitted roll context and a GM-facing `informational/no-count` decision; do not automatically count every roll merely because its skill is listed. |
| **Ability checks** | An ability check is d20 + relevant ability modifier; unlike skill checks, **does not gain the half-level skill bonus**. GM should generally prefer sensible skill checks when possible. | Challenge roll adapter is skill-roll oriented. Build an **external-check/manual entry path** that uses the normal ability-check authority, not a synthetic skill to sneak in half-level. Confirm current GM manual roll form before coding. |
| **Feats, talents, equipment and class features** | GM may allow an appropriate nonskill resource to earn an **automatic success**. Where a check makes sense, a particularly creative application may warrant a DC **one difficulty step easier**, at GM discretion, rather than a standing numerical feat bonus. | `SkillChallengeEngine.acceptRollAsSuccess()` supports GM-approved success; `SkillChallengeFeatHooks` handles three specific challenge feats. Need record of **nonskill evidence and GM decision** separately from mechanical skill-roll modifiers. **One-step easier** must consult canonical challenge DC ladder (not invented hardcoded -5) before any suggested adjustment. |
| **Combat and Force actions** | A plausible combat action or Force ability can contribute at GM discretion; normal combat/Force engines resolve the action and challenge merely records the GM outcome. | Proposed consumer-only event/roll adapter for `sourceType: skill | ability | combat | force | feature`; no skill challenge standalone damage engine or duplicate Force skill math. Keep sources distinct in history. |
| **Challenge narrative transparency** | GM chooses total/partial/secret disclosure and decides how much to reveal to players. | `SkillChallengeState` stores `gmNotes` and `playerBrief`; existing GM surface may already gate visibility. Verify rendered UI/permission behavior before proposing a new setting. |
| **Timed challenge effects** | A timed challenge may use narrative pressure, but elapsed time or step advancement is **GM adjudicated** under `DECISION-001`. | `SkillChallengeEffectResolver.advanceTimedChallenge(challenge,delta)` is a pure state transformation and `applyTimedChallengeReminder()` only adds a message. Preserve both; ensure only an explicit GM workflow can commit changed `remaining` state. Do not trigger an autonomous world clock from action or duration metadata. |

### Verified findings - continuation P0-072 through P0-079

- **P0-072 [VERIFIED RAW + partial code gap]** *Galaxy of Intrigue* p.34 restricts challenge Aid Another to **trained users of the specific skill**; ordinary untrained aid rules do not carry over. Inspected core challenge resolvers have no explicit trained-assist rule. Cross-module reachability OPEN.
- **P0-073 [VERIFIED RAW + partial code gap]** Challenge Aid Another assistance has **+10 maximum total per skill**, counting Coordinate/Skilled Advisor or other larger assist bonuses within that cap. Inspected core challenge resolvers do not own that cap. Cross-module reachability OPEN.
- **P0-074 [VERIFIED RAW + workflow requirement]** *Galaxy of Intrigue* p.35 allows noncontributing skill checks without adding successes/failures; roll total vs DC is not sufficient to determine contribution. Require GM accept/count vs inform/no-count reason, independent of completion of a normal skill roll.
- **P0-075 [VERIFIED RAW]** In challenge use, an ability check has **no half-level skill bonus** (*Galaxy of Intrigue* p.35). Avoid routing ability checks through a fake trained/untrained skill formula.
- **P0-076 [VERIFIED RAW + existing GM feature]** Creative nonskill talents/feats/equipment may get **automatic GM-approved success** or an easier difficulty step, but not an unconditional always-on skill bonus. `SkillChallengeEngine.acceptRollAsSuccess()` exists; typed provenance and GM authority required.
- **P0-077 [VERIFIED scope rule]** Challenge combat and Force actions use their own domain resolver and GM-confirmed success accounting; no separate damage, attack, or Force math may be added to SkillChallengeRules. Printed GoI p.35.
- **P0-078 [VERIFIED code boundary]** `SkillChallengeEffectResolver.advanceTimedChallenge()` only calculates next data state (line 168 onward); its existence does not authorize automatic duration enforcement. Keep explicit GM action/decision for commits and do not infer an automatic timer from the word `timed`.
- **P0-079 [VERIFIED audit limitation]** The earlier 47/0 Skill Challenge structural report is **historical** and does not establish live compliance with trained aid, +10 assistance, noncontributing checks, nonskill contributions, or the currently missing skill-roll adapter call. Build outcome-focused Foundry integration tests; preserve genuine working GM tracker features.

## 1P. Canonization schema additions discovered in Checkpoint 6 (PROPOSED)

These are **implementation targets**, not current property names or authorization to create duplicated authorities. Continue to enforce user-approved GM adjudication of elapsed time.

| Entity / seam | Required typed fields or behavior | Reason |
|---|---|---|
| Extra Skill Use | `parentApplicationKey`, `subApplicationKey`, `skillKey`, `sourceRefs[]`, `trainedOnly`, `requirements[]`, `actionEconomy`, `elapsedTimeSourceText`, `gmAdjudicatesElapsedTime` | Prevent Biotech Adaptation graft/enhancement subuses from collapsing to a generic check; preserve exact printed owner and timing. |
| Skill checks | `dcType` (`fixed`, `tiered`, `opposed`, `attack_total`, `formula`, `gm_selected`), `dcOptions`, `conditionalCheckModifiers[]`, `equipmentBonuses[]` with type | Code-cylinder civilian/military tiers, Biotech Specialist -5 exception, kit +5 typed equipment bonus. |
| Device/modification applications | `targetItemId`, `targetCategory`, `requiredConnection`, `requiredToolkit`, `requiredPriorApplication`, `allowedAttachmentTypes`, `maxAttachments`, `attachmentSizeRestriction`, `costFormula`, `crewWorkFormula` | Use existing item ownership, tool constraints, conditions and feat permissions; display rather than silently mutate resources/clock. |
| Narrative end/temporary effects | `effectDurationTrigger: gm_scene_end`, `pendingEffects`, `gmApprovalRequired`, explicit target HP/CT authority | Temporary Mending's scene-end disabled result cannot be implemented as silent clock or freeform actor update. |
| Skill Challenge participant roll | `sourceType`, `contributionIntent`, `skillKey?`, `checkSource?`, `total?`, `dc?`, `aidSources[]`, `gmDecision`, `decisionReason`, `sourceFeatureId?` | Distinguish informational checks from counted contributions, external combat/Force/feature successes, and canonical roll math. |
| Skill Challenge assistance | `assisterActorId`, `skillKey`, `trainedFromCanonicalActorState`, `bonusSourceAndType`, **effectiveAssistanceTotal <= 10** (challenge-only) | One consistent Aid Another rule with training gate; no double count with modifier/feat engine. |

**Architecture caution:** Do not move the published GM review of skill challenges into untrusted player-side state. The GM can approve narrative contribution and scene timing, but the normal skill/trained status, imported item/feat identity and rolled total should come from their authoritative V2 resolvers. Reuse existing `SkillChallengeStore` and actor/equipment governance seams.

## 1Q. Checkpoint 6 candidate certification tests (append to prior 20 tests)

21. `legacy-biotech-graft`: trained Mechanics + tool kit; DC25, one-hour metadata; enables normal device access on graft; prohibits Tech Specialist and preserves Biotech Specialist gate; no clock advancement.
22. `legacy-biotech-enhancement`: trained Mechanics + tool kit + completed graft; DC30, one-hour metadata; only one same-or-smaller device; rejects weapon/armor attachment and second slot.
23. `legacy-refit`: trained requirement; 20% pre-antiquated-template price; correct 1/2/5/10/20/60/180/360 size-day table; at most 20 trained workers; minimum 1 day; GM completion triggers only approved template update.
24. `legacy-improvised-connection`: Mechanics DC20, tool kit, one-hour descriptive timing; untrained character allowed unless other general rules prohibit; item-to-item context retained.
25. `legacy-biotech-repair`: trained Treat Injury, biotech tool kit and valid biotech target; -5 applies unless Biotech Specialist; ordinary medical application's remaining cost/effects unchanged; no duplicated HP formula.
26. `legacy-temporary-mending`: trained Treat Injury full-round DC20; kit +5 equipment bonus, no-feat -5, results +2 CT/+1d8 HP, only GM-approved scene-end -5 CT/disabled; no autonomous expiry.
27. `legacy-connection-security`: full-round prerequisite device-computer connection; access tier follows computer attitude rules; copy/reprogram DC20/30/35 and ten-minute GM-adjudicated metadata.
28. `legacy-force-vong-targeting`: Move Light Object blocked on living Vong biotech except correctly modified standard-tech graft; Telepathy always fails against Vong even if willing; normal other Force targets unaffected.
29. `legacy-vong-detection`: Sense Force DC20/radius 1 km/trained and Sense Surroundings DC30/trained; printed Legacy p.33/34 provenance, correct action economy; no duplicate menu variants from overlaps.
30. `goi-aid-trained-only`: a participant untrained in relevant skill cannot use Aid Another **inside a skill challenge**; normal Aid Another outside challenge unaffected.
31. `goi-aid-cap`: assisted bonus constrained to +10 from all allies/feat-talent increases; extra sources must not leak in via independent modifier stacks.
32. `goi-noncontributing`: successful Knowledge or other exploratory roll receives GM narration but neither success nor failure tally, even if a skill is listed in a challenge.
33. `goi-ability-check`: ability d20 + ability modifier only, no half-level, trained or Skill Focus additions; total arrives via normal ability authority or explicit GM manual input.
34. `goi-nonskill-creative-resource`: feat/talent/equipment may be counted as GM-approved automatic success without fabricated skill roll; any easier-DC adjustment uses a sourced challenge DC ladder.
35. `goi-combat-force-source`: existing combat and Force roll math retained; challenge consumes GM-approved outcome only, no double roll/damage/resource spending.
36. `goi-review-and-event-link`: one canonical skill roll produces at most one challenge review proposal per selected challenge/roll ID; no progress changes before GM acceptance, no replay/double application.
37. `goi-manual-timed-pressure`: descriptive duration never advances time; pure `advanceTimedChallenge` only commits from explicit GM action; reloading a saved active challenge preserves GM-accepted remaining steps.
38. `goi-player-secret-disclosure`: GM notes and secret-challenge metadata remain GM-private; public chat/roll review never leaks private DCs, participants, or narrative notes contrary to chosen GM disclosure.

## Checkpoint 6 disposition, acceptance boundary, and source log

- **Legacy Era:** The named Skills section on printed pp.31-34 has been read and cross-referenced against the pinned Extra Skill Uses pack. **Five named/sub-application gaps** are now tracked (Graft Technology, Mechanical Enhancements, Improvised Connection, Biotech Repair, Temporary Mending) plus correction of existing Refit, Access Device, Copy Code and two Vong Force uses. This DOES NOT certify feats, talents, biotech templates/modification data or all other Legacy skill-interacting passages across the book.
- **Galaxy of Intrigue:** Rules for playing Skill Challenges on printed pp.33-35 were reviewed. This identifies specific GM approval, trained Aid Another, +10 assistance cap, no-count exploratory checks, ability-check resolution and nonskill resource boundaries. **Full challenge design/effect table/sample corpus still OPEN**.
- **Repository:** GitHub `main` still returns `82c2b083c9a03273863c0a35a7acd59a29427740` at this checkpoint. Pinned `packs/extraskilluses.db` and `SkillChallenge*` files were read again. No local clone, Foundry boot or automated test has been executed; code evidence is static only.
- **Phase 0 status:** 79 numbered findings, source owners identified for more domains. Full dynamic entrypoint map/Foundry end-to-end remains OPEN.
- **Phase 1 status:** canonical 25 skill identities established; these additions improve application-level mechanical provenance. Full canonical 25 published descriptions, complete application taxonomy, and sourcebook-wide expansion certification remain OPEN.
- **Phase 2:** this is additional evidence toward the eventual extra-use canonization, **not an implementation phase completion**.
- **User-approved time policy retained:** published action economy is distinct from elapsed time; any hour, day, scene-end, or challenge countdown is recorded as canonical source metadata, and elapsed fictional time is GM adjudicated. No scheduled timers or auto-world-time mutators.
- **No code modifications, commits or pushes**. Continue book-by-book canonization and append to this file. Claude receives the comprehensive handoff only after the user approves readiness for the single implementation pass.

---

# Continuation Checkpoint 7 - Scavenger's Guide to Droids and complete Galaxy of Intrigue challenge design census (2026-11-23)

**Scope and baseline:** Read-only primary-source PDF review of *Scavenger's Guide to Droids* (SGD) printed pp.28-30, supplied PDF pp.29-31, and *Galaxy of Intrigue* (GoI) printed pp.40-47, supplied PDF pp.41-48. The scanned pages were rendered and visually inspected; local PDF text and DJVU text were search aids. Repository evidence comes from `docflowGM/foundryvtt-swse` **main** pinned to `82c2b083c9a03273863c0a35a7acd59a29427740`, read with the connected GitHub tool. The previous findings P0-001 through P0-079 and `DECISION-001` remain in force. **No production code changed; no commits or pushes.** Findings below distinguish printed rules, verified static implementation evidence, proposed requirements, and runtime questions.

## 0T. SGD: droid-specific Mechanics, status and salvage operations (printed pp.29-30)

| Published operation | Printed mechanical rule | Pinned repo comparison | Disposition and owner |
|---|---|---|---|
| **Repair Droid** (p.29) | **Trained Mechanics**, tool kit, **DC 20**, **1 hour** of work; restore HP equal to the target droid's character level and remove persistent conditions. A droid repairing itself takes **-5** on its Mechanics check. | `packs/extraskilluses.db` has `Repair droid (trained)` with correct trained/DC/basic effects, but `actionType:'standard'`, `actionTypeRaw:'1 hour'`, `page:null`, `sourcebook:'Saga Edition'`; its effect string contains a corrupted token (`Retemplates/apps/store`). | **Correct existing record**, with core/SGD provenance; use canonical droid HP/CT and item/tool authorities; record an hour as metadata subject to **DECISION-001**, not a tick or automatic repair. Source p.29 reprints rules from Core. |
| **Reactivate Destroyed Droid** (p.30) | At **GM discretion**, destroyed droid must have intact processor, power source, communication interface (battery/interface replaceable); destroyed droid **cannot self-reactivate**. **Mechanics DC 20 / 5 minutes**, or **DC 30 / full-round action**. On success move **+1 step** on condition track; remains at **0 HP** and may only make Intelligence-, Wisdom- or Charisma-based skill checks until restored. | No named corresponding entry in the 138-record `packs/extraskilluses.db` (explicit name search for `reactivat`). | **New GM-permission-gated application/operation**, not a generic repair or healing; two alternate action/DC modes. Conditional legality/state permissions require droid actor authority. Time metadata only except explicitly chosen combat action economy. |
| **Salvage Destroyed Droid** (p.30) | Requires tool kit, spare parts and Mechanics checks. Repair period may be hours/days/weeks **as GM determines**. Parts usually cost **50% or more** of original droid price. A **reactivated** droid may **Aid Another** for repair but **cannot itself directly perform self-repair**. | No named `salvag` application in the extra-use pack. Existing `Repair droid` is not a full salvage plan. | **New multi-step GM-governed repair workflow**, with explicit costs, condition gates, assistants, target identifiers, authorizations and no implicit timer/credit debit/HP write. |
| **Sacrificial Appendage** (p.30) | Explicit **optional GM-approved droid rule**: as an alternative to reduction to 0 HP/bottom CT, a limb may be sacrificed to leave 1 HP or CT at -10; reattachment uses Repair Droid. | This is not itself a routine skill check and must not be silently created as one. | **Optional setting/GM ruling** and damage/CT hook linked to Repair Droid. Never default-on in canonical skill menu. |

**SGD-specific droid repair interpretation:** Do not conflate the source's description of a destroyed droid, a disabled droid, and a reactivated-but-still-broken droid. A legal reactivation check does not bestow movement or attacks, grant HP, or make it fully repaired. Track the physical prerequisites, droid's current condition, GM authorization and source reference before any actor mutation. Use canonical damage/condition and inventory/ActorEngine seams, not new droid or skill stores.

### P0 findings 080-083

- **P0-080 [VERIFIED printed + packed metadata]** SGD p.29 supplies full trained Mechanics Repair Droid rules; the packed use has incomplete provenance/time-action metadata and a corrupt player-facing effect string. Preserve the full HP/condition/self-repair semantics without automatic time progression.
- **P0-081 [VERIFIED printed + pack-name absence]** SGD p.30 Reactivate Destroyed Droid is not a named packed application. Its two modes (DC20/5 minutes vs DC30/full-round), component prerequisites, GM permission, 0 HP and limited-reanimated state must be represented. Absence from the pack is **not** proof that no other droid module has a corresponding routine; runtime search and reachability remain OPEN.
- **P0-082 [VERIFIED printed + pack-name absence]** SGD p.30 Salvage Destroyed Droid has GM-determined work time, cost/equipment, target-state constraints and unusual aid rules missing from the named pack. Keep salvage separate from ordinary Repair Droid and explicit about what is GM-adjudicated.
- **P0-083 [VERIFIED optional-rule scope]** SGD p.30 Sacrificial Appendage is a GM-optional damage/CT rule that references Mechanics repair; it belongs in a droid-damage optional rule policy, never as a universal skill option.

## 0U. SGD: feat/talent-to-skill crosswalk (printed pp.28-29)

These are **feature-granted modifiers or permissions**, not new baseline skills or invented normal Extra Skill Uses. The source determines exact prerequisites, usage scope, action economy and bonus targets. `packs/talent_trees.db` on pinned main already references the relevant talents by name under `Fifth-Degree Droid`, `Override`, `Autonomy`, and `Elite Droid`; **talent-tree identity alone does not prove executable actor/roll behavior**.

| Feature / source | Skill-specific rule to preserve | Correct resolver responsibility |
|---|---|---|
| **Task Optimization**, Fifth-Degree Droid talent (p.28) | Choose one **trained skill**; **once per encounter**, perform an application requiring **no more than one round** one action quicker, **never quicker than swift**. | Feature-selected skill and use permission; action-economy resolver, encounter-use state; **do not reduce hours/days of work** or apply to all skills. |
| **Directed Action**, Droid Commander Override tree (p.28) | Commander uses a **standard action** so one droid that can hear/understand it makes an eligible Deception, Mechanics, Persuasion, Pilot, Ride, Treat Injury, or Use Computer check immediately as a **free action**; droid may substitute commander's **INT modifier**. | Cross-actor command, eligible skill family, hearing/understanding condition; substituted **modifier**, not wholesale ownership or training, using canonical roll and command action resources. |
| **Directed Movement**, Override (p.28) | Commander uses a **move action** to let one droid move up to speed with eligible Acrobatics, Climb, Jump, Stealth or Swim checks; eligible checks may use commander's INT modifier instead. | Cross-actor movement/skill substitution, correct window/action cost; no silent extra movement outside triggering action. |
| **Just Another Droid**, sub-benefit of Just a Droid (p.28) | In qualifying plain-sight circumstances, droid may use Sneak from Stealth and counts as **trained in Stealth for that action**; **once per encounter** as part of the feature's option set. | Narrow **trained-for-this-use** exception, not persistent training or all Stealth uses. Source context/encounter resource required. |
| **Just a Normal Droid**, same talent (p.28) | Eligible deceptive-appearance Deception check reroll; **keep either result**; once-per-encounter feature option. | Typed reroll on specific application with proper identity/usage. |
| **Heuristic Mastery**, Elite Droid tree (p.29) | Reroll untrained checks **except Use the Force**, keeping second result even if worse; **once per encounter**, spending a Force Point permits reroll of any skill check and keeping better. | Two **distinct** reroll contracts; preserve reroll selection, FP and encounter accounting without double offers. |
| **Scripted Routines: Skill Script**, Elite Droid tree (p.29) | **Once per encounter**, in combat, grant **one-half Independent Droid class level** bonus to a **trained** skill requiring **standard action or less**; not generic half-character-level math. | Typed on-use class-level bonus with action/training/encounter gate; avoid double counting actor's normal half-level modifier. |
| **Break Program**, Elite Droid tree (p.29) | Requires trained Use Computer; special Use Computer attempt to override a linked droid's behavioral inhibitors **opposed by Will Defense**, for rounds based on INT bonus. | Feature-gated permission/target/device link, not unconditional new Use Computer menu item. |

### P0 findings 084-089

- **P0-084 [VERIFIED printed]** Task Optimization affects only a selected trained skill and eligible <=1-round applications, bounded by swift and encounter use. Misrepresenting all `actionType` as standard (P0-016 and related) can falsely grant/reject optimization.
- **P0-085 [VERIFIED printed + tree identity]** Directed Action/Movement allow specific skill-family checks by a different actor and conditional substitution of the **commander INT modifier**. Reconcile feat/talent substitution rules with a single roll provenance and valid cross-actor context.
- **P0-086 [VERIFIED printed]** Just Another Droid grants **trained-for-use** only on a qualified Sneak check; do not mutate `actor.system.skills.stealth.trained` permanently.
- **P0-087 [VERIFIED printed]** Heuristic Mastery has two distinct reroll policies (untrained/keep second versus Force Point/keep better) and requires feature-resource proof. Do not treat as a generic all-skills reroll toggle.
- **P0-088 [VERIFIED printed]** Skill Script's half-*class*-level bonus and combat/action/skill-training gates must not duplicate the universal SWSE half-*character*-level derived skill bonus.
- **P0-089 [VERIFIED printed + catalog only]** Break Program and Just a Normal Droid are feature-specific opposed-check and reroll integrations. Presence in talent tree names is **identity evidence only**; exact talent document fields, hooks, and Foundry behavior remain OPEN.

## 0V. Galaxy of Intrigue: canonical challenge complexity and DC tier table

**Primary source:** GoI printed pp.40-43 (PDF pp.41-44), including Table 2-1, visually reviewed. This is a **transcribed numerical authority table** for challenge design, not a promise that any existing runtime path uses it. **Challenge CL** is typically near party level; the GM chooses category per plausible action (Easy / Medium / Moderate / Hard / Heroic), with contextual/opposed checks possible. Primary skill lists are **suggestions, not exclusive permission lists**, unless a published *Restricted Skills* effect is selected.

| Complexity | Published target successes | Published default failure limit | Experience basis |
|---|---:|---:|---|
| 1 | 5 | 3 | One opponent of challenge CL |
| 2 | 8 | 3 | Two opponents of challenge CL |
| 3 | 11 | 3 | Three opponents of challenge CL |

**Table 2-1 (GoI printed p.43):**

| CL | Easy | Medium | Moderate | Hard | Heroic |
|---|---:|---:|---:|---:|---:|
| 1 | 13 | 18 | 23 | 26 | 31 |
| 2-3 | 14 | 19 | 24 | 27 | 32 |
| 4-5 | 16 | 21 | 26 | 29 | 34 |
| 6-7 | 17 | 22 | 27 | 30 | 35 |
| 8-9 | 18 | 23 | 28 | 32 | 37 |
| 10-11 | 19 | 24 | 29 | 33 | 38 |
| 12-13 | 21 | 26 | 31 | 35 | 40 |
| 14 | 22 | 27 | 32 | 36 | 41 |
| 15 | 22 | 27 | 32 | 37 | 42 |
| 16-17 | 23 | 28 | 33 | 38 | 43 |
| 18-19 | 24 | 29 | 34 | 39 | 44 |
| 20 | 26 | 31 | 36 | 41 | 46 |

**Verified code observations:** `scripts/engine/skill-challenges/SkillChallengeState.js:70-82` defaults `targetSuccesses` to **4** and `complexity` to **0**, without deriving the published targets. `GMSkillChallengeSurfaceController.js:109-112` independently persists `complexity` and `targetSuccesses`, defaults them to 0 and 4, and the GM surface permits independent editing. However, the repo's **sample** (`data/skill-challenges/sample-skill-challenges.json`) correctly stores complexity **2** and target **8**, so not all current records are wrong. Treat a GM deliberate custom target as an explicit **variant**, not as the published default.

**High-priority data defect:** `SkillChallengeState.normalizeSkillEntry()` currently does `dc: Math.max(0, cleanNumber(entry.dc, 0))` at approximately line 109. `GMSkillChallengeSurfaceController.js` parses omitted/invalid skill DC as `Number(dc)||0` (near line 21) and the GM manual form defaults its DC field to `0` (template around line 139). `SkillChallengeRules.getDcForSkill()` then reads that numeric DC (around lines 21-23). A **missing/unspecified DC is therefore indistinguishable from an actual GM-selected DC 0** and may appear to produce an automatic success. Explicit unknown DC must remain `null`/`requiresGmDecision`, never silently convert to zero. Distinguish: a deliberately set DC 0 remains legal when the GM explicitly chooses it.

### P0 findings 090-093

- **P0-090 [VERIFIED printed + static code]** Standard complexity 1/2/3 is **5/8/11** successes (three failures). Current blank-state default 4 successes with complexity 0 is not a published standard. Add canonical complexity defaults and an explicit GM custom-mode override.
- **P0-091 [VERIFIED printed + architecture gap in inspected modules]** The five-column Table 2-1 DC ladder must be source-owned once, indexed by CL and difficulty category, and consumed as optional GM design assistance. No authoritative table hookup was shown in inspected `SkillChallengeState`, `Rules`, `Constants`, `Controller`, and sample files; **a complete repository-wide absence search is OPEN**. Do not fabricate a static always-applicable DC for every roll.
- **P0-092 [VERIFIED static logic defect]** Missing/unparseable challenge skill DC becomes **0** at normalization and GM input, allowing misleading success proposals. Distinguish `null` unknown from GM-explicit numeric zero end-to-end; require GM review when undefined.
- **P0-093 [VERIFIED printed]** The published primary-skills guidance expressly allows plausible unexpected skills; the `restrictedSkills:listedOnly` runtime effect is a selectable **special challenge effect**, not permission to bar all unlisted checks by default. GM review of creative choices remains authoritative.

## 0W. Galaxy of Intrigue: complete challenge-effects printed census

**Primary source:** GoI printed pp.43-47 (PDF pp.44-48). The book offers **16 named effects**; some may be mutually incompatible or need case-by-case GM adjudication. `SkillChallengeConstants.js` currently lists **8** enum values, of which **7** correspond to the named book effects; its `lastResort` is a **feat interaction**, not an eighth canonical printed *challenge effect*. This is a catalog/owner discrepancy, **not** an assertion that the GM cannot manually improvise any missing effects.

| Published effect | Canonical mechanic (paraphrased) | Current enum / resolution disposition |
|---|---|---|
| Antagonist | Hero failed rolls **do not** add failures; an active antagonist rolls after all heroes have acted; antagonist successes add hero failures. | **Missing from enum**; GM-controlled opponent action + initiative/turn boundary required. |
| Catastrophic Failure | Failed roll by **10 or more** counts as **two failures**, not one. | **Present**; `applyCatastrophicFailure` handles margin with configurable extra count. |
| Changing Objectives | Scene goals, usable skills and actions change with progress. | **Present as type**, runtime tracking/GM stage progression needs proof. |
| Close Call | A failed check adds a failure only if its margin is **-5 or worse**. | **Missing from enum**; counted failure logic must be conditional. |
| Containment | Failed skill rolls add **no failures**; GM accrues failure only if a stated time interval passes without *any* success. | **Missing from enum**; GM adjudicates interval; not an autonomous timer. |
| Degenerating | Every failure shifts challenge DC **category up** one; each success shifts it **down** one; GM determines terminal difficulty category. | **Missing from enum**; never silently apply additive fixed DC without choosing published tier. |
| Degrees of Failure | Partial accumulated failures cause downstream consequences even if challenge is eventually completed. | **Missing from enum**; GM-confirmed outcomes and milestones, no unconditional resource deduction. |
| Degrees of Success | Success milestones award benefits despite eventual overall failure. | **Missing from enum**; GM-configured benefits/milestones. |
| Extreme Success | Roll by **+10 or more** counts as **two successes**. | **Missing from enum**; existing core `SkillChallengeRules.resolveRollAgainstChallenge` always builds +1 for success. |
| Individual Effort | **Each participant** must earn successes equal to challenge complexity to finish collectively. | **Present as type**, but inspected `SkillChallengeRules` applies shared success counters only; player-by-player certification OPEN. |
| Initiative | Participants take actions in rolled Initiative order. | **Missing from enum**; integrate canonical initiative, not a separate initiative roller. |
| Opposed DC | Compare check against opponent's skill check/defense instead of fixed challenge DC ladder. | **Missing from enum**; consume valid opponent skill/defense roll and GM target. |
| Recovery | On success by **5 or more**, hero **may choose** to remove one failure instead of earning one success. | **Present as type**; manual recovery action exists; ensure +5 gate, choice and no double reward. |
| Restricted Skills | GM may ban some skills, limit their attempts, or eliminate a skill as a success option after failure. | **Present**, but `listedOnly` is only one subset of printed possibilities; granular counter/ban scope needs verification. |
| Second Effort | On a failed check, hero can choose a **GM-set sacrifice** (damage/CT/Force Point etc.) to change failure to success. | **Present**, current GM button is primarily a manual note; resource transaction needs explicit GM approval and existing authority. |
| Timed Challenge | Failed rolls do **not** add failures; success total must be reached before GM-defined time limit. | **Present**, but inspected `applyTimedChallengeReminder` only appends a message; no verified neutralization of standard failed-roll deltas. Do not auto-progress elapsed time (`DECISION-001`). |

**Explicit enumeration comparison:** printed effect list = {antagonist, catastrophicFailure, changingObjectives, closeCall, containment, degenerating, degreesOfFailure, degreesOfSuccess, extremeSuccess, individualEffort, initiative, opposedDC, recovery, restrictedSkills, secondEffort, timedChallenge}. Missing from `SkillChallengeConstants.js` = **nine named types**: Antagonist, Close Call, Containment, Degenerating, Degrees of Failure, Degrees of Success, Extreme Success, Initiative, Opposed DC. The existing `lastResort` should stay a feat-facing hook, not be mischaracterized as a sourcebook challenge effect.

**Current static resolution boundary:** `SkillChallengeEffectResolver.applyRollEffects()` runs only `RESTRICTED_SKILLS`, `CATASTROPHIC_FAILURE`, and `TIMED_CHALLENGE` handlers (lines ~57-75), with the timed handler only a **reminder**. `SkillChallengeRules.resolveRollAgainstChallenge()` (lines ~30-58) generates one success or one failure from any comparable total/DC. Feature hooks, GM manual recovery/second effort, controller actions and sample effects remain separate. This means missing per-effect automatic deltas/guardrails are verified in this inspected **generic resolver path**; actual end-to-end availability and other paths remain to be tested.

### P0 findings 094-103

- **P0-094 [VERIFIED printed + constant enum]** Nine published named challenge effects are missing as typed effects from `SkillChallengeConstants.js`; avoid reducing them to untyped GM notes in the canonical model.
- **P0-095 [VERIFIED printed + generic rule code]** Extreme Success when enabled must count **two successes at margin >= +10**; core `resolveRollAgainstChallenge` currently produces +1 only. Never add +2 when effect is absent.
- **P0-096 [VERIFIED printed + generic rule code]** Close Call when enabled must **ignore failures of margin -1 through -4**, counting only margin <= -5. Ordinary non-Close Call outcomes retain normal rule.
- **P0-097 [VERIFIED printed + effect resolver]** Timed Challenge suppresses failures from missed checks; existing handler merely posts time remaining. GM can explicitly advance the pending countdown, but normal missed rolls must not accrue ordinary failures.
- **P0-098 [VERIFIED printed + incomplete path]** Recovery's **margin >= +5** and either/or success-vs-remove-failure must be represented as a GM-choice. Existing manual recovery method does not itself prove that check and exclusivity; no unconditional automatic failure removal.
- **P0-099 [VERIFIED printed + partial code gap]** Restricted Skills supports skill bans, per-hero or party use limits, and post-failure skill lockouts; inspected runtime `listedOnly` handling alone does not cover all three.
- **P0-100 [VERIFIED printed + shared-counter code]** Individual Effort requires each hero's independent success quota equal to complexity; single shared `successes` counter is insufficient when this effect is active.
- **P0-101 [VERIFIED printed + missing type]** Antagonist and Containment replace the ordinary failed-roll counting model. Keep opponent action or GM time-window provenance; never count a missed hero roll as a standard failure when either variant is active.
- **P0-102 [VERIFIED printed + missing type]** Opposed DC uses a living opponent's skill/defense as target, not a GM-ladder fixed DC. Consume existing canonical actor stats or external roll context, with GM target selection.
- **P0-103 [VERIFIED printed + cross-system ownership]** Degenerating, Degrees of Success/Failure, Changing Objectives and Initiative require source-correct GM-reviewed category/stage/milestone/turn handling. Do not invent automatic credits, Force Point loss, damage, world-clock advancement, or extra initiative computations.

## 1R. Checkpoint 7 implementation acceptance tests - new candidate fixtures

These are **specifications for Claude**, not executed tests or confirmation of feature availability.

39. `sgd-repair-droid-provenance`: trained Mechanics + kit, DC20, hour metadata, +target level HP and persistent condition removal; self-repair -5; no automatic clock advancement; no corrupted effect description.
40. `sgd-reactivation-prereqs`: no attempt without GM authorization/required intact or replaceable components; destroyed droid cannot self-reactivate; successful DC20/5-minute mode and DC30/full-round mode preserve 0 HP and only INT/WIS/CHA skill checks, plus CT+1.
41. `sgd-reactivation-not-repair`: reactivated destroyed droid cannot move/attack; repairing later follows Repair Droid workflow and regular resource permission.
42. `sgd-salvage-plan`: tool kit + spare parts usually >=50% price + GM-defined time; a reactivated droid can aid but not directly self-repair; resource charges/HP changes only after GM-authorized workflow.
43. `sgd-sacrificial-appendage-optional`: feature disabled by default; explicit GM activation preserves 1 HP/-10 CT choice and permits later reattachment, without auto-enabled menu rule.
44. `sgd-task-optimization`: trained selected skill, once-per-encounter, only <=1-round actions, one-step reduction no faster than swift; multi-hour repair never optimized.
45. `sgd-directed-droid-action`: commander acts; target droid rolls the correct allowed skill; optional commander INT modifier substitution only; hearing and eligibility gates; no duplicate roll/bonus or unauthorized skill training.
46. `sgd-just-another-droid`: only qualifying Sneak application treats actor trained, does not alter persisted Stealth training, once-per-encounter feature gating and valid narrative trigger.
47. `sgd-heuristic-mastery`: ordinary untrained reroll forces second result, excludes UTF; Force Point variant is once/encounter and takes better result, never two independent chat reroll actions from one spend.
48. `sgd-skill-script`: trained combat use at most standard action; additive half Independent Droid class level only, independently of normal half character-level skill math, once-per-encounter.
49. `goi-complexity-published-defaults`: complexity 1/2/3 maps to 5/8/11, limit 3, xp multiplier 1/2/3; GM custom override is explicit, not silent default 4.
50. `goi-dc-table-full`: all 11 CL rows x five difficulty columns match printed Table 2-1; GM may use opponent/stat-based DC when appropriate; not a mandatory roll DC.
51. `goi-unspecified-dc`: missing/invalid DC yields GM review (never 0 auto-success); explicitly entered DC 0 retains intentional meaning; named skill and manual roll flows both tested.
52. `goi-extreme-success-opt-in`: with effect on and margin +10, +2 successes; effect off +1. Success cap, audit history, and challenge completion remain correct.
53. `goi-close-call-opt-in`: effect on and margin -1 through -4, no failure; margin -5 counts one; effect off failures behave normally.
54. `goi-timed-no-default-failure`: failed rolls under Timed Challenge do not increment failures; GM-owned time progression reaches chosen deadline and decides outcome, no silent world-time changes.
55. `goi-antagonist-variance`: heroes' missed checks do not count as failures; antagonist success after hero round adds one failure with opponent identity and canonical target/check total.
56. `goi-containment-variance`: no normal failures from checks; explicit GM interval with no hero success counts one failure; successful interval does not.
57. `goi-recovery-choice`: margin >=+5 offers exclusive remove-one-failure instead of +1 success; below threshold cannot do so absent feature override; feat-based recovery remains separate.
58. `goi-individual-effort`: all participants accrue complexity-specific personal quotas; one hero's excess does not complete the team in another hero's place.
59. `goi-restricted-three-modes`: banned skill, party/individual use count, and post-failure lockout each enforce only when the effect is enabled; creative unlisted checks normally permitted and GM-reviewable.
60. `goi-opposed-dc`: use current opponent defense/skill total, preserve provenance and GM approval; ordinary static challenge DC not accidentally reused.
61. `goi-dc-category-degeneration`: one category harder on failure and easier on success when selected, no invented numeric fixed shift or rollover past source category boundaries without GM choice.
62. `goi-milestones-and-init`: separate success/failure milestone choices with no automatic credit/HP/FP mutation; initiative mode reuses canonical initiative and GM-approved sequencing.
63. `goi-all-effects-enumerated`: all **16** published effects can be represented explicitly, `lastResort` remains a feat hook; warnings when incompatible effects selected instead of silently contradictory resolution.

## Checkpoint 7 disposition

- **Phase 0:** Static source and runtime-owner census advanced to **103 numbered P0 findings**. New cross-domain boundaries: droid damage/salvage, skill-granting droid talents, challenge complexity, GM DC selection, effect-specific tally semantics. Full dynamic runtime call graph and Foundry end-to-end remain **OPEN**.
- **Phase 1:** 25 core skill identities unchanged. SGD p.29 reprints Repair Droid; SGD p.30 adds conditional/optional destroyed-droid workflows. GoI effects are a distinct challenge rules domain, **not** baseline skill definitions or every-feature-is-an-extra-use. Full player-readable canonical skill texts remain **OPEN**.
- **Sourcebook certification:** SGD pp.28-30 and GoI pp.40-47 checked against PDF renderings, with printed page and PDF page references. This is **not** exhaustive certification of every skill-interacting droid component, talent, feat, sample challenge, or sourcebook passage.
- **Data model:** Preserve `DECISION-001`: GM adjudicates elapsed time. Printed action economy metadata matters for swift/full-round/encounter reactions; narrative time, salvage days and challenge timer remain **metadata + explicit GM actions**, never automatic time or resource mutation.
- **Repository:** Still read-only pinned main `82c2b083c9a03273863c0a35a7acd59a29427740`; no code edits, migrations, shims, GitHub commits, or pushes. This master remains the cumulative handoff for a later consolidated Claude implementation after user approval.


---

# Checkpoint 8 - *The Unknown Regions* skill permissions and *Rebellion Era* background integration

**Scope / provenance (2026-11-23):** Current uploaded *The Unknown Regions* PDF: visually reviewed PDF pp.11-19 (printed pp.10-18) for the playable species and near-human trait table, plus PDF pp.26-30 (printed pp.25-29) for the feat table and relevant feat text. Current uploaded *Rebellion Era Campaign Guide* PDF: visually reviewed PDF pp.16-24 (printed pp.15-23), with the Backgrounds/Event/Occupation/Planet of Origin rules primarily on printed pp.16-20. Searchable DJVU versions were used for discovery only; PDF renderings checked the stated printed rules. GitHub comparison against **main** at commit `82c2b083c9a03273863c0a35a7acd59a29427740` is **static source and data inspection**, not a running Foundry acceptance test. This continues prior P0-001 through P0-103; `DECISION-001` (GM controls elapsed time) remains binding. No repository files changed.

## 0X. *The Unknown Regions*: skill permissions originating outside the Skill registry

**Finding category:** Many printed exceptions belong to SPECIES, TRAITS, or FEATS and modify a *particular skill/application*. They must not be silently added as default access/bonuses to the skill itself. Several are already present as descriptive source-data records. A description's presence is **not evidence that active roll resolution consumes it**.

| Printed rule; source page | Canonical rule meaning / owner | Repository evidence and cutover requirement |
|---|---|---|
| **Near-human Empath** (p.18; PDF p.19) | May use *Telepathy* application of Use the Force **untrained and without Force Sensitivity**. An opposed-to-Will emotion-sensing use is part of this special trait. This is an **application-specific eligibility exception**, not Force Sensitivity or general access to every Force use. | `data/near-human-traits.json` already describes it correctly. `scripts/utils/skill-use-filter.js:182-214` `canUseTheForce()` checks feat/class/trained flags, not the trait. `SkillUseFilter.canAccessSkillUse()` directs all `useTheForce` uses through that gate, and the roll path near `:340` independently blocks actors not trained in Use the Force. Add **typed permission predicates for the specific Telepathy use** and enforce those consistently in list/filter and roll/dispatch. |
| **Near-human Naturally Acrobatic** (p.18) | Treated as **trained in Acrobatics** even if Acrobatics is not a class skill; it is not an extra training slot to be consumed or a class-skill grant. | `data/near-human-traits.json` already records text. Phase 1 training/roll legality must consume a *derived training grant* with trait source, not flip persisted training arbitrarily or force normal chargen class-skill eligibility. |
| **Near-human Scent** (p.18) | Within 10 squares, ignore concealment and cover for **Perception** checks, and no poor-visibility penalty on **Survival: Track**. | Trait is present in `data/near-human-traits.json`. Scope to senses and tracking *uses* and the published range; do not globally suppress attack-cover/visibility penalties. Runtime rule consumption is OPEN. |
| **Near-human Climate Adaptation / Strength Surge** (p.18) | Climate Adaptation offers **keep-better reroll** on appropriate Endurance/Survival checks for a chosen climate. Strength Surge is **once/encounter**, rerolls one Strength-based check with revised modifier calculation or grants its alternative damage rider; not both. | Both source descriptors exist in `data/near-human-traits.json`. Context selection, keep-better policy, one-spend exclusivity and no dual-die double count need runtime fixtures. |
| **Squib: Tech Savvy** (p.16; PDF p.17) | **Reroll Knowledge (Technology), must keep second**; additionally **untrained expert/non-Common Knowledge** checks for that one discipline are legal. This is an explicit exception to general Expert Knowledge training. | `data/species-canonical-stats.json` stores the rule. The prior core matrix marks Expert Knowledge trained-only; retain as **default with source-granted exception**. `SkillUseFilter`/knowledge-use gates need `skillKey=knowledgeTechnology`, `use=expertKnowledge`, `exceptionSource=Squib.TechSavvy`. No other Knowledge discipline becomes expert-untrained. |
| **Squib: Natural Diplomat** (p.16) | **+5 species** to **Persuasion: Haggle** only; Persuasion is a class skill for the species. | `data/species-canonical-stats.json` carries both claims. The bonus must be *application-scoped*, while the class-skill grant enters progression entitlements; do not apply +5 to generic Persuasion or treat as trained. |
| **Sluissi: Careful Worker / Serpentine / conditional bonus feat** (p.15; PDF p.16) | Doubling **GM-adjudicated Mechanics task time** qualifies for **+10 circumstance** on that check. Jump checks always count as having a running start. A Sluissi **trained in Mechanics** receives Tech Specialist as a bonus feat. | `data/species-canonical-stats.json` represents all three as text. The time choice is an *affirmative check context/GM decision*; metadata may say `timeMultiplier:2` but must never advance the scene clock. Tech Specialist is a **conditional feat grant**, not a flat Mechanics bonus. |
| **Chadra-Fan: Tinkerer/Quality Repairs** (p.12; PDF p.13) | A qualifying droid/device **Repair or Jury-Rig** gains an additional **1d8 hit points restored**. The published species text should determine any alternate reroll and class-skill variants. | `data/species-canonical-stats.json` contains the HP effect (and an alternate profile with a reroll). This alters the **repair result**, not the check modifier, and must use the existing HP/repair authority and source-specific variant eligibility. |
| **Anzati: Presence Sense / Hunter's Instincts** (p.11; PDF p.12) | Species bonus to **Survival: Track** against a **living** quarry derived from quarry's Force Point total; Stealth/Survival become class skills. | `data/species-canonical-stats.json` stores both. Requires target identity and a source-backed Force Point value; do not leak private target resource details in a public picker. No global Survival bonus. |
| **Ishi Tib, Nikto, Verpine** (pp.12,14,16) | Ishi Tib **rolls twice and keeps better** for Knowledge (Life Sciences), plus special Swim rules; Nikto **Survival reroll must accept second**; Verpine **Perception reroll must accept second** and receives Skill Focus (Mechanics) conditional on training. | Their source records exist in `data/species-canonical-stats.json`; distinguish **roll-twice** vs **reroll after a result**, **keep better** vs **must accept second**, and conditional **grant feat** vs duplicate stacked Skill Focus. Check `scripts/species/species-reroll-handler.js`, `species-grant-ledger-builder.js`, and standard feat/derived math. |

### Verified eligibility collision: ordinary Force-sensitive characters

The **same file** `scripts/utils/skill-use-filter.js` has two competing UTF rules. `canUseTheForce()` (approximately lines 182-214) approves an actor with the **Force Sensitivity** feat even if untrained, as RAW permits for *non-trained-only* applications. But the application-rolling path (near lines 340-343) says that if effective skillKey is `useTheForce` and the actor is **not trained**, it rejects the roll **without checking feat permission or selected use's trained requirement**. This makes a valid untrained Force-sensitive Telepathy attempt fail when routed through that specific path. The proposed cutover must evaluate:

`allowed = hasStandardForcePermission(actor) OR hasExplicitPermissionForUse(actor, useId)` **AND** `(!application.trainedRequired OR derivedTrained(actor, skillId) OR specificTrainingForUseGrant)`; deny invalid use separately. **An imported `useTheForce.trained=true` is not proof the Force Sensitivity feat exists**; the current canUseTheForce helper treats that flag as sufficient, so corrupted/legacy state can also bypass the normal feat gate. Confirm against all other permission-granting rules before implementing blanket denials. A near-human Empath does **not** become trained, does **not** acquire Force Sensitivity, and cannot use *Move Light Object*, Force powers, or other trained-only applications by virtue of Empath alone.

## 0Y. *The Unknown Regions*: skill-linked feats (printed pp.25-29)

| Feat / printed source | Rules interaction to canonicalize | Existing ownership evidence / status |
|---|---|---|
| **Elder's Knowledge** (pp.25-26) | Feat demands Skill Focus in Knowledge (Social Sciences) **or** (Galactic Lore). **Once per encounter**, may substitute either Knowledge skill check for a Wisdom or Wisdom-related skill check. Preserve *one substitution choice and one roll*, not additive score or broad training. | `scripts/engine/feats/skill-feat-expanded-normalization-hooks.js:620-635` has typed `CHECK_SUBSTITUTION_RIDER`. Declared metadata exists; actual resolver/roll integration remains OPEN. |
| **Combat Trickery** (p.25) | Requires trained Deception; **two successive swift actions in same turn** to make check vs target Will; success makes target flat-footed to the actor's next attack in its duration. Force Point extends the penalty by its published condition. | Feat prerequisite/action/target/effect integration belongs to Combat + Skill Action Economy. Do not create default Deception extra use available to nonowners. Implementation coverage OPEN. |
| **Improved Sleight of Hand** (pp.25-27) | A **swift Deception check** supplements Stealth/Sleight of Hand; an observer's Perception must exceed **both** check results. Separate draw-and-palm alternative and weapon-size/action restrictions. | `scripts/engine/feats/skill-feat-expanded-addendum-normalization-hooks.js:24-66` contains typed composite and extra-use grant metadata. Runtime compound-roll and concealment enforcement OPEN. |
| **Hyperblazer** (pp.25-27) | Trained Use Computer prerequisite; reduces hyperspace-tangle calculation **time and check penalties by half**, and mapping time by half. GM handles elapsed time; numeric check penalty can be applied when scenario flag is correct. | `scripts/engine/feats/skill-feat-expanded-normalization-hooks.js:650-676` contains typed time/penalty override; feat-runner and astrogation scenario route OPEN. Preserve `DECISION-001`. |
| **Intimidator** (pp.25-27) | On qualifying **Persuasion: Intimidate** success, replaces the normal result with **-5 to target skill checks (including UTF)** and **-2 attacks** under the printed range/visibility/duration. This is not a static +5 Persuasion bonus. | `scripts/engine/feats/skill-feat-expanded-addendum-normalization-hooks.js:70-89` has a typed rider, including incompatibility context; runtime target-state/ownership OPEN. |
| **Mounted Combat** (pp.26-27) | Requires trained Ride; **DC20 swift Ride** attempt raises living mount speed by 2 squares for its limited duration, failure leaves speed unchanged and reduces mount CT; additional attempts require the prescribed Endurance check. Separately, **once per round reaction Ride** vs incoming attack roll negates a hit. No take 10 on speed check. | A composite feat with two different applications, one opposed-to-attack reaction and one mount-status/condition action. Consume vehicle/mount/defense/CT authorities; feat possession is required. Runtime certification OPEN. |
| **Wilderness First Aid** (p.28; PDF p.29) | Trained Survival prerequisite; **once per day, DC20 Survival** (GM may adjust by environment); successful use conditionally counts as having a medpac for subsequent Treat Injury checks while using Basic Survival until end of day. This is an **entitlement state**, not an extra inventory item or direct healing. | `scripts/engine/feats/skill-feat-expanded-addendum-normalization-hooks.js:115-151` contains an `EXTRA_SKILL_USE_GRANT` and `SKILL_RESULT_STATE_RIDER`, and `scripts/engine/skills/extra-skill-use-registry.js` lists the feat use. These are distinct from production `packs/extraskilluses.db`; eventual runtime/medical integration OPEN. |
| **Hold Together** (pp.25-27) | Trained Mechanics prerequisite; spend Force Point as reaction to **delay**, not prevent, vehicle damage effect until end of round, within printed vehicle constraints. | Typed `VEHICLE_DAMAGE_REACTION_RIDER` is present in expanded hooks; combat/vehicle damage authority must execute it. Not a Mechanics check modifier. |

**Practical rule:** `abilityMeta.rules` declared by feat normalization and the second `engine/skills/extra-skill-use-registry.js` are not interchangeable with a verified visible/useable entry in `packs/extraskilluses.db`. For each feat: verify ownership/feat identity, prerequisite, dynamic context, roll result, resource charge, permission, expiry, and rollback. Avoid multiplying skill-use entries each time a feat grants a new option.

## 0Z. *Rebellion Era Campaign Guide*: background-to-skill canonical boundary

**Primary source:** printed pp.16-20 (PDF pp.17-21). This book presents Backgrounds as an **alternative to the Destiny system**, with a published recommendation not to combine both; an optional multi-background house rule is outside this default. Treat background-selected skill eligibility as a grant, **not** a trained skill and not a class-list rewrite.

| Background type / illustrative record | Published skill effect | Repository evidence and required behavior |
|---|---|---|
| **Event** | At character creation, select **one** skill from entry's relevant list as a class skill; separately receive the unique event ability. | `data/backgrounds.json` `events[]` records include `skillChoiceCount:1`, relevant skills, and typed special abilities; `background-grant-ledger-builder.js:170-185` constructs pending choices. Test class-skill eligibility without automatic +5 training. |
| **Occupation** | Select **one** relevant skill as a class skill; **+2 competence on untrained checks** with **all** relevant skills of that occupation, not only the selected one. Bonus falls away when individual skill becomes trained. | `data/backgrounds.json` `occupations[]` holds `untrained_bonus`, value 2, and a mixture of named and 16-hex skill references; background ledger collects this, `derived-calculator.js:652-659` has one untrained-only bonus path, `ModifierEngine.js:1008-1073` has **two more modifier production paths**. They require canonical keys, correct bonus typing, dedup and trained-only condition. |
| **Planet of Origin** | Select **two** relevant skills as class skills and gain the printed language. Published restriction: cannot use a planet which is the traditional homeworld for that species (species without a unique homeworld exempt). | `data/backgrounds.json` `planets_core[]` entries include `skillChoiceCount:2` and bonus language. The pending background grant and species-origin legality must be validated together; keep these as choices rather than unconditional training. |
| **Event: Widowed** (printed p.18) | Permission to **take 20 on Gather Information**; doing so takes **20 times the normal duration**. GM controls the passed time per `DECISION-001`. | `data/backgrounds.json` has `specialAbilities` entry `take_20_permission` with `timeMultiplier:20` and `requiresRuntime:true`; static search revealed no named consumer of `take_20_permission` except data definition. Actual roll dialog integration is OPEN. |
| **Event: Scarred** (printed p.18) | Always has **favorable circumstances** for **Persuasion: Intimidate**. It is a *scoped circumstance determination*, not a broad Persuasion check bonus. | `data/backgrounds.json` has typed `favorable_circumstances` targeting Intimidate and `requiresRuntime:true`; static source search found its token in data but no named runtime consumer. Need test route and numeric bonus authority, do not guess a bonus value. |

**Specific code collision for Occupation:** `ModifierEngine._getBackgroundModifiers()` (approximately lines 1008-1073) first emits a competence `skill.<skill>.untrained_competence` target from `flags.swse.occupationUntrainedBonuses`, then separately emits an **untyped** `skill.<skill>` target for *every* `flags.swse.backgroundBonuses.untrained[]` entry **without any untrained-check condition**. `DerivedCalculator` also adds `flags.swse.occupationBonus` directly for untrained checks (`:652-659`). These are **three available producers**, not proof every actor currently has all flags. When the generic backgroundBonuses array is populated, its modifier is not explicitly limited to untrained checks in this inspected producer; whether and how the modifier engine deduplicates by source/conditions or a downstream filter discards it remains OPEN. Verify trained false/true cases, same background encoded in multiple flags, all six Knowledge keys, and typed competence stacking. Do not create a parallel new occupation math layer during the cutover.

## 1S. Checkpoint 8 verified/P0 audit findings (P0-104 through P0-121)

- **P0-104 [VERIFIED printed + static access code]** Near-human Empath overrides default Force Sensitivity/untrained gates for *Telepathy only*. `SkillUseFilter.canUseTheForce()` and `canAccessSkillUse()` lack an Empath-specific exception and generic `useTheForce` access is insufficiently granular. All non-Telepathy Force uses retain their source requirements.
- **P0-105 [VERIFIED static code contradiction]** `skill-use-filter.js` allows Force Sensitivity to satisfy its initial eligibility helper, but later rejects *all* untrained `useTheForce` rolls at lines ~340-343. This improperly blocks Force-sensitive actors on otherwise untrained-legal applications. Source permission and trained-use eligibility must be independent.
- **P0-106 [VERIFIED static trust issue]** The same UTF helper accepts a bare trained skill flag as a surrogate for Force Sensitivity; forged/stale imported state can bypass the normal feat gate. Reconcile only with explicit source-granted exceptions.
- **P0-107 [VERIFIED printed + stored descriptive data]** Squib Tech Savvy grants untrained **expert Knowledge (Technology)** and must-accept reroll for that skill only. It creates a specific exception to baseline expert-knowledge rules; feat/training state for other Knowledge disciplines unchanged.
- **P0-108 [VERIFIED printed + stored descriptive data]** Sluissi Careful Worker +10 *circumstance* on declared double-duration Mechanics checks; no automatic time progression. Serpentine running-start and conditional Tech Specialist are separate effect types.
- **P0-109 [VERIFIED printed + stored descriptive data]** Chadra-Fan Repair/Jury-Rig **+1d8 HP outcome**, Anzati target-FP tracking bonus, and Squib Haggle-only +5 are three separate per-application/target effect types. Do not collapse them into generic skill bonuses.
- **P0-110 [VERIFIED printed]** Near-human Naturally Acrobatic counts as **trained**, independent of class-skill eligibility and without consuming a normal selected skill slot. Verify character creation, actor-derived training and feat prerequisites use the same granted status.
- **P0-111 [VERIFIED printed]** Near-human Scent, Climate Adaptation and Strength Surge require specific target/use/climate/range/resource context; global bonuses or generic reroll policy would change the published rules.
- **P0-112 [VERIFIED printed]** Ishi Tib *roll twice/keep better*, Nikto/Verpine *reroll/accept second*, Verpine conditional Skill Focus, and different reroll semantics must be represented as different typed claims and tested against source variants.
- **P0-113 [VERIFIED printed + typed rule exists]** Elder's Knowledge substitution once/encounter; Combined Stealth/Deception for Improved Sleight; Hyperblazer conditional astrogation modifiers, and Intimidator target-state rider are already described as typed rules in feat normalization, but their end-to-end runtime effect and access gates remain OPEN.
- **P0-114 [VERIFIED printed + typed rule exists]** Wilderness First Aid grants a daily **Survival use and temporary Medpac-equivalent permission**, not an item, automatic heal, or unrestricted field medical permission. Data definition and feat-scoped registry are present; medical workflow consumption is OPEN.
- **P0-115 [VERIFIED printed]** Mounted Combat has both a swift Ride/Endurance/mount-state chain and attack-roll opposed reaction; the actions are not equivalent and require different canonical owners.
- **P0-116 [VERIFIED printed + source data]** Rebellion Event/Occupation/Planet backgrounds grant **1/1/2 class-skill choices**, respectively, and Planet grants language. No choice automatically trains a skill. Retain default single-background rule and separate house-rule overrides.
- **P0-117 [VERIFIED printed + data]** Occupation grants +2 **competence** to untrained checks for *all relevant* skills, not just selected new class skill; it must not apply once actor is trained in that specific skill.
- **P0-118 [VERIFIED code fan-out; downstream impact OPEN]** Occupation bonus calculation currently has multiple potential flag/modifier producers. One generic `backgroundBonuses.untrained[]` producer emits **untyped** unconditional `skill.<key>` modifier. Dedup, type and conditional gating require explicit test before selecting a surviving V2 authority.
- **P0-119 [VERIFIED printed + descriptive-only runtime audit]** Widowed permits Gather Information take-20 with a **20x** duration; Scarred grants favorable circumstances on Intimidate. Both data types appear in `data/backgrounds.json` but no direct named runtime consumer was found in the scoped source search; live enforcement remains OPEN.
- **P0-120 [VERIFIED source data identity risk]** `data/backgrounds.json` occupation `mechanicalEffect.skills` mixes opaque compendium IDs and named `Knowledge (Any)` with regular keys. Make a build-time canonical identity claim **per Knowledge discipline** before modifiers or entitlements; do not ship runtime fuzzy aliases/crosswalks.
- **P0-121 [VERIFIED source/rule architecture boundary]** Many UR species traits, near-human traits and feats alter **a specific skill-use result or permission**, rather than adding a new skill or changing base check math. The final Skill Ecosystem relationship matrix must represent these as `applicationScopedBonus`, `eligibilityException`, `resultRider`, `conditionalFeatGrant`, `rerollPolicy`, `opposedComposite`, `actionPermission`, `resourceUse`, or `gmTimeMetadata` with explicit source/owner.

## 1T. Checkpoint 8 acceptance fixtures (not run)

64. `ur-empath-telepathy-exception`: near-human Empath without Force Sensitivity and untrained UTF can *only* use the printed Telepathy application and its emotion check against target Will; cannot access Force powers/Move Light Object/trained-only applications; no permanent feat or training mutation; both display and roll dispatch agree.
65. `ur-force-sensitive-untrained-valid-use`: Force Sensitivity but no UTF training permits ordinary untrained-legal Sense Surroundings/Telepathy; fails on all trained-only use gates. No implicit +5 trained bonus.
66. `ur-invalid-utf-training-no-sensitivity`: imported/invalid `useTheForce.trained=true` without feat is rejected under default policy unless another explicit printed permission source grants that particular use.
67. `ur-squib-tech-savvy-expert`: untrained Knowledge (Technology) expert-knowledge checks allowed for Squib only; other Knowledge still require training; reroll must accept second even when worse.
68. `ur-sluissi-double-duration`: user/GM explicitly chooses doubled task time, +10 circumstance Mechanics only then; deny if ordinary duration, suppress duplicate competence stacking; never advance world time.
69. `ur-sluissi-grants`: running start on Jump; Tech Specialist conditional bonus feat only when Mechanics trained; correct prerequisite and no duplicate on later skill-train events.
70. `ur-chadra-repair-rider`: only droid/device Repair/Jury-Rig successful results restore bonus 1d8 HP; do not add 1d8 to skill roll or unrelated heals; enforce source variant.
71. `ur-anzati-targeted-track`: living quarry Survival Track bonus scales with target Force Point total, not actor's; never apply to nonliving targets or disclose hidden target data without GM permission.
72. `ur-species-reroll-policies`: Ishi Tib roll-twice/keep better; Nikto, Squib, Verpine reroll/keep second; selected ability, daily/encounter limits and chat/audit trace prove the correct policy.
73. `ur-squib-haggle-only`: +5 species only on Persuasion Haggle; species grants class skill but neither permanent training nor +5 to other Persuasion applications.
74. `ur-natural-acrobatic`: near-human Naturally Acrobatic grants trained Acrobatics even for nonclass starting class; do not consume trained-choice slot or incorrectly grant class skills; derived check gets +5 exactly once.
75. `ur-nearhuman-scoped`: Scent Perception range + Survival Track visibility; Climate Adaptation chosen climate and keep-better; Strength Surge once per encounter exclusive skill-or-damage alternative; all have source provenance.
76. `ur-elders-knowledge`: Skill Focus prerequisite in correct Knowledge specialty; once-per-encounter Wisdom-related substitution uses one roll and one consumed grant, no extra stacking or silent training.
77. `ur-improved-sleight`: swift Deception setup and Stealth result both presented to opposing Perception, plus distinct small-weapon draw-and-palm and size/action gates.
78. `ur-hyperblazer`: accurate tangle-only astrogation penalties and half narrative calculation time metadata, GM-owned elapsed-time decision; avoid broadly halving all Use Computer penalties.
79. `ur-intimidator`: target takes replacement rider with defined -5 skill/-2 attack and limited sight/duration, not static caster Persuasion bonus; correct incompatibility and actor/target provenance.
80. `ur-mounted-combat`: swift Ride DC20 speed/CT mechanics and separate once/round opposed-to-attack reaction with living mount requirements; no take10 on speed check.
81. `ur-wilderness-first-aid`: trained Survival, once/day, GM-adjusted DC20, creates temporary item-equivalent medpac eligibility during specified Treat Injury workflow; no inventory spawn or automatic HP/time mutation.
82. `rebel-background-class-skill-choice`: Event 1/Occupation 1/Planet 2, selected skills are class skills for subsequent training but not trained; planet grants correct bonus language; species-homeworld exclusions; single-background default.
83. `rebel-occupation-bonus`: +2 competence only while untrained, across all relevant skills including Knowledge specialty choice; after training no bonus; do not double stack across `occupationBonus`, `occupationUntrainedBonuses`, `backgroundBonuses` flags.
84. `rebel-widowed-scarred`: Widowed take20 Gather Information permission with x20 GM-adjudicated time; Scarred favorable circumstances only on Intimidate, not all Persuasion; no unidentified static numeric bonus.
85. `rebel-background-provenance-identity`: occupation relevant skills in mixed compendium-ID/string source become one certified skill identity each before runtime; no fallback generic Knowledge or accidental seven-specialty blanket unless source says `Knowledge (Any)`.

## Checkpoint 8 disposition

- **Verified printed rules:** *The Unknown Regions* species/near-human and skill-focused feat sections, *Rebellion Era* Background/Event/Occupation/Planet skill grants. All exact detail/rule wording not transcribed; tables above paraphrase with printed-page provenance. The broader books (environment rules, hazards, campaigns, other feat/talent sections) still require additional search and verification.
- **Repository static state:** 25 base skill identities remain established; source-data grants already exist in near-human/species/background JSON; eligibility, modifier type/stacking, situational result riders and feat metadata/runtime bridges still need integration certification.
- **Cross-cutting legal rule:** Specific printed exceptions can override default training/feat gates **only for their stated uses**. No category-wide permission escalation. For example, the near-human Empath trait is the explicit exception to the base Force Sensitivity gate; the Squib's Tech Savvy grants special Knowledge (Technology) permission but not any other specialty.
- **GM policy:** `DECISION-001` unchanged; printed clock/timing fields and modifiers remain metadata unless an explicit player/GM-approved action commits the outcome.
- **Audit progress:** 121 numbered findings (P0-001..P0-121) and 85 proposed regression fixtures, **none implemented or executed in this checkpoint**. Phase 0/1 remain IN PROGRESS. Remaining: full Core player-readable published skill descriptions; additional sourcebook skill/feat/talent interaction census; dynamic call graph; exhaustive application-level certification; live Foundry tests.
- **No mutation** to GitHub repository, game data, or system code; master Markdown local only. Later Claude implementation remains a single user-approved V2 cutover, not an instruction to run mid-audit.

---

# Continuation Checkpoint 9 - Environmental rules, battlestation skill DCs, and independent device checks

**Date:** 2026-11-23. **GitHub authority:** read-only `docflowGM/foundryvtt-swse` at `82c2b083c9a03273863c0a35a7acd59a29427740`. **No edits/pushes to repository.** Sourcebooks visually checked with newly rendered scanned PDF pages; DJVU TXT used only for search. **Phase 0 / Phase 1 / expanded application census remain open.**

## 0AA. New primary-source evidence index

| Source and exact printed page | Verified relevant material | Scope boundary |
|---|---|---|
| *Rebellion Era Campaign Guide* p.28 (PDF p.29) | Mechanics: Environmental Adaptation; vehicle/object Extreme Heat or Cold hazard | New genuine skill application and distinct vehicle hazard; prior Rebellion background pass did not cover this section |
| *Galaxy at War* pp.143-144 (PDF pp.144-145) | Table 5-1: battlestation CL to five skill DC tiers; context-sensitive room/check examples; CL scaling | Scenario/GM context and hazard difficulty reference, not a new base skill or a global constant DC |
| *The Unknown Regions* pp.99-101 (PDF pp.100-102) | Table 4-2: hazard CL to skill DC tiers; hazard design, skills-before-encounter, Csilla cave-in example, hazard recurrence | Hazard/trap/scene authority and conditional skill-result riders, distinct from normal extra skill use list |
| *Threats of the Galaxy* p.87 (PDF p.88) | New Slicer Gear: Computer Spike, Lectroticker, HiBaka 2000 Mem-Stik | Equipment-generated checks, consumable behavior, object-specific Stealth modifier and weapon occupancy |

The original print-page-number authority is the scanned PDF, not the TXT's corrupt page extraction. The two fully examined DC tables, *Galaxy at War* Table 5-1 and *The Unknown Regions* Table 4-2, give the **same rows and all five DC values**; record their separate provenance even if one V2 lookup implementation can serve both contexts. This statement does **not** imply all specific printed scenarios share the same applicable DC tier.

## 0AB. Rebellion Era: Environmental Adaptation and vehicle environmental hazards

**Printed source:** *Rebellion Era Campaign Guide* p.28, visually verified.

**New Mechanics application: Environmental Adaptation (requires tool kit)**

- A character prepares **one object** for **10 minutes** or **one vehicle** for **1 hour**, then makes a Mechanics check. These are **published time metadata**, not requests to tick down a clock automatically; `DECISION-001` applies.
- The check result must **exceed** the object's/vehicle's **current Fortitude Defense**. If successful, the resulting Mechanics check value is substituted for that object's/vehicle's Fortitude Defense **when attacked by extreme temperatures or atmospheric hazards** in the **particular environment** for which it was adapted.
- This is not a general, permanent increase to Fortitude Defense, nor a character-wide protection, nor a trained skill grant. A vehicle/object used in another environment requires a fresh adaptation.
- The printed rule expressly allows **take 20**; preparation requires **20 times** the normal duration, subject to GM adjudication. Keep the computed/quoted time as metadata and never auto-advance world time.
- No `Environmental Adaptation` application exists in either `packs/extraskilluses.db` (138 records) or `data/extraskilluses.json` (140 records) at the inspected Git SHA. Repository global search returns species adaptations and equipment/modification names, which are different identities: do not fold those into this Mechanics use.
- Canonical effect owner is a **targeted, environment-scoped vehicle/object defense substitution** with source skill check provenance. Its activation needs a qualified tool kit and GM-approved time; skill math belongs to the existing canonical roller, while vehicle/object defenses and hazard evaluation remain separate authorities.

**Related but separate vehicle hazard: Extreme Heat or Cold, CL 4**

- Each **minute that a vehicle operates** in extreme heat or cold, the hazard attacks **vehicle Fortitude Defense** at **1d20 + 10**. A hit moves the vehicle **one persistent step down** its condition track; repairs remove this persistent condition.
- This vehicle hazard expressly does **not** replace the Core Rulebook's creature/droid exposure rules. Adapting the vehicle may replace its Fortitude Defense against this hazard, but the hazard itself is not a Mechanics skill check.
- `DECISION-001`: minutes and recurrence are published encounter/environment metadata. The GM determines when an interval has passed; automation does not roll a hazard or apply a condition merely because a duration is present. GM-authorized hazard resolution may use the appropriate canonical defense and condition authority.

## 0AC. Galaxy at War: battlestation CL-aware scenario skill DCs

**Printed source:** *Galaxy at War* p.143, Table 5-1, visually verified; p.144 for interior examples.

| Adventure / battlestation CL | Easy | Medium | Moderate | Hard | Heroic |
|---|---:|---:|---:|---:|---:|
| 1 | 13 | 18 | 23 | 26 | 31 |
| 2-3 | 14 | 19 | 24 | 27 | 32 |
| 4-5 | 16 | 21 | 26 | 29 | 34 |
| 6-7 | 17 | 22 | 27 | 30 | 35 |
| 8-9 | 18 | 23 | 28 | 32 | 37 |
| 10-11 | 19 | 24 | 29 | 33 | 38 |
| 12-13 | 21 | 26 | 31 | 35 | 40 |
| 14 | 22 | 27 | 32 | 36 | 41 |
| 15 | 22 | 27 | 32 | 37 | 42 |
| 16-17 | 23 | 28 | 33 | 38 | 43 |
| 18-19 | 24 | 29 | 34 | 39 | 44 |
| 20 | 26 | 31 | 36 | 41 | 46 |

**Context matters:** The book directs the GM to use the chosen battlestation CL plus the specified difficulty tier for particular barriers, security protocols, station services and other challenges. It also says some skill DCs (e.g., ordinary ladder climbing) remain static regardless of station CL. Example from p.144: a battlestation airlock has a route opened with a **medium Mechanics** check or an alternative **hard Mechanics** check under the described fail-safe/door configuration; these are **location and condition-specific**, not generic changes to Mechanics' Disable Device DCs.

**Canonical application behavior:** Author `dcPolicy = fixed | defenseOpposed | targetOpposed | challengeTier | gmAssigned`, with a reference to `{contextType: battlestation, CL, difficultyTier}` where applicable. Sourcebook tables are build-time-verified reference facts; a GM can override individual scenario DCs. Do not register each station example as a new global extra-skill-use identity or silently raise all Use Computer/Mechanics checks based on a nearby battlestation.

**Cross-system constraint:** The chapter also correlates battlestation CL with hazard attack bonuses/damage. That belongs to the location/hazard model and should never be secretly folded into a character's skill formula.

## 0AD. The Unknown Regions: hazard DCs and skill-conditioned responses

**Printed source:** *The Unknown Regions* pp.99-101. Table 4-2 has the **same numeric CL/tier matrix** as *Galaxy at War* Table 5-1 above. Reuse data only after verifying both published tables; preserve source/provenance labels and do not confuse `hazard CL` with `battlestation CL` or `skill challenge CL`.

- A hazard may list several relevant skills, including a **pre-encounter identification check** and a different **mitigation/avoidance** check. Identification alone does not necessarily nullify a hazard; that consequence is decided by the GM and hazard definition.
- **Csilla Cave-In, CL 8** is a direct model: **Perception DC 23** identifies unstable ice and the likelihood of a collapse when loud noises occur; **Acrobatics DC 28 as a move action** grants a **+5 circumstance bonus to Reflex Defense against falling ice at the start of the actor's next turn**. The hazard attacks at **+10 vs Reflex** and deals **2d12+1**, recurring at the start of the affected target's turn while in the area. These are **separate** detection, active mitigation, target-defense, and hazard-attack events.
- The +5 is **not** an always-on Reflex bonus for characters trained in Acrobatics, not an extra Acrobatics skill modifier, and not a permanent actor defense write. Record the target, hazard identity, trigger, bounded lifetime, typed bonus, and originating roll.
- Distinct hazard entries require different skill/equipment outcomes, not a generic `success => prevent hazard`: e.g., **Acid CL 2: Treat Injury DC 14 requires a medical kit to treat the acid**; **Corrosive Atmosphere CL 4: Knowledge (Physical Sciences) DC 16 identifies the hazard**; **Toxic Atmosphere CL 6: Knowledge (Physical Sciences) DC 17 identifies the hazard**. Other cases include Endurance for vacuum and Mechanics to disarm explosive hazards. Printed per-hazard DCs can be fixed rather than derived from the recommended CL table.
- **Recurrence is not skill duration.** Hazard attacks can recur at turn start, a specified trigger, hourly, daily, or another GM-defined interval, and some effects persist until treatment or escape. Do not infer automatic damage scheduling from extra-skill-use metadata. A hazard engine may perform a GM-authorized recurrence event; otherwise, display rules and prompt for adjudication.
- A scenario/hazard application may be represented as an **attached contextual affordance**, not necessarily an always-visible player skill button. The printed instruction to select a few relevant skills is explicitly GM-directed, so an exhaustive global list of the hundreds of hazard examples would be less useful than the canonical hazard-to-skill relationship schema.

## 0AE. Threats of the Galaxy: Slicer Gear is not a modifier-only workflow

**Printed source:** *Threats of the Galaxy* p.87, visually verified. Repository pack reads are from the baseline SHA.

| Item | Canonical printed operation | Existing record and specific defect / requirement |
|---|---|---|
| **Computer Spike** | A **single-use** illegal device activated with a **swift action**. The **spike itself makes one Use Computer check** using its +2-or-higher quality-based check bonus, **only for Improve Access**. Published cost: 1,500 credits per +2 bonus. | Both `packs/equipment-tech.db` and `packs/equipment.db` contain a Computer Spike describing `+2 equipment bonus` to the operator's Use Computer checks and an `enables` skill hook with `bonus:{type:'equipment',value:2}`. This conflates a **device-generated check** with an **actor check bonus**. It also broadens the description to general hacking/slicing. `usage.consumeOn` says `onAttempt`, but `scripts/rolls/skills.js` obtains only the modifier list and its scoped regression test expressly excludes consumption. Separate a real device-check request, explicit activation, one-attempt item consumption, and a roll with its own fixed device quality bonus. Do not add actor level/training/Focus to the spike's independent check without published permission. |
| **Lectroticker** | An **illegal** device activated as a **swift action**, then it **makes one Mechanics check** with a quality-based +2-or-higher bonus **to disable an electronic lock**; 1,500 credits per +2. The text does not state that the physical Lectroticker is consumed on activation. | Both equipment packs set `availability:'Licensed'` / `restriction:'licensed'` (wrong) and describe a financial-market news ticker (wrong item description). Skill hooks include a `useComputer` `improve-access` association (wrong scope), and Mechanics `disable-device` only as vague supporting equipment. Replace with **device-generated Mechanics check** limited to electronic locks; do not auto-consume device or apply broad actor bonus. |
| **HiBaka 2000 Mem-Stik** | A small storage device that cannot carry computer programs. When **hidden inside the power-pack slot of a standard blaster pistol**, grants **+10 equipment bonus on Stealth checks to hide the Mem-Stik**. While in that slot, the blaster **cannot be fired until the power pack is reinserted**. | Both equipment packs contain the item, but `skillHooks: []`, `skillLinked:false`, and no conditional blaster-slot occupancy/fire lock. The description exaggerates storage as `high-capacity` and `massive`, contradicting the printed *moderate* storage role. Author item-specific concealment, capacity constraints and a mutually exclusive blaster power-pack state, not a universal +10 Stealth bonus. |

**Read-only callpath evidence for the Computer Spike:**

- `scripts/engine/equipment/equipment-skill-hook-resolver.js:76-106` preserves the raw item `mode`, bonus and consume-on-attempt metadata, but `:374-424` `resolveSkillModifiersFromHooks` excludes modes other than `modifies`, including `enables`, and intentionally skips required/consumable hooks as modifiers.
- `scripts/rolls/skills.js:137-159, :251-254` consumes only `state.skillModifiers` through its equipment helper; **no device check or item consumption** is executed by that roller call.
- `tests/equipment-skill-hook-roll-regression.test.mjs` explicitly asserts that no consumable is consumed during an ordinary skill roll (lines around 117-121). That is a valid fail-closed safety guard, but not proof that the published Computer Spike activation workflow is implemented elsewhere; code search found no production call to `consumeEquipmentForSkillUse`. Live runtime use remains unverified.
- Both `packs/equipment-tech.db` and `packs/equipment.db` carry these equipment identities. When correcting data, identify the canonical V2 equipment production authority; do **not** independently patch two packs and accidentally create two skill modifiers on an actor carrying one item. Cross-pack duplication itself is a data-authority question, not automatic proof of doubled actor inventory.

## 0AF. Checkpoint 9 numbered finding register

- **P0-122 [VERIFIED printed + pack absence]** Rebellion Mechanics **Environmental Adaptation** missing from both extra-use sources, with required tool kit, target object/vehicle, preparation, environment and source metadata.
- **P0-123 [VERIFIED printed; runtime owner OPEN]** Environmental Adaptation uses a **strictly greater-than** check against **current target Fortitude** to confer a **specific-environment hazard-defense substitution**, not a generic permanent defense bonus.
- **P0-124 [VERIFIED printed]** Rebellion vehicle-only Extreme Heat or Cold environmental hazard CL 4 has a recurring +10 attack versus vehicle Fortitude and persistent condition-track consequences that cannot be folded into a Mechanics check or creature/droid hazard.
- **P0-125 [VERIFIED printed + matrix]** *Galaxy at War* Table 5-1 defines **five battlestation DC tiers by CL**. No general skill's default DC is to be replaced by this scenario table without declared context.
- **P0-126 [VERIFIED printed]** GM-adjusted battlestation CL changes contextual skill challenges and hazard difficulty, but not static checks; scenario difficulty requires explicit `CL + tier` metadata and an override surface.
- **P0-127 [VERIFIED printed]** Battlestation physical security and access examples use conditional Mechanics/Use Computer checks, room/system states and alternative workflows. Do not promote every location example into a generic all-context skill use.
- **P0-128 [VERIFIED printed]** *The Unknown Regions* hazard DC Table 4-2 is numerically equivalent to GAW Table 5-1; reuse one certified **lookup** without conflating their independent context or authoring source identities.
- **P0-129 [VERIFIED printed; integration OPEN]** Csilla Cave-In Perception identification and move-action Acrobatics +5 **temporary circumstance Reflex** against a particular hazard are separate application outcomes. Ordinary static skill bonuses cannot represent the latter.
- **P0-130 [VERIFIED printed]** Hazard-specific healing/knowledge/device skills have different identification, treatment, defensive and disable outcomes, equipment gates and fixed DCs. A successful check must not universally remove a hazard or heal a target.
- **P0-131 [VERIFIED printed]** Hazard **trigger/recurrence** is separate from published skill action/time metadata; no implicit auto-advance, auto-damage or automatic condition-track mutation under `DECISION-001`.
- **P0-132 [VERIFIED printed + equipment records]** Computer Spike's printed **independent device Use Computer check** is misrepresented as a +2 equipment bonus to an actor's general check; must require Improve Access and a swift activation.
- **P0-133 [VERIFIED code/test; live execution OPEN]** Computer Spike `onAttempt` consume metadata is intentionally not exercised by the ordinary skill roller, and no production consumer was found for `consumeEquipmentForSkillUse`. Implement a specific, exactly-once activation/consumption transaction; preserve the existing ordinary-roll no-consumption safety test.
- **P0-134 [VERIFIED printed + pack]** Lectroticker's category, availability, content and skill target are wrong in both equipment packs: printed **Illegal**, separate **Mechanics** check for an electronic lock, not Licensed general computer gear or a generic Improve Access bonus.
- **P0-135 [VERIFIED printed + pack]** HiBaka Mem-Stik requires **targeted item-in-blaster-slot** +10 Stealth for concealment and a **weapon-firing restriction**; current equipment data has no such hook/state. Generic Stealth bonuses would be illegal.
- **P0-136 [VERIFIED two-pack content]** Equipment-tech and equipment pack duplicate all three inspected Slicer Gear records. Confirm V2 production identity/retained pack contract before changes; ensure repair cannot spawn or apply duplicated gear effects.

## 1U. Checkpoint 9 proposed regression fixtures (not run)

86. `rebel-environmental-adaptation-qualification`: require tool kit; choose one eligible object or vehicle and a specific extreme environment; no effect on an unselected target; preserve printed source and GM-approved time metadata.
87. `rebel-adaptation-strict-comparator`: result equal to the target's current Fortitude Defense **fails**, result greater by 1 succeeds; substitute the check total **only** for temperature/atmosphere hazards in the adapted environment; do not modify ordinary Fortitude.
88. `rebel-adaptation-duration-take20`: standard object 10 minutes / vehicle 1 hour; take20 multiplies by 20; do not automatically advance world clock or complete adaptation while pending GM approval.
89. `rebel-vehicle-heat-cold-hazard`: CL4 +10 vs current hazard-applicable vehicle Fortitude every GM-approved minute; hit moves persistent CT -1, repaired state removes; does not substitute creature/droid environmental hazard.
90. `gaw-battlestation-dc-tier-matrix`: test CL 1, 8-9, 14, 15, 20 for all five exact table values; reject ambiguous CL and invalid tier rather than guessing.
91. `gaw-dc-vs-static-check`: station-specific hard Use Computer / moderate Mechanics consumes scenario CL-tier context; ordinary ladder/standard Mechanics DC retains its own source, without global CL modifier.
92. `gaw-room-action-options`: station example choices for alternate skill/door configuration remain conditional and GM-reviewed; no free bypass or mutation of unrelated room or hazard state.
93. `ur-hazard-dc-tier-provenance`: all 12 printed rows agree with GAW table but records retain distinct hazard/book sources; a user-edited GM DC is not silently overwritten.
94. `ur-csilla-detection-and-defense`: Perception DC23 identifies hazard; move-action Acrobatics DC28 successful check grants +5 circumstance Reflex only for specified cave-in attack on next turn; expiry and failure paths; never grants perpetual Reflex or changes Acrobatics check math.
95. `ur-fixed-hazard-skill-uses`: Acid Treat Injury DC14 with kit; corrosive Knowledge (Physical Sciences) DC16; toxic Knowledge DC17; no automatic heal/neutralize from mere identification; correct knowledge specialty identities.
96. `ur-hazard-action-vs-recurrence`: check metadata and round/hour/day hazard recurrence stay separate; no scene/time advancement or repeated attack is initiated merely by completing a skill check.
97. `threats-computer-spike-independent-check`: spike activation swift, one independent Use Computer check with quality bonus (+2 for 1,500-credit version) and scope Improve Access; does not grant an actor equipment bonus to other Use Computer applications, and does not add actor half-level/Focus/training.
98. `threats-spike-exact-once-consumption`: one consumable quantity spent on committed activation/attempt; cancellation/aborted dialog follows an explicit approved resource policy; standard actor skill rolls never silently consume held spikes.
99. `threats-lectroticker-mechanics-device`: Illegal equipment; swift activation, independent Mechanics check for disabling electronic lock; deny Improve Access/global bonus; equipment itself is not consumed without explicit printed basis.
100. `threats-memstik-conditional-stealth`: conditional +10 equipment bonus only when Mem-Stik physically occupies standard pistol power-pack slot and the check concerns hiding that item; no universal Stealth bonus, no unrelated concealed gear bonus, no double stacking.
101. `threats-memstik-blaster-power-pack`: same occupied blaster cannot fire until power pack reinserted; transitions and item/weapon identity remain consistent through state changes; unrelated blasters unaffected.
102. `threats-slicer-gear-metadata-parity`: the three equipment records have the correct published cost, restricted availability, functions and source/page; descriptions no longer contradict printed device behavior.
103. `threats-equipment-pack-identity`: one canonical equipment identifier per slicer device, even when exposed via two compendia; no duplicate modifier, usage or resource transaction.

## Checkpoint 9 disposition and implementation boundary

- **Cumulative:** **136 findings** (`P0-001..P0-136`), **103 proposed tests** (`1..103`). These are cumulative counts, not implementation/test pass counts. All new findings above are source/pack/code verified, while actual Foundry runtime reachability remains OPEN where explicitly marked.
- **New coverage:** one missed *Rebellion Era* Mechanics application/hazard; GAW battlestation CL-derived skill DCs; UR scene hazards and temporary combat defense; *Threats of the Galaxy* device-generated skill checks, item occupation and consumption.
- **Canonical separation:** `actorSkillCheck`, `deviceSkillCheck`, `hazardCheck`, `scenarioTierDc`, `targetDefenseSubstitution`, `temporaryDefenseRider`, `itemStateConstraint`, `gmTimeMetadata` are **different mechanical contracts**, not alternate flags on one generic extra-skill button.
- **New sourcebook work remains:** finish the remaining military/environmental contextual applications and noncombat feat/talent/source crosswalks; full printed player-readable text for all 25 core skills; every application-level check; complete runtime call graph and tests. The published scenario/hazard examples should not be inflated into globally available core skills.
- **Source guardrails:** first printed PDF, then OCR/TXT only for search; sourcebook-specific and variant-specific rules must retain provenance. None of the raw licensed prose is being mass-copied into production descriptions in this audit.
- **USER DECISION-001** unchanged: GM has complete elapsed-time adjudication, while published action/duration rules remain required metadata.
- **No GitHub mutation, merge, migration, shim or implementation.** Hold the complete package locally for the eventual user-approved Claude V2 cutover.


# Checkpoint 10 - Core 25-skill source chapter and October 2008 errata reconciliation (2026-11-23)

**Evidence read in this checkpoint:** The locally supplied scanned *Star Wars Saga Edition* Core Rulebook **printed pp.59-77** was individually rendered (PDF page is printed page +1) and compared with the searchable Core TXT. The first-print Acrobatics, Deception, Endurance, Gather Information, Initiative, Jump, seven Knowledge disciplines, Mechanics, Perception, Persuasion, Pilot, Ride, Stealth, Survival, Swim, Treat Injury, Use Computer, and Use the Force paragraphs were visually cross-checked. An **October 2008 official-format errata document** (archival mirror at `https://terceiraterra.com/wp-content/uploads/2025/01/SW_errata_A4_Out2008.pdf`) was **visually inspected pp.1-2 and p.5** and its printed rules corrections reviewed; this errata takes precedence for changed Core rules. GitHub file reads remain pinned to `main@82c2b083c9a03273863c0a35a7acd59a29427740`; no runtime execution was performed. The rendered Core pages in the local working directory are review artifacts, not project production data.

## 0AG. Checkpoint 10 - October 2008 official errata authority (CRITICAL)

**Binding source precedence for this audit:** **Official published errata > uncorrected published sourcebook printing > accurate TXT transcription for search > existing repository docs/data > inferred behavior.** Errata changes are not house rules. Previously asserted printed-only class legality **must not become implementation instructions** merely because an older PDF appears to support them. If a future publication-specific errata is discovered, add it to the same authority layer rather than silently editing rules history.

| Correction | First-print text / earlier audit | Authoritative October 2008 errata | Repository consequence |
|---|---|---|---|
| Jedi class skill: Jump | Core pp.38,59,62 omit Jedi Jump; earlier audit recommended *removing* `packs/skills.db` Jedi Jump flag. | **Jedi Jump is a class skill.** Errata p.1 addresses pp.38,59,62. | `packs/skills.db` Jump `system.classes.Jedi:true` is **correct**. `packs/classes.db` Jedi list and `tools/lib/core-class-skills-authority.mjs` are **missing Jump**. Previous `1C` removal recommendation **SUPERSEDED**. |
| Jedi class skill: Mechanics | Core pp.38,59,62 omit Jedi Mechanics; earlier audit recommended *removing* `packs/skills.db` Jedi Mechanics flag. | **Jedi Mechanics is a class skill.** Errata p.1. | `packs/skills.db` Mechanics `system.classes.Jedi:true` is **correct**. The canonical class pack and build-time list are **missing Mechanics**. Previous exclusion **SUPERSEDED**. |
| Acrobatics defensively | Uncorrected Core p.63 says +2 dodge for Acrobatics training, conflicting with Combat p.152. | Replace Acrobatics Special with a **+5** defensive bonus (errata p.2). Combat p.152 makes +5 trained or +10 when forgoing attacks replace, rather than stack with, base +2/+5. | Prior `1F` +2 assertion **SUPERSEDED**. A trained-Acrobatics Fight Defensively action must confer the appropriate **single** bonus. |
| Acrobatics Balance after failed check | Core p.62 calls for a DC15 Reflex save to catch a narrow surface. | Use **DC15 Acrobatics**, not Reflex saving throw. | Correct application resolution; require a second skill check rather than inventing Reflex save API. |
| Acrobatics Escape Bonds | Core text refers to an `attack action` for escaping a grapple. | This is a **standard action**. | Resolve real SWSE action-economy category; the `Escape Bonds` pack's `standard (grapple)` is appropriate, provided application ownership is correct. |
| Jump Down | Core p.68 DC15 removes 3 m from effective falling distance. | **Each 10 points above DC15 removes another 3 m.** | `Jump Down` is currently absent from the pack; author success margin, fall distance, damage, landing semantics, and any specific training requirement before adding an action. |
| Mechanics Jury-Rig | Printed Core p.70 restores +2 condition steps but does not expressly restore hit points. | Errata p.2: the jury-rigged device/vehicle gains **+2 condition steps and 1d8 HP**. | Apply both state changes through existing canonical condition/repair authorities; do not treat as a cosmetic modifier. |
| Mechanics Aid Another | Core Mechanics header is `Trained Only`. | **Untrained characters may Aid Another on Mechanics checks** (errata p.2). | Special helper permission for an ordinary DC10 Aid Another; **not** permission for untrained actors to perform Mechanics applications as leaders. |
| Stealth Conceal Item draw | Printed Core p.73 has an inaccurate timing sentence. | Drawing a concealed item is a **standard action** (errata p.2). | Distinguish conceal action and draw-concealed-item action; do not silently substitute normal weapon draw. |
| Pilot Increase Vehicle Speed | Core p.72 describes trained swift-action DC20 check. | Errata p.5 allows **one free-action speed-increase attempt per round when using all-out movement**. | Default swift action remains for ordinary use; context-sensitive all-out movement exception is an action-economy rider, **not** zero elapsed-time. |
| Other directly linked errata | Core p.255 falling damage and pp.85,96,100,152,172 contain relevant related actions. | Corrected falling-distance/Jump interaction, Force Training suite amount, Force power response, Charge terrain/tumbling restriction and all-out speed. | Follow-up requires reconciling combat and Force application owners separately; do not amend unrelated feat/talent code in this read-only audit. |

**Specific existing regression test contradicts errata:** `tests/progression-data-jedi-class-skills.test.mjs:28-32` iterates `['Stealth','Climb','Jump','Mechanics','Persuasion','Swim']` and asserts **Jedi must not grant Jump/Mechanics**. This is an invalid test expectation; update to assert **Jump and Mechanics ARE listed** while keeping truly excluded skills excluded. The test also equality-checks the outdated build-time authority against pack lists, so it currently would reinforce incorrect data. Do not hide this by removing test assertions entirely. Retain the 2 + INT starting count; only eligibility changes.

**Additional source-authority impact:** Earlier `P0-021` and `1C` referred to class pack's lists as correct without qualification. They match the first printing, **not the corrected rules**. `1C` and `1A` have been amended in place; the original discovery and its later supersession are recorded here. This reopens Phase 0 class authority certification at higher priority than a cosmetic skill metadata change.

## 1V. Core skill chapter: 25 source-checked player-scope summaries

**Nature of this table:** Original, compact **player-facing summary drafts** grounded in the scanned Core pages, not verbatim published rules paragraphs and not a claim that full canonical text has been transcribed into item data. Exactly 25 selectable skill identities are shown. The generic `Knowledge` sourcebook category resolves to seven separate trained identities; its four existing generic extra-use records must be expanded/linked contextually, not copied as seven independent skills with a shared training state.

| Key | Printed page(s) | Original player-facing quick summary (draft, source-aligned) | Core application families and owner boundary |
|---|---|---|---|
| `acrobatics` | 62-63 | Balance on narrow surfaces, evade threats through controlled movement, escape restraints, and lessen falls. | Balance; Cross Difficult Terrain; Escape Bonds; Fall Prone; Reduce Falling Damage/Falling Object; Stand Up from Prone; Tumble; trained defensive combat benefit. |
| `climb` | 63-64 | Scale steep surfaces, maintain a grip under pressure, and catch a fall when handholds permit. | Climb Surface; Accelerated Climbing; Catch Yourself When Falling; create handholds/footholds; surface-condition modifiers. |
| `deception` | 64-66 | Conceal the truth with believable appearances or information, feint in combat, and distract observers to create an opening. | Deceptive Appearance vs Perception; Deceptive Information vs Will; Creating a Diversion to Hide; Feint vs Initiative. |
| `endurance` | 66 | Push through exertion, extended travel, hunger/thirst, breathing limits, and the penalties of sleeping in armor or swimming for hours. | Force March; Hold Breath; Ignore Hunger; Ignore Thirst; Run; Sleep in Armor; **hourly Swim/Tread Water fatigue** (Endurance). |
| `gatherInformation` | 67-68 | Collect public rumors, sensitive information, and leads on individuals through time spent investigating contacts. | Learn News and Rumors; Learn Secret Information; Locate Individual; each check takes 1d6 hours unless modified. |
| `initiative` | 68 | Determine when you act as combat begins and oppose an opponent's attempt to feint. | Start Battle and **Avoid Feint**; no arbitrary fixed DC10 initiative check. |
| `jump` | 68 | Clear horizontal or vertical obstacles and reduce injury from deliberate drops. | Long Jump (meters x3, double DC without 4-square start); High Jump (meters x12, running-start and pole modifiers); Jump Down (DC15 and extra 3m per +10 margin **per errata**). |
| `knowledgeBureaucracy` | 68 | Recall laws, institutional procedures, organizations, and commerce. | Common Knowledge DC10 untrained; Expert Knowledge trained-only swift DC15-25; field `bureaucracy`. |
| `knowledgeGalacticLore` | 68 | Recall galactic geography, history, notable worlds, and Force lore. | Common/Expert Knowledge; field `galacticLore`. |
| `knowledgeLifeSciences` | 68 | Recall life science, biology, archaeology, and forensic facts; does not itself administer medical treatment. | Common/Expert Knowledge; field `lifeSciences`; treatment requires Treat Injury. |
| `knowledgePhysicalSciences` | 68 | Recall astronomy, mathematics, chemistry, physics, and engineering principles. | Common/Expert Knowledge; field `physicalSciences`; not a replacement for Mechanics. |
| `knowledgeSocialSciences` | 68 | Recall psychology, social structures, culture, religion, and criminology. | Common/Expert Knowledge; field `socialSciences`. |
| `knowledgeTactics` | 68 | Recall military formations, strategy, and force deployment. | Common/Expert Knowledge; field `tactics`; Soldier's default Knowledge class skill. |
| `knowledgeTechnology` | 68 | Recall how devices operate and current technological developments; does not itself repair them. | Common/Expert Knowledge; field `technology`; physical repair remains Mechanics. |
| `mechanics` | 68-70 | Use technical training and appropriate tools to disable devices, set explosives, restore equipment, and modify droids. | **Skill-wide trained-only** (untrained Aid Another allowed by errata); Disable Device; Handle Explosives; Jury-Rig; Modify Droid; Recharge Shields; Regulate Power; Repair Droid/Object. |
| `perception` | 70-71 | Detect threats, search locations and individuals, notice deception, and recognize outside influence. | Avoid Surprise; Eavesdrop; Hear Distant/Ambient Noises; Notice Targets; Search; Sense Deception; Sense Influence; reaction/swift/full-round distinctions. |
| `persuasion` | 71 | Change attitudes, haggle, and persuade or intimidate others through social pressure. | Change Attitude; Haggle (including time reduction while gathering information); Intimidate; target and 24-hour retry limits. |
| `pilot` | 71-72 | Maneuver vehicles and avoid hazards, dogfight, ram targets, and push a vehicle beyond ordinary speed. | Avoid Collision; Dogfight; **Engage the Enemy (trained-only)**; **Increase Vehicle Speed (trained-only)**; Ram; size modifier and movement context. |
| `ride` | 72 | Direct a mount through hazards and combat, avoid falls, and use the mount for protection. | **Seven checked tasks** in Core riding DC table: Guide With Knees; Stay In Saddle; Use Mount As Cover; Soft Fall; Leap; Control Mount In Battle; Fast Mount/Dismount. Routine riding requires no check. |
| `stealth` | 72-73 | Move unnoticed, hide objects, pick pockets, and perform sleight-of-hand acts. | Sneak; Conceal Item; Pick Pocket; Sleight of Hand; Snipe; size/speed/cover penalties; draw-concealed-item standard action (errata). Creating Diversion to Hide uses **Deception**, not this skill. |
| `survival` | 73-74 | Find resources, withstand the wilderness, navigate, and track a quarry over changing ground. | Basic Survival; Endure Extreme Temperatures; Know Direction; Track; terrain/time/size/weather modifiers. Does not grant Acrobatics' Cross Difficult Terrain. |
| `swim` | 74 | Move through calm, rough, or stormy water and recover after a failed swimming attempt. | Swim movement DC10/15/20 by water state; Swim check and movement consequences. **Hourly endurance** is a separate Endurance check. |
| `treatInjury` | 74-75 | Apply first aid, care for the wounded, perform surgery, or treat poisoning, disease, and radiation. | First Aid; Long-Term Care; Perform Surgery/Heal Damage/Install Cybernetic Prosthesis; Revivify; Treat Disease; Treat Poison; Treat Radiation; trained-only/kit and timed boundaries. |
| `useComputer` | 75-76 | Search or change accessible computer information, issue commands, chart travel, and access or reprogram protected systems. | Access Information and computer attitudes; Astrogate; Disable/Erase Program; Improve Access; Issue Routine Command; Reprogram Droid; trained-only, tool and computer-attitude distinctions. |
| `useTheForce` | 77 | Sense the Force and its effects, establish limited telepathy, enter trances, and manipulate small objects within permitted Force rules. | Force Trance; Move Light Object; Search Feelings; Sense Force; Sense Surroundings; Telepathy; Activate Force Power; default Force Sensitivity, trained-use exceptions, and specific trait overrides. |

**Accuracy guard:** This table contains the complete **Core skill-family chapter review**, but is **not** a comprehensive source-by-source extra-use certification or a published full-text transcription. Supplement chapters (reviewed in Checkpoints 3-9) can modify, extend, override or make conditional any individual use. All detailed UI text still needs finalized source/page/errata revision and reproducible record-level checks.

## 1W. Core application/source-to-pack parity: verified gaps and conversions

**Repository count check:** `packs/extraskilluses.db` has 138 named entries. It contains **0** `ride` applications, **1** `jump` application, **1** `swim` application, **3** `pilot` applications, and **4** uses assigned to generic `knowledge`. The summary below compares these actual records with the rendered first-print chapter **as corrected by errata**. Existence of a general skill button is not equivalent to a complete use-specific contract.

| Skill / printed application | Published requirement or calculation | Packed record delta / intended V2 contract |
|---|---|---|
| **Ride / all seven checked applications** | All seven tasks have printed DCs (10, 15, 20) and varied action economy. Table printed p.72. | **0 Ride extra-use records**. Represent seven applications (possibly grouped in a UI surface) rather than assuming Ride cannot roll. Routine movement remains no-roll. |
| **Jump / Long Jump** | Distance cleared in **meters x 3** with a running start; **double DC** when running-start minimum not met. | `Jump long (DC formula)` stores `dc:3`; 3 is a **multiplier**, not a universal target DC. Require user/GM distance input and contextual start modifier. |
| **Jump / High Jump** | Meters x **12** with a running start; half DC if using a suitable pole; double DC absent running start. | **Not represented**. Inherit movement cost and fall consequences from Jump/terrain, not an invented fixed DC. |
| **Jump / Jump Down** | DC15 initial effective 3m fall reduction, **additional 3m per +10** above DC15 per 2008 errata. | **Not represented**. Add a source-cited use with margin-based result and falling-damage integration. |
| **Pilot / Engage the Enemy** | Trained-only substitution: **Pilot instead of Initiative** at combat start when piloting. | Current `Start battle while piloting (use Pilot for Initiative)` is attached to **`initiative`**, `trainedOnly:false`, with no Pilot action contract. The owner is Pilot and training is required, with actual Initiative ordering consuming the substitution. |
| **Pilot / Increase Vehicle Speed** | Trained-only; DC20, normally swift, no take10, condition-step failure; once per round may use **free-action** variant during all-out movement (errata p.5). | `Increase vehicle speed (trained, swift)` is `trainedOnly:false`, `actionType:'standard'`, raw `swift`. Needs contextual action and vehicle-state outcomes. |
| **Pilot / Ram** | Pilot check as part of a full-round intentional collision. | No dedicated packed Ram entry, though a vehicle combat subsystem may own the event. Requires vehicle integration, not duplicate damage math. |
| **Initiative / Avoid Feint** | Defensive **Initiative opposed by attacker Deception**. | `Avoid Feint` is assigned to **`deception`**. Re-home the defender check to Initiative; preserve attacker's separate Deception check. |
| **Initiative / Start Battle** | Initiative roll is an opposed/order-setting activity, not a fixed target DC. | `Start Battle` has `dc:10`. Treat as contested/sorting rule, not flat DC10. `Initiative (take 10 when appropriate)` is a *check option*, not a second skill application identity. |
| **Deception / Deceptive Information** | Against target **Will Defense** with published deception difficulty modifiers (+5/0/-5/-10/-20), not a fixed DC. | `Deceptive Information` stores `dc:5`; mistaken normalization of *Simple* deception's **+5 modifier** into the DC field. Application needs target defense, difficulty band, presentation timing and rush penalty. |
| **Deception / Creating a Diversion to Hide** | Deception action check that may permit a later Stealth hide check. | Packed `Create a diversion to hide (standard)` is assigned to **Stealth**. Use a composed Deception-then-Stealth workflow with conditional outcomes; avoid a duplicate roll triggered by pressing a Stealth button. |
| **Climb / Catch Yourself When Falling** | Wall's existing Climb DC **+20**; slope's DC **+10**. | `Catch self when falling` stores `dc:20` as though fixed. Require surface DC + adjustment. |
| **Climb / Accelerated Climbing** | Applies **-5 to the check** to climb at higher speed; it does not set a universal DC. | `Climb at full speed (accelerated)` stores `dc:5`. This is a penalty misclassified as fixed DC. |
| **Acrobatics / Escape Bonds** | Restraint-specific DCs: ropes opposed Dexterity+10, net DC15, binder cuffs DC25, grapple opposed; different actions by target. Errata: grapple escape is a **standard action**. | Packed `Escape Bonds` `dc:10` wrongly implies universal DC, despite a better textual action field. Resolve target-specific DC/defense and optional Escape Artist modifiers. |
| **Acrobatics / Balance narrow surface** | DC depends on width, plus conditions; trained Acrobatics avoids flat-footed while balancing; second skill check upon damage. | Packed `Balance` stores `dc:10` (only wide narrow surfaces), missing DC15/20, surface penalties, and source-errata replacement of Reflex save with Acrobatics after falling. |
| **Acrobatics / trained Fight Defensively** | Errata +5 defensive bonus (or +10 when forgoing attacks), **replaces**, not adds to, normal defense. | Packed `Fighting Defensively (Trained Only)` lives under `stealth`, describes +5, but is actually a combat action modified by Acrobatics training. Ownership must be Combat/Defenses. |
| **Endurance / Swim-Tread Water** | A character swimming for prolonged periods checks **Endurance DC15 per hour** to avoid fatigue/condition consequences, distinct from Swim movement. | `Swim/Tread Water` belongs to `swim` with DC15 as if this were the normal Swim movement DC. Split context; actual normal Swim DC10/15/20 by water type. |
| **Endurance / Sleep in Armor** | DC differs by armor: light 10, medium 15, heavy 20; failure has rest/condition consequences. | `Sleep in Armor` has `dc:10` with no structured armor tier. Requires context-dependent DC and armor access. |
| **Knowledge / Expert Knowledge** | **Trained-only** swift action, **DC15-25** at GM-assessed difficulty, separately per trained discipline. | Generic `Knowledge (expert/trained)` has `trainedOnly:false`, `actionType:'standard'`, `actionTypeRaw:'instant'`, and `skill:'knowledge'` instead of one of seven real skills. |
| **Mechanics / Jury-Rig** | Full-round DC25, optional tool-kit +5 equipment bonus; errata adds **+2 condition steps AND 1d8 HP**; temporary until scene/encounter ends. | `Jury-rig (trained, temporary repair)` has source-agnostic text; certify whether effect includes **both** consequences and correct temporary end state. Parent skill trained-only but untrained helper is legal. |
| **Mechanics / untrained helper** | Errata explicitly permits untrained Aid Another, despite parent Mechanics `Trained Only`. | Generic skill gating cannot prohibit this **helper** context; do not permit the same actor to initiate other Mechanics checks untrained. |
| **Stealth / Conceal Item then Draw Item** | Conceal as **standard action**; drawing a concealed item is also **standard** by errata; neither is a passive skill bonus. | Test item-specific concealment, opposed Perception and action cost when revealing/drawing without adding an invented quick-draw exception. |
| **Treat Injury / First Aid versus Surgery** | Distinct DCs, medical/surgery kits, first aid full-round, surgery 1 hour with severe failure effects and potential self-treatment penalties; disease/radiation 8 hours. | Do not reduce all to `standard`. `time` is source-backed display metadata under **DECISION-001**; condition/HP writes use existing medical authority and GM-controlled elapsed time. |

**Scope note:** An entry absent from `extraskilluses.db` may be represented in a different live combat/vehicle/medical module. Its classification is **pack missing**, not automatically **feature missing**. Likewise all dates/times remain GM-adjudicated even when action economy controls an in-turn option.

## 0AH. Checkpoint 10 numbered findings register (P0-137 through P0-158)

- **P0-137 [VERIFIED October 2008 errata; PRIOR FINDING SUPERSEDED]** Jedi **Jump and Mechanics are class skills**. The earlier P0 narrative calling their skill flags wrong was a **source-priority error**; `packs/skills.db` flags are correct on this point, while Jedi `packs/classes.db` and `tools/lib/core-class-skills-authority.mjs` omit both. Source: official errata p.1; code locations above.
- **P0-138 [VERIFIED code/test]** `tests/progression-data-jedi-class-skills.test.mjs:28-32` wrongly **forbids** Jedi Jump/Mechanics; rewrite with errata-verified positive membership and retain negative checks for genuinely non-Jedi skills. Upstream data and fixture must be corrected together.
- **P0-139 [VERIFIED primary + errata]** Core Acrobatics printed +2 defensively is replaced by official +5; Combat printed p.152 provides +5/+10 when trained as **replacements**, not additive bonuses. The Acrobatics/Stealth packed combat metadata is mis-owned.
- **P0-140 [VERIFIED errata]** Acrobatics narrow-surface catch check is Acrobatics DC15, not a Reflex save; Escape Bonds grapple escape is **standard** action, not the uncorrected `attack action` terminology.
- **P0-141 [VERIFIED errata + pack absence]** Jump Down is absent from extra-use pack, and published effective fall-distance reduction scales another **3m per +10 over DC15**. Record the corrected formula.
- **P0-142 [VERIFIED errata]** Mechanics Jury-Rig state transition must restore **+2 condition steps and 1d8 HP**, in addition to maintaining the printed temporary nature and DC/action/equipment constraints. Existing use record alone is not evidence of correct runtime writes.
- **P0-143 [VERIFIED errata]** Untrained Mechanics **Aid Another** is a narrow authorized exception to the skill-wide trained-only use restriction. Helper and leader eligibility are distinct.
- **P0-144 [VERIFIED errata]** Drawing a concealed item consumes a **standard action**, not the item's ordinary visible draw action; preserve published conceal/use distinctions.
- **P0-145 [VERIFIED errata]** Pilot Increase Vehicle Speed gets an **once-per-round free-action variant during all-out movement** without abolishing trained prerequisite or the normal swift action.
- **P0-146 [VERIFIED printed + pack]** All **seven** checked Ride application tasks have no corresponding `skill:'ride'` extra-use records (0 of 138), though the base Ride skill exists. Do not claim Ride is mechanically unusable without tracing other roll UI.
- **P0-147 [VERIFIED printed + pack]** Jump's sole extra-use is a long-jump **DC multiplier stored as fixed `dc:3`**; High Jump and Jump Down are absent. Full correct formula requires distance, running start, optional pole and fall state.
- **P0-148 [VERIFIED printed + pack]** Deceptive Information erroneously stores difficulty **modifier +5** as `dc:5`; Deception check is compared with target Will Defense using situation bands and timings, not universal DC5.
- **P0-149 [VERIFIED printed + pack]** Avoid Feint is packed under Deception but uses **defender Initiative** opposed against attacker Deception; Creating Diversion to Hide is packed under Stealth but initiated through **Deception**. Requires two different check-ownership corrections.
- **P0-150 [VERIFIED printed + pack]** Long-term water exhaustion uses hourly **Endurance DC15**; normal water movement uses **Swim DC10/15/20**. The packed `Swim/Tread Water` conflates two skill/event types.
- **P0-151 [VERIFIED printed + pack]** Initiative start-of-battle has **no fixed DC10**; pack `Start Battle.dc:10` incorrectly transforms an order-setting roll into a difficulty check.
- **P0-152 [VERIFIED printed + pack]** Generic Knowledge Expert application is incorrectly untrained (`trainedOnly:false`), `standard`, and generic `skill:'knowledge'` rather than **seven individually trained** disciplines with swift action.
- **P0-153 [VERIFIED printed + pack]** Climb catching a fall is **surface DC +10 or +20**, and accelerated climb is a **-5 roll penalty**, neither a fixed DC as currently packed. Contextual DC transformation is a required schema primitive.
- **P0-154 [VERIFIED printed + pack]** Pilot Engage Enemy is a trained-only Pilot-to-Initiative **substitution**; its current stand-in lives under Initiative and is untrained-allowed. Speed increase is also untrained-allowed in the pack despite published trained-only.
- **P0-155 [VERIFIED printed + pack]** Endurance Sleep in Armor stores fixed DC10 without differentiating light/medium/heavy DC10/15/20 and their resting consequences. This is a source-specific DC tier, not a universal skill check.
- **P0-156 [VERIFIED printed + pack]** Acrobatics Escape Bonds and Balance records encode one threshold as a fixed global DC, omitting restraint/surface-specific DCs and opposed-check cases; a generic static DC cannot represent the printed application.
- **P0-157 [VERIFIED core content + data/skills.json]** Existing 25 `data/skills.json` descriptions are **brief derived summaries**, not the published Core full descriptions. Several summaries blur skill ownership (e.g., `knowledgeLifeSciences` mentions treating illness, `knowledgeTechnology` mentions repairing systems, `swim` mentions holding breath). Full canonical rules text and a **correct original short summary** remain two separate deliverables.
- **P0-158 [VERIFIED printed + skill-use pack]** The Extra Skill Use pack is neither a full Core application census nor a dependable action/DC authority: counts `ride:0`, `jump:1`, `swim:1`, `pilot:3`, generic `knowledge:4`; many published source concepts appear only elsewhere or are represented in the wrong parent. Require full per-skill parity and code callpath tests before treating any schema transformation as safe.

## 1X. Checkpoint 10 additional regression specifications - 23 NEW (not executed)

104. `errata-jedi-class-skill-availability`: Jedi class pack and build-time canonical list include **both Jump and Mechanics**, plus original legal skills; do not include Stealth/Climb/Swim/Persuasion absent a grant; trained starting count stays 2+INT.
105. `errata-jedi-original-flag-preservation`: `packs/skills.db` Jedi Jump and Mechanics true; class grants consume class pack authority, not stale duplicate flags; former test exclusion removed.
106. `errata-corrected-jedi-progression`: Level1, multiclass, and Skill Training accept trained Jedi Jump/Mechanics; rejected nonclass choices still reject; skill Focus does not double-train.
107. `errata-acrobatics-defense-not-stacked`: trained Acrobatics Fight Defensively yields +5 OR +10 if making no attacks, not +2+5, +5+10 or Stealth-derived passive bonus.
108. `errata-balance-ledge`: Acrobatics DC15 replaces Reflex save; check is selected only for the printed narrow-fall consequence and uses appropriate source.
109. `errata-escape-grapple-action`: grapple escape through Acrobatics costs one standard action and compares to actual grapple result, not fixed DC10.
110. `errata-jump-down-margin`: DC15 reduces 3m; DC25 reduces 6m; DC35 reduces 9m; extra fall-distance and no-damage landing use canonical fall rules.
111. `errata-jury-rig-state`: DC25 successful Jury-Rig grants +2 condition steps and **1d8 HP**, obeys tool-kit +5 and temporary expiration; no double-repair with regular Repair.
112. `errata-mechanics-untrained-assist`: untrained helper succeeds or fails DC10 Aid Another, can grant +2 where meaningful; untrained leader cannot perform trained-only Mechanics operation.
113. `errata-stealth-concealed-item-draw`: standard action to draw concealed item, separate from concealing check and ordinary weapon draw permissions.
114. `errata-pilot-allout-speed`: trained Pilot speed increase normally swift, but once/round during all-out movement free; failure still applies -1 vehicle condition step, cannot take10.
115. `core-ride-seven-uses`: all seven printed Ride tasks are discoverable under Ride with proper 10/15/20 DC and action; ordinary mounting/riding does not demand a roll.
116. `core-ride-mount-combat`: battle-trained mount bypasses control check; untrained mount uses move-action DC20 and failure suppresses remaining actions.
117. `core-jump-formulas`: 3m long jump DC9, 1.5m high jump DC18, running-start penalties and suitable pole scaling; never use `dc:3` or `dc:12` directly as a fixed threshold.
118. `core-deception-will-vs-modifier`: Simple Deceptive Information applies +5 circumstance modifier to check, compares to target Will; difficult uses -5; rush modifies check -10; no fixed `DC 5`.
119. `core-initiative-opposed-feint`: defender Initiative vs attacker Deception; neither defender nor attacker treats the opposed roll as arbitrary target DC10.
120. `core-deception-diversion`: first roll Deception to create opening then conditionally Stealth, not free or automatic hiding.
121. `core-swim-endurance-separation`: 1-hour swimming fatigue check is Endurance DC15; ordinary Swim uses water DC10/15/20 and one-round movement.
122. `core-knowledge-seven-discipline-training`: untrained Common Knowledge DC10 in each field, trained Expert Knowledge swift DC15-25; training in one field does not unlock Expert in others.
123. `core-climb-dc-transform`: slope or wall base DC +10/+20 to catch self; accelerated climb applies -5 roll penalty with appropriate faster movement; no universal DC20/5.
124. `core-pilot-engage-trained`: trained Pilot may substitute Pilot for Initiative while piloting; untrained pilot cannot claim substitution solely through pack's Initiative record.
125. `core-endurance-armor-tiers`: DC10/15/20 for sleep in light/medium/heavy armor with correct condition/rest and armor source state.
126. `core-skill-description-boundaries`: 25 original quick summaries do not grant any medical, repair, piloting or Force use not authorized in their own published rule/permission gates; canonical full text and summaries have distinct fields.

## Checkpoint 10 conclusions and next work

- **High-priority surprise:** The official **October 2008 errata** is essential for mechanically legal skills. The prior printed-only Jedi class conclusion was wrong and has been explicitly corrected in the earlier table and recommendations. Audit all other published skill/class fixes against this errata before any code pass.
- The core chapter **25-skill family matrix and original quick-summary drafts** are now available. **Exact published description transcription and paragraph-by-paragraph source certification are still OPEN**. That distinction is deliberate and prevents Claude from treating our paraphrases as copyrighted published verbatim text.
- The 138 packed applications have several provable Core gaps and schema confusions (fixed vs derived DC, roll penalty vs threshold, action economy vs elapsed time, one skill vs skill cooperation). No sourcebook excerpt automatically proves Foundry runtime breakage.
- Phase 0 and 1 remain IN PROGRESS, Phase 2 sourcebook census partly advanced, Phases 3-7 NOT STARTED. No code edits, migrations, pushes, or tests executed. **DECISION-001** GM-controlled elapsed-time metadata remains in force.
- Next work should (1) audit the rest of the official errata for skill-adjacent Force/vehicle/falling rules; (2) finish exact per-application Core contracts for Perception, Persuasion, Survival, Treat Injury, Use Computer, Use the Force; (3) use sourcebook provenance to cleanly classify 138 pack rows as CORE/CANONICAL SUPPLEMENT/UNCERTAIN/MISOWNED/GM-ONLY and then verify runtime consumers; (4) stage an unapproved single-batch V2 implementation plan for user review.

---

# Checkpoint 11 - Canonical V2 Skill Ecosystem Schema Design (2026-11-23)

**State: PROPOSED / DESIGN ONLY.** This checkpoint does **not** add new P0 defect findings, change the 158-finding inventory, close Phases 0–2, certify canonical full rules text, implement any source changes, or authorize a GitHub commit/push. This section records the first machine-readable **V2 schema architecture draft v0.1.0** and its tests.

**Companion local artifact:** `SWSE_Skill_V2_Schema_Design_v0_1/SCHEMA_DESIGN_SPEC_v0_1.md`, with `schemas/`, `examples/`, `tests/` and an archive for transfer. Repository evidence remains read-only `docflowGM/foundryvtt-swse` `main` @ `82c2b083c9a03273863c0a35a7acd59a29427740`.

## Proposed design contracts (SCHEMA-D001 through D009; NOT APPROVED)

| Contract | Source owner / role |
|---|---|
| `common.schema.json` | Shared typed source, description, DC, check, action, elapsed time, condition, grant and effect-ref vocabulary |
| `skill-definition.schema.json` | 25 canonical independent skill definitions and application references; **no mirrored class eligibility** |
| `skill-application.schema.json` | One stable ID per skill use; discriminated independent check, opposed check, modifier-only, permission, procedure, device check, substitution, challenge interaction, GM review or passive effect |
| `skill-rule-grant.schema.json` | Scoped permission and modification from original owning feat, talent, species, background, equipment, class or feature |
| `actor-skill-state.schema.json` | Persistent actor training/focus choices and override inputs, **not derived skill totals** |
| `skill-challenge-template.schema.json` | Immutable reusable challenge configuration; standard complexity 1/2/3 implies 5/8/11 successes and 3 failure threshold; deliberate GM-custom override is explicit |
| `skill-challenge-instance.schema.json` | Mutable GM-confirmed successes/failures, participants, notes, time and event trail |
| `skill-effect-catalog.schema.json` | Allowlisted typed effect IDs and domain owners; provisional 16 published GoI challenge effects plus example vehicle owners |

**Required invariants:** official errata overrides contradictory first printing; one canonical key per identity; seven individual Knowledge skills; trainability and class eligibility separate; no generic Knowledge as independently trained option; exact source printed page and certification status; published full rule text cannot be falsely marked source-certified; check modifiers must never be reinterpreted as fixed DCs; unknown DC cannot silently become zero; typed result effects route to existing V2 authorities rather than introducing duplicate actor/combat/vehicle/droid/equipment calculations. Rulebook wording remains distinct from original player-facing quick summary.

**User-approved policy retained (`DECISION-001`):** `action` is action economy; `publishedElapsedTime`, `effectDuration`, and usage frequency are separate rule metadata. The GM adjudicates passage of time and challenge countdowns. JSON Schema requires `gmAdjudicated:true`; no implied automated timer, world-time advance, resource tick or time-triggered result mutation.

**Proof of local design validation (NOT Foundry certification):** 8 Draft 2020-12 schema documents passed meta-schema validation; 9 example JSON records validated; 11 deliberate negative-schema cases correctly failed; four sample referential checks passed. These are local design tests and do **not** count as executed SWSE/Foundry regression tests. No production repo files were changed.

## Before implementation is authorized

1. Approve or amend `SCHEMA-D001` through `SCHEMA-D009` in the companion spec.
2. Decide final actor training/override storage, feat/talent source grant shape, skill app ID convention and effect-parameter registry.
3. Complete Core + supplement application census and apply the draft contracts to source-certified records; mark all unverified fields pending rather than fabricate data.
4. Write **v0.2** strict effect/formula/table parameter contracts and owner acceptance/rollback/idempotency rules; JSON schema shape alone cannot enforce these runtime invariants.
5. Perform implementation-boundary/reachability audit for sheet registry, feat-use registry, roll path, progression, equipment hooks and Skill Challenge GM state. No runtime crosswalks/migrations/shims in final clean cutover.
6. Obtain user approval of finished schema and Claude implementation plan **before** edits, commits, pushes or Foundry runtime tests against modified code.

## Evidence status

- **VERIFIED:** existing repository schema/data/consumer shapes inspected read-only, the 158 numbered prior audit findings remain the source evidence, and all local draft-schema validation checks passed.
- **PROPOSED:** naming, fields, discriminated application kinds, grant/event records, schemas, sample examples and future owner boundaries.
- **OPEN:** final field authority decisions, every published application description and table, full runtime call graph, effect-parameter schemas, and all V2 gameplay acceptance testing.

---


<!-- SWSE_SCHEMA_CHECKPOINT_12_V02_BEGIN -->
# Checkpoint 12 — Embedded V2 Skill Schema Design v0.2.0 (2026-11-23)

**STATUS: PROPOSED / DESIGN ONLY / NOT APPROVED / NO IMPLEMENTATION.** This checkpoint extends Checkpoint 11. It does not add a P0 defect finding, change the pre-existing 158-finding inventory, execute Foundry tests or alter GitHub. The earlier v0.1 schema draft is **superseded for design review by this embedded v0.2.0 source**. This section contains the complete machine-readable files rather than relying on separately attached companion files.

### Schema v0.2 checkpoint facts

- **14 JSON Schema Draft 2020-12 files**, including updated core record schemas and six newly defined document families.
- **16 positive design examples** and an included local schema/semantic validator.
- **19 typed effect references**, including all **16 published Galaxy of Intrigue Skill Challenge effect names**, two vehicle examples, and one equipment-consumption effect.
- **12 challenge effects remain strict GM-review-only** in this draft pending their per-source parameter certification. Describing them in a catalog does **not** implement them.
- **Validation:** 14/14 meta-schemas, 16/16 positive example checks, 36/36 negative cases rejected, 50/50 semantic assertions. These are local design checks, **not Foundry tests**.
- **Approved policy DECISION-001 retained:** published time and action data shown in metadata; only the GM decides in-world elapsed time and countdown movement.
- **Repository snapshot:** `docflowGM/foundryvtt-swse`, `main` at `82c2b083c9a03273863c0a35a7acd59a29427740` (read-only), as in prior checkpoints.
- **Open:** final effect source adjudication, formula/table source entries, owner API certification, all 25 rules-text transcripts and full supplemental-use conversion, V2 runtime regression tests, and release approval.

### Proposed schema decisions SCHEMA-D010 through SCHEMA-D016

| ID | Proposed contract |
|---|---|
| SCHEMA-D010 | Use one strict parameter contract for each registered effect ID; uncertified effects remain manual, not executable. |
| SCHEMA-D011 | Use explicitly registered condition facts and fail closed when context is unknown. |
| SCHEMA-D012 | Use data-only formula/table catalogs; no expression evaluation or unapproved rules. |
| SCHEMA-D013 | Separate effect proposal, GM/certified owner authorization, and domain-owner receipt; no direct actor/vehicle/item mutation in source records. |
| SCHEMA-D014 | Every applied result needs an idempotency key, owner transaction/revision and authorization proof; cross-owner rollback remains an implementation gate. |
| SCHEMA-D015 | Device-generated skill checks and inventory consumption are their own typed owner workflows, not actor skill bonuses. |
| SCHEMA-D016 | Keep all current schema JSON, design rationale, fixtures and validator inline inside this master Markdown so Claude can read one self-contained file. |

**Source of truth within this checkpoint:** The complete JSON blocks below are exact copies of the v0.2 design files in this project turn. Hashes in the embedded manifest permit byte-identical reconstruction. These blocks are proposed designs, not production JSON packs. Inline spec and fixtures must not be confused with publisher-verbatim canonical rules text.

## Checkpoint 12A — Full proposed V2 design specification

# SWSE Foundry VTT v13 — Skill Ecosystem V2 Schema Design

**Version:** `0.2.0` — **PROPOSED / DESIGN ONLY / NOT APPROVED FOR IMPLEMENTATION**  
**Date:** 2026-11-23  
**Implementation evidence:** read-only `docflowGM/foundryvtt-swse`, `main` at `82c2b083c9a03273863c0a35a7acd59a29427740`  
**Parent audit:** `SWSE_Skill_Ecosystem_Canonical_Audit_Master.md`, Findings P0-001–P0-158  
**Source rule:** official errata takes precedence over conflicting printed rules; rule metadata is retained from published sourcebook and errata.  
**Standing user decision DECISION-001:** Store published time, duration and action metadata; the GM adjudicates passage of time and challenge countdowns. No automated world-time advancement.

## 1. Scope, status and change from v0.1

This is a **schema-design and validation checkpoint**. No code, pack, compendium, world state or GitHub branch was edited. Validation is local JSON Schema / semantic-link validation; **Foundry runtime tests have not been executed**.

The original eight v0.1 schemas remain represented with v0.2 identifiers and changes. Six new document families make the design stricter: typed effect parameters, condition fact catalog, difficulty lookup catalog, effect intent, GM decision, and owner receipt. There are now **14 Draft 2020-12 schemas**. Version `0.2.0` is a candidate design document version, not a migration or a claim that production items already implement it.

### Four substantive advances

1. **Effect parameters are discriminated by canonical `effectId`.** A declared effect cannot carry the wrong owner's fields, invented extra fields or an arbitrary executable expression. The catalog contains 19 design entries: the 16 named *Galaxy of Intrigue* challenge effects, two vehicle examples and one equipment consumption example.
2. **Uncertified effects remain manual.** Twelve challenge effects currently use a deliberately restrictive parameter contract: `reviewInstruction`, `automation: "prohibited"`, `sourceCertification: "pending-parameter-certification"`. This is a *placeholder for GM review*, not canonical mechanical certification. The other four challenge effects have *provisional typed parameter shapes* grounded in the inspected repository code or published rules, not runtime certification. The distinction is kept visible in the effect catalog.
3. **Commands and results are separate.** A skill check can produce an *effect intent*. A GM decision (or, eventually, a separately certified owner authorization) authorizes it; the owning domain returns an idempotent *receipt*. Client-side content does not write an actor or vehicle document and cannot mark its own proposal as applied.
4. **Known condition facts and formula/table shapes are enumerated.** Conditions cannot refer to arbitrary paths into actor documents. Formula/table records are data-only and require registered inputs. Unknown facts fail closed to GM review / no effect as configured, never to an assumed favorable fact.

## 2. The 14 schema files

| Contract | Canonical responsibility |
|---|---|
| `common.schema.json` | Shared skill IDs, provenance, source-text certification, predicates, permissions, check/DC, action/time, frequency and typed effect reference |
| `skill-definition.schema.json` | One skill identity with governing ability, basic use permissions, player summary, verified full text status and application references |
| `skill-application.schema.json` | One canonical use: check, opposed check, modifier, permission, procedure, device check, substitution, challenge interaction, passive or GM-only; adds owner-routed `onActivation` |
| `skill-rule-grant.schema.json` | Application-scoped feat, talent, species, class, background, gear and optional house-rule permission/modifier/reroll |
| `actor-skill-state.schema.json` | Persisted trained/focused selections, granted references and explicit user inputs only; not derived totals |
| `skill-challenge-template.schema.json` | Immutable challenge rules, complexity/CL, skill/DC definitions, approved effect configuration and GM time policy |
| `skill-challenge-instance.schema.json` | Mutable GM tracker counters, participants, authoritative history and GM-controlled timed state |
| `skill-effect-catalog.schema.json` | Every allowed `effectId`, owner, status and parameter-schema URI; no executable method names |
| `skill-effect-parameters.schema.json` | Exactly typed per-effect parameters, 19 effect variants and 16 challenge-template configuration variants |
| `skill-condition-fact-catalog.schema.json` | Allowlisted predicate fact IDs, type, owner, legal comparisons and unknown-value policy |
| `skill-difficulty-catalog.schema.json` | Data-only, named linear-ceiling and banded-table lookups, not JavaScript source or automatic rule certification |
| `skill-effect-intent.schema.json` | Immutable candidate effect with target/actor, idempotency key and rolled context; `proposalState` must be `proposed` |
| `skill-effect-decision.schema.json` | Explicit GM authorization, rejection or request for revision, with provenance |
| `skill-effect-receipt.schema.json` | Domain-owner result, deduplication key, and authorization/owner-transaction proof before `applied` |

**Do not create separate schemas per individual skill.** All 25 skill identities must be validated by the common skill definition contract. Every registered application, including supplemental applications, uses the one application contract. The seven Knowledge specializations retain distinct canonical IDs. Generic Knowledge must not become an eighth trainable discipline.

## 3. Content vs state vs execution

The boundaries are intentional:

- **Canonical content**: `skill-definition`, `skill-application`, `skill-rule-grant`, challenge templates, owner/parameter/fact/lookup catalogs. Immutable after approved data release except through versioned source corrections.
- **Actor selection state**: chosen training/Focus and explicit overrides, with references to authoritative feat, talent, species, class and background sources. Derived modifiers and totals stay with existing V2 calculations.
- **Skill Challenge instance**: GM-owned status, successes, failures, participants, history, time. A skill roll *suggestion* never commits challenge progress without the existing GM acceptance path.
- **Effect intent and receipt**: domain effects proposed after a skill check; authorized separately; applied only by the existing owner. A grant/skill definition must not call a second private math engine or update an item directly.
- **Presentation**: the sheet, chat cards and Mentor UI may display rule summaries, context, requirements and source; none is an authority for permission or mutable state.

The current repository still has *two differently situated ExtraSkillUseRegistry implementations*: `scripts/utils/extra-skill-use-registry.js` (sheet-facing packed content) and `scripts/engine/skills/extra-skill-use-registry.js` (limited feat eligibility). V2 must converge their semantic IDs without creating a parallel roll calculator or a permanent runtime alias crosswalk.

## 4. Owner routing and execution proposal

**Owner and authority mapping — target design, not a claim that matching stable APIs exist today:**

| Owner | Effect scope | Existing code evidence / required validation |
|---|---|---|
| `skill` | Canonical skill roll context and check legality | `scripts/rolls/skills.js`, `scripts/engine/skills/skill-enforcement-engine.js`, `scripts/actors/derived/derived-calculator.js`; no competing total calculator |
| `actor` | Actor-owned state and selected training | ActorEngine/derived state paths; exact public API to certify |
| `equipment` | Item availability, equipment hook, exactly-once consumption | `scripts/engine/equipment/equipment-skill-hook-resolver.js` and its `consumeEquipmentForSkillUse` method; current regular roller intentionally excludes consumption |
| `vehicle` | Speed, condition track, vehicle defense | V2 vehicle domain and vehicle actor authority; exact transaction and rollback method still needs certification |
| `droid` | Droid repair, reactivation, components | V2 droid domain; training/procedure rules from *Scavenger's Guide to Droids* require source-scoped integration |
| `medical` | Healing, surgery and medical inventory | Existing Treat Injury/combat healing authority; no direct actor HP edits from application JSON |
| `combat` | Attacks, conditions and damage packets | Existing canonical combat/damage packet paths; not general skill maths |
| `hazard` | Exposure, trigger, temporary hazard defenses | GM and hazard-owning consumer; no accidental permanent defenses or automatic recurrence |
| `skill-challenge` | Challenge tracker events and effect adjustments | `SkillChallengeState`, `SkillChallengeRules`, `SkillChallengeEngine`, `SkillChallengeRollAdapter`, GM surface/store |
| `gm` | Narrative review and explicit overrides | GM review surface, no silent success or failure from unknown state |

**Intended lifecycle:**

1. Resolve *skill definition* and exact *application ID*, including official errata and a source/GM override if applicable.
2. Evaluate training, class/legal grants, application-specific Force Sensitivity exceptions, equipment requirements, action constraints and facts. Return a reasoned block or explicit GM review for unresolved facts.
3. Ask the existing derived/roll authority for a skill or device check. For device checks, do not inherit actor training, level, Skill Focus, feat or species skill modifiers unless the published rule expressly grants them.
4. Return a suggested result and an immutable **effect intent**. The intent includes `requestId`, `idempotencyKey`, `applicationId`, typed effect parameters, actor/target and roll context. A proposed intent has **no write privileges**.
5. Where needed, obtain an explicit **GM decision**; otherwise a separately certified owner policy may authorize a narrow non-GM mutation. **GM-controlled time is never an owner-policy auto-tick.**
6. Verify the originating roll/user, owner, target, declared effect, parameter contract, grant requirements, action/consumption legality and current version **at the owning service**, not just in UI input.
7. Apply the effect through **one existing domain authority**, idempotently, once. Produce a receipt containing its authorization basis and owner transaction/revision. Duplicate requests return a duplicate receipt and **do not repeat consumption, condition loss or progress changes**.
8. If the owner rejects or fails, preserve the attempted request with failure reason; do not claim application succeeded. Multi-owner procedures are **not inherently atomic**: define ordered steps, compensating actions or GM repair before any production batch.
9. Chat displays a proposed/pending/applied/rejected state based on the actual owner receipt, not an optimistic client claim.

The schemas cannot themselves authorize users, commit updates, roll dice, advance time or guarantee transactional integrity. Implementation must supply these checks and tests. Version `0.2.0` intentionally has **no scripting or generic document-path update syntax**.

## 5. Typed parameter contract and remaining manual effects

The `skill-effect-parameters.schema.json` discriminates on both `effectId` and `owner`. Its first design pass includes:

| Effect family | Parameter contract | Automation posture |
|---|---|---|
| Catastrophic Failure | Threshold and additional failure count | Typed proposal; GM-confirmed |
| Recovery | Failure removal count and mandatory GM approval | Typed proposal; GM-confirmed |
| Restricted Skills | Listed-only mode and GM-review policy for unlisted skills | Typed proposal; GM-confirmed |
| Timed Challenge | Limit, unit, `autoAdvance:false`, zero behavior | Typed **metadata**; time always GM-controlled |
| Twelve remaining challenge effects | Mandatory written `reviewInstruction`, `automation:"prohibited"`, `sourceCertification:"pending-parameter-certification"` | **Review-only** until exact source mechanics are certified |
| Vehicle Increase Speed | Owner-reviewed speed increase parameterization | Provisional; vehicle authority must be validated |
| Vehicle Condition Step Loss | Positive step count, owner review | Provisional; vehicle authority must be validated |
| Equipment Consume Item | Positive quantity, activation moment, exactly-once intent | Provisional; equipment authority must be validated |

**Caution:** These parameter shapes are **proposals**, not an assertion that the published book uses these exact metadata fields or that an owner API already accepts them. Before implementation, each effect must move through: source semantics certification → parameters approved → owner interface inspected → runtime test pass → release. Parameter shape correctness alone is insufficient.

### Semantic identity and registry rules

- One stable namespaced ID per application; printed names are display labels. Item pack UUIDs are storage identities only.
- Every referenced `skillKey`, application, grant, `effectId`, `formulaId`, `tableId`, condition fact and owner must resolve in the approved registries.
- The same `effectId` must not appear twice in the effect catalog, and the same application ID must not denote two mechanically different uses.
- Condition names are **approved fact keys**, not traversable paths in actor JSON. Predicates must use an operator consistent with the fact type. Unresolved facts never default to favorable conditions.
- Fixed DCs may be explicitly zero if the GM intentionally sets zero; **absent DC is not DC zero**. `gm-set` is a separate typed difficulty with a stated reason.
- Formula/table catalog entries contain restricted data-only shapes; no eval, JavaScript expression, template interpolation or arbitrary code execution. The example formulas are **test fixtures, not published SWSE claims**.
- Published time, effect duration and frequency each have independent fields and a GM time policy; action economy remains a distinct requirement.
- Draft descriptions can be verified paraphrases. `source-certified` full rules text cannot be asserted without actually providing and checking the text and its printed-page/errata provenance.

## 6. High-value application examples

### Computer Spike — owner is the *device*, not the actor's skill total

`examples/application-device-computer-spike.draft.json` demonstrates the *Threats of the Galaxy* device rule examined under P0-132/133: the equipment makes its own Use Computer check for Improve Access. The `deviceCheck` contract requires `rollOwner:"device"`, `checkSkill:"useComputer"`, `usesActorSkillModifiers:false` and `modifierAuthority:"device-quality"`. Its `onActivation` sends a typed, exactly-once equipment consumption **proposal**. This does *not* imply current Foundry supports it, and an operator cannot receive the printed device check as an unconditional equipment bonus.

### Environmental Adaptation — procedure, not a generic bonus

`examples/application-procedure-environmental-adaptation.draft.json` demonstrates Rebellion Era p.28, P0-122/123. The action and published object/vehicle preparation durations are recorded; an associated Mechanics check is tied to the target's Fortitude. The final hazard/vehicle substitution is **not automatically executed**, because owner routing and conditional duration remain uncertified. The procedure is displayed for GM review.

### Empath — two narrow permissions, not one blanket Force grant

Two grant records authorize untrained **Telepathy only** and bypass Force Sensitivity **for Telepathy only**. The ordinary Force gates must continue to apply to unrelated Use the Force applications.

### Skill Challenge — reusable source rules distinct from live scene

The template enforces standard complexities `1→5`, `2→8`, `3→11` successes, three failures, trained Aid Another and cumulative +10 cap; a GM custom target needs a stated reason. The instance stores actual progress and time, not a second source rules copy. Unlisted/noncontributing checks are GM-reviewed rather than automatically counted. `gmTimeState` must be changed by GM action, not by a skill roll.

## 7. Schema tests and acceptance gates

Local `tests/validate_v02.py` performs **Draft 2020-12 meta-schema checks**, validates example records against local `$ref` links, checks deliberate invalid cases, and runs cross-record semantic assertions. This proves the *draft shape*, not gameplay.

Required implementation-phase regression groups (not yet executed):

1. **Identity and provenance:** every one of 25 skill IDs; every certified application and grant; no generic Knowledge training; official errata supersedes outdated Jedi class test; correct publisher source pages.
2. **Permissions:** trained-only, source-scoped untrained exceptions, Force Sensitivity exceptions, class-skill grants vs actual training, prerequisites and negative permission cases.
3. **Check semantics:** fixed, formula, table, opposed, target defense, modifier-only, device-generated vs operator roll, take10/20, action economy, GM-set DC distinct from DC zero.
4. **Modifier legality:** typed stacking, item context, species/background conditional bonuses, same-scoped rerolls and independent grants; no duplicate feat effects.
5. **Owner execution:** immutable proposed intents; approval and ownership; stale-target rejection; independent device check; exactly-once consumption; duplicate chat button handling; owner transaction receipts; failure and rollback behavior.
6. **GM time:** all published durations visible; time never automatically advances or completes effects; timed Skill Challenge state remains GM-controlled.
7. **Skill Challenges:** all 16 published effect names in catalog; explicit GM-only config for uncertified ones; 5/8/11 complexity; no missing DC becomes zero; no unlisted roll auto-count; GM acceptance and history persists after reload.
8. **UI and lifecycle:** direct sheet and feat registry use same semantic IDs; Foundry v13 save/reload; character creation/level-up/prestige/NPC/droid/vehicle integration; no perpetual legacy mappings.

**Production release gate:** all desired published records source/errata certified; every effect parameter and owner API approved; semantic integrity complete; regression tests run against a real V2 Foundry test harness; user approves the cutover plan. Neither this design nor local tests authorize implementation.

## 8. Open decisions (all remain PROPOSED except DECISION-001)

| ID | Recommendation / unresolved approval |
|---|---|
| SCHEMA-D001–D009 | Preserve v0.1's identity, separate data/state, source hierarchy, typed applications, no duplicate calculators, GM-time decision, no migration/shims, and registered owner-routing requirements. |
| **SCHEMA-D010** | Adopt one strict effect-parameter branch per `effectId`; uncertified effects use mandatory review-only contracts and cannot declare executable automation. |
| **SCHEMA-D011** | Adopt the typed allowlist of condition facts; unknown facts cannot evaluate to TRUE by default. Before production, certify fact providers and values. |
| **SCHEMA-D012** | Adopt formula/table *data-only catalogs*, with source provenance and formula-owner tests required before making any specific formula executable. |
| **SCHEMA-D013** | Adopt effect intent → GM decision/certified owner authorization → owner receipt lifecycle. No direct document updates from skill JSON. |
| **SCHEMA-D014** | Require a deduplication key, owner commit evidence, and authorization reference for every `applied` receipt. Multi-owner rollback semantics remain open. |
| **SCHEMA-D015** | Treat Computer Spike and similar one-shot gear as device-owned checks and separately authorized consumption, not bonuses to an operator's roll. |
| **SCHEMA-D016** | Incorporate **all full JSON schema contents and design specification** into the rolling master audit to make future Claude handoffs self-contained. |

The v0.2 implementation contract is a **design proposal** until reviewed. All registry and parameter names are local design IDs; `https://schemas.swse.local/...` is a **logical schema identifier used by the local test resolver**, not a claim of a publicly hosted server.

## Checkpoint 12B — Complete machine-readable JSON Schemas (14 files)

Every schema is included **in full**. The logical `$id` paths use `schemas.swse.local` purely as local reference identifiers. The validator resolves all references to the embedded/package files; nothing is hosted at those URLs.

### `schemas/actor-skill-state.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/actor-skill-state.schema.json",
  "title": "Actor-owned persisted skill selections; no derived check totals",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "skills": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "skillKey": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
          },
          "trained": {
            "type": "boolean"
          },
          "focused": {
            "type": "boolean"
          },
          "selectedAbility": {
            "type": "string",
            "enum": [
              "str",
              "dex",
              "con",
              "int",
              "wis",
              "cha"
            ]
          },
          "miscAdjustment": {
            "type": "number"
          }
        },
        "required": [
          "skillKey",
          "trained",
          "focused"
        ]
      }
    },
    "grantReferences": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "houseRuleMode": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "uniqueItems": true
    }
  },
  "required": [
    "schemaVersion",
    "skills",
    "grantReferences",
    "houseRuleMode"
  ]
}
```

### `schemas/common.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/common.schema.json",
  "title": "SWSE skill schema primitives v0.2",
  "$defs": {
    "skillKey": {
      "type": "string",
      "pattern": "^[a-z][a-zA-Z0-9]*$"
    },
    "ruleId": {
      "type": "string",
      "pattern": "^[a-z][a-zA-Z0-9-]*(?:[.][a-z][a-zA-Z0-9-]*)+$"
    },
    "source": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "book": {
          "type": "string",
          "minLength": 2
        },
        "printedPage": {
          "type": "integer",
          "minimum": 1
        },
        "section": {
          "type": "string",
          "minLength": 1
        },
        "authority": {
          "type": "string",
          "enum": [
            "published",
            "official-errata",
            "supplement",
            "house-rule"
          ]
        },
        "referenceUrl": {
          "type": "string",
          "format": "uri"
        },
        "note": {
          "type": "string"
        }
      },
      "required": [
        "book",
        "printedPage",
        "authority"
      ]
    },
    "provenance": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "sources": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/source"
          },
          "minItems": 1
        },
        "certification": {
          "type": "string",
          "enum": [
            "draft",
            "source-reviewed",
            "errata-reconciled"
          ]
        },
        "auditFindings": {
          "type": "array",
          "items": {
            "type": "string",
            "pattern": "^P0-[0-9]{3}$"
          },
          "uniqueItems": true
        }
      },
      "required": [
        "sources",
        "certification"
      ]
    },
    "text": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "summary": {
          "type": "string",
          "minLength": 8
        },
        "rulesText": {
          "type": "string",
          "minLength": 1
        },
        "rulesTextStatus": {
          "type": "string",
          "enum": [
            "pending-verbatim-certification",
            "verified-paraphrase",
            "source-certified"
          ]
        }
      },
      "required": [
        "summary",
        "rulesTextStatus"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "rulesTextStatus": {
                "const": "source-certified"
              }
            }
          },
          "then": {
            "required": [
              "rulesText"
            ]
          }
        }
      ]
    },
    "condition": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "fact": {
          "enum": [
            "vehicle.movementMode",
            "actor.isDroid",
            "actor.skillTrained",
            "actor.hasGrant",
            "target.isWilling",
            "equipment.hasAvailableItem",
            "scene.isCombat",
            "challenge.isActive",
            "roll.margin",
            "hazard.environmentKind"
          ]
        },
        "test": {
          "type": "string",
          "enum": [
            "equals",
            "not-equals",
            "at-least",
            "at-most",
            "is-true",
            "is-false",
            "has-grant",
            "exists"
          ]
        },
        "value": {
          "type": [
            "string",
            "number",
            "integer",
            "boolean",
            "null"
          ]
        },
        "unknownPolicy": {
          "type": "string",
          "enum": [
            "block",
            "gm-review",
            "no-effect"
          ]
        }
      },
      "required": [
        "fact",
        "test",
        "unknownPolicy"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "test": {
                "enum": [
                  "equals",
                  "not-equals",
                  "at-least",
                  "at-most",
                  "has-grant"
                ]
              }
            },
            "required": [
              "test"
            ]
          },
          "then": {
            "required": [
              "value"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "test": {
                "enum": [
                  "is-true",
                  "is-false",
                  "exists"
                ]
              }
            },
            "required": [
              "test"
            ]
          },
          "then": {
            "not": {
              "required": [
                "value"
              ]
            }
          }
        }
      ]
    },
    "requirements": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "training": {
          "type": "string",
          "enum": [
            "inherit",
            "trained",
            "untrained-allowed",
            "not-applicable"
          ]
        },
        "forceSensitivity": {
          "type": "string",
          "enum": [
            "inherit",
            "required",
            "not-required"
          ]
        },
        "conditions": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/condition"
          }
        },
        "equipmentIds": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
          },
          "uniqueItems": true
        },
        "requiredGrants": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
          },
          "uniqueItems": true
        }
      },
      "required": [
        "training",
        "forceSensitivity"
      ]
    },
    "time": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "fixed",
            "variable",
            "table",
            "not-specified"
          ]
        },
        "text": {
          "type": "string",
          "minLength": 3
        },
        "amount": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "unit": {
          "type": "string",
          "enum": [
            "round",
            "minute",
            "hour",
            "day",
            "week",
            "month",
            "encounter"
          ]
        },
        "tableId": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
        },
        "gmAdjudicated": {
          "const": true
        }
      },
      "required": [
        "kind",
        "text",
        "gmAdjudicated"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "kind": {
                "const": "fixed"
              }
            }
          },
          "then": {
            "required": [
              "amount",
              "unit"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "kind": {
                "const": "table"
              }
            }
          },
          "then": {
            "required": [
              "tableId"
            ]
          }
        }
      ]
    },
    "action": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "primary": {
          "type": "string",
          "enum": [
            "none",
            "free",
            "swift",
            "move",
            "standard",
            "full-round",
            "reaction",
            "part-of-action",
            "multiple-swift",
            "varies",
            "gm-set"
          ]
        },
        "count": {
          "type": "integer",
          "minimum": 1
        },
        "consecutiveRounds": {
          "type": "integer",
          "minimum": 1
        },
        "conditionalAlternatives": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "when": {
                "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/condition"
              },
              "primary": {
                "type": "string",
                "enum": [
                  "none",
                  "free",
                  "swift",
                  "move",
                  "standard",
                  "full-round",
                  "reaction",
                  "part-of-action",
                  "multiple-swift",
                  "varies",
                  "gm-set"
                ]
              },
              "maxPerRound": {
                "type": "integer",
                "minimum": 1
              }
            },
            "required": [
              "when",
              "primary"
            ]
          }
        },
        "publishedText": {
          "type": "string",
          "minLength": 3
        }
      },
      "required": [
        "primary",
        "publishedText"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "primary": {
                "const": "multiple-swift"
              }
            }
          },
          "then": {
            "required": [
              "count"
            ]
          }
        }
      ]
    },
    "difficulty": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "fixed"
            },
            "value": {
              "type": "integer",
              "minimum": 0
            }
          },
          "required": [
            "type",
            "value"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "target-defense"
            },
            "defense": {
              "type": "string",
              "enum": [
                "reflex",
                "fortitude",
                "will"
              ]
            }
          },
          "required": [
            "type",
            "defense"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "opposed-skill"
            },
            "skillKey": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "skillKey"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "formula"
            },
            "formulaId": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
            },
            "inputs": {
              "type": "array",
              "items": {
                "type": "string"
              },
              "uniqueItems": true
            }
          },
          "required": [
            "type",
            "formulaId"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "table"
            },
            "tableId": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
            }
          },
          "required": [
            "type",
            "tableId"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "gm-set"
            },
            "reason": {
              "type": "string",
              "minLength": 3
            }
          },
          "required": [
            "type",
            "reason"
          ]
        }
      ]
    },
    "modifier": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "bonusType": {
          "type": "string",
          "enum": [
            "competence",
            "circumstance",
            "equipment",
            "species",
            "untyped",
            "penalty",
            "other-approved"
          ]
        },
        "value": {
          "type": "number"
        },
        "target": {
          "type": "string",
          "enum": [
            "check-total",
            "dc",
            "defense",
            "action-result"
          ]
        },
        "stackingKey": {
          "type": "string",
          "minLength": 1
        },
        "when": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/condition"
          }
        }
      },
      "required": [
        "bonusType",
        "value",
        "target",
        "stackingKey"
      ]
    },
    "check": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "skillKey": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
        },
        "difficulty": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/difficulty"
        },
        "take10": {
          "type": "string",
          "enum": [
            "permitted",
            "prohibited",
            "contextual"
          ]
        },
        "take20": {
          "type": "string",
          "enum": [
            "permitted",
            "prohibited",
            "contextual"
          ]
        },
        "modifiers": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/modifier"
          }
        }
      },
      "required": [
        "skillKey",
        "difficulty",
        "take10",
        "take20"
      ]
    },
    "effectRef": {
      "$ref": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    "frequency": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "at-will",
            "encounter",
            "day",
            "rest",
            "scene",
            "gm-set"
          ]
        },
        "maximum": {
          "type": "integer",
          "minimum": 1
        },
        "publishedText": {
          "type": "string",
          "minLength": 3
        },
        "resetBy": {
          "type": "string",
          "enum": [
            "encounter-end",
            "rest-confirmed",
            "gm-confirmed",
            "none"
          ]
        }
      },
      "required": [
        "kind",
        "publishedText",
        "resetBy"
      ]
    }
  }
}
```

### `schemas/skill-application.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-application.schema.json",
  "title": "Canonical skill application",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "skillKey": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
    },
    "label": {
      "type": "string",
      "minLength": 3
    },
    "kind": {
      "type": "string",
      "enum": [
        "check",
        "opposed-check",
        "modifier-only",
        "permission",
        "procedure",
        "device-check",
        "substitution",
        "challenge-interaction",
        "gm-review",
        "passive"
      ]
    },
    "requirements": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/requirements"
    },
    "action": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/action"
    },
    "publishedElapsedTime": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/time"
    },
    "effectDuration": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/time"
    },
    "frequency": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/frequency"
    },
    "primaryCheck": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/check"
    },
    "deviceCheck": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "deviceId": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
        },
        "difficulty": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/difficulty"
        },
        "operatorSkill": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
        },
        "rollOwner": {
          "const": "device"
        },
        "checkSkill": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
        },
        "usesActorSkillModifiers": {
          "const": false
        },
        "modifierAuthority": {
          "const": "device-quality"
        }
      },
      "required": [
        "deviceId",
        "difficulty",
        "rollOwner",
        "checkSkill",
        "usesActorSkillModifiers",
        "modifierAuthority"
      ]
    },
    "modifier": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/modifier"
    },
    "grantedPermission": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "substitution": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "sourceSkill": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
        },
        "replaces": {
          "type": "string",
          "enum": [
            "initiative",
            "another-skill",
            "ability-check",
            "defense-check"
          ]
        },
        "targetKey": {
          "type": "string"
        }
      },
      "required": [
        "sourceSkill",
        "replaces"
      ]
    },
    "steps": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "stepId": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
          },
          "instruction": {
            "type": "string",
            "minLength": 4
          },
          "check": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/check"
          },
          "onSuccess": {
            "type": "array",
            "items": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/effectRef"
            }
          },
          "onFailure": {
            "type": "array",
            "items": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/effectRef"
            }
          }
        },
        "required": [
          "stepId",
          "instruction"
        ]
      },
      "minItems": 1
    },
    "onSuccess": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/effectRef"
      }
    },
    "onFailure": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/effectRef"
      }
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/provenance"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/text"
    },
    "ui": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "exposure": {
          "type": "string",
          "enum": [
            "general-card",
            "contextual",
            "granted-only",
            "gm-only"
          ]
        },
        "gmNote": {
          "type": "string"
        }
      },
      "required": [
        "exposure"
      ]
    },
    "onActivation": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/effectRef"
      }
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "skillKey",
    "label",
    "kind",
    "requirements",
    "action",
    "publishedElapsedTime",
    "description",
    "provenance",
    "ui"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "kind": {
            "enum": [
              "check",
              "opposed-check",
              "challenge-interaction"
            ]
          }
        }
      },
      "then": {
        "required": [
          "primaryCheck"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "device-check"
          }
        }
      },
      "then": {
        "required": [
          "deviceCheck"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "modifier-only"
          }
        }
      },
      "then": {
        "required": [
          "modifier"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "permission"
          }
        }
      },
      "then": {
        "required": [
          "grantedPermission"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "substitution"
          }
        }
      },
      "then": {
        "required": [
          "substitution"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "procedure"
          }
        }
      },
      "then": {
        "required": [
          "steps"
        ]
      }
    }
  ]
}
```

### `schemas/skill-challenge-instance.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-challenge-instance.schema.json",
  "title": "Live GM-owned Skill Challenge state",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "instanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "templateId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "sceneId": {
      "type": "string"
    },
    "status": {
      "type": "string",
      "enum": [
        "draft",
        "active",
        "succeeded",
        "failed",
        "cancelled"
      ]
    },
    "successes": {
      "type": "integer",
      "minimum": 0
    },
    "failures": {
      "type": "integer",
      "minimum": 0
    },
    "participantIds": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 1
      },
      "uniqueItems": true
    },
    "history": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "eventId": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
          },
          "kind": {
            "type": "string",
            "enum": [
              "gm-accepted-roll",
              "gm-rejected-roll",
              "gm-manual-adjustment",
              "gm-time-advance",
              "gm-outcome",
              "gm-note",
              "system-suggestion"
            ]
          },
          "actorId": {
            "type": "string"
          },
          "rollId": {
            "type": "string"
          },
          "successDelta": {
            "type": "integer"
          },
          "failureDelta": {
            "type": "integer"
          },
          "note": {
            "type": "string"
          },
          "approvedByGM": {
            "type": "boolean"
          },
          "timestamp": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "eventId",
          "kind",
          "approvedByGM",
          "timestamp"
        ]
      }
    },
    "gmTimeState": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "remaining": {
          "type": "number",
          "minimum": 0
        },
        "unit": {
          "type": "string",
          "enum": [
            "round",
            "minute",
            "hour",
            "day",
            "step"
          ]
        },
        "lastAdvanceByGM": {
          "type": "boolean"
        }
      }
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    },
    "updatedAt": {
      "type": "string",
      "format": "date-time"
    }
  },
  "required": [
    "schemaVersion",
    "instanceId",
    "templateId",
    "status",
    "successes",
    "failures",
    "participantIds",
    "history",
    "createdAt",
    "updatedAt"
  ]
}
```

### `schemas/skill-challenge-template.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-challenge-template.schema.json",
  "title": "Published Skill Challenge setup, distinct from mutable tracker",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "label": {
      "type": "string",
      "minLength": 3
    },
    "challengeLevel": {
      "type": "integer",
      "minimum": 1
    },
    "complexityMode": {
      "type": "string",
      "enum": [
        "standard",
        "gm-custom"
      ]
    },
    "complexity": {
      "type": "integer",
      "minimum": 1,
      "maximum": 3
    },
    "targetSuccesses": {
      "type": "integer",
      "minimum": 1
    },
    "failureLimit": {
      "type": "integer",
      "minimum": 1
    },
    "customReason": {
      "type": "string",
      "minLength": 8
    },
    "skills": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "skillKey": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
          },
          "applicationId": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
          },
          "role": {
            "type": "string",
            "enum": [
              "primary",
              "secondary",
              "non-counting"
            ]
          },
          "difficulty": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/difficulty"
          },
          "requiresGmApproval": {
            "type": "boolean"
          },
          "maxContributions": {
            "type": "integer",
            "minimum": 1
          }
        },
        "required": [
          "skillKey",
          "role",
          "difficulty",
          "requiresGmApproval"
        ]
      },
      "minItems": 1
    },
    "effects": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/challengeEffectConfig"
      }
    },
    "aidAnother": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "requiresTrained": {
          "const": true
        },
        "totalBonusCap": {
          "const": 10
        }
      },
      "required": [
        "requiresTrained",
        "totalBonusCap"
      ]
    },
    "publishedElapsedTime": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/time"
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/provenance"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/text"
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "label",
    "challengeLevel",
    "complexityMode",
    "targetSuccesses",
    "failureLimit",
    "skills",
    "effects",
    "aidAnother",
    "publishedElapsedTime",
    "description",
    "provenance"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "complexityMode": {
            "const": "standard"
          }
        }
      },
      "then": {
        "required": [
          "complexity"
        ],
        "properties": {
          "failureLimit": {
            "const": 3
          }
        },
        "allOf": [
          {
            "if": {
              "properties": {
                "complexity": {
                  "const": 1
                }
              }
            },
            "then": {
              "properties": {
                "targetSuccesses": {
                  "const": 5
                }
              }
            }
          },
          {
            "if": {
              "properties": {
                "complexity": {
                  "const": 2
                }
              }
            },
            "then": {
              "properties": {
                "targetSuccesses": {
                  "const": 8
                }
              }
            }
          },
          {
            "if": {
              "properties": {
                "complexity": {
                  "const": 3
                }
              }
            },
            "then": {
              "properties": {
                "targetSuccesses": {
                  "const": 11
                }
              }
            }
          }
        ]
      },
      "else": {
        "required": [
          "customReason"
        ]
      }
    }
  ]
}
```

### `schemas/skill-condition-fact-catalog.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-condition-fact-catalog.schema.json",
  "title": "Authoritative condition fact contract catalog",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "facts": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "key": {
            "enum": [
              "vehicle.movementMode",
              "actor.isDroid",
              "actor.skillTrained",
              "actor.hasGrant",
              "target.isWilling",
              "equipment.hasAvailableItem",
              "scene.isCombat",
              "challenge.isActive",
              "roll.margin",
              "hazard.environmentKind"
            ]
          },
          "owner": {
            "enum": [
              "skill",
              "actor",
              "combat",
              "equipment",
              "vehicle",
              "droid",
              "hazard",
              "medical",
              "skill-challenge",
              "gm"
            ]
          },
          "valueType": {
            "enum": [
              "string",
              "number",
              "boolean"
            ]
          },
          "allowedTests": {
            "type": "array",
            "minItems": 1,
            "uniqueItems": true,
            "items": {
              "enum": [
                "equals",
                "not-equals",
                "at-least",
                "at-most",
                "is-true",
                "is-false",
                "has-grant",
                "exists"
              ]
            }
          },
          "unknownPolicyDefault": {
            "enum": [
              "block",
              "gm-review",
              "no-effect"
            ]
          },
          "runtimeCertification": {
            "const": "unverified"
          }
        },
        "required": [
          "key",
          "owner",
          "valueType",
          "allowedTests",
          "unknownPolicyDefault",
          "runtimeCertification"
        ]
      }
    }
  },
  "required": [
    "schemaVersion",
    "facts"
  ]
}
```

### `schemas/skill-definition.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-definition.schema.json",
  "title": "Canonical skill definition",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "key": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
    },
    "name": {
      "type": "string",
      "minLength": 2
    },
    "ability": {
      "type": "string",
      "enum": [
        "str",
        "dex",
        "con",
        "int",
        "wis",
        "cha"
      ]
    },
    "baseUntrainedAllowed": {
      "type": "boolean"
    },
    "armorCheckPenaltyApplies": {
      "type": "boolean"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/text"
    },
    "applications": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/provenance"
    },
    "mode": {
      "type": "string",
      "enum": [
        "canonical",
        "house-rule"
      ]
    },
    "nonAuthoritativeClassSkillNotes": {
      "type": "string"
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "key",
    "name",
    "ability",
    "baseUntrainedAllowed",
    "armorCheckPenaltyApplies",
    "description",
    "applications",
    "provenance",
    "mode"
  ]
}
```

### `schemas/skill-difficulty-catalog.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "lookups": {
      "type": "array",
      "minItems": 1,
      "items": {
        "oneOf": [
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "id": {
                "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "linear-ceiling"
              },
              "inputFact": {
                "enum": [
                  "vehicle.movementMode",
                  "actor.isDroid",
                  "actor.skillTrained",
                  "actor.hasGrant",
                  "target.isWilling",
                  "equipment.hasAvailableItem",
                  "scene.isCombat",
                  "challenge.isActive",
                  "roll.margin",
                  "hazard.environmentKind"
                ]
              },
              "base": {
                "type": "integer",
                "minimum": 0
              },
              "numerator": {
                "type": "integer",
                "minimum": 1
              },
              "denominator": {
                "type": "integer",
                "minimum": 1
              },
              "minimum": {
                "type": "integer",
                "minimum": 0
              },
              "description": {
                "type": "string",
                "minLength": 10
              }
            },
            "required": [
              "id",
              "kind",
              "inputFact",
              "base",
              "numerator",
              "denominator",
              "description"
            ]
          },
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "id": {
                "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "input-bands"
              },
              "inputFact": {
                "enum": [
                  "vehicle.movementMode",
                  "actor.isDroid",
                  "actor.skillTrained",
                  "actor.hasGrant",
                  "target.isWilling",
                  "equipment.hasAvailableItem",
                  "scene.isCombat",
                  "challenge.isActive",
                  "roll.margin",
                  "hazard.environmentKind"
                ]
              },
              "rows": {
                "type": "array",
                "minItems": 1,
                "items": {
                  "type": "object",
                  "additionalProperties": false,
                  "properties": {
                    "minimumInput": {
                      "type": "number"
                    },
                    "maximumInput": {
                      "type": "number"
                    },
                    "dc": {
                      "type": "integer",
                      "minimum": 0
                    }
                  },
                  "required": [
                    "minimumInput",
                    "maximumInput",
                    "dc"
                  ]
                }
              },
              "description": {
                "type": "string",
                "minLength": 10
              }
            },
            "required": [
              "id",
              "kind",
              "inputFact",
              "rows",
              "description"
            ]
          }
        ]
      }
    }
  },
  "required": [
    "schemaVersion",
    "lookups"
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-difficulty-catalog.schema.json",
  "title": "Data-only formula/table difficulty lookup definitions; owner-reviewed before gameplay"
}
```

### `schemas/skill-effect-catalog.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-effect-catalog.schema.json",
  "title": "Registry of permissible typed rule effects",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "catalogVersion": {
      "const": "0.2.0"
    },
    "effects": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "effectId": {
            "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
          },
          "label": {
            "type": "string",
            "minLength": 3
          },
          "owner": {
            "type": "string",
            "enum": [
              "skill",
              "actor",
              "combat",
              "equipment",
              "vehicle",
              "droid",
              "hazard",
              "medical",
              "skill-challenge",
              "gm"
            ]
          },
          "effectClass": {
            "type": "string",
            "enum": [
              "check-delta",
              "authorization",
              "modification",
              "manual-outcome",
              "condition",
              "timing",
              "state-transition",
              "narrative"
            ]
          },
          "runtimeDisposition": {
            "type": "string",
            "enum": [
              "implemented-partial",
              "not-implemented",
              "unverified"
            ]
          },
          "defaultExecution": {
            "type": "string",
            "enum": [
              "display-only",
              "gm-confirmed",
              "existing-owner-authorized"
            ]
          },
          "parameterSchemaId": {
            "type": "string",
            "format": "uri"
          },
          "parameterContractStatus": {
            "enum": [
              "typed-provisional",
              "gm-review-only"
            ]
          }
        },
        "required": [
          "effectId",
          "label",
          "owner",
          "effectClass",
          "runtimeDisposition",
          "defaultExecution",
          "parameterContractStatus",
          "parameterSchemaId"
        ]
      },
      "minItems": 1
    }
  },
  "required": [
    "schemaVersion",
    "catalogVersion",
    "effects"
  ]
}
```

### `schemas/skill-effect-decision.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "decisionId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "requestId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "decision": {
      "enum": [
        "approve",
        "deny",
        "request-changes"
      ]
    },
    "decidedByGMUserId": {
      "type": "string",
      "minLength": 3
    },
    "gmAuthorized": {
      "const": true
    },
    "decidedAt": {
      "type": "string",
      "format": "date-time"
    },
    "reason": {
      "type": "string",
      "minLength": 5
    }
  },
  "required": [
    "schemaVersion",
    "decisionId",
    "requestId",
    "decision",
    "decidedByGMUserId",
    "gmAuthorized",
    "decidedAt"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "decision": {
            "const": "deny"
          }
        },
        "required": [
          "decision"
        ]
      },
      "then": {
        "required": [
          "reason"
        ]
      }
    }
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-effect-decision.schema.json",
  "title": "GM decision authorization, not a state mutation"
}
```

### `schemas/skill-effect-intent.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "requestId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "idempotencyKey": {
      "type": "string",
      "pattern": "^[A-Za-z0-9:._-]{8,160}$"
    },
    "applicationId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "effect": {
      "$ref": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    "actorId": {
      "type": "string",
      "minLength": 3
    },
    "targetId": {
      "type": "string",
      "minLength": 3
    },
    "challengeInstanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "rollMessageId": {
      "type": "string",
      "minLength": 3
    },
    "initiatingUserId": {
      "type": "string",
      "minLength": 3
    },
    "proposalState": {
      "const": "proposed"
    },
    "proposedAt": {
      "type": "string",
      "format": "date-time"
    }
  },
  "required": [
    "schemaVersion",
    "requestId",
    "idempotencyKey",
    "applicationId",
    "effect",
    "actorId",
    "initiatingUserId",
    "proposalState",
    "proposedAt"
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-effect-intent.schema.json",
  "title": "Immutable candidate effect intent, never an authorization or state write"
}
```

### `schemas/skill-effect-parameters.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json",
  "title": "Allowlisted skill effect references and Skill Challenge effect configuration v0.2",
  "description": "Strict typed parameter shapes. Uncertified effects only admit an explicit GM-review-only instruction; these are not executable rules.",
  "type": "object",
  "$defs": {
    "typedEffectRef": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.antagonist"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.catastrophic-failure"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "threshold": {
                  "type": "integer",
                  "minimum": 1
                },
                "extraFailures": {
                  "type": "integer",
                  "minimum": 1
                }
              },
              "required": [
                "threshold",
                "extraFailures"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.changing-objectives"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.close-call"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.containment"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degenerating"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-failure"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-success"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.extreme-success"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.individual-effort"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.initiative"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.opposed-dc"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.recovery"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "failuresRemoved": {
                  "type": "integer",
                  "minimum": 1
                },
                "requiresGMApproval": {
                  "const": true
                }
              },
              "required": [
                "failuresRemoved",
                "requiresGMApproval"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.restricted-skills"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "mode": {
                  "const": "listed-only"
                },
                "unlistedPolicy": {
                  "const": "gm-review"
                }
              },
              "required": [
                "mode",
                "unlistedPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.second-effort"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.timed-challenge"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "limit": {
                  "type": "integer",
                  "minimum": 1
                },
                "unit": {
                  "enum": [
                    "round",
                    "minute",
                    "hour",
                    "day",
                    "step"
                  ]
                },
                "autoAdvance": {
                  "const": false
                },
                "zeroPolicy": {
                  "enum": [
                    "gm-review",
                    "narrative-reminder"
                  ]
                }
              },
              "required": [
                "limit",
                "unit",
                "autoAdvance",
                "zeroPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "vehicle.increase-speed"
            },
            "owner": {
              "const": "vehicle"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "speedSquaresBase": {
                  "type": "integer",
                  "minimum": 1
                },
                "extraSquarePerMargin": {
                  "type": "integer",
                  "minimum": 1
                },
                "ownerReviewRequired": {
                  "const": true
                }
              },
              "required": [
                "speedSquaresBase",
                "extraSquarePerMargin",
                "ownerReviewRequired"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "vehicle.condition-step-loss"
            },
            "owner": {
              "const": "vehicle"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "steps": {
                  "type": "integer",
                  "minimum": 1
                },
                "ownerReviewRequired": {
                  "const": true
                }
              },
              "required": [
                "steps",
                "ownerReviewRequired"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "equipment.consume-item"
            },
            "owner": {
              "const": "equipment"
            },
            "moment": {
              "const": "activation"
            },
            "execution": {
              "enum": [
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "quantity": {
                  "type": "integer",
                  "minimum": 1
                },
                "consumeWhen": {
                  "const": "activation"
                },
                "exactlyOnce": {
                  "const": true
                }
              },
              "required": [
                "quantity",
                "consumeWhen",
                "exactlyOnce"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        }
      ]
    },
    "challengeEffectConfig": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.antagonist"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.catastrophic-failure"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "threshold": {
                  "type": "integer",
                  "minimum": 1
                },
                "extraFailures": {
                  "type": "integer",
                  "minimum": 1
                }
              },
              "required": [
                "threshold",
                "extraFailures"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.changing-objectives"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.close-call"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.containment"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degenerating"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-failure"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-success"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.extreme-success"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.individual-effort"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.initiative"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.opposed-dc"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.recovery"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "failuresRemoved": {
                  "type": "integer",
                  "minimum": 1
                },
                "requiresGMApproval": {
                  "const": true
                }
              },
              "required": [
                "failuresRemoved",
                "requiresGMApproval"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.restricted-skills"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "mode": {
                  "const": "listed-only"
                },
                "unlistedPolicy": {
                  "const": "gm-review"
                }
              },
              "required": [
                "mode",
                "unlistedPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.second-effort"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.timed-challenge"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "limit": {
                  "type": "integer",
                  "minimum": 1
                },
                "unit": {
                  "enum": [
                    "round",
                    "minute",
                    "hour",
                    "day",
                    "step"
                  ]
                },
                "autoAdvance": {
                  "const": false
                },
                "zeroPolicy": {
                  "enum": [
                    "gm-review",
                    "narrative-reminder"
                  ]
                }
              },
              "required": [
                "limit",
                "unit",
                "autoAdvance",
                "zeroPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        }
      ]
    }
  }
}
```

### `schemas/skill-effect-receipt.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "receiptId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "requestId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "idempotencyKey": {
      "type": "string",
      "pattern": "^[A-Za-z0-9:._-]{8,160}$"
    },
    "owner": {
      "enum": [
        "skill",
        "actor",
        "combat",
        "equipment",
        "vehicle",
        "droid",
        "hazard",
        "medical",
        "skill-challenge",
        "gm"
      ]
    },
    "status": {
      "enum": [
        "applied",
        "rejected",
        "failed",
        "duplicate",
        "pending-review"
      ]
    },
    "ownerTransactionId": {
      "type": "string",
      "minLength": 3
    },
    "ownerStateRevision": {
      "type": "string",
      "minLength": 3
    },
    "processedAt": {
      "type": "string",
      "format": "date-time"
    },
    "reason": {
      "type": "string",
      "minLength": 5
    },
    "authorizedDecisionId": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "authorizationKind": {
      "enum": [
        "gm-decision",
        "certified-owner-policy"
      ]
    },
    "authorizationId": {
      "type": "string",
      "minLength": 3
    }
  },
  "required": [
    "schemaVersion",
    "receiptId",
    "requestId",
    "idempotencyKey",
    "owner",
    "status",
    "processedAt"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "status": {
            "const": "applied"
          }
        },
        "required": [
          "status"
        ]
      },
      "then": {
        "required": [
          "ownerTransactionId",
          "ownerStateRevision",
          "authorizationKind",
          "authorizationId"
        ]
      }
    }
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-effect-receipt.schema.json",
  "title": "Owner-produced result and idempotency receipt, never a client-supplied write instruction"
}
```

### `schemas/skill-rule-grant.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.2/skill-rule-grant.schema.json",
  "title": "Skill-affecting source grant",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.2.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
    },
    "label": {
      "type": "string",
      "minLength": 3
    },
    "sourceKind": {
      "type": "string",
      "enum": [
        "feat",
        "talent",
        "species",
        "near-human",
        "background",
        "equipment",
        "class",
        "class-feature",
        "force-power",
        "house-rule"
      ]
    },
    "sourceIdentity": {
      "type": "string",
      "minLength": 3
    },
    "target": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "skillKey": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
        },
        "applicationId": {
          "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
        },
        "domain": {
          "type": "string",
          "enum": [
            "skill",
            "equipment",
            "actor",
            "vehicle",
            "droid",
            "skill-challenge"
          ]
        }
      },
      "required": [
        "domain"
      ]
    },
    "when": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/condition"
      }
    },
    "effect": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "class-skill-grant"
            },
            "skillKey": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "skillKey"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "training-grant"
            },
            "skillKey": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "skillKey"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "permission-grant"
            },
            "applicationId": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/ruleId"
            },
            "permission": {
              "type": "string",
              "enum": [
                "use-untrained",
                "bypass-force-sensitivity",
                "take20",
                "use-specific-check"
              ]
            }
          },
          "required": [
            "type",
            "applicationId",
            "permission"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "modifier"
            },
            "modifier": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/modifier"
            }
          },
          "required": [
            "type",
            "modifier"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "reroll"
            },
            "keep": {
              "type": "string",
              "enum": [
                "must-accept",
                "keep-better"
              ]
            },
            "limit": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/frequency"
            }
          },
          "required": [
            "type",
            "keep",
            "limit"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "substitution"
            },
            "useSkill": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
            },
            "replaceSkill": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "useSkill",
            "replaceSkill"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "action-override"
            },
            "action": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/action"
            }
          },
          "required": [
            "type",
            "action"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "time-override"
            },
            "multiplier": {
              "type": "number",
              "exclusiveMinimum": 0
            },
            "gmApprovesPassage": {
              "const": true
            }
          },
          "required": [
            "type",
            "multiplier",
            "gmApprovesPassage"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "result-rider"
            },
            "effect": {
              "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/effectRef"
            }
          },
          "required": [
            "type",
            "effect"
          ]
        }
      ]
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/provenance"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.2/common.schema.json#/$defs/text"
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "label",
    "sourceKind",
    "sourceIdentity",
    "target",
    "effect",
    "provenance",
    "description"
  ]
}
```

## Checkpoint 12C — Complete design example records (16 files)

These are validation fixtures. They are not a claim that the system already contains legal/runtime-certified records, and some are explicitly noncanonical arithmetic examples.

### `examples/actor-skill-state.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "skills": [
    {
      "skillKey": "pilot",
      "trained": true,
      "focused": false
    },
    {
      "skillKey": "mechanics",
      "trained": true,
      "focused": true
    }
  ],
  "grantReferences": [
    "near-human.empath.telepathy-exception"
  ],
  "houseRuleMode": []
}
```

### `examples/application-climb-accelerated.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "climb.accelerated-climbing",
  "skillKey": "climb",
  "label": "Accelerated Climbing",
  "kind": "modifier-only",
  "requirements": {
    "training": "inherit",
    "forceSensitivity": "not-required"
  },
  "action": {
    "primary": "part-of-action",
    "publishedText": "Applies while climbing at the accelerated rate; use the governing movement action."
  },
  "publishedElapsedTime": {
    "kind": "not-specified",
    "text": "Movement action resolution; no independent elapsed-time clock.",
    "gmAdjudicated": true
  },
  "modifier": {
    "bonusType": "penalty",
    "value": -5,
    "target": "check-total",
    "stackingKey": "climb.acceleration"
  },
  "provenance": {
    "sources": [
      {
        "book": "Star Wars Saga Edition Core Rulebook",
        "printedPage": 64,
        "authority": "published"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-153"
    ]
  },
  "description": {
    "summary": "Climb faster by taking a penalty on the Climb check.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "ui": {
    "exposure": "contextual"
  }
}
```

### `examples/application-device-computer-spike.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "useComputer.computer-spike-improve-access",
  "skillKey": "useComputer",
  "label": "Computer Spike: Improve Access",
  "kind": "device-check",
  "requirements": {
    "training": "not-applicable",
    "forceSensitivity": "not-required",
    "equipmentIds": [
      "equipment.computer-spike"
    ]
  },
  "action": {
    "primary": "swift",
    "publishedText": "Swift action to activate the single-use device."
  },
  "publishedElapsedTime": {
    "kind": "not-specified",
    "text": "No independent elapsed-time clock is prescribed by activation.",
    "gmAdjudicated": true
  },
  "deviceCheck": {
    "deviceId": "equipment.computer-spike",
    "difficulty": {
      "type": "gm-set",
      "reason": "Target computer security and access conditions determine the check difficulty."
    },
    "rollOwner": "device",
    "checkSkill": "useComputer",
    "usesActorSkillModifiers": false,
    "modifierAuthority": "device-quality"
  },
  "description": {
    "summary": "A consumable device makes its own Improve Access check; it is not a bonus to the operator skill.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "provenance": {
    "sources": [
      {
        "book": "Threats of the Galaxy",
        "printedPage": 87,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-132",
      "P0-133"
    ]
  },
  "ui": {
    "exposure": "contextual",
    "gmNote": "Device procedure only. No actor skill modifier, inventory mutation, or time advance by schema record."
  },
  "onActivation": [
    {
      "effectId": "equipment.consume-item",
      "owner": "equipment",
      "moment": "activation",
      "execution": "gm-confirmed",
      "parameters": {
        "quantity": 1,
        "consumeWhen": "activation",
        "exactlyOnce": true
      }
    }
  ]
}
```

### `examples/application-pilot-increase-speed.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "pilot.increase-vehicle-speed",
  "skillKey": "pilot",
  "label": "Increase Vehicle Speed",
  "kind": "check",
  "requirements": {
    "training": "trained",
    "forceSensitivity": "not-required"
  },
  "action": {
    "primary": "swift",
    "publishedText": "Swift action, with a once-per-round free-action option during all-out movement.",
    "conditionalAlternatives": [
      {
        "when": {
          "fact": "vehicle.movementMode",
          "test": "equals",
          "value": "all-out",
          "unknownPolicy": "gm-review"
        },
        "primary": "free",
        "maxPerRound": 1
      }
    ]
  },
  "publishedElapsedTime": {
    "kind": "not-specified",
    "text": "No independent hour/day clock requirement.",
    "gmAdjudicated": true
  },
  "primaryCheck": {
    "skillKey": "pilot",
    "difficulty": {
      "type": "fixed",
      "value": 20
    },
    "take10": "prohibited",
    "take20": "prohibited"
  },
  "onSuccess": [
    {
      "effectId": "vehicle.increase-speed",
      "owner": "vehicle",
      "moment": "success",
      "execution": "existing-owner-authorized",
      "parameters": {
        "speedSquaresBase": 1,
        "extraSquarePerMargin": 5,
        "ownerReviewRequired": true
      }
    }
  ],
  "onFailure": [
    {
      "effectId": "vehicle.condition-step-loss",
      "owner": "vehicle",
      "moment": "failure",
      "execution": "existing-owner-authorized",
      "parameters": {
        "steps": 1,
        "ownerReviewRequired": true
      }
    }
  ],
  "provenance": {
    "sources": [
      {
        "book": "Star Wars Saga Edition Core Rulebook",
        "printedPage": 72,
        "authority": "published"
      },
      {
        "book": "Star Wars Saga Edition Official Errata (October 2008)",
        "printedPage": 5,
        "authority": "official-errata"
      }
    ],
    "certification": "errata-reconciled",
    "auditFindings": [
      "P0-145",
      "P0-154"
    ]
  },
  "description": {
    "summary": "Increase a vehicle's movement speed with a trained Pilot check.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "ui": {
    "exposure": "general-card",
    "gmNote": "Do not advance world time; vehicle owner handles condition, speed and legality."
  }
}
```

### `examples/application-procedure-environmental-adaptation.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "mechanics.environmental-adaptation",
  "skillKey": "mechanics",
  "label": "Environmental Adaptation",
  "kind": "procedure",
  "requirements": {
    "training": "trained",
    "forceSensitivity": "not-required",
    "equipmentIds": [
      "equipment.tool-kit"
    ]
  },
  "action": {
    "primary": "varies",
    "publishedText": "Preparation time differs for objects and vehicles; GM controls elapsed time."
  },
  "publishedElapsedTime": {
    "kind": "variable",
    "text": "Ten minutes for an object or one hour for a vehicle. GM adjudicates passage of time.",
    "gmAdjudicated": true
  },
  "steps": [
    {
      "stepId": "mechanics.environmental-adaptation.check",
      "instruction": "Make a Mechanics check and compare the result to the target Fortitude Defense for this environmental hazard.",
      "check": {
        "skillKey": "mechanics",
        "difficulty": {
          "type": "target-defense",
          "defense": "fortitude"
        },
        "take10": "contextual",
        "take20": "permitted"
      }
    }
  ],
  "description": {
    "summary": "Prepare an object or vehicle for a specific extreme environment; conditional Fortitude substitution requires GM review.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "provenance": {
    "sources": [
      {
        "book": "Rebellion Era Campaign Guide",
        "printedPage": 28,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-122"
    ]
  },
  "ui": {
    "exposure": "gm-only",
    "gmNote": "The hazard/vehicle owner must certify effect routing; no persistent defense is silently written."
  }
}
```

### `examples/challenge-instance.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "instanceId": "challenge-instance.tracker-001",
  "templateId": "challenge.disable-tracking-device",
  "status": "active",
  "successes": 2,
  "failures": 1,
  "participantIds": [
    "actor-001",
    "actor-002"
  ],
  "history": [
    {
      "eventId": "challenge-event.accept-001",
      "kind": "gm-accepted-roll",
      "actorId": "actor-001",
      "successDelta": 1,
      "failureDelta": 0,
      "approvedByGM": true,
      "timestamp": "2026-11-23T20:00:00-05:00"
    }
  ],
  "createdAt": "2026-11-23T19:30:00-05:00",
  "updatedAt": "2026-11-23T20:00:00-05:00"
}
```

### `examples/challenge-template.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "challenge.disable-tracking-device",
  "label": "Disable the Tracking Device",
  "challengeLevel": 9,
  "complexityMode": "standard",
  "complexity": 2,
  "targetSuccesses": 8,
  "failureLimit": 3,
  "skills": [
    {
      "skillKey": "useComputer",
      "role": "primary",
      "difficulty": {
        "type": "fixed",
        "value": 28
      },
      "requiresGmApproval": true
    },
    {
      "skillKey": "mechanics",
      "role": "primary",
      "difficulty": {
        "type": "fixed",
        "value": 30
      },
      "requiresGmApproval": true
    }
  ],
  "effects": [
    {
      "effectId": "skill-challenge.catastrophic-failure",
      "enabled": true,
      "gmControlled": true,
      "configuration": {
        "threshold": 10,
        "extraFailures": 1
      }
    }
  ],
  "aidAnother": {
    "requiresTrained": true,
    "totalBonusCap": 10
  },
  "publishedElapsedTime": {
    "kind": "variable",
    "text": "Narrative scene time determined by the GM.",
    "gmAdjudicated": true
  },
  "provenance": {
    "sources": [
      {
        "book": "Galaxy of Intrigue",
        "printedPage": 41,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-090"
    ]
  },
  "description": {
    "summary": "Disable a tracking device by completing a complexity-2 technical challenge.",
    "rulesTextStatus": "verified-paraphrase"
  }
}
```

### `examples/grant-near-human-empath-untrained.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "near-human.empath.untrained-telepathy",
  "label": "Empath: Untrained Telepathy Permission",
  "sourceKind": "near-human",
  "sourceIdentity": "near-human.empath",
  "target": {
    "skillKey": "useTheForce",
    "applicationId": "useTheForce.telepathy",
    "domain": "skill"
  },
  "effect": {
    "type": "permission-grant",
    "applicationId": "useTheForce.telepathy",
    "permission": "use-untrained"
  },
  "provenance": {
    "sources": [
      {
        "book": "The Unknown Regions",
        "printedPage": 15,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-104"
    ]
  },
  "description": {
    "summary": "Specific permission to use Telepathy without Use the Force training.",
    "rulesTextStatus": "verified-paraphrase"
  }
}
```

### `examples/grant-near-human-empath.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "near-human.empath.telepathy-exception",
  "label": "Empath: Untrained Telepathy",
  "sourceKind": "near-human",
  "sourceIdentity": "near-human.empath",
  "target": {
    "skillKey": "useTheForce",
    "applicationId": "useTheForce.telepathy",
    "domain": "skill"
  },
  "effect": {
    "type": "permission-grant",
    "applicationId": "useTheForce.telepathy",
    "permission": "bypass-force-sensitivity"
  },
  "provenance": {
    "sources": [
      {
        "book": "The Unknown Regions",
        "printedPage": 15,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-104"
    ]
  },
  "description": {
    "summary": "Specific Telepathy exception to the normal Force Sensitivity requirement.",
    "rulesTextStatus": "verified-paraphrase"
  }
}
```

### `examples/skill-condition-fact-catalog.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "facts": [
    {
      "key": "vehicle.movementMode",
      "owner": "vehicle",
      "valueType": "string",
      "allowedTests": [
        "equals",
        "not-equals"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "actor.isDroid",
      "owner": "actor",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "actor.skillTrained",
      "owner": "skill",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "actor.hasGrant",
      "owner": "actor",
      "valueType": "string",
      "allowedTests": [
        "has-grant"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "target.isWilling",
      "owner": "actor",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "equipment.hasAvailableItem",
      "owner": "equipment",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "scene.isCombat",
      "owner": "gm",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "challenge.isActive",
      "owner": "skill-challenge",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "roll.margin",
      "owner": "skill",
      "valueType": "number",
      "allowedTests": [
        "at-least",
        "at-most"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "hazard.environmentKind",
      "owner": "hazard",
      "valueType": "string",
      "allowedTests": [
        "equals",
        "not-equals"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    }
  ]
}
```

### `examples/skill-difficulty-catalog.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "lookups": [
    {
      "id": "formula.example-margin-threshold",
      "kind": "linear-ceiling",
      "inputFact": "roll.margin",
      "base": 0,
      "numerator": 1,
      "denominator": 5,
      "minimum": 0,
      "description": "Design-only fixture for validating an arithmetic lookup; not a SWSE rule."
    },
    {
      "id": "table.example-margin-bands",
      "kind": "input-bands",
      "inputFact": "roll.margin",
      "rows": [
        {
          "minimumInput": 0,
          "maximumInput": 4,
          "dc": 10
        },
        {
          "minimumInput": 5,
          "maximumInput": 9,
          "dc": 15
        }
      ],
      "description": "Design-only table fixture, not a published difficulty table."
    }
  ]
}
```

### `examples/skill-effect-catalog.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "catalogVersion": "0.2.0",
  "effects": [
    {
      "effectId": "skill-challenge.antagonist",
      "label": "Antagonist",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.catastrophic-failure",
      "label": "Catastrophic Failure",
      "owner": "skill-challenge",
      "effectClass": "check-delta",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.changing-objectives",
      "label": "Changing Objectives",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.close-call",
      "label": "Close Call",
      "owner": "skill-challenge",
      "effectClass": "check-delta",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.containment",
      "label": "Containment",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.degenerating",
      "label": "Degenerating",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.degrees-of-failure",
      "label": "Degrees of Failure",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.degrees-of-success",
      "label": "Degrees of Success",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.extreme-success",
      "label": "Extreme Success",
      "owner": "skill-challenge",
      "effectClass": "check-delta",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.individual-effort",
      "label": "Individual Effort",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.initiative",
      "label": "Initiative",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.opposed-dc",
      "label": "Opposed DC",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.recovery",
      "label": "Recovery",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.restricted-skills",
      "label": "Restricted Skills",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.second-effort",
      "label": "Second Effort",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.timed-challenge",
      "label": "Timed Challenge",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "vehicle.increase-speed",
      "label": "Vehicle movement speed rider",
      "owner": "vehicle",
      "effectClass": "modification",
      "runtimeDisposition": "unverified",
      "defaultExecution": "existing-owner-authorized",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "vehicle.condition-step-loss",
      "label": "Vehicle condition track loss",
      "owner": "vehicle",
      "effectClass": "condition",
      "runtimeDisposition": "unverified",
      "defaultExecution": "existing-owner-authorized",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "equipment.consume-item",
      "label": "Consume an owned equipment item exactly once at activation",
      "owner": "equipment",
      "effectClass": "state-transition",
      "runtimeDisposition": "unverified",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.2/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    }
  ]
}
```

### `examples/skill-effect-decision.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "decisionId": "skill-decision.example-001",
  "requestId": "skill-request.example-001",
  "decision": "approve",
  "decidedByGMUserId": "gm-user-001",
  "gmAuthorized": true,
  "decidedAt": "2026-11-23T21:00:00-05:00",
  "reason": "Design-only example; no actual vehicle mutation performed."
}
```

### `examples/skill-effect-intent.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "requestId": "skill-request.example-001",
  "idempotencyKey": "skill-pilot:roll-001:condition-step-1",
  "applicationId": "pilot.increase-vehicle-speed",
  "effect": {
    "effectId": "vehicle.condition-step-loss",
    "owner": "vehicle",
    "moment": "failure",
    "execution": "gm-confirmed",
    "parameters": {
      "steps": 1,
      "ownerReviewRequired": true
    }
  },
  "actorId": "actor-001",
  "targetId": "vehicle-001",
  "rollMessageId": "roll-message-001",
  "initiatingUserId": "user-001",
  "proposalState": "proposed",
  "proposedAt": "2026-11-23T21:00:00-05:00"
}
```

### `examples/skill-effect-receipt.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "receiptId": "skill-receipt.example-001",
  "requestId": "skill-request.example-001",
  "idempotencyKey": "skill-pilot:roll-001:condition-step-1",
  "owner": "vehicle",
  "status": "pending-review",
  "processedAt": "2026-11-23T21:00:00-05:00",
  "reason": "Fixture stops before owner-approved execution."
}
```

### `examples/skill-pilot.draft.json`

```json
{
  "schemaVersion": "0.2.0",
  "id": "skill.pilot",
  "key": "pilot",
  "name": "Pilot",
  "ability": "dex",
  "baseUntrainedAllowed": true,
  "armorCheckPenaltyApplies": false,
  "description": {
    "summary": "Operate and maneuver vehicles and starships.",
    "rulesTextStatus": "pending-verbatim-certification"
  },
  "applications": [
    "pilot.increase-vehicle-speed"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Star Wars Saga Edition Core Rulebook",
        "printedPage": 72,
        "authority": "published"
      }
    ],
    "certification": "draft",
    "auditFindings": [
      "P0-154"
    ]
  },
  "mode": "canonical"
}
```

## Checkpoint 12D — Embedded validation runner and proof (design-time only)

### `tests/validate_v02.py`

```python
#!/usr/bin/env python3
"""Design-time JSON Schema + cross-record semantic validation. NO Foundry runtime calls."""
import json,copy,sys
from pathlib import Path
from jsonschema import Draft202012Validator,FormatChecker
from referencing import Registry,Resource
P=Path(__file__).resolve().parent.parent
BASE='https://schemas.swse.local/skills/v0.2/'
schemas={p.name:json.loads(p.read_text()) for p in sorted((P/'schemas').glob('*.json'))}
examples={p.name:json.loads(p.read_text()) for p in sorted((P/'examples').glob('*.json'))}
links={
 'skill-pilot.draft.json':'skill-definition.schema.json',
 'application-pilot-increase-speed.draft.json':'skill-application.schema.json',
 'application-climb-accelerated.draft.json':'skill-application.schema.json',
 'grant-near-human-empath.draft.json':'skill-rule-grant.schema.json',
 'grant-near-human-empath-untrained.draft.json':'skill-rule-grant.schema.json',
 'challenge-template.draft.json':'skill-challenge-template.schema.json',
 'challenge-instance.draft.json':'skill-challenge-instance.schema.json',
 'actor-skill-state.draft.json':'actor-skill-state.schema.json',
 'skill-effect-catalog.draft.json':'skill-effect-catalog.schema.json',
 'skill-condition-fact-catalog.draft.json':'skill-condition-fact-catalog.schema.json',
 'skill-difficulty-catalog.draft.json':'skill-difficulty-catalog.schema.json',
 'skill-effect-intent.draft.json':'skill-effect-intent.schema.json',
 'skill-effect-decision.draft.json':'skill-effect-decision.schema.json',
 'skill-effect-receipt.draft.json':'skill-effect-receipt.schema.json',
 'application-device-computer-spike.draft.json':'skill-application.schema.json',
 'application-procedure-environmental-adaptation.draft.json':'skill-application.schema.json',
}
errors=[];neg=0;semantic=0
reg=Registry().with_resources([(BASE+k,Resource.from_contents(v)) for k,v in schemas.items()])
for name,schema in schemas.items():
 try:Draft202012Validator.check_schema(schema)
 except Exception as e:errors.append(f'schema {name}: {e}')
def validate(schema_name,obj):
 return list(Draft202012Validator(schemas[schema_name],registry=reg,format_checker=FormatChecker()).iter_errors(obj))
for example_name,schema_name in links.items():
 for e in validate(schema_name,examples[example_name]):errors.append(f'valid fixture {example_name} {list(e.path)}: {e.message}')
def reject(name,schema_name,modified):
 global neg
 neg+=1
 if not validate(schema_name,modified):errors.append('NEGATIVE UNEXPECTEDLY VALID: '+name)
def must(ok,msg):
 global semantic
 semantic+=1
 if not ok:errors.append('SEMANTIC: '+msg)
def fixture(name):return copy.deepcopy(examples[name])
# Known v0.1 fundamentals
c=fixture('challenge-template.draft.json');c['targetSuccesses']=4;reject('nonstandard successes without GM override','skill-challenge-template.schema.json',c)
c=fixture('challenge-template.draft.json');c['skills'][0]['difficulty']={'type':'fixed'};reject('unknown DC disguised as missing fixed value','skill-challenge-template.schema.json',c)
a=fixture('application-pilot-increase-speed.draft.json');a['publishedElapsedTime']['gmAdjudicated']=False;reject('world clock automated','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['primaryCheck']['difficulty']={'type':'fixed','value':-5};reject('negative DC','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['primary']='1 hour';reject('elapsed time as action','skill-application.schema.json',a)
a=fixture('application-climb-accelerated.draft.json');a['modifier']['value']='-5';reject('numeric modifier must not be text','skill-application.schema.json',a)
a=fixture('grant-near-human-empath.draft.json');a['effect']['type']='arbitrary-code';reject('inline arbitrary code grant','skill-rule-grant.schema.json',a)
a=fixture('application-climb-accelerated.draft.json');del a['modifier'];reject('modifier kind without modifier','skill-application.schema.json',a)
a=fixture('application-climb-accelerated.draft.json');a['description']['rulesTextStatus']='source-certified';reject('falsely certified source description','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['primary']='multiple-swift';reject('missing multiple swift count','skill-application.schema.json',a)
c=fixture('challenge-template.draft.json');c['complexityMode']='gm-custom';c['targetSuccesses']=4;reject('custom complexity requires written reason','skill-challenge-template.schema.json',c)
# v0.2 typed effects and execution safety
a=fixture('application-pilot-increase-speed.draft.json');a['onFailure'][0]['effectId']='combat.arbitrary-damage';reject('unregistered effect ID','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['onFailure'][0]['owner']='actor';reject('wrong effect owner','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');del a['onFailure'][0]['parameters']['steps'];reject('missing exact required parameter','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['onSuccess'][0]['parameters']['js']='some code';reject('extra arbitrary effect parameter','skill-application.schema.json',a)
c=fixture('challenge-template.draft.json');c['effects'][0]['configuration']={'threshold':10};reject('incomplete challenge effect config','skill-challenge-template.schema.json',c)
c=fixture('challenge-template.draft.json');c['effects'][0]['effectId']='skill-challenge.made-up';reject('unknown challenge effect','skill-challenge-template.schema.json',c)
c=fixture('challenge-template.draft.json');c['effects'][0]['gmControlled']=False;reject('unapproved challenge automation','skill-challenge-template.schema.json',c)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['conditionalAlternatives'][0]['when']['fact']='actor.fakeFact';reject('non-allowlisted condition fact','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['conditionalAlternatives'][0]['when']['test']='not-valid';reject('bad fact predicate','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');del a['action']['conditionalAlternatives'][0]['when']['value'];reject('equals requires value','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['conditionalAlternatives'][0]['when']['unknownPolicy']='assume-true';reject('undefined context cannot be assumed true','skill-application.schema.json',a)
i=fixture('skill-effect-intent.draft.json');i['proposalState']='applied';reject('client intent cannot assert applied','skill-effect-intent.schema.json',i)
i=fixture('skill-effect-intent.draft.json');i['applyActorUpdate']={'system.hp':0};reject('arbitrary actor mutation fields forbidden','skill-effect-intent.schema.json',i)
d=fixture('skill-effect-decision.draft.json');d['gmAuthorized']=False;reject('GM decision must be explicit','skill-effect-decision.schema.json',d)
d=fixture('skill-effect-decision.draft.json');d['decision']='deny';del d['reason'];reject('denial must contain reason','skill-effect-decision.schema.json',d)
r=fixture('skill-effect-receipt.draft.json');r['status']='applied';reject('applied receipt needs owner txn and revision','skill-effect-receipt.schema.json',r)
r=fixture('skill-effect-receipt.draft.json');r['idempotencyKey']='bad whitespace';reject('invalid idempotency key','skill-effect-receipt.schema.json',r)
r=fixture('skill-effect-receipt.draft.json');r.update({'status':'applied','ownerTransactionId':'owner-txn-001','ownerStateRevision':'rev-002'});reject('applied receipt missing proof of authorization','skill-effect-receipt.schema.json',r)
a=fixture('application-device-computer-spike.draft.json');del a['deviceCheck'];reject('device use without device check','skill-application.schema.json',a)
a=fixture('application-procedure-environmental-adaptation.draft.json');del a['steps'];reject('procedure missing steps','skill-application.schema.json',a)
a=fixture('application-device-computer-spike.draft.json');a['deviceCheck']['usesActorSkillModifiers']=True;reject('device roll cannot inherit actor skill modifiers','skill-application.schema.json',a)
a=fixture('application-device-computer-spike.draft.json');a['onActivation'][0]['parameters']['quantity']=0;reject('cannot consume zero items','skill-application.schema.json',a)
a=fixture('application-device-computer-spike.draft.json');a['onActivation'][0]['moment']='success';reject('device consumption must occur at activation','skill-application.schema.json',a)
l=fixture('skill-difficulty-catalog.draft.json');l['lookups'][0]['kind']='inline-js';reject('scripted formula expression','skill-difficulty-catalog.schema.json',l)
# Specific manual-only effect must reject automation and source-less descriptors
ref={'effectId':'skill-challenge.antagonist','owner':'skill-challenge','moment':'success','execution':'existing-owner-authorized','parameters':{'reviewInstruction':'GM review the antagonist effect.','automation':'prohibited','sourceCertification':'pending-parameter-certification'}}
i=fixture('skill-effect-intent.draft.json');i['effect']=ref;reject('manual-only effect claimed automatic','skill-effect-intent.schema.json',i)
ref['execution']='gm-confirmed';i['effect']=ref
must(not validate('skill-effect-intent.schema.json',i),'manual-only effect must allow GM review')
# Challenge template explicit GM alternate should be legal
c=fixture('challenge-template.draft.json');c['complexityMode']='gm-custom';c['customReason']='GM intentionally customizes the target number of successes.';c['targetSuccesses']=4
must(not validate('skill-challenge-template.schema.json',c),'explicit GM-custom complexity should validate')
# Cross-record references and typed condition-fact alignment
cat=examples['skill-effect-catalog.draft.json']['effects']
ids={item['effectId'] for item in cat}
ref_schema=schemas['skill-effect-parameters.schema.json']
branch_ids=[variant['properties']['effectId']['const'] for variant in ref_schema['$defs']['typedEffectRef']['oneOf']]
config_ids=[variant['properties']['effectId']['const'] for variant in ref_schema['$defs']['challengeEffectConfig']['oneOf']]
must(len(ids)==len(cat),'unique catalog effect IDs')
must(len(branch_ids)==len(set(branch_ids))==19,'one typed branch per effect ID')
must(ids==set(branch_ids),'effect catalog matches strict effect parameter contracts')
must(len(config_ids)==16 and set(config_ids)=={x for x in ids if x.startswith('skill-challenge.')},'all 16 challenge effects have typed or explicit GM-review config')
must(examples['challenge-instance.draft.json']['templateId']==examples['challenge-template.draft.json']['id'],'live challenge references its template')
must('pilot.increase-vehicle-speed' in examples['skill-pilot.draft.json']['applications'],'skill definition references known Pilot application')
fact_rows=examples['skill-condition-fact-catalog.draft.json']['facts'];facts={f['key']:f for f in fact_rows}
must(len(facts)==len(fact_rows)==10,'unique condition facts')
for condition in examples['application-pilot-increase-speed.draft.json']['action']['conditionalAlternatives']:
 when=condition['when'];fact=facts.get(when['fact']);must(fact is not None and when['test'] in fact['allowedTests'],'fact test is supported by allowlist')
 if fact:
  pytype={'string':str,'number':(int,float),'boolean':bool}[fact['valueType']]
  must(isinstance(when.get('value'),pytype),'condition value matches fact type')
for e in cat:
 must(e['parameterSchemaId']==BASE+'skill-effect-parameters.schema.json#/$defs/typedEffectRef',e['effectId']+' has exact parameter schema ref')
 if e['parameterContractStatus']=='gm-review-only':
  must(e['defaultExecution']!='existing-owner-authorized',e['effectId']+' cannot promise automatic execution')
for item in examples['application-pilot-increase-speed.draft.json']['onSuccess']+examples['application-pilot-increase-speed.draft.json']['onFailure']:
 must(item['effectId'] in ids and item['owner']==next(c['owner'] for c in cat if c['effectId']==item['effectId']),'effect-ref ownership matches catalog')
# lifecycle is proposed -> GM decision -> owner receipt only, must not simulate apply
intent=examples['skill-effect-intent.draft.json']; decision=examples['skill-effect-decision.draft.json'];receipt=examples['skill-effect-receipt.draft.json']
must(intent['requestId']==decision['requestId']==receipt['requestId'],'requests and decisions share id')
must(intent['idempotencyKey']==receipt['idempotencyKey'],'idempotency key passes through to owner receipt')
must(intent['effect']['owner']==receipt['owner'],'requested owner matches receipt owner')
must(receipt['status']!='applied','sample must not claim real owner mutation')
# Semantic gate for no crossing table bands, conditions alone not executable
for entry in examples['skill-difficulty-catalog.draft.json']['lookups']:
 if entry['kind']=='input-bands':
  ranges=sorted((r['minimumInput'],r['maximumInput']) for r in entry['rows'])
  must(all(lo<=hi for lo,hi in ranges),'band lower <= upper')
  must(all(ranges[i][1]<ranges[i+1][0] for i in range(len(ranges)-1)),'lookup bands do not overlap')
assert set(examples)==set(links),(set(examples)-set(links),set(links)-set(examples))
result={'draftVersion':'0.2.0','metaSchemasValid':len(schemas),'positiveExampleChecks':len(links),'negativeCasesRejected':neg,'semanticAssertions':semantic,'errors':errors,'runtimeTestsPerformed':False,'notes':'Local design-only JSON Schema and semantic reference validation. Not Foundry or GitHub implementation certification.'}
(P/'tests'/'validation-results.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
sys.exit(1 if errors else 0)
```

### `tests/validation-results.json`

```json
{
  "draftVersion": "0.2.0",
  "metaSchemasValid": 14,
  "positiveExampleChecks": 16,
  "negativeCasesRejected": 36,
  "semanticAssertions": 50,
  "errors": [],
  "runtimeTestsPerformed": false,
  "notes": "Local design-only JSON Schema and semantic reference validation. Not Foundry or GitHub implementation certification."
}
```

## Checkpoint 12E — SHA-256 embedded payload manifest

The manifest is computed over the actual UTF-8 source bytes, with a single terminal newline. It provides exact file names and digests for extracting these JSON, Python, and test-result code blocks. The master is self-contained; the ZIP is a convenience copy.

```json
{
  "schemaDraft": "0.2.0",
  "designStatus": "proposed-not-approved-or-implemented",
  "repositorySnapshot": "docflowGM/foundryvtt-swse main @ 82c2b083c9a03273863c0a35a7acd59a29427740",
  "parentAuditFindings": "P0-001..P0-158",
  "sourceContentStatus": "Draft schema design; published full text still incomplete",
  "embeddedPayloads": {
    "schemas/actor-skill-state.schema.json": "83ab8c784458717dc08f0e493cb6b3f0f72ac7bcc9aa5857877afd44e31c44d6",
    "schemas/common.schema.json": "0f5085c17a7becac6592a86777495da71dd852c913d666f55c18354074417fd6",
    "schemas/skill-application.schema.json": "d6c49410362107e17091b5d36a0dc554c6d5aa89c3961d6fe9b2ba01336cf62e",
    "schemas/skill-challenge-instance.schema.json": "c169a32dd85d0028fef2232e1f4dd601232a61704046d2fa7476c96a533c7894",
    "schemas/skill-challenge-template.schema.json": "d919af95f4841fcdad96758e20bfbd4ef24c54f8d0eb8977b9cbd2e2a17e869c",
    "schemas/skill-condition-fact-catalog.schema.json": "610a560ad9776957e435e56338dbf5c6580e292d6a9e91e61d3887a114f62bdf",
    "schemas/skill-definition.schema.json": "0628e78f3494efcaf9009ee909f448d140bd1cd04e8e7d831e066c7b58c975d6",
    "schemas/skill-difficulty-catalog.schema.json": "70dce5b53fa158fe43ed524cfb00ca58bd9bb75d4cb33f1ab548afdc0acda616",
    "schemas/skill-effect-catalog.schema.json": "ed907abb5f503be3bf25ad0d1b9d60c1b7223a5ad12a64ad87005b80c83ce919",
    "schemas/skill-effect-decision.schema.json": "7593769c70fb79d07f7ec5ee22e32d4d9794d9fe757624c1b1d7a668d05d79e8",
    "schemas/skill-effect-intent.schema.json": "7b82b67b6c2e125021775e090a2c2e6a0d35d33d80a217106ba3f4b1255f0868",
    "schemas/skill-effect-parameters.schema.json": "592dc194cc2894c1a1389bc38f9d8dc3b67e0162091e0f5d6ae85d16e1753349",
    "schemas/skill-effect-receipt.schema.json": "f543254ef77a09469e09ae1ef65d4c62781355b1777a260478c4f10cd393c880",
    "schemas/skill-rule-grant.schema.json": "0fa34764a9923eddeefee30ffad84036ddaa2ff23dd6150ea25851ad5372d38b",
    "examples/actor-skill-state.draft.json": "eed2dbc87e91ba1c065279f03c86f7e7834a81df602dbc39f43157804f014b89",
    "examples/application-climb-accelerated.draft.json": "2394eeb1f5852ac5e67eb3852c9772e9c080df878800ea13cbbce8a35bafc792",
    "examples/application-device-computer-spike.draft.json": "f6261a4439287c5b7b3f36c9674489473ec03fb35d7707dc7217661576c92952",
    "examples/application-pilot-increase-speed.draft.json": "aad6992d80596a627090d8a0c9459fdf43457aa25d8abfa13e664045820d4cb7",
    "examples/application-procedure-environmental-adaptation.draft.json": "49db87e026132a5f266f3a0269981099448530725abffa18382ce08bbbebb4a1",
    "examples/challenge-instance.draft.json": "5bc09b15d6e95a7a6074e700500ff4a6a465885c5be334343fdd4f14afd7b0cf",
    "examples/challenge-template.draft.json": "b694e3a1c2ce642df576e625664c521c5b696c121f2ec1d988d1aac9012c3496",
    "examples/grant-near-human-empath-untrained.draft.json": "1aed4e9f50951d7c5867d3c405c3fd70a0e9e1d8b30dfec41c5073fde1fc98e9",
    "examples/grant-near-human-empath.draft.json": "6d58b0a09f904f595a30b51a2db6aeef594e7d6125079abdf0659c1202d10967",
    "examples/skill-condition-fact-catalog.draft.json": "51eb89b63b4f01706b71e8f37008d2dfbdb28d08d195eb1f68c29d3c00fd2779",
    "examples/skill-difficulty-catalog.draft.json": "f1eafd93ffade786124c8e941f8d42d62e4b5d159be2f954f6cebd4352bf7646",
    "examples/skill-effect-catalog.draft.json": "b01e16d253e3a8c63e92b13dc25503c2776356f02612f7776be63214127abefa",
    "examples/skill-effect-decision.draft.json": "e133d9254450d2d18e3d9296b4b9161be5dc5cd125fa3ec6a0ec9cab0c5083e8",
    "examples/skill-effect-intent.draft.json": "8d7dc7cc22f586a04981391245c942e7ac1e42d4c0ac7fec890ded590a481479",
    "examples/skill-effect-receipt.draft.json": "deade456a07268dcaa84661daa1546334e2967df573520e24de1de003498cd89",
    "examples/skill-pilot.draft.json": "37bf1d7f732636bc249d55bda3119275a6bceeaef35e7b98d6551ae79063e4dd",
    "tests/validate_v02.py": "5bb4f6a9ebb1fb0e7010138a35a06eac1571facbf3a3d65551eaa21b9751bb3e",
    "tests/validation-results.json": "8e7ed42d519499f15f1b9993aec5301150812bf4f937b2c1792d62eda51e95cd"
  },
  "recordCounts": {
    "schemas": 14,
    "examples": 16,
    "validatorScripts": 1,
    "validationResults": 1
  },
  "validatorResults": {
    "draftVersion": "0.2.0",
    "metaSchemasValid": 14,
    "positiveExampleChecks": 16,
    "negativeCasesRejected": 36,
    "semanticAssertions": 50,
    "errors": [],
    "runtimeTestsPerformed": false,
    "notes": "Local design-only JSON Schema and semantic reference validation. Not Foundry or GitHub implementation certification."
  },
  "clockPolicy": "GM controls passage of time and challenge countdowns; published durations are metadata."
}
```

### Approval gate and carry-forward

The user has authorized **continued design and audit**, not production implementation. Maintain 158 prior findings and 126 previously proposed runtime regression tests as their previous checkpoint totals; the 36 negative design checks and 50 semantic design assertions above are **not** additive Foundry test counts. Next work: certify per-effect source parameters and required V2 owner APIs; classify every known extra use; then submit schema release decisions and exact cutover tests for approval. **No migrations, shims, source-code edits, commits, or pushes.**

<!-- SWSE_SCHEMA_CHECKPOINT_12_V02_END -->

---

---

<!-- SWSE_SCHEMA_CHECKPOINT_13_V03_BEGIN -->
# Checkpoint 13 — V2 Cross-Domain Skill Interaction Contract v0.3.0 (2026-11-23)

**STATUS: PROPOSED, READ-ONLY DESIGN; NOT PRODUCTION APPROVAL.** This continuation incorporates the explicit user vision: ship repairs, light-object Force use, item palming, lightsaber construction and talent-powered Persuasion are all **Skill Interactions following one entry contract**. Their source rules, check authorities and effects remain specialized. This checkpoint contains the full machine-readable schema files **inline** and is the current proposed design authority, superseding v0.1/v0.2 designs for future review. It does not add any P0 defect, change any existing GitHub code, create a migration, or certify Foundry runtime results.

## Checkpoint 13 — Executive design conclusion

- **One `SkillInteractionContract`** is the intake for any skill-mediated task, whether triggered by a sheet, feat, talent, item, Force action, Workbench, Garage, Shipyard, or GM.
- **Not one mechanic:** the contract distinguishes actor skill, device, Force power, ability, attack, GM-entered, multi-stage, and no-roll interactions, while delegating check math to its existing authority.
- **No arbitrary state writes:** check results route to GM adjudication, a registered domain-owned capability or the existing workflow; ship repairs target vehicle authority, droid repairs target droid authority, consumption targets equipment, construction targets lightsaber equipment/workbench.
- **Source legality:** printed rule, official errata and scoped feat/talent/species grants control who can use a rule. A talent using Persuasion is still resolved as a Persuasion check; it does not get a new talent calculator.
- **Eight fixture scenarios:** repair starship, move thrown light object, palm item, construct lightsaber, synthetic talent + Persuasion, repair droid, Computer Spike device check, synthetic passive feat with no roll.
- **GM time remains sovereign:** use action cost for action economy, and published elapsed hours/days/durations as displayed metadata. Only GM-authorized steps record passage of time; no automatic clock ticks.
- **Snapshot:** `docflowGM/foundryvtt-swse` `main` @ `82c2b083c9a03273863c0a35a7acd59a29427740`; no runtime tested and no pushes.

### Checkpoint 13 numbers (design-test results only)

| Check | Verified count |
|---|---:|
| JSON Schema documents | 22 |
| Positive fixtures validated | 35 |
| Invalid-shape examples rejected | 75 |
| Semantic design assertions | 153 |
| Foundry or multi-client runtime tests | **0** |

The original **158 audit findings and 126 proposed Foundry regression tests** retain their previous numbering. These design validation numbers are not additive runtime tests. Proposed decisions SCHEMA-D017–D030 are in the specification below and remain unapproved.

## Checkpoint 13A — Complete source design specification

### `README.md`

```markdown
# SWSE Skills V2 — Cross-Domain Schema Design v0.3.0

**Design only · Not an implementation · No GitHub changes**

The package extends v0.2 into one central SkillInteractionContract plus reusable V2 skill/workflow contracts for feats, talents, Workbench, Droid Garage, Shipyard, droids, vehicles/starships, crafting, recovery, combat, Force and Skill Challenges.

- `SCHEMA_DESIGN_SPEC_v0_3.md`: authority, owner-routing, examples, risks and proposed approvals.
- `schemas/`: 22 JSON Schema Draft 2020-12 files (14 retained/extended plus 8 new cross-domain contracts).
- `examples/`: 35 validated demonstration records, **NOT** a production dataset or sourcebook certification.
- `tests/validate_v03.py`: self-contained structural plus cross-record semantic checks.
- `tests/validation-results.json`: counts and current design-only test results.
- `EMBEDDED_SOURCE_MANIFEST.json`: SHA-256 manifest matching the full Markdown appendix.

Run `python tests/validate_v03.py` from the package root with `jsonschema` and `referencing` installed.

**Important:** The owner-capability catalog lists read-only verified repository exports but labels each API `api-observed-static` or `design-only`, not `runtime-certified`. No schema can independently guarantee permissions, rollback, multi-client synchronization, printed source legality or physical facility availability. **GM controls in-world time.** No migrations, shims or legacy crosswalks are part of this proposal.
```

# SWSE Foundry VTT v13 — Skill Ecosystem V2 Schema Design v0.3.0

**Status:** Proposed architecture; not approved for production or a schema cutover.  
**Read-only repository:** `docflowGM/foundryvtt-swse`, `main` at `82c2b083c9a03273863c0a35a7acd59a29427740`.  
**Cumulative audit:** Findings P0-001 through P0-158; earlier schema checkpoints v0.1 and v0.2 remain part of the rolling audit.  
**User policy DECISION-001:** Published action costs, elapsed work, durations and frequency are visible metadata. The GM adjudicates elapsed in-world time, including shipyard projects, droid work, skill challenges, regimens and ongoing effects. Do not auto-advance the world clock.

## 1. Architectural conclusion

**Skills are a cross-system rules substrate, not an engine allowed to take ownership of every system that uses them.** A single skill check may authorize, influence, or contribute evidence to a process owned by Combat, Modifications, Vehicle Installation, Droid Customization, Equipment, Economy, Medical, Force, or Skill Challenges. Feats, talents, species, backgrounds, classes, items, crew assignments and environmental circumstances may modify that check or its permission. They do **not** gain the ability to write unrelated game state merely because they influence a skill.

Build **one canonical Skill Definition and Application model**, **one typed Rule Grant model**, and **a reusable Skill Workflow contract** composed of existing domain capabilities. Do not build separate new Mechanics, Tech Specialist, shipyard, garage, droid construction, or vehicle-skill calculators. Do not replace existing canonical item, ship, droid, modification, feat/talent, Force, store, or damage schemas with a monolithic skill document.

The target structure is:

```text
Canonical published skill / application / feat / talent / species / equipment grant
  -> Rule identity + provenance + requirements + check/action/time semantics
  -> Workflow template (only if a multi-stage or cross-domain process is needed)
  -> Context bindings: operator != owner != payer != asset != assistant != GM
  -> Registered owner preflight / source and host legality / quote / permissions
  -> Existing check authority, or explicitly GM-entered reviewed outcome
  -> Effect proposal (no direct mutations)
  -> GM decision / separately certified owner authorization
  -> Existing owner transaction or job ledger; owner returns a receipt
  -> Live workflow references the owner result; never becomes another ledger
```

This is a **design contract**, not an indication these arrows are implemented today.

## 2. All 22 schema documents

### Retained and versioned from v0.2 — 14

| Schema | Responsibility |
|---|---|
| `common.schema.json` | Identifiers, source/errata evidence, requirements, conditions, check difficulties, action costs, GM duration metadata |
| `skill-definition.schema.json` | All 25 core skill identities, including seven distinct Knowledge specializations |
| `skill-application.schema.json` | Individual uses; optional cross-workflow references added in v0.3 |
| `skill-rule-grant.schema.json` | Class, feat, talent, species, background, item and other narrowly scoped permissions, modifiers, rerolls and substitutions |
| `actor-skill-state.schema.json` | Trained/Focused selections and entitlement references, not calculated bonuses |
| `skill-challenge-template.schema.json` | Canonical challenge checks and complexity, distinct from live progress |
| `skill-challenge-instance.schema.json` | GM-owned successes, failures, participants, decisions, time and history |
| `skill-condition-fact-catalog.schema.json` | Facts with named owners, permitted comparisons and unknown policies |
| `skill-difficulty-catalog.schema.json` | Source-backed formula/table *data* only, not arbitrary scripts |
| `skill-effect-catalog.schema.json` | Known typed effect identities, owner, certification and execution disposition |
| `skill-effect-parameters.schema.json` | Strictly discriminated parameter branches (v0.2 effect certification remains pending) |
| `skill-effect-intent.schema.json` | Proposed owner-bound effect with idempotency identity, never a write |
| `skill-effect-decision.schema.json` | Explicit GM authorization or rejection |
| `skill-effect-receipt.schema.json` | Actual owner-produced status, transaction evidence and deduplication proof |

### Added in v0.3 — 8

| Schema | Responsibility |
|---|---|
| **`skill-owner-capability-catalog.schema.json`** | Allowlist of existing, observed or proposed domain operations; evidence and readiness kept distinct |
| **`skill-operation-context.schema.json`** | Operator, assistant, owner, payer, target/asset, crew and GM bindings; display context is not proof of authority |
| **`skill-facility-capability.schema.json`** | Separate the Workbench/Garage/Shipyard *UI surface* from physical tools, access, work sites and published bonus grants |
| **`skill-resource-obligation.schema.json`** | Typed credits, kits, materials, slots, emplacement points, droid hosts, mounts, licenses, fuel, consumables and other requirements |
| **`skill-workflow-template.schema.json`** | Ordered, reusable skill check / owner gate / GM review / owner operation stages for cross-domain work |
| **`skill-workflow-instance.schema.json`** | Live progress and links to canonical job records and receipts, without duplicating owner ledgers |
| **`skill-operation-plan.schema.json`** | Proposed steps, owner capabilities, revisions, resource claims, transaction scope and compensation posture; never executable by itself |
| **`skill-interaction-contract.schema.json`** | Central skill-mediated invocation facade shared by direct skill use, Force application, feat/talent trigger, equipment use and multi-stage crafting; delegates checks and outcomes to existing V2 owners |

The new structures are deliberately **not separate schemas for each feat, talent, ship, droid, workshop, skill or modification**. New published uses generally become new *records* using existing contracts; new domain operations require a registered capability and a certified owner integration.


## 2A. Central interaction contract — user-directed design principle

**One entry contract, many source-rule variants.** The `skill-interaction-contract.schema.json` is the one normalized *invocation description* that every skills-related entry point will eventually consume. A character sheet, feat/talent button, Force application, Workbench, Garage or Shipyard provides a contract identity plus verified runtime context. **The contract is not a new dice engine, not a new transaction service, and not the item/ship/droid schema.** Source-of-truth skill application, rule grant, Force power, feat/talent and owner data remain separately versioned and referenced.

Contract lifecycle:

```text
Player or GM action / feature trigger
  -> ONE SkillInteractionContract (source identity + invocation)
  -> bind operator / target / owner / asset / payer / crew / GM via context authority
  -> resolve legal availability from canonical applications + scoped feat/talent/grant rules
  -> zero / one / staged checks (existing actor skill, Force power, device, attack, ability or GM entry)
  -> resolve outcome (check only; GM-adjudicated; owner effect; or multi-step workflow)
  -> if state change: owner validation, authorization, native transaction / job, owner receipt
  -> publish result with exact provenance, applied/blocked/indeterminate status
```

**Concrete user acceptance scenarios (all are design-only, not implemented):**

| Invocation | Check source | Result owner | Fixture |
|---|---|---|---|
| Repair a damaged starship | Mechanics → repair-object application | Vehicle maintenance/HP authority | `interaction-repair-ship.draft.json` |
| Move a light thrown object | Trained Use the Force → Jedi Academy readied catch-and-redirect variant | Force/combat + GM | `interaction-move-light-object.draft.json` |
| Palm a hand-sized object | Stealth Sleight of Hand opposed by observers' Perception | GM; equipment/inventory only if a transfer actually occurs | `interaction-palm-item.draft.json` |
| Construct a lightsaber | Use the Force construction check initiated by the Jedi feature | Lightsaber equipment/workbench workflow | `interaction-construct-lightsaber.draft.json` |
| Use a talent to trigger Persuasion | Talent identity + existing Persuasion check | Published talent rider, once source certified | `interaction-talent-persuasion.synthetic.json` (**fictional talent fixture**) |
| Repair a droid | Mechanics → repair-droid application | Droid maintenance/HP authority | `interaction-repair-droid.draft.json` |
| Activate a Computer Spike | **Device-generated** check, not the operator's skill modifier | Equipment consumption + Use Computer outcome | `interaction-computer-spike.draft.json` |
| Passive feat modifies eligibility | **No extra roll**; source-scoped grant on a future check | Skill authorization / modifier path | `interaction-feat-passive.synthetic.json` (**fictional feat fixture**) |

**Important rules distinctions:**

- The **Jedi Academy Move Light Object** fixture illustrates the printed catch-and-redirect skill application (printed p. 10); it does **not** silently stand in for the separate *Move Object* Force power or assert that all object movement uses that rule.
- **Lightsaber construction** is a class-feature-driven workflow and uses a published Use the Force check, with kind/crystal/accessory choices per *Jedi Academy Training Manual* printed p. 54. There is **not** a mandatory arbitrary Mechanics check inserted by our schema.
- **Starship Repair Object** is under Core Mechanics printed p. 70; damage repair/condition outcomes are delegated to vehicle authority after check eligibility and GM time adjudication. **Sleight of Hand** is Core printed p. 73. Source record IDs shown in examples remain *proposed IDs* until final canonical registry reconciliation.
- Feats and talents may grant a new use, replace the source skill, add a scoped modifier or trigger a post-check rider, but they do **not** automatically add a second roll or bypass source prerequisites.
- `checkPlan.mode` supports `none`, `single` and `staged`. Each check declares its own owner (`existing-skill-roll`, `existing-device`, `existing-force-power`, `existing-ability-roll`, `existing-combat-attack`, or `gm-reviewed-entry`) and points to a published application/rule instead of defining another DC formula.
- `resultRoute` is exactly one of `check-only`, `gm-adjudicated`, `owner-effect`, or `workflow`. If it mutates state, it must route through a **registered existing/certified owner capability** with authorization and idempotent receipt. A design-only planned capability such as `vehicle.record-repair-result` is *not* a claim that a production API currently exists.
- Users do not need separate Mechanics/Persuasion/Force/Stealth interaction schemas, and Workbench, Garage and Shipyard are not sources of automatic bonuses merely because their screens are open.

**Design acceptance gates:** The 8 fixtures must validate against the same central JSON Schema; the check source and named application must agree; owner capabilities must resolve to an explicit allowlist; an unsupported condition must fail closed; an interaction must be unable to write actor/item/vehicle document paths; a passive feat must not invent a roll; unknown/GM-owned elapsed time must never automatically advance. These are offline design checks only.

### Exact code boundaries for future execution

- Character skill check: `scripts/rolls/skills.js` consumes existing derived skill total and equipment/feat modifiers. No new calculator.
- Application discovery: `scripts/utils/extra-skill-use-registry.js` is sheet-facing. `scripts/engine/skills/extra-skill-use-registry.js` currently serves feat eligibility only; do not assume they are one implemented runtime registry.
- Rule source and authorization: `scripts/engine/skills/skill-enforcement-engine.js`, `scripts/engine/skills/skill-feat-resolver.js` and source-scoped feats/talents must be reconciled before dispatch.
- Vehicle/ship repair: identify and certify the actual vehicle HP/condition write owner; `vehicle.record-repair-result` is *new design metadata*, not an existing export.
- Droid repair: identify the real HP/persistent-condition droid owner; Garage customization is for components and is not automatically a repair service.
- Lightsaber: reuse existing lightsaber/workbench construction authority, validate crystal and construction rules; do not infer installation readiness.
- Equipment consumables: `scripts/engine/equipment/equipment-skill-hook-resolver.js` has a consumption helper but the general skill roll intentionally does not consume items; this remains a separate activation/owner transaction.
- Cross-asset/payer billing: `TransactionEngine.executeAssetCustomizationTransaction` must remain the native transaction coordinator for the operations it actually supports; no global cross-owner atomicity is assumed.

**Proposal SCHEMA-D027:** approve one SkillInteractionContract as the common entry and result-routing interface for all skill-mediated actions. **SCHEMA-D028:** specialize per check authority and source entitlement, not per skill name. **SCHEMA-D029:** feat/talent/Force/item triggers cannot bypass the applicable domain's success rules or state owner. **SCHEMA-D030:** reference this contract consistently from future sheet, workbench, garage and shipyard adapters without replacing their canonical data or ownership ledgers. All four are design proposals pending approval.

## 3. How the wide ecosystem fits

| System / feature | Skill-side responsibility | Owner that MUST still own final behavior |
|---|---|---|
| **Feats / talents** | Precondition grants, training/Focus, application-scoped bonuses, rerolls, substitutions, alternate action cost, workflow eligibility | Feat/talent authorities for possession/prerequisites/uses; appropriate owner for resulting action |
| **Core skill checks** | Published check rule and skill permission; roll context and typed result | Existing derived calculator / RollCore / SkillEnforcementEngine; no replacement calculator |
| **NPCs / chargen / multiclass / prestige** | Training entitlements, class skill grants, exceptions and selections | Progression framework, class/feat/species authorities and actor state owners |
| **Weapons / armor / general Workbench** | Mechanics or related check when published, qualifying feat/talent and station/tool metadata | Modification V2 install service, item schema, slot authority, equipment hooks and transaction service |
| **Droid Garage / droid build** | Distinct Mechanics/Use Computer/Treat Injury procedures when canonical; crew/owner/payer/host context | DroidCustomizationEngine, droid component source/host/installation authorities |
| **Shipyard / ship building** | Published Mechanics or other completion check; technician, GM work-period input, tool requirements | VehicleInstallationService, installation job ledger, EP/mount/source certification and commerce transaction |
| **Vehicles / starship operation** | Pilot, Mechanics, Use Computer and combat-related checks, station/crew context | Vehicle, crew, attack/defense, weapon-mount and damage authorities |
| **Shopping / credits / consumables** | Item prerequisites, skill-based appraisal or authorization as applicable | Economy/TransactionEngine/LedgerService/equipment inventory; NEVER the skill check itself |
| **Medical / repair / recovery** | Treat Injury, Mechanics or special use; action/time and target legality | Medical/combat healing, actor HP/condition and droid repair authorities |
| **Force applications / regimens** | Use the Force checks, training/Force exceptions, procedure metadata | Force power, regimen, actor and GM time authorities |
| **Hazards / environments** | Detect/avoid/prepare and context-dependent DCs; source-backed hazard defense rules | Hazard/vehicle/equipment/actor defense authority and GM adjudication |
| **Skill Challenges** | Contributing check role, participation, Aid Another and GM-reviewed outcomes | SkillChallengeEngine/Store and the GM's tracker decisions |

A surface name is an *entry point*, not a mechanical license. The Garage app does not grant a workshop skill bonus, the Shipyard screen is not proof a physical shipyard exists, and an actor owning a document does not prove in-world property ownership.

## 4. Current repository evidence: read-only, not runtime certification

The table below references verified source files/method names at the pinned snapshot. An observed export is not automatically an approved cross-domain API.

| Capability | Observed repository authority | Boundary |
|---|---|---|
| Canonical actor skill roll | `scripts/rolls/skills.js` → `rollSkill` | Existing permission, derived math and roll remain primary. |
| Vehicle job stages | `scripts/engine/vehicles/vehicle-installation-service.js` → `VehicleInstallationService.startJob`, `logWorkDays`, `recordCheck`, `gmCompleteJob` | Existing job and installation ledger, EP reservations, GM-controlled work stages. |
| Droid preview/apply | `scripts/engine/customization/droid-customization-engine.js` → `DroidCustomizationEngine.previewDroidCustomization` and `applyDroidCustomization` | Published host/source/cost gates, asset owner vs payer, native transaction. |
| Workbench modification review | `scripts/engine/customization/modification-v2-runtime/modification-install-service.js` → `reviewProvisionalInstall` | **Provisional source blockers remain**. Presence of `installProvisionalUpgrade` does not confer production selectability. |
| Tech Specialist | `scripts/engine/customization/tech-specialist-modification-service.js` → `TechSpecialistModificationService` | A distinct feat-driven modification procedure, not synonymous with generic upgrade installation. |
| Vehicle host/slot compatibility | `scripts/domain/vehicles/vehicle-slot-governance.js` → `VehicleSlotGovernanceEngine` | Slot and host legality remain vehicle-owned. |
| Credits + asset mutation | `scripts/engine/store/transaction-engine.js` → `TransactionEngine.executeAssetCustomizationTransaction` | Native wallet/asset transaction, not general multi-owner global ACID. |
| Asset authorization | `scripts/ui/shell/AssetBaySurfaceService.js` → `assetOwnershipEvidence` / `assetModifyAuthorization` | Display access is not in-world ownership; contradictory owner evidence fails closed. |
| Equipment skill hooks | `scripts/engine/equipment/equipment-skill-hook-resolver.js` | Gear-granted modifiers vs activation/consumption are distinct; current plain roll does not automatically consume gear. |
| Skill Challenge | `scripts/engine/skill-challenges/SkillChallengeRules.js`, `SkillChallengeEngine.js`, `SkillChallengeRollAdapter.js` | GM-confirmed challenge progress; challenge template and live scene state separate. |

**Notably:** `VehicleInstallationService.install` currently delegates to the GM instant-install path; the intended normal source procedure instead involves starting a job, logging GM-approved work, recording a check and completing through owner logic. Do not route an ordinary shipyard job through instant installation just because it is an existing export.

**Modification V2 blockers:** `docs/audits/modification-v2-runtime-schema.md` and `modification-install-service.js` distinguish SOURCE_VERIFIED from MECHANIC_SPECIFIED, IMPLEMENTED, OFFLINE_TESTED and FOUNDRY_TESTED. The schema must not collapse those states into a vague `valid` flag, nor bypass pending register decisions. In the v0.3 example, the provisional installer is explicitly `source-blocked`.

**Transaction scope:** TransactionEngine describes snapshot/rollback for specific asset/wallet operations, but same-client coordination limits exist and not every multi-system operation shares an atomic transaction. The v0.3 plan records `transactionCertification` separately from a selected coordination approach. If a commit result is indeterminate, it must not be reported as a successful rollback.

## 5. Reusable workflow stages, not a new crafting subsystem

A workflow template can contain four types of stages:

1. **Owner gate:** authoritative source legality, host/mount/slot/EP, component prerequisites, item availability, access, or quote checks.
2. **Skill/check step:** references exactly one canonical application where relevant and the existing roll/ability/Force/attack authority. Rolls may be actor-owned, device-owned or GM-entered; check types are not silently interchangeable.
3. **GM review:** confirms narrative outcomes, source-blocked cases, physical access, material questions, or passage of published time.
4. **Owner operation:** references a certified domain capability. It may not include arbitrary JSON patches, direct document paths or user-scripted effect code. Exactly-once and authorization evidence are required.

A published task can be simple (one check) or staged (preflight → quote → time → check → installation). **Do not create extra checks** where printed mechanics require none. For example, the Garage example does not invent a universal Mechanics roll for every droid component. Conversely, a particular droid or ship installation rule may require a Mechanics check and must not skip it.

No workflow duplicates `system.installedSystems`, certified vehicle installation ledgers, droid component identities, inventory quantities, credit balances, or native job statuses. Its live state only carries references, GM entries, decisions, and owner receipts.

### Illustrative Workbench

`examples/skill-workflow-template-workbench.draft.json` is a *held* proposed feat/skill integration. It references a Mechanics installation application still requiring identity/rule certification and the provisional modification path blocked under relevant decisions. It cannot make that service production-selectable.

### Illustrative Droid Garage

`examples/skill-workflow-template-garage.draft.json` delegates compatibility and transaction behavior to DroidCustomizationEngine. It models owner, payer and asset separately, rather than debiting the droid's own balance by default.

### Illustrative Shipyard

`examples/skill-workflow-template.draft.json` references the existing VehicleInstallationService stages. Its sample resource quote capability is `vehicle.quote-installation` with **design-only** status. This is a proposed adapter on top of current vehicle planners, *not* an existing certified callable method. GM work time uses the owner job stage, not `setTimeout` or world-time ticks.

### Feat and talent examples

`grant-feat-workflow-entitlement.draft.json` shows a feat with a *workflow-scoped* permission, not a universal Mechanics boost. `grant-talent-workflow-entitlement.synthetic.json` is explicitly **synthetic schema coverage** and does *not* claim a published talent grants its illustrated ability. Actual feat/talent entries must be sourced and reviewed one by one.

## 6. Resource and operation contracts

Resources are obligations owned by someone else: `credits`, `inventory-item`, `parts`, `tools`, `emplacement-points`, `modification-slots`, `mount`, `droid-host`, `work-facility`, `crew-position`, `labor`, `license`, `blueprint`, `fuel`, `ammunition`, `force-point`, or another certified rule resource.

- `owner-quote` references a **quote** capability. This never supplies a fabricated zero price.
- `published-fixed` requires the amount **and** source identity.
- `gm-ruling` is explicitly review-only; unknown prices do not silently become free.
- `not-specified` cannot carry a numeric amount until resolved.
- An operation proposal cannot directly deduct credits, reserve EP, install a component, change defense or spend a Force Point. Those changes belong to their owner.
- The owner/payer relationship must be validated independently of Foundry document permission and display names.
- Native jobs may hold capacity/EP across a GM-controlled period. The workflow references reservations without generating a second EP calculation.
- On failure, the source rule's cost, retries, destroyed parts, item consumption and cleanup behavior must be resolved by the owner or GM; no universal refund rule is assumed.

## 7. Strict no-automation boundaries

**Permanent policy:** Published elapsed time and duration never cause world-time or challenge-clock advancement. GM may record work days, rest completion, time passing and challenge countdown changes; metadata remains visible and action economy requirements remain enforceable.

**Authorization:** Neither a UI button, schema document, `source-reviewed` flag, GM-only rule definition nor an `applied` preview is a substitute for an actual authorized owner transaction and receipt.

**Cross-domain failure:** A payer debit and asset installation must use an existing certified transaction *for the exact operation*. Never assume generic atomicity across independent medical, droid, starship, feat and equipment writes. An indeterminate result stays indeterminate pending owner reconciliation.

**Source blockers:** A provisionally runnable developer path is not a production-certified rule. No migration, shim, alias crosswalk or bypass of pending modification source decisions is authorized by v0.3.

## 8. Schema v0.3 release gates

The 22 schemas use Draft 2020-12 and validate 35 examples, including three workflow templates and a synthetic talent case. An intentionally strict semantic layer checks more than JSON shape: the capability ID exists, a resource quote references a quote operation, step dependencies resolve, source unknowns are held, GM-time policy is preserved, the sample provides separate owner/payer/asset roles, and no observed static API is labeled runtime-certified.

`sourceStatus` and `contentCertified` are independent of `ownerCertification` and `releaseStatus`. Source-ready requires evidence and no unresolved source rule IDs; runtime-ready additionally requires owner runtime certification. Neither state has been achieved for the proposed workflow records.

**Production acceptance tests still required (not executed):**

- [ ] A feat modifies only its permitted application / workflow, and talent grants do not duplicate feat effects.
- [ ] Class skill, trained-only and errata-corrected Jedi eligibility use one authority.
- [ ] Skill roll, device roll, ability check, Force-power check and attack check use their rightful owners.
- [ ] Operator/crew/assistant, asset owner, payer, GM and Foundry document owner are resolved independently and cannot be spoofed by UI context.
- [ ] Workbench, Garage and Shipyard surface access never grants a physical tool/facility bonus.
- [ ] Canonical workstation/tool bonuses apply only with a source-certified, contextual Rule Grant.
- [ ] Droid source/host/ledger constraints and vehicle slots, mounts and EP reservations cannot be bypassed by a successful Mechanics roll.
- [ ] Money is quoted by the correct owner; zero/missing quote is not inferred; asset and wallet are charged correctly.
- [ ] A shipyard job references native work-day and installation-check records, supports GM advancement only, and preserves its existing outcome/retry logic.
- [ ] Double-click, replay, stale revisions, interrupted writes and multi-client proposals cannot produce duplicate installations or credit charges.
- [ ] Owner receipts and reconciliation distinguish applied, rejected, duplicate, failed, and indeterminate outcomes.
- [ ] Every unimplemented domain capability and every unresolved source rule fails closed.
- [ ] Foundry v13 integration tests verify actor reload, vehicle/droid job reload, role/security checks, real owner transactions and rollback/reconciliation behavior.

**Design validation:** see `tests/validation-results.json`. These checks are NOT additions to the preexisting audit's 126 proposed Foundry regressions, and do NOT prove live Foundry or multi-client safety.

## 9. Proposal decisions for user review

- **SCHEMA-D017:** Adopt owner-capability registration and evidence before cross-domain skill dispatch.
- **SCHEMA-D018:** Separate actor operating a skill, in-world asset owner, payer, crew/assistant, GM and Foundry document permission.
- **SCHEMA-D019:** Implement reusable workflow stages with strict links to existing applications and domain services, never generic JSON updates.
- **SCHEMA-D020:** Distinguish UI Workbench/Garage/Shipyard from physical facilities, tools and their source-backed bonuses.
- **SCHEMA-D021:** Model credit, material, tool, slot, EP, mount, license and other resources as owner-evaluated obligations, not static skill-owned costs.
- **SCHEMA-D022:** Preserve canonical item/droid/vehicle job ledgers; skill workflow instances store references and GM decisions only.
- **SCHEMA-D023:** No implied all-system atomicity. Gate execution and compensation on real native transaction certification, idempotency and stale-state validation.
- **SCHEMA-D024:** Feats/talents can affect application permissions, check math, workflow eligibility and requirements through typed source-backed grants; they cannot independently mutate assets.
- **SCHEMA-D025:** Allow future certified workflows only after full source evidence, no pending rule refs, owner API certification and Foundry regression acceptance.
- **SCHEMA-D026:** Embed the **full v0.3 source files** (22 schemas, 35 example records, validation script and results) in the cumulative master audit; verify exact-file hashes.

**All v0.3 decisions, including SCHEMA-D027 through SCHEMA-D030, are proposed**, not user-approved implementation instructions. This document does not authorize production code, packs, world writes, migrations, shims, GitHub commits or pushes.

## Checkpoint 13B — All 22 machine-readable JSON Schemas

Each fenced JSON block below reproduces the exact standalone schema bytes. `$id` URLs are local logical schema identifiers; they do not imply an external hosting endpoint.

### `schemas/actor-skill-state.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/actor-skill-state.schema.json",
  "title": "Actor-owned persisted skill selections; no derived check totals",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "skills": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "skillKey": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
          },
          "trained": {
            "type": "boolean"
          },
          "focused": {
            "type": "boolean"
          },
          "selectedAbility": {
            "type": "string",
            "enum": [
              "str",
              "dex",
              "con",
              "int",
              "wis",
              "cha"
            ]
          },
          "miscAdjustment": {
            "type": "number"
          }
        },
        "required": [
          "skillKey",
          "trained",
          "focused"
        ]
      }
    },
    "grantReferences": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "houseRuleMode": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "uniqueItems": true
    }
  },
  "required": [
    "schemaVersion",
    "skills",
    "grantReferences",
    "houseRuleMode"
  ]
}
```

### `schemas/common.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/common.schema.json",
  "title": "SWSE skill schema primitives v0.2",
  "$defs": {
    "skillKey": {
      "type": "string",
      "pattern": "^[a-z][a-zA-Z0-9]*$"
    },
    "ruleId": {
      "type": "string",
      "pattern": "^[a-z][a-zA-Z0-9-]*(?:[.][a-z][a-zA-Z0-9-]*)+$"
    },
    "source": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "book": {
          "type": "string",
          "minLength": 2
        },
        "printedPage": {
          "type": "integer",
          "minimum": 1
        },
        "section": {
          "type": "string",
          "minLength": 1
        },
        "authority": {
          "type": "string",
          "enum": [
            "published",
            "official-errata",
            "supplement",
            "house-rule"
          ]
        },
        "referenceUrl": {
          "type": "string",
          "format": "uri"
        },
        "note": {
          "type": "string"
        }
      },
      "required": [
        "book",
        "printedPage",
        "authority"
      ]
    },
    "provenance": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "sources": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/source"
          },
          "minItems": 1
        },
        "certification": {
          "type": "string",
          "enum": [
            "draft",
            "source-reviewed",
            "errata-reconciled"
          ]
        },
        "auditFindings": {
          "type": "array",
          "items": {
            "type": "string",
            "pattern": "^P0-[0-9]{3}$"
          },
          "uniqueItems": true
        }
      },
      "required": [
        "sources",
        "certification"
      ]
    },
    "text": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "summary": {
          "type": "string",
          "minLength": 8
        },
        "rulesText": {
          "type": "string",
          "minLength": 1
        },
        "rulesTextStatus": {
          "type": "string",
          "enum": [
            "pending-verbatim-certification",
            "verified-paraphrase",
            "source-certified"
          ]
        }
      },
      "required": [
        "summary",
        "rulesTextStatus"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "rulesTextStatus": {
                "const": "source-certified"
              }
            }
          },
          "then": {
            "required": [
              "rulesText"
            ]
          }
        }
      ]
    },
    "condition": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "fact": {
          "enum": [
            "actor.crewRoleVerified",
            "actor.hasGrant",
            "actor.isDroid",
            "actor.skillTrained",
            "asset.canModify",
            "asset.ownerVerified",
            "challenge.isActive",
            "droid.componentHostEligible",
            "droid.installationSourceClear",
            "equipment.hasAvailableItem",
            "equipment.toolPresent",
            "facility.accessAuthorized",
            "facility.capabilityAvailable",
            "hazard.environmentKind",
            "modification.hostEligible",
            "modification.sourceCertified",
            "roll.margin",
            "scene.isCombat",
            "target.isWilling",
            "transaction.snapshotCurrent",
            "vehicle.emplacementPointsAvailable",
            "vehicle.jobActive",
            "vehicle.mountCompatible",
            "vehicle.movementMode",
            "wallet.fundsAvailable"
          ]
        },
        "test": {
          "type": "string",
          "enum": [
            "equals",
            "not-equals",
            "at-least",
            "at-most",
            "is-true",
            "is-false",
            "has-grant",
            "exists"
          ]
        },
        "value": {
          "type": [
            "string",
            "number",
            "integer",
            "boolean",
            "null"
          ]
        },
        "unknownPolicy": {
          "type": "string",
          "enum": [
            "block",
            "gm-review",
            "no-effect"
          ]
        }
      },
      "required": [
        "fact",
        "test",
        "unknownPolicy"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "test": {
                "enum": [
                  "equals",
                  "not-equals",
                  "at-least",
                  "at-most",
                  "has-grant"
                ]
              }
            },
            "required": [
              "test"
            ]
          },
          "then": {
            "required": [
              "value"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "test": {
                "enum": [
                  "is-true",
                  "is-false",
                  "exists"
                ]
              }
            },
            "required": [
              "test"
            ]
          },
          "then": {
            "not": {
              "required": [
                "value"
              ]
            }
          }
        }
      ]
    },
    "requirements": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "training": {
          "type": "string",
          "enum": [
            "inherit",
            "trained",
            "untrained-allowed",
            "not-applicable"
          ]
        },
        "forceSensitivity": {
          "type": "string",
          "enum": [
            "inherit",
            "required",
            "not-required"
          ]
        },
        "conditions": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/condition"
          }
        },
        "equipmentIds": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "uniqueItems": true
        },
        "requiredGrants": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "uniqueItems": true
        }
      },
      "required": [
        "training",
        "forceSensitivity"
      ]
    },
    "time": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "fixed",
            "variable",
            "table",
            "not-specified"
          ]
        },
        "text": {
          "type": "string",
          "minLength": 3
        },
        "amount": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "unit": {
          "type": "string",
          "enum": [
            "round",
            "minute",
            "hour",
            "day",
            "week",
            "month",
            "encounter"
          ]
        },
        "tableId": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
        },
        "gmAdjudicated": {
          "const": true
        }
      },
      "required": [
        "kind",
        "text",
        "gmAdjudicated"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "kind": {
                "const": "fixed"
              }
            }
          },
          "then": {
            "required": [
              "amount",
              "unit"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "kind": {
                "const": "table"
              }
            }
          },
          "then": {
            "required": [
              "tableId"
            ]
          }
        }
      ]
    },
    "action": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "primary": {
          "type": "string",
          "enum": [
            "none",
            "free",
            "swift",
            "move",
            "standard",
            "full-round",
            "reaction",
            "part-of-action",
            "multiple-swift",
            "varies",
            "gm-set"
          ]
        },
        "count": {
          "type": "integer",
          "minimum": 1
        },
        "consecutiveRounds": {
          "type": "integer",
          "minimum": 1
        },
        "conditionalAlternatives": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "when": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/condition"
              },
              "primary": {
                "type": "string",
                "enum": [
                  "none",
                  "free",
                  "swift",
                  "move",
                  "standard",
                  "full-round",
                  "reaction",
                  "part-of-action",
                  "multiple-swift",
                  "varies",
                  "gm-set"
                ]
              },
              "maxPerRound": {
                "type": "integer",
                "minimum": 1
              }
            },
            "required": [
              "when",
              "primary"
            ]
          }
        },
        "publishedText": {
          "type": "string",
          "minLength": 3
        }
      },
      "required": [
        "primary",
        "publishedText"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "primary": {
                "const": "multiple-swift"
              }
            }
          },
          "then": {
            "required": [
              "count"
            ]
          }
        }
      ]
    },
    "difficulty": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "fixed"
            },
            "value": {
              "type": "integer",
              "minimum": 0
            }
          },
          "required": [
            "type",
            "value"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "target-defense"
            },
            "defense": {
              "type": "string",
              "enum": [
                "reflex",
                "fortitude",
                "will"
              ]
            }
          },
          "required": [
            "type",
            "defense"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "opposed-skill"
            },
            "skillKey": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "skillKey"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "formula"
            },
            "formulaId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            },
            "inputs": {
              "type": "array",
              "items": {
                "type": "string"
              },
              "uniqueItems": true
            }
          },
          "required": [
            "type",
            "formulaId"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "table"
            },
            "tableId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            }
          },
          "required": [
            "type",
            "tableId"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "gm-set"
            },
            "reason": {
              "type": "string",
              "minLength": 3
            }
          },
          "required": [
            "type",
            "reason"
          ]
        }
      ]
    },
    "modifier": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "bonusType": {
          "type": "string",
          "enum": [
            "competence",
            "circumstance",
            "equipment",
            "species",
            "untyped",
            "penalty",
            "other-approved"
          ]
        },
        "value": {
          "type": "number"
        },
        "target": {
          "type": "string",
          "enum": [
            "check-total",
            "dc",
            "defense",
            "action-result"
          ]
        },
        "stackingKey": {
          "type": "string",
          "minLength": 1
        },
        "when": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/condition"
          }
        }
      },
      "required": [
        "bonusType",
        "value",
        "target",
        "stackingKey"
      ]
    },
    "check": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "skillKey": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
        },
        "difficulty": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/difficulty"
        },
        "take10": {
          "type": "string",
          "enum": [
            "permitted",
            "prohibited",
            "contextual"
          ]
        },
        "take20": {
          "type": "string",
          "enum": [
            "permitted",
            "prohibited",
            "contextual"
          ]
        },
        "modifiers": {
          "type": "array",
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/modifier"
          }
        }
      },
      "required": [
        "skillKey",
        "difficulty",
        "take10",
        "take20"
      ]
    },
    "effectRef": {
      "$ref": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    "frequency": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "at-will",
            "encounter",
            "day",
            "rest",
            "scene",
            "gm-set"
          ]
        },
        "maximum": {
          "type": "integer",
          "minimum": 1
        },
        "publishedText": {
          "type": "string",
          "minLength": 3
        },
        "resetBy": {
          "type": "string",
          "enum": [
            "encounter-end",
            "rest-confirmed",
            "gm-confirmed",
            "none"
          ]
        }
      },
      "required": [
        "kind",
        "publishedText",
        "resetBy"
      ]
    }
  }
}
```

### `schemas/skill-application.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-application.schema.json",
  "title": "Canonical skill application",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "skillKey": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
    },
    "label": {
      "type": "string",
      "minLength": 3
    },
    "kind": {
      "type": "string",
      "enum": [
        "check",
        "opposed-check",
        "modifier-only",
        "permission",
        "procedure",
        "device-check",
        "substitution",
        "challenge-interaction",
        "gm-review",
        "passive"
      ]
    },
    "requirements": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/requirements"
    },
    "action": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/action"
    },
    "publishedElapsedTime": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/time"
    },
    "effectDuration": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/time"
    },
    "frequency": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/frequency"
    },
    "primaryCheck": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/check"
    },
    "deviceCheck": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "deviceId": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
        },
        "difficulty": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/difficulty"
        },
        "operatorSkill": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
        },
        "rollOwner": {
          "const": "device"
        },
        "checkSkill": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
        },
        "usesActorSkillModifiers": {
          "const": false
        },
        "modifierAuthority": {
          "const": "device-quality"
        }
      },
      "required": [
        "deviceId",
        "difficulty",
        "rollOwner",
        "checkSkill",
        "usesActorSkillModifiers",
        "modifierAuthority"
      ]
    },
    "modifier": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/modifier"
    },
    "grantedPermission": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "substitution": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "sourceSkill": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
        },
        "replaces": {
          "type": "string",
          "enum": [
            "initiative",
            "another-skill",
            "ability-check",
            "defense-check"
          ]
        },
        "targetKey": {
          "type": "string"
        }
      },
      "required": [
        "sourceSkill",
        "replaces"
      ]
    },
    "steps": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "stepId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "instruction": {
            "type": "string",
            "minLength": 4
          },
          "check": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/check"
          },
          "onSuccess": {
            "type": "array",
            "items": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/effectRef"
            }
          },
          "onFailure": {
            "type": "array",
            "items": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/effectRef"
            }
          }
        },
        "required": [
          "stepId",
          "instruction"
        ]
      },
      "minItems": 1
    },
    "onSuccess": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/effectRef"
      }
    },
    "onFailure": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/effectRef"
      }
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/provenance"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/text"
    },
    "ui": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "exposure": {
          "type": "string",
          "enum": [
            "general-card",
            "contextual",
            "granted-only",
            "gm-only"
          ]
        },
        "gmNote": {
          "type": "string"
        }
      },
      "required": [
        "exposure"
      ]
    },
    "onActivation": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/effectRef"
      }
    },
    "workflowReferences": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "skillKey",
    "label",
    "kind",
    "requirements",
    "action",
    "publishedElapsedTime",
    "description",
    "provenance",
    "ui"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "kind": {
            "enum": [
              "check",
              "opposed-check",
              "challenge-interaction"
            ]
          }
        }
      },
      "then": {
        "required": [
          "primaryCheck"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "device-check"
          }
        }
      },
      "then": {
        "required": [
          "deviceCheck"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "modifier-only"
          }
        }
      },
      "then": {
        "required": [
          "modifier"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "permission"
          }
        }
      },
      "then": {
        "required": [
          "grantedPermission"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "substitution"
          }
        }
      },
      "then": {
        "required": [
          "substitution"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "kind": {
            "const": "procedure"
          }
        }
      },
      "then": {
        "required": [
          "steps"
        ]
      }
    }
  ]
}
```

### `schemas/skill-challenge-instance.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-challenge-instance.schema.json",
  "title": "Live GM-owned Skill Challenge state",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "instanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "templateId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "sceneId": {
      "type": "string"
    },
    "status": {
      "type": "string",
      "enum": [
        "draft",
        "active",
        "succeeded",
        "failed",
        "cancelled"
      ]
    },
    "successes": {
      "type": "integer",
      "minimum": 0
    },
    "failures": {
      "type": "integer",
      "minimum": 0
    },
    "participantIds": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 1
      },
      "uniqueItems": true
    },
    "history": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "eventId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "kind": {
            "type": "string",
            "enum": [
              "gm-accepted-roll",
              "gm-rejected-roll",
              "gm-manual-adjustment",
              "gm-time-advance",
              "gm-outcome",
              "gm-note",
              "system-suggestion"
            ]
          },
          "actorId": {
            "type": "string"
          },
          "rollId": {
            "type": "string"
          },
          "successDelta": {
            "type": "integer"
          },
          "failureDelta": {
            "type": "integer"
          },
          "note": {
            "type": "string"
          },
          "approvedByGM": {
            "type": "boolean"
          },
          "timestamp": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "eventId",
          "kind",
          "approvedByGM",
          "timestamp"
        ]
      }
    },
    "gmTimeState": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "remaining": {
          "type": "number",
          "minimum": 0
        },
        "unit": {
          "type": "string",
          "enum": [
            "round",
            "minute",
            "hour",
            "day",
            "step"
          ]
        },
        "lastAdvanceByGM": {
          "type": "boolean"
        }
      }
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    },
    "updatedAt": {
      "type": "string",
      "format": "date-time"
    }
  },
  "required": [
    "schemaVersion",
    "instanceId",
    "templateId",
    "status",
    "successes",
    "failures",
    "participantIds",
    "history",
    "createdAt",
    "updatedAt"
  ]
}
```

### `schemas/skill-challenge-template.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-challenge-template.schema.json",
  "title": "Published Skill Challenge setup, distinct from mutable tracker",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "label": {
      "type": "string",
      "minLength": 3
    },
    "challengeLevel": {
      "type": "integer",
      "minimum": 1
    },
    "complexityMode": {
      "type": "string",
      "enum": [
        "standard",
        "gm-custom"
      ]
    },
    "complexity": {
      "type": "integer",
      "minimum": 1,
      "maximum": 3
    },
    "targetSuccesses": {
      "type": "integer",
      "minimum": 1
    },
    "failureLimit": {
      "type": "integer",
      "minimum": 1
    },
    "customReason": {
      "type": "string",
      "minLength": 8
    },
    "skills": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "skillKey": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
          },
          "applicationId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "role": {
            "type": "string",
            "enum": [
              "primary",
              "secondary",
              "non-counting"
            ]
          },
          "difficulty": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/difficulty"
          },
          "requiresGmApproval": {
            "type": "boolean"
          },
          "maxContributions": {
            "type": "integer",
            "minimum": 1
          }
        },
        "required": [
          "skillKey",
          "role",
          "difficulty",
          "requiresGmApproval"
        ]
      },
      "minItems": 1
    },
    "effects": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/challengeEffectConfig"
      }
    },
    "aidAnother": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "requiresTrained": {
          "const": true
        },
        "totalBonusCap": {
          "const": 10
        }
      },
      "required": [
        "requiresTrained",
        "totalBonusCap"
      ]
    },
    "publishedElapsedTime": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/time"
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/provenance"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/text"
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "label",
    "challengeLevel",
    "complexityMode",
    "targetSuccesses",
    "failureLimit",
    "skills",
    "effects",
    "aidAnother",
    "publishedElapsedTime",
    "description",
    "provenance"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "complexityMode": {
            "const": "standard"
          }
        }
      },
      "then": {
        "required": [
          "complexity"
        ],
        "properties": {
          "failureLimit": {
            "const": 3
          }
        },
        "allOf": [
          {
            "if": {
              "properties": {
                "complexity": {
                  "const": 1
                }
              }
            },
            "then": {
              "properties": {
                "targetSuccesses": {
                  "const": 5
                }
              }
            }
          },
          {
            "if": {
              "properties": {
                "complexity": {
                  "const": 2
                }
              }
            },
            "then": {
              "properties": {
                "targetSuccesses": {
                  "const": 8
                }
              }
            }
          },
          {
            "if": {
              "properties": {
                "complexity": {
                  "const": 3
                }
              }
            },
            "then": {
              "properties": {
                "targetSuccesses": {
                  "const": 11
                }
              }
            }
          }
        ]
      },
      "else": {
        "required": [
          "customReason"
        ]
      }
    }
  ]
}
```

### `schemas/skill-condition-fact-catalog.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-condition-fact-catalog.schema.json",
  "title": "Authoritative condition fact contract catalog",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "facts": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "key": {
            "enum": [
              "actor.crewRoleVerified",
              "actor.hasGrant",
              "actor.isDroid",
              "actor.skillTrained",
              "asset.canModify",
              "asset.ownerVerified",
              "challenge.isActive",
              "droid.componentHostEligible",
              "droid.installationSourceClear",
              "equipment.hasAvailableItem",
              "equipment.toolPresent",
              "facility.accessAuthorized",
              "facility.capabilityAvailable",
              "hazard.environmentKind",
              "modification.hostEligible",
              "modification.sourceCertified",
              "roll.margin",
              "scene.isCombat",
              "target.isWilling",
              "transaction.snapshotCurrent",
              "vehicle.emplacementPointsAvailable",
              "vehicle.jobActive",
              "vehicle.mountCompatible",
              "vehicle.movementMode",
              "wallet.fundsAvailable"
            ]
          },
          "owner": {
            "enum": [
              "actor",
              "combat",
              "droid",
              "economy",
              "equipment",
              "gm",
              "hazard",
              "medical",
              "modification",
              "skill",
              "skill-challenge",
              "vehicle"
            ]
          },
          "valueType": {
            "enum": [
              "string",
              "number",
              "boolean"
            ]
          },
          "allowedTests": {
            "type": "array",
            "minItems": 1,
            "uniqueItems": true,
            "items": {
              "enum": [
                "equals",
                "not-equals",
                "at-least",
                "at-most",
                "is-true",
                "is-false",
                "has-grant",
                "exists"
              ]
            }
          },
          "unknownPolicyDefault": {
            "enum": [
              "block",
              "gm-review",
              "no-effect"
            ]
          },
          "runtimeCertification": {
            "const": "unverified"
          }
        },
        "required": [
          "key",
          "owner",
          "valueType",
          "allowedTests",
          "unknownPolicyDefault",
          "runtimeCertification"
        ]
      }
    }
  },
  "required": [
    "schemaVersion",
    "facts"
  ]
}
```

### `schemas/skill-definition.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-definition.schema.json",
  "title": "Canonical skill definition",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "key": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
    },
    "name": {
      "type": "string",
      "minLength": 2
    },
    "ability": {
      "type": "string",
      "enum": [
        "str",
        "dex",
        "con",
        "int",
        "wis",
        "cha"
      ]
    },
    "baseUntrainedAllowed": {
      "type": "boolean"
    },
    "armorCheckPenaltyApplies": {
      "type": "boolean"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/text"
    },
    "applications": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/provenance"
    },
    "mode": {
      "type": "string",
      "enum": [
        "canonical",
        "house-rule"
      ]
    },
    "nonAuthoritativeClassSkillNotes": {
      "type": "string"
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "key",
    "name",
    "ability",
    "baseUntrainedAllowed",
    "armorCheckPenaltyApplies",
    "description",
    "applications",
    "provenance",
    "mode"
  ]
}
```

### `schemas/skill-difficulty-catalog.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "lookups": {
      "type": "array",
      "minItems": 1,
      "items": {
        "oneOf": [
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "id": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "linear-ceiling"
              },
              "inputFact": {
                "enum": [
                  "vehicle.movementMode",
                  "actor.isDroid",
                  "actor.skillTrained",
                  "actor.hasGrant",
                  "target.isWilling",
                  "equipment.hasAvailableItem",
                  "scene.isCombat",
                  "challenge.isActive",
                  "roll.margin",
                  "hazard.environmentKind"
                ]
              },
              "base": {
                "type": "integer",
                "minimum": 0
              },
              "numerator": {
                "type": "integer",
                "minimum": 1
              },
              "denominator": {
                "type": "integer",
                "minimum": 1
              },
              "minimum": {
                "type": "integer",
                "minimum": 0
              },
              "description": {
                "type": "string",
                "minLength": 10
              }
            },
            "required": [
              "id",
              "kind",
              "inputFact",
              "base",
              "numerator",
              "denominator",
              "description"
            ]
          },
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "id": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "input-bands"
              },
              "inputFact": {
                "enum": [
                  "vehicle.movementMode",
                  "actor.isDroid",
                  "actor.skillTrained",
                  "actor.hasGrant",
                  "target.isWilling",
                  "equipment.hasAvailableItem",
                  "scene.isCombat",
                  "challenge.isActive",
                  "roll.margin",
                  "hazard.environmentKind"
                ]
              },
              "rows": {
                "type": "array",
                "minItems": 1,
                "items": {
                  "type": "object",
                  "additionalProperties": false,
                  "properties": {
                    "minimumInput": {
                      "type": "number"
                    },
                    "maximumInput": {
                      "type": "number"
                    },
                    "dc": {
                      "type": "integer",
                      "minimum": 0
                    }
                  },
                  "required": [
                    "minimumInput",
                    "maximumInput",
                    "dc"
                  ]
                }
              },
              "description": {
                "type": "string",
                "minLength": 10
              }
            },
            "required": [
              "id",
              "kind",
              "inputFact",
              "rows",
              "description"
            ]
          }
        ]
      }
    }
  },
  "required": [
    "schemaVersion",
    "lookups"
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-difficulty-catalog.schema.json",
  "title": "Data-only formula/table difficulty lookup definitions; owner-reviewed before gameplay"
}
```

### `schemas/skill-effect-catalog.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-effect-catalog.schema.json",
  "title": "Registry of permissible typed rule effects",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "catalogVersion": {
      "const": "0.3.0"
    },
    "effects": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "effectId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "label": {
            "type": "string",
            "minLength": 3
          },
          "owner": {
            "type": "string",
            "enum": [
              "actor",
              "combat",
              "droid",
              "economy",
              "equipment",
              "force",
              "gm",
              "hazard",
              "medical",
              "modification",
              "progression",
              "skill",
              "skill-challenge",
              "vehicle"
            ]
          },
          "effectClass": {
            "type": "string",
            "enum": [
              "check-delta",
              "authorization",
              "modification",
              "manual-outcome",
              "condition",
              "timing",
              "state-transition",
              "narrative"
            ]
          },
          "runtimeDisposition": {
            "type": "string",
            "enum": [
              "implemented-partial",
              "not-implemented",
              "unverified"
            ]
          },
          "defaultExecution": {
            "type": "string",
            "enum": [
              "display-only",
              "gm-confirmed",
              "existing-owner-authorized"
            ]
          },
          "parameterSchemaId": {
            "type": "string",
            "format": "uri"
          },
          "parameterContractStatus": {
            "enum": [
              "typed-provisional",
              "gm-review-only"
            ]
          }
        },
        "required": [
          "effectId",
          "label",
          "owner",
          "effectClass",
          "runtimeDisposition",
          "defaultExecution",
          "parameterContractStatus",
          "parameterSchemaId"
        ]
      },
      "minItems": 1
    }
  },
  "required": [
    "schemaVersion",
    "catalogVersion",
    "effects"
  ]
}
```

### `schemas/skill-effect-decision.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "decisionId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "requestId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "decision": {
      "enum": [
        "approve",
        "deny",
        "request-changes"
      ]
    },
    "decidedByGMUserId": {
      "type": "string",
      "minLength": 3
    },
    "gmAuthorized": {
      "const": true
    },
    "decidedAt": {
      "type": "string",
      "format": "date-time"
    },
    "reason": {
      "type": "string",
      "minLength": 5
    }
  },
  "required": [
    "schemaVersion",
    "decisionId",
    "requestId",
    "decision",
    "decidedByGMUserId",
    "gmAuthorized",
    "decidedAt"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "decision": {
            "const": "deny"
          }
        },
        "required": [
          "decision"
        ]
      },
      "then": {
        "required": [
          "reason"
        ]
      }
    }
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-effect-decision.schema.json",
  "title": "GM decision authorization, not a state mutation"
}
```

### `schemas/skill-effect-intent.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "requestId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "idempotencyKey": {
      "type": "string",
      "pattern": "^[A-Za-z0-9:._-]{8,160}$"
    },
    "applicationId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "effect": {
      "$ref": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    "actorId": {
      "type": "string",
      "minLength": 3
    },
    "targetId": {
      "type": "string",
      "minLength": 3
    },
    "challengeInstanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "rollMessageId": {
      "type": "string",
      "minLength": 3
    },
    "initiatingUserId": {
      "type": "string",
      "minLength": 3
    },
    "proposalState": {
      "const": "proposed"
    },
    "proposedAt": {
      "type": "string",
      "format": "date-time"
    },
    "workflowInstanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "workflowStepId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    }
  },
  "required": [
    "schemaVersion",
    "requestId",
    "idempotencyKey",
    "applicationId",
    "effect",
    "actorId",
    "initiatingUserId",
    "proposalState",
    "proposedAt"
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-effect-intent.schema.json",
  "title": "Immutable candidate effect intent, never an authorization or state write"
}
```

### `schemas/skill-effect-parameters.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json",
  "title": "Allowlisted skill effect references and Skill Challenge effect configuration v0.2",
  "description": "Strict typed parameter shapes. Uncertified effects only admit an explicit GM-review-only instruction; these are not executable rules.",
  "type": "object",
  "$defs": {
    "typedEffectRef": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.antagonist"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.catastrophic-failure"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "threshold": {
                  "type": "integer",
                  "minimum": 1
                },
                "extraFailures": {
                  "type": "integer",
                  "minimum": 1
                }
              },
              "required": [
                "threshold",
                "extraFailures"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.changing-objectives"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.close-call"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.containment"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degenerating"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-failure"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-success"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.extreme-success"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.individual-effort"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.initiative"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.opposed-dc"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.recovery"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "failuresRemoved": {
                  "type": "integer",
                  "minimum": 1
                },
                "requiresGMApproval": {
                  "const": true
                }
              },
              "required": [
                "failuresRemoved",
                "requiresGMApproval"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.restricted-skills"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "mode": {
                  "const": "listed-only"
                },
                "unlistedPolicy": {
                  "const": "gm-review"
                }
              },
              "required": [
                "mode",
                "unlistedPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.second-effort"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.timed-challenge"
            },
            "owner": {
              "const": "skill-challenge"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "limit": {
                  "type": "integer",
                  "minimum": 1
                },
                "unit": {
                  "enum": [
                    "round",
                    "minute",
                    "hour",
                    "day",
                    "step"
                  ]
                },
                "autoAdvance": {
                  "const": false
                },
                "zeroPolicy": {
                  "enum": [
                    "gm-review",
                    "narrative-reminder"
                  ]
                }
              },
              "required": [
                "limit",
                "unit",
                "autoAdvance",
                "zeroPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "vehicle.increase-speed"
            },
            "owner": {
              "const": "vehicle"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "speedSquaresBase": {
                  "type": "integer",
                  "minimum": 1
                },
                "extraSquarePerMargin": {
                  "type": "integer",
                  "minimum": 1
                },
                "ownerReviewRequired": {
                  "const": true
                }
              },
              "required": [
                "speedSquaresBase",
                "extraSquarePerMargin",
                "ownerReviewRequired"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "vehicle.condition-step-loss"
            },
            "owner": {
              "const": "vehicle"
            },
            "moment": {
              "enum": [
                "success",
                "failure",
                "always",
                "gm-completion"
              ]
            },
            "execution": {
              "enum": [
                "display-only",
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "steps": {
                  "type": "integer",
                  "minimum": 1
                },
                "ownerReviewRequired": {
                  "const": true
                }
              },
              "required": [
                "steps",
                "ownerReviewRequired"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "equipment.consume-item"
            },
            "owner": {
              "const": "equipment"
            },
            "moment": {
              "const": "activation"
            },
            "execution": {
              "enum": [
                "gm-confirmed",
                "existing-owner-authorized"
              ]
            },
            "parameters": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "quantity": {
                  "type": "integer",
                  "minimum": 1
                },
                "consumeWhen": {
                  "const": "activation"
                },
                "exactlyOnce": {
                  "const": true
                }
              },
              "required": [
                "quantity",
                "consumeWhen",
                "exactlyOnce"
              ]
            }
          },
          "required": [
            "effectId",
            "owner",
            "moment",
            "execution",
            "parameters"
          ]
        }
      ]
    },
    "challengeEffectConfig": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.antagonist"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.catastrophic-failure"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "threshold": {
                  "type": "integer",
                  "minimum": 1
                },
                "extraFailures": {
                  "type": "integer",
                  "minimum": 1
                }
              },
              "required": [
                "threshold",
                "extraFailures"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.changing-objectives"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.close-call"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.containment"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degenerating"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-failure"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.degrees-of-success"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.extreme-success"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.individual-effort"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.initiative"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.opposed-dc"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.recovery"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "failuresRemoved": {
                  "type": "integer",
                  "minimum": 1
                },
                "requiresGMApproval": {
                  "const": true
                }
              },
              "required": [
                "failuresRemoved",
                "requiresGMApproval"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.restricted-skills"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "mode": {
                  "const": "listed-only"
                },
                "unlistedPolicy": {
                  "const": "gm-review"
                }
              },
              "required": [
                "mode",
                "unlistedPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.second-effort"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "reviewInstruction": {
                  "type": "string",
                  "minLength": 8
                },
                "automation": {
                  "const": "prohibited"
                },
                "sourceCertification": {
                  "const": "pending-parameter-certification"
                }
              },
              "required": [
                "reviewInstruction",
                "automation",
                "sourceCertification"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "effectId": {
              "const": "skill-challenge.timed-challenge"
            },
            "enabled": {
              "type": "boolean"
            },
            "gmControlled": {
              "const": true
            },
            "configuration": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "limit": {
                  "type": "integer",
                  "minimum": 1
                },
                "unit": {
                  "enum": [
                    "round",
                    "minute",
                    "hour",
                    "day",
                    "step"
                  ]
                },
                "autoAdvance": {
                  "const": false
                },
                "zeroPolicy": {
                  "enum": [
                    "gm-review",
                    "narrative-reminder"
                  ]
                }
              },
              "required": [
                "limit",
                "unit",
                "autoAdvance",
                "zeroPolicy"
              ]
            }
          },
          "required": [
            "effectId",
            "enabled",
            "gmControlled",
            "configuration"
          ]
        }
      ]
    }
  }
}
```

### `schemas/skill-effect-receipt.schema.json`

```json
{
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "receiptId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "requestId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "idempotencyKey": {
      "type": "string",
      "pattern": "^[A-Za-z0-9:._-]{8,160}$"
    },
    "owner": {
      "enum": [
        "actor",
        "combat",
        "droid",
        "economy",
        "equipment",
        "force",
        "gm",
        "hazard",
        "medical",
        "modification",
        "progression",
        "skill",
        "skill-challenge",
        "vehicle"
      ]
    },
    "status": {
      "enum": [
        "applied",
        "rejected",
        "failed",
        "duplicate",
        "pending-review"
      ]
    },
    "ownerTransactionId": {
      "type": "string",
      "minLength": 3
    },
    "ownerStateRevision": {
      "type": "string",
      "minLength": 3
    },
    "processedAt": {
      "type": "string",
      "format": "date-time"
    },
    "reason": {
      "type": "string",
      "minLength": 5
    },
    "authorizedDecisionId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "authorizationKind": {
      "enum": [
        "gm-decision",
        "certified-owner-policy"
      ]
    },
    "authorizationId": {
      "type": "string",
      "minLength": 3
    },
    "workflowInstanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "workflowStepId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    }
  },
  "required": [
    "schemaVersion",
    "receiptId",
    "requestId",
    "idempotencyKey",
    "owner",
    "status",
    "processedAt"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "status": {
            "const": "applied"
          }
        },
        "required": [
          "status"
        ]
      },
      "then": {
        "required": [
          "ownerTransactionId",
          "ownerStateRevision",
          "authorizationKind",
          "authorizationId"
        ]
      }
    }
  ],
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-effect-receipt.schema.json",
  "title": "Owner-produced result and idempotency receipt, never a client-supplied write instruction"
}
```

### `schemas/skill-facility-capability.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-facility-capability.schema.json",
  "title": "Distinguishes UI affordances from actual tool/facility mechanics",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "label": {
      "type": "string",
      "minLength": 4
    },
    "kind": {
      "enum": [
        "ui-surface",
        "physical-facility",
        "portable-tool",
        "digital-system"
      ]
    },
    "surface": {
      "enum": [
        "workbench",
        "garage",
        "shipyard",
        "medbay",
        "field",
        "computer",
        "none"
      ]
    },
    "capabilities": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "grantsAutomaticBonus": {
      "const": false
    },
    "accessRule": {
      "enum": [
        "none",
        "owner-authorized",
        "gm-adjudicated",
        "rule-grant"
      ]
    },
    "description": {
      "type": "string",
      "minLength": 8
    },
    "sourceStatus": {
      "enum": [
        "design-only",
        "source-reviewed",
        "errata-reconciled"
      ]
    },
    "authorizedBonusGrantIds": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "label",
    "kind",
    "surface",
    "capabilities",
    "grantsAutomaticBonus",
    "accessRule",
    "description",
    "sourceStatus"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "kind": {
            "const": "ui-surface"
          }
        },
        "required": [
          "kind"
        ]
      },
      "then": {
        "properties": {
          "authorizedBonusGrantIds": {
            "maxItems": 0
          }
        }
      }
    },
    {
      "if": {
        "properties": {
          "authorizedBonusGrantIds": {
            "minItems": 1
          }
        },
        "required": [
          "authorizedBonusGrantIds"
        ]
      },
      "then": {
        "properties": {
          "sourceStatus": {
            "enum": [
              "source-reviewed",
              "errata-reconciled"
            ]
          }
        }
      }
    }
  ]
}
```

### `schemas/skill-interaction-contract.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-interaction-contract.schema.json",
  "title": "One skill-mediated interaction facade shared by checks, Force, feats, talents, workbenches, vehicles and droids",
  "description": "Design-only immutable interaction route; not an executor, a dice calculator, a transaction or a competing domain ledger.",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "label": {
      "type": "string",
      "minLength": 3
    },
    "invocation": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "sourceKind": {
          "enum": [
            "skill-application",
            "class-feature",
            "feat",
            "talent",
            "force-power",
            "force-technique",
            "equipment",
            "modification",
            "workbench-action",
            "gm-request"
          ]
        },
        "sourceId": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
        },
        "activation": {
          "enum": [
            "player-initiated",
            "gm-initiated",
            "feature-trigger",
            "reaction",
            "workflow-step",
            "item-activation"
          ]
        }
      },
      "required": [
        "sourceKind",
        "sourceId",
        "activation"
      ]
    },
    "context": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "surfaces": {
          "type": "array",
          "items": {
            "enum": [
              "any",
              "sheet",
              "character-progression",
              "combat",
              "workbench",
              "garage",
              "shipyard",
              "droid-builder",
              "ship-builder",
              "gm-tool",
              "api"
            ]
          },
          "minItems": 1,
          "uniqueItems": true
        },
        "requiredRoles": {
          "type": "array",
          "items": {
            "enum": [
              "operator",
              "assistant",
              "owner",
              "payer",
              "asset",
              "component",
              "crew",
              "target",
              "gm",
              "facility"
            ]
          },
          "minItems": 1,
          "uniqueItems": true
        },
        "roleResolution": {
          "const": "validate-via-domain-authority"
        }
      },
      "required": [
        "surfaces",
        "requiredRoles",
        "roleResolution"
      ]
    },
    "eligibility": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "skillApplications": {
          "type": "array",
          "uniqueItems": true,
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          }
        },
        "grantIds": {
          "type": "array",
          "uniqueItems": true,
          "items": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          }
        },
        "permissionSource": {
          "const": "published-rules-plus-scoped-grants"
        },
        "failUnknown": {
          "const": true
        }
      },
      "required": [
        "skillApplications",
        "grantIds",
        "permissionSource",
        "failUnknown"
      ]
    },
    "checkPlan": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "mode": {
          "enum": [
            "none",
            "single",
            "staged"
          ]
        },
        "checks": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "checkId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "enum": [
                  "actor-skill",
                  "device-check",
                  "ability-check",
                  "force-power",
                  "attack-check",
                  "gm-entered"
                ]
              },
              "applicationId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "sourceRuleId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "skillKey": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
              },
              "role": {
                "enum": [
                  "operator",
                  "assistant",
                  "crew",
                  "target"
                ]
              },
              "purpose": {
                "enum": [
                  "resolution",
                  "setup",
                  "assist",
                  "progress",
                  "quality",
                  "completion",
                  "trigger",
                  "opposed"
                ]
              },
              "checkAuthority": {
                "enum": [
                  "existing-skill-roll",
                  "existing-force-power",
                  "existing-device",
                  "existing-ability-roll",
                  "existing-combat-attack",
                  "gm-reviewed-entry"
                ]
              },
              "difficultyAuthority": {
                "const": "resolve-from-source-application-or-owner"
              },
              "dependsOn": {
                "type": "array",
                "uniqueItems": true,
                "items": {
                  "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
                }
              }
            },
            "required": [
              "checkId",
              "kind",
              "role",
              "purpose",
              "checkAuthority",
              "difficultyAuthority"
            ],
            "allOf": [
              {
                "if": {
                  "properties": {
                    "kind": {
                      "const": "actor-skill"
                    }
                  },
                  "required": [
                    "kind"
                  ]
                },
                "then": {
                  "required": [
                    "skillKey",
                    "applicationId"
                  ],
                  "properties": {
                    "checkAuthority": {
                      "const": "existing-skill-roll"
                    }
                  }
                }
              },
              {
                "if": {
                  "properties": {
                    "kind": {
                      "const": "device-check"
                    }
                  },
                  "required": [
                    "kind"
                  ]
                },
                "then": {
                  "required": [
                    "applicationId"
                  ],
                  "properties": {
                    "checkAuthority": {
                      "const": "existing-device"
                    }
                  }
                }
              },
              {
                "if": {
                  "properties": {
                    "kind": {
                      "const": "force-power"
                    }
                  },
                  "required": [
                    "kind"
                  ]
                },
                "then": {
                  "required": [
                    "sourceRuleId"
                  ],
                  "properties": {
                    "checkAuthority": {
                      "const": "existing-force-power"
                    }
                  }
                }
              },
              {
                "if": {
                  "properties": {
                    "kind": {
                      "const": "attack-check"
                    }
                  },
                  "required": [
                    "kind"
                  ]
                },
                "then": {
                  "required": [
                    "sourceRuleId"
                  ],
                  "properties": {
                    "checkAuthority": {
                      "const": "existing-combat-attack"
                    }
                  }
                }
              },
              {
                "if": {
                  "properties": {
                    "kind": {
                      "const": "ability-check"
                    }
                  },
                  "required": [
                    "kind"
                  ]
                },
                "then": {
                  "required": [
                    "sourceRuleId"
                  ],
                  "properties": {
                    "checkAuthority": {
                      "const": "existing-ability-roll"
                    }
                  }
                }
              },
              {
                "if": {
                  "properties": {
                    "kind": {
                      "const": "gm-entered"
                    }
                  },
                  "required": [
                    "kind"
                  ]
                },
                "then": {
                  "properties": {
                    "checkAuthority": {
                      "const": "gm-reviewed-entry"
                    }
                  }
                }
              }
            ]
          },
          "maxItems": 12
        }
      },
      "required": [
        "mode",
        "checks"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "mode": {
                "const": "none"
              }
            },
            "required": [
              "mode"
            ]
          },
          "then": {
            "properties": {
              "checks": {
                "maxItems": 0
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "mode": {
                "const": "single"
              }
            },
            "required": [
              "mode"
            ]
          },
          "then": {
            "properties": {
              "checks": {
                "minItems": 1,
                "maxItems": 1
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "mode": {
                "const": "staged"
              }
            },
            "required": [
              "mode"
            ]
          },
          "then": {
            "properties": {
              "checks": {
                "minItems": 2
              }
            }
          }
        }
      ]
    },
    "resultRoute": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "kind": {
              "const": "check-only"
            },
            "owner": {
              "enum": [
                "skill",
                "actor",
                "progression",
                "equipment",
                "economy",
                "modification",
                "droid",
                "vehicle",
                "medical",
                "combat",
                "hazard",
                "force",
                "skill-challenge",
                "gm"
              ]
            }
          },
          "required": [
            "kind",
            "owner"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "kind": {
              "const": "gm-adjudicated"
            },
            "owner": {
              "enum": [
                "skill",
                "actor",
                "progression",
                "equipment",
                "economy",
                "modification",
                "droid",
                "vehicle",
                "medical",
                "combat",
                "hazard",
                "force",
                "skill-challenge",
                "gm"
              ]
            },
            "reviewRequired": {
              "const": true
            },
            "reviewInstruction": {
              "type": "string",
              "minLength": 12
            }
          },
          "required": [
            "kind",
            "owner",
            "reviewRequired",
            "reviewInstruction"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "kind": {
              "const": "owner-effect"
            },
            "owner": {
              "enum": [
                "skill",
                "actor",
                "progression",
                "equipment",
                "economy",
                "modification",
                "droid",
                "vehicle",
                "medical",
                "combat",
                "hazard",
                "force",
                "skill-challenge",
                "gm"
              ]
            },
            "capabilityId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            },
            "previewOnlyUntilCertified": {
              "const": true
            }
          },
          "required": [
            "kind",
            "owner",
            "capabilityId",
            "previewOnlyUntilCertified"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "kind": {
              "const": "workflow"
            },
            "owner": {
              "enum": [
                "skill",
                "actor",
                "progression",
                "equipment",
                "economy",
                "modification",
                "droid",
                "vehicle",
                "medical",
                "combat",
                "hazard",
                "force",
                "skill-challenge",
                "gm"
              ]
            },
            "workflowTemplateId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            },
            "previewOnlyUntilCertified": {
              "const": true
            }
          },
          "required": [
            "kind",
            "owner",
            "workflowTemplateId",
            "previewOnlyUntilCertified"
          ]
        }
      ]
    },
    "actionEconomy": {
      "const": "from-canonical-application-or-source-rule"
    },
    "timePolicy": {
      "const": "gm-adjudicated"
    },
    "statePolicy": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "mutation": {
          "const": "domain-owner-only"
        },
        "authorization": {
          "enum": [
            "gm-review",
            "owner-certified-or-gm-review",
            "no-state-write"
          ]
        },
        "idempotency": {
          "const": "required-for-mutations"
        },
        "receipt": {
          "const": "owner-produced-if-mutating"
        }
      },
      "required": [
        "mutation",
        "authorization",
        "idempotency",
        "receipt"
      ]
    },
    "contentStatus": {
      "enum": [
        "design-only",
        "source-reviewed",
        "source-certified"
      ]
    },
    "ownerCertification": {
      "enum": [
        "unverified",
        "api-observed-static",
        "runtime-certified"
      ]
    },
    "releaseStatus": {
      "enum": [
        "design-only",
        "blocked",
        "runtime-ready"
      ]
    },
    "unresolvedRuleRefs": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/provenance"
    },
    "description": {
      "type": "string",
      "minLength": 16
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "label",
    "invocation",
    "context",
    "eligibility",
    "checkPlan",
    "resultRoute",
    "actionEconomy",
    "timePolicy",
    "statePolicy",
    "contentStatus",
    "ownerCertification",
    "releaseStatus",
    "unresolvedRuleRefs",
    "provenance",
    "description"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "releaseStatus": {
            "const": "runtime-ready"
          }
        },
        "required": [
          "releaseStatus"
        ]
      },
      "then": {
        "properties": {
          "contentStatus": {
            "const": "source-certified"
          },
          "ownerCertification": {
            "const": "runtime-certified"
          },
          "unresolvedRuleRefs": {
            "maxItems": 0
          }
        }
      }
    },
    {
      "if": {
        "properties": {
          "contentStatus": {
            "const": "design-only"
          }
        },
        "required": [
          "contentStatus"
        ]
      },
      "then": {
        "properties": {
          "releaseStatus": {
            "enum": [
              "design-only",
              "blocked"
            ]
          }
        }
      }
    },
    {
      "if": {
        "properties": {
          "resultRoute": {
            "properties": {
              "kind": {
                "const": "check-only"
              }
            },
            "required": [
              "kind"
            ]
          }
        },
        "required": [
          "resultRoute"
        ]
      },
      "then": {
        "properties": {
          "statePolicy": {
            "properties": {
              "authorization": {
                "const": "no-state-write"
              }
            }
          }
        }
      }
    }
  ]
}
```

### `schemas/skill-operation-context.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-operation-context.schema.json",
  "title": "Bound actor/asset/payer/worker/facility context, never proof of ownership",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "contextId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "surface": {
      "enum": [
        "sheet",
        "character-progression",
        "npc-builder",
        "skill-challenge",
        "workbench",
        "garage",
        "shipyard",
        "droid-builder",
        "ship-builder",
        "combat",
        "gm-tool",
        "api"
      ]
    },
    "bindings": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "role": {
            "enum": [
              "operator",
              "assistant",
              "owner",
              "payer",
              "asset",
              "component",
              "crew",
              "target",
              "gm",
              "facility"
            ]
          },
          "refKind": {
            "enum": [
              "actor",
              "item",
              "user",
              "scene",
              "facility"
            ]
          },
          "referenceId": {
            "type": "string",
            "minLength": 3
          },
          "verification": {
            "enum": [
              "unverified",
              "owner-validated",
              "gm-confirmed"
            ]
          },
          "sourceAuthority": {
            "type": "string",
            "minLength": 6
          }
        },
        "required": [
          "role",
          "refKind",
          "referenceId",
          "verification"
        ]
      },
      "minItems": 1
    },
    "facilityRefId": {
      "type": "string",
      "minLength": 3
    },
    "sourceRevision": {
      "type": "string",
      "minLength": 3
    },
    "ownerValidationRequired": {
      "const": true
    },
    "gmTimePolicy": {
      "const": "gm-adjudicated"
    },
    "validationStatus": {
      "enum": [
        "unverified",
        "pending-owner-validation",
        "gm-reviewed"
      ]
    }
  },
  "required": [
    "schemaVersion",
    "contextId",
    "surface",
    "bindings",
    "ownerValidationRequired",
    "gmTimePolicy",
    "validationStatus"
  ]
}
```

### `schemas/skill-operation-plan.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-operation-plan.schema.json",
  "title": "Non-executable owner-routed proposal for resource and state changes",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "planId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "workflowInstanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "contextId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "proposalState": {
      "const": "proposed"
    },
    "coordination": {
      "enum": [
        "no-commit",
        "single-owner",
        "existing-owner-transaction",
        "gm-sequenced"
      ]
    },
    "ownerCapabilities": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "minItems": 1,
      "uniqueItems": true
    },
    "resourceRequirementIds": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "steps": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "stepId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "capabilityId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "authorization": {
            "enum": [
              "gm-confirmed",
              "owner-policy-after-certification"
            ]
          },
          "expectedRevision": {
            "type": "string",
            "minLength": 3
          },
          "idempotencyKey": {
            "type": "string",
            "pattern": "^[A-Za-z0-9:._-]{8,160}$"
          },
          "status": {
            "const": "proposed"
          },
          "requiresPreflight": {
            "const": true
          }
        },
        "required": [
          "stepId",
          "capabilityId",
          "authorization",
          "idempotencyKey",
          "status",
          "requiresPreflight"
        ]
      },
      "minItems": 1
    },
    "gmApprovalRequired": {
      "const": true
    },
    "snapshotEvidence": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "owner": {
            "enum": [
              "actor",
              "equipment",
              "economy",
              "modification",
              "vehicle",
              "droid",
              "medical",
              "combat",
              "skill-challenge"
            ]
          },
          "documentId": {
            "type": "string",
            "minLength": 3
          },
          "revision": {
            "type": "string",
            "minLength": 3
          },
          "verifiedByOwner": {
            "type": "boolean"
          }
        },
        "required": [
          "owner",
          "documentId",
          "revision",
          "verifiedByOwner"
        ]
      }
    },
    "transactionCertification": {
      "enum": [
        "unverified",
        "observed-static",
        "runtime-certified"
      ]
    },
    "compensationPolicy": {
      "enum": [
        "owner-native",
        "gm-reconcile",
        "not-certified"
      ]
    },
    "publishedTiming": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/time"
    }
  },
  "required": [
    "schemaVersion",
    "planId",
    "workflowInstanceId",
    "contextId",
    "proposalState",
    "coordination",
    "ownerCapabilities",
    "steps",
    "gmApprovalRequired",
    "snapshotEvidence",
    "transactionCertification",
    "compensationPolicy"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "coordination": {
            "const": "existing-owner-transaction"
          }
        },
        "required": [
          "coordination"
        ]
      },
      "then": {
        "properties": {
          "transactionCertification": {
            "const": "runtime-certified"
          }
        }
      }
    },
    {
      "if": {
        "properties": {
          "transactionCertification": {
            "const": "unverified"
          }
        },
        "required": [
          "transactionCertification"
        ]
      },
      "then": {
        "properties": {
          "coordination": {
            "enum": [
              "no-commit",
              "gm-sequenced",
              "single-owner"
            ]
          }
        }
      }
    }
  ]
}
```

### `schemas/skill-owner-capability-catalog.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-owner-capability-catalog.schema.json",
  "title": "Allowlisted V2 owner capabilities with evidence and explicit uncertified status",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "capabilities": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "id": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "owner": {
            "enum": [
              "skill",
              "actor",
              "progression",
              "equipment",
              "economy",
              "modification",
              "droid",
              "vehicle",
              "medical",
              "combat",
              "hazard",
              "force",
              "skill-challenge",
              "gm"
            ]
          },
          "label": {
            "type": "string",
            "minLength": 4
          },
          "operation": {
            "enum": [
              "read",
              "validate",
              "quote",
              "preview",
              "roll",
              "open-job",
              "record-work",
              "record-check",
              "request-approval",
              "commit",
              "consume",
              "release",
              "reconcile"
            ]
          },
          "implementationStatus": {
            "enum": [
              "api-observed-static",
              "design-only",
              "source-blocked",
              "runtime-certified"
            ]
          },
          "codeEvidence": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "path": {
                "type": "string",
                "pattern": "^scripts/"
              },
              "exportName": {
                "type": "string",
                "minLength": 3
              },
              "note": {
                "type": "string",
                "minLength": 5
              }
            },
            "required": [
              "path",
              "exportName"
            ]
          },
          "certificationEvidence": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "testFile": {
                "type": "string",
                "pattern": "^tests/"
              },
              "runtimeHarness": {
                "type": "string",
                "minLength": 4
              },
              "lastVerifiedCommit": {
                "type": "string",
                "pattern": "^[a-f0-9]{40}$"
              }
            },
            "required": [
              "testFile",
              "runtimeHarness",
              "lastVerifiedCommit"
            ]
          },
          "mutatesState": {
            "type": "boolean"
          },
          "gmApprovalDefault": {
            "const": true
          },
          "requiresPublishedRuleCertification": {
            "type": "boolean"
          },
          "notes": {
            "type": "string",
            "minLength": 5
          }
        },
        "required": [
          "id",
          "owner",
          "label",
          "operation",
          "implementationStatus",
          "mutatesState",
          "gmApprovalDefault",
          "requiresPublishedRuleCertification",
          "notes"
        ],
        "allOf": [
          {
            "if": {
              "properties": {
                "implementationStatus": {
                  "const": "runtime-certified"
                }
              },
              "required": [
                "implementationStatus"
              ]
            },
            "then": {
              "required": [
                "certificationEvidence",
                "codeEvidence"
              ]
            }
          },
          {
            "if": {
              "properties": {
                "implementationStatus": {
                  "const": "api-observed-static"
                }
              },
              "required": [
                "implementationStatus"
              ]
            },
            "then": {
              "required": [
                "codeEvidence"
              ]
            }
          }
        ]
      },
      "minItems": 1
    }
  },
  "required": [
    "schemaVersion",
    "capabilities"
  ]
}
```

### `schemas/skill-resource-obligation.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-resource-obligation.schema.json",
  "title": "Typed authority-owned resource obligations; zero/missing cost not presumed",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "requirements": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "requirementId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "kind": {
            "enum": [
              "credits",
              "inventory-item",
              "parts",
              "tools",
              "emplacement-points",
              "modification-slots",
              "mount",
              "droid-host",
              "work-facility",
              "crew-position",
              "labor",
              "license",
              "blueprint",
              "fuel",
              "ammunition",
              "force-point",
              "other-rule-resource"
            ]
          },
          "owner": {
            "enum": [
              "economy",
              "equipment",
              "modification",
              "vehicle",
              "droid",
              "actor",
              "force",
              "gm"
            ]
          },
          "determination": {
            "enum": [
              "owner-quote",
              "published-fixed",
              "gm-ruling",
              "not-specified"
            ]
          },
          "amount": {
            "type": "number",
            "minimum": 0
          },
          "quoteCapabilityId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "sourceIdentity": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "requiredBefore": {
            "enum": [
              "preflight",
              "attempt",
              "success",
              "completion"
            ]
          },
          "onFailure": {
            "enum": [
              "owner-rule",
              "no-consumption",
              "gm-adjudicates"
            ]
          },
          "requirementStatus": {
            "enum": [
              "source-reviewed",
              "pending-source",
              "gm-review-only"
            ]
          }
        },
        "required": [
          "requirementId",
          "kind",
          "owner",
          "determination",
          "requiredBefore",
          "onFailure",
          "requirementStatus"
        ],
        "allOf": [
          {
            "if": {
              "properties": {
                "determination": {
                  "const": "owner-quote"
                }
              },
              "required": [
                "determination"
              ]
            },
            "then": {
              "required": [
                "quoteCapabilityId"
              ],
              "not": {
                "required": [
                  "amount"
                ]
              }
            }
          },
          {
            "if": {
              "properties": {
                "determination": {
                  "const": "published-fixed"
                }
              },
              "required": [
                "determination"
              ]
            },
            "then": {
              "required": [
                "amount",
                "sourceIdentity"
              ]
            }
          },
          {
            "if": {
              "properties": {
                "determination": {
                  "const": "gm-ruling"
                }
              },
              "required": [
                "determination"
              ]
            },
            "then": {
              "properties": {
                "requirementStatus": {
                  "const": "gm-review-only"
                }
              },
              "required": [
                "requirementStatus"
              ]
            }
          },
          {
            "if": {
              "properties": {
                "determination": {
                  "const": "not-specified"
                }
              },
              "required": [
                "determination"
              ]
            },
            "then": {
              "not": {
                "required": [
                  "amount"
                ]
              }
            }
          }
        ]
      },
      "minItems": 1
    }
  },
  "required": [
    "schemaVersion",
    "requirements"
  ]
}
```

### `schemas/skill-rule-grant.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-rule-grant.schema.json",
  "title": "Skill-affecting source grant",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "label": {
      "type": "string",
      "minLength": 3
    },
    "sourceKind": {
      "type": "string",
      "enum": [
        "background",
        "class",
        "class-feature",
        "crew-role",
        "droid-system",
        "environment",
        "equipment",
        "feat",
        "force-power",
        "force-regimen",
        "force-technique",
        "house-rule",
        "modification",
        "near-human",
        "species",
        "talent",
        "temporary-effect",
        "vehicle-system"
      ]
    },
    "sourceIdentity": {
      "type": "string",
      "minLength": 3
    },
    "target": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "skillKey": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
        },
        "applicationId": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
        },
        "domain": {
          "type": "string",
          "enum": [
            "actor",
            "combat",
            "droid",
            "economy",
            "equipment",
            "force",
            "hazard",
            "medical",
            "modification",
            "progression",
            "skill",
            "skill-challenge",
            "vehicle"
          ]
        },
        "workflowId": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
        },
        "capabilityId": {
          "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
        }
      },
      "required": [
        "domain"
      ]
    },
    "when": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/condition"
      }
    },
    "effect": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "class-skill-grant"
            },
            "skillKey": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "skillKey"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "training-grant"
            },
            "skillKey": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "skillKey"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "permission-grant"
            },
            "applicationId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            },
            "permission": {
              "type": "string",
              "enum": [
                "use-untrained",
                "bypass-force-sensitivity",
                "take20",
                "use-specific-check"
              ]
            }
          },
          "required": [
            "type",
            "applicationId",
            "permission"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "modifier"
            },
            "modifier": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/modifier"
            }
          },
          "required": [
            "type",
            "modifier"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "reroll"
            },
            "keep": {
              "type": "string",
              "enum": [
                "must-accept",
                "keep-better"
              ]
            },
            "limit": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/frequency"
            }
          },
          "required": [
            "type",
            "keep",
            "limit"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "substitution"
            },
            "useSkill": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
            },
            "replaceSkill": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/skillKey"
            }
          },
          "required": [
            "type",
            "useSkill",
            "replaceSkill"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "action-override"
            },
            "action": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/action"
            }
          },
          "required": [
            "type",
            "action"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "time-override"
            },
            "multiplier": {
              "type": "number",
              "exclusiveMinimum": 0
            },
            "gmApprovesPassage": {
              "const": true
            }
          },
          "required": [
            "type",
            "multiplier",
            "gmApprovesPassage"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "result-rider"
            },
            "effect": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/effectRef"
            }
          },
          "required": [
            "type",
            "effect"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "workflow-entitlement"
            },
            "workflowId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            },
            "permission": {
              "enum": [
                "participate",
                "start",
                "assist",
                "use-alternative-application"
              ]
            },
            "applicationId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            }
          },
          "required": [
            "type",
            "workflowId",
            "permission"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "type": {
              "const": "workflow-resource-override"
            },
            "workflowId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            },
            "requirementId": {
              "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
            },
            "mode": {
              "enum": [
                "discount",
                "substitute-requirement",
                "waive-with-published-exception"
              ]
            },
            "value": {
              "type": "number",
              "minimum": 0
            },
            "reviewRequired": {
              "const": true
            }
          },
          "required": [
            "type",
            "workflowId",
            "requirementId",
            "mode",
            "reviewRequired"
          ]
        }
      ]
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/provenance"
    },
    "description": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/text"
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "label",
    "sourceKind",
    "sourceIdentity",
    "target",
    "effect",
    "provenance",
    "description"
  ]
}
```

### `schemas/skill-workflow-instance.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-workflow-instance.schema.json",
  "title": "GM-adjudicated workflow progress referencing owner state",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "instanceId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "templateId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "contextId": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "status": {
      "enum": [
        "draft",
        "ready",
        "in-progress",
        "blocked",
        "pending-gm",
        "completed",
        "failed",
        "cancelled",
        "indeterminate"
      ]
    },
    "ownerJobRefs": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "owner": {
            "enum": [
              "vehicle",
              "droid",
              "modification",
              "equipment",
              "economy",
              "medical",
              "gm"
            ]
          },
          "jobId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "revision": {
            "type": "string",
            "minLength": 3
          }
        },
        "required": [
          "owner",
          "jobId"
        ]
      }
    },
    "stepStates": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "stepId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "state": {
            "enum": [
              "not-started",
              "ready",
              "attempted",
              "blocked",
              "pending-gm",
              "owner-recorded",
              "complete",
              "failed",
              "indeterminate"
            ]
          },
          "rollMessageId": {
            "type": "string",
            "minLength": 3
          },
          "ownerReceiptId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "gmDecisionId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          }
        },
        "required": [
          "stepId",
          "state"
        ]
      }
    },
    "linkedReceiptIds": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "gmTimeEntries": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "entryId": {
            "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
          },
          "gmUserId": {
            "type": "string",
            "minLength": 3
          },
          "narrativeElapsed": {
            "type": "string",
            "minLength": 4
          },
          "reason": {
            "type": "string",
            "minLength": 8
          },
          "recordedAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "entryId",
          "gmUserId",
          "narrativeElapsed",
          "reason",
          "recordedAt"
        ]
      }
    },
    "gmControlsTime": {
      "const": true
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    },
    "updatedAt": {
      "type": "string",
      "format": "date-time"
    }
  },
  "required": [
    "schemaVersion",
    "instanceId",
    "templateId",
    "contextId",
    "status",
    "stepStates",
    "gmTimeEntries",
    "gmControlsTime",
    "createdAt",
    "updatedAt"
  ]
}
```

### `schemas/skill-workflow-template.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.swse.local/skills/v0.3/skill-workflow-template.schema.json",
  "title": "Source-backed, domain-neutral skill-powered workflow stages",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schemaVersion": {
      "const": "0.3.0"
    },
    "id": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
    },
    "label": {
      "type": "string",
      "minLength": 4
    },
    "family": {
      "enum": [
        "skill-only",
        "modification",
        "repair",
        "droid-configuration",
        "vehicle-installation",
        "starship-maintenance",
        "construction",
        "crafting",
        "medical",
        "force-regimen",
        "skill-challenge",
        "hazard",
        "combat",
        "social",
        "gm-custom"
      ]
    },
    "surface": {
      "enum": [
        "any",
        "workbench",
        "garage",
        "shipyard",
        "character-sheet",
        "droid-builder",
        "ship-builder",
        "gm-tool"
      ]
    },
    "requiredRoles": {
      "type": "array",
      "items": {
        "enum": [
          "operator",
          "assistant",
          "owner",
          "payer",
          "asset",
          "component",
          "crew",
          "target",
          "gm",
          "facility"
        ]
      },
      "minItems": 1,
      "uniqueItems": true
    },
    "resources": {
      "type": "array",
      "items": {
        "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
      },
      "uniqueItems": true
    },
    "steps": {
      "type": "array",
      "items": {
        "oneOf": [
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "stepId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "check"
              },
              "applicationId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "operatorRole": {
                "enum": [
                  "operator",
                  "assistant",
                  "crew"
                ]
              },
              "purpose": {
                "enum": [
                  "eligibility",
                  "progress",
                  "quality",
                  "completion",
                  "assist"
                ]
              },
              "rollSource": {
                "enum": [
                  "actor-skill",
                  "device-check",
                  "ability-check",
                  "force-power",
                  "attack-check",
                  "gm-entered"
                ]
              },
              "resultOwner": {
                "enum": [
                  "skill",
                  "skill-challenge",
                  "vehicle",
                  "droid",
                  "modification",
                  "medical",
                  "gm"
                ]
              },
              "requiresGMReview": {
                "type": "boolean"
              },
              "dependsOn": {
                "type": "array",
                "items": {
                  "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
                },
                "uniqueItems": true
              },
              "sourceRuleId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              }
            },
            "required": [
              "stepId",
              "kind",
              "operatorRole",
              "purpose",
              "rollSource",
              "resultOwner",
              "requiresGMReview"
            ],
            "allOf": [
              {
                "if": {
                  "properties": {
                    "rollSource": {
                      "enum": [
                        "actor-skill",
                        "device-check"
                      ]
                    }
                  },
                  "required": [
                    "rollSource"
                  ]
                },
                "then": {
                  "required": [
                    "applicationId"
                  ]
                }
              },
              {
                "if": {
                  "properties": {
                    "rollSource": {
                      "enum": [
                        "ability-check",
                        "force-power",
                        "attack-check"
                      ]
                    }
                  },
                  "required": [
                    "rollSource"
                  ]
                },
                "then": {
                  "required": [
                    "sourceRuleId"
                  ]
                }
              }
            ]
          },
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "stepId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "owner-gate"
              },
              "capabilityId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "dependsOn": {
                "type": "array",
                "items": {
                  "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
                },
                "uniqueItems": true
              },
              "onBlocked": {
                "enum": [
                  "stop",
                  "gm-review"
                ]
              }
            },
            "required": [
              "stepId",
              "kind",
              "capabilityId",
              "onBlocked"
            ]
          },
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "stepId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "owner-operation"
              },
              "capabilityId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "dependsOn": {
                "type": "array",
                "items": {
                  "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
                },
                "uniqueItems": true
              },
              "afterCheck": {
                "type": "boolean"
              },
              "authorization": {
                "enum": [
                  "gm-confirmed",
                  "owner-certified-only"
                ]
              },
              "writePolicy": {
                "const": "delegate-to-owner"
              },
              "idempotencyRequired": {
                "const": true
              }
            },
            "required": [
              "stepId",
              "kind",
              "capabilityId",
              "authorization",
              "writePolicy",
              "idempotencyRequired"
            ]
          },
          {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "stepId": {
                "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
              },
              "kind": {
                "const": "gm-review"
              },
              "prompt": {
                "type": "string",
                "minLength": 8
              },
              "dependsOn": {
                "type": "array",
                "items": {
                  "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/ruleId"
                },
                "uniqueItems": true
              },
              "decision": {
                "enum": [
                  "approve",
                  "reject",
                  "resolve-outcome",
                  "record-progress",
                  "confirm-time"
                ]
              }
            },
            "required": [
              "stepId",
              "kind",
              "prompt",
              "decision"
            ]
          }
        ]
      },
      "minItems": 1
    },
    "sourceStatus": {
      "enum": [
        "design-only",
        "source-reviewed",
        "errata-reconciled"
      ]
    },
    "contentCertified": {
      "type": "boolean"
    },
    "timePolicy": {
      "const": "gm-adjudicated"
    },
    "atomicity": {
      "enum": [
        "owner-native-transaction",
        "gm-sequenced",
        "no-commit"
      ]
    },
    "description": {
      "type": "string",
      "minLength": 12
    },
    "provenance": {
      "$ref": "https://schemas.swse.local/skills/v0.3/common.schema.json#/$defs/provenance"
    },
    "unresolvedRuleRefs": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 3
      },
      "uniqueItems": true
    },
    "ownerCertification": {
      "enum": [
        "unverified",
        "offline-tested",
        "runtime-certified"
      ]
    },
    "releaseStatus": {
      "enum": [
        "design-only",
        "source-ready",
        "runtime-ready"
      ]
    },
    "certificationEvidence": {
      "type": "array",
      "items": {
        "type": "string",
        "minLength": 5
      },
      "minItems": 1
    }
  },
  "required": [
    "schemaVersion",
    "id",
    "label",
    "family",
    "surface",
    "requiredRoles",
    "resources",
    "steps",
    "sourceStatus",
    "contentCertified",
    "timePolicy",
    "atomicity",
    "description",
    "provenance",
    "ownerCertification",
    "releaseStatus"
  ],
  "allOf": [
    {
      "if": {
        "properties": {
          "contentCertified": {
            "const": true
          }
        },
        "required": [
          "contentCertified"
        ]
      },
      "then": {
        "required": [
          "certificationEvidence"
        ],
        "properties": {
          "sourceStatus": {
            "enum": [
              "source-reviewed",
              "errata-reconciled"
            ]
          },
          "unresolvedRuleRefs": {
            "maxItems": 0
          }
        }
      }
    },
    {
      "if": {
        "properties": {
          "releaseStatus": {
            "const": "runtime-ready"
          }
        },
        "required": [
          "releaseStatus"
        ]
      },
      "then": {
        "properties": {
          "contentCertified": {
            "const": true
          },
          "ownerCertification": {
            "const": "runtime-certified"
          }
        },
        "required": [
          "certificationEvidence"
        ]
      }
    },
    {
      "if": {
        "properties": {
          "releaseStatus": {
            "const": "source-ready"
          }
        },
        "required": [
          "releaseStatus"
        ]
      },
      "then": {
        "properties": {
          "contentCertified": {
            "const": true
          }
        }
      }
    }
  ]
}
```

## Checkpoint 13C — All 35 illustrative example records

Examples show shapes only. They are **not** approved canonical source data. Synthetic feats/talents are expressly fictional schema fixtures, and planned owner capabilities do not assert that Foundry APIs exist.

### `examples/actor-skill-state.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "skills": [
    {
      "skillKey": "pilot",
      "trained": true,
      "focused": false
    },
    {
      "skillKey": "mechanics",
      "trained": true,
      "focused": true
    }
  ],
  "grantReferences": [
    "near-human.empath.telepathy-exception"
  ],
  "houseRuleMode": []
}
```

### `examples/application-climb-accelerated.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "climb.accelerated-climbing",
  "skillKey": "climb",
  "label": "Accelerated Climbing",
  "kind": "modifier-only",
  "requirements": {
    "training": "inherit",
    "forceSensitivity": "not-required"
  },
  "action": {
    "primary": "part-of-action",
    "publishedText": "Applies while climbing at the accelerated rate; use the governing movement action."
  },
  "publishedElapsedTime": {
    "kind": "not-specified",
    "text": "Movement action resolution; no independent elapsed-time clock.",
    "gmAdjudicated": true
  },
  "modifier": {
    "bonusType": "penalty",
    "value": -5,
    "target": "check-total",
    "stackingKey": "climb.acceleration"
  },
  "provenance": {
    "sources": [
      {
        "book": "Star Wars Saga Edition Core Rulebook",
        "printedPage": 64,
        "authority": "published"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-153"
    ]
  },
  "description": {
    "summary": "Climb faster by taking a penalty on the Climb check.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "ui": {
    "exposure": "contextual"
  }
}
```

### `examples/application-device-computer-spike.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "useComputer.computer-spike-improve-access",
  "skillKey": "useComputer",
  "label": "Computer Spike: Improve Access",
  "kind": "device-check",
  "requirements": {
    "training": "not-applicable",
    "forceSensitivity": "not-required",
    "equipmentIds": [
      "equipment.computer-spike"
    ]
  },
  "action": {
    "primary": "swift",
    "publishedText": "Swift action to activate the single-use device."
  },
  "publishedElapsedTime": {
    "kind": "not-specified",
    "text": "No independent elapsed-time clock is prescribed by activation.",
    "gmAdjudicated": true
  },
  "deviceCheck": {
    "deviceId": "equipment.computer-spike",
    "difficulty": {
      "type": "gm-set",
      "reason": "Target computer security and access conditions determine the check difficulty."
    },
    "rollOwner": "device",
    "checkSkill": "useComputer",
    "usesActorSkillModifiers": false,
    "modifierAuthority": "device-quality"
  },
  "description": {
    "summary": "A consumable device makes its own Improve Access check; it is not a bonus to the operator skill.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "provenance": {
    "sources": [
      {
        "book": "Threats of the Galaxy",
        "printedPage": 87,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-132",
      "P0-133"
    ]
  },
  "ui": {
    "exposure": "contextual",
    "gmNote": "Device procedure only. No actor skill modifier, inventory mutation, or time advance by schema record."
  },
  "onActivation": [
    {
      "effectId": "equipment.consume-item",
      "owner": "equipment",
      "moment": "activation",
      "execution": "gm-confirmed",
      "parameters": {
        "quantity": 1,
        "consumeWhen": "activation",
        "exactlyOnce": true
      }
    }
  ]
}
```

### `examples/application-pilot-increase-speed.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "pilot.increase-vehicle-speed",
  "skillKey": "pilot",
  "label": "Increase Vehicle Speed",
  "kind": "check",
  "requirements": {
    "training": "trained",
    "forceSensitivity": "not-required"
  },
  "action": {
    "primary": "swift",
    "publishedText": "Swift action, with a once-per-round free-action option during all-out movement.",
    "conditionalAlternatives": [
      {
        "when": {
          "fact": "vehicle.movementMode",
          "test": "equals",
          "value": "all-out",
          "unknownPolicy": "gm-review"
        },
        "primary": "free",
        "maxPerRound": 1
      }
    ]
  },
  "publishedElapsedTime": {
    "kind": "not-specified",
    "text": "No independent hour/day clock requirement.",
    "gmAdjudicated": true
  },
  "primaryCheck": {
    "skillKey": "pilot",
    "difficulty": {
      "type": "fixed",
      "value": 20
    },
    "take10": "prohibited",
    "take20": "prohibited"
  },
  "onSuccess": [
    {
      "effectId": "vehicle.increase-speed",
      "owner": "vehicle",
      "moment": "success",
      "execution": "existing-owner-authorized",
      "parameters": {
        "speedSquaresBase": 1,
        "extraSquarePerMargin": 5,
        "ownerReviewRequired": true
      }
    }
  ],
  "onFailure": [
    {
      "effectId": "vehicle.condition-step-loss",
      "owner": "vehicle",
      "moment": "failure",
      "execution": "existing-owner-authorized",
      "parameters": {
        "steps": 1,
        "ownerReviewRequired": true
      }
    }
  ],
  "provenance": {
    "sources": [
      {
        "book": "Star Wars Saga Edition Core Rulebook",
        "printedPage": 72,
        "authority": "published"
      },
      {
        "book": "Star Wars Saga Edition Official Errata (October 2008)",
        "printedPage": 5,
        "authority": "official-errata"
      }
    ],
    "certification": "errata-reconciled",
    "auditFindings": [
      "P0-145",
      "P0-154"
    ]
  },
  "description": {
    "summary": "Increase a vehicle's movement speed with a trained Pilot check.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "ui": {
    "exposure": "general-card",
    "gmNote": "Do not advance world time; vehicle owner handles condition, speed and legality."
  }
}
```

### `examples/application-procedure-environmental-adaptation.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "mechanics.environmental-adaptation",
  "skillKey": "mechanics",
  "label": "Environmental Adaptation",
  "kind": "procedure",
  "requirements": {
    "training": "trained",
    "forceSensitivity": "not-required",
    "equipmentIds": [
      "equipment.tool-kit"
    ]
  },
  "action": {
    "primary": "varies",
    "publishedText": "Preparation time differs for objects and vehicles; GM controls elapsed time."
  },
  "publishedElapsedTime": {
    "kind": "variable",
    "text": "Ten minutes for an object or one hour for a vehicle. GM adjudicates passage of time.",
    "gmAdjudicated": true
  },
  "steps": [
    {
      "stepId": "mechanics.environmental-adaptation.check",
      "instruction": "Make a Mechanics check and compare the result to the target Fortitude Defense for this environmental hazard.",
      "check": {
        "skillKey": "mechanics",
        "difficulty": {
          "type": "target-defense",
          "defense": "fortitude"
        },
        "take10": "contextual",
        "take20": "permitted"
      }
    }
  ],
  "description": {
    "summary": "Prepare an object or vehicle for a specific extreme environment; conditional Fortitude substitution requires GM review.",
    "rulesTextStatus": "verified-paraphrase"
  },
  "provenance": {
    "sources": [
      {
        "book": "Rebellion Era Campaign Guide",
        "printedPage": 28,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-122"
    ]
  },
  "ui": {
    "exposure": "gm-only",
    "gmNote": "The hazard/vehicle owner must certify effect routing; no persistent defense is silently written."
  }
}
```

### `examples/challenge-instance.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "instanceId": "challenge-instance.tracker-001",
  "templateId": "challenge.disable-tracking-device",
  "status": "active",
  "successes": 2,
  "failures": 1,
  "participantIds": [
    "actor-001",
    "actor-002"
  ],
  "history": [
    {
      "eventId": "challenge-event.accept-001",
      "kind": "gm-accepted-roll",
      "actorId": "actor-001",
      "successDelta": 1,
      "failureDelta": 0,
      "approvedByGM": true,
      "timestamp": "2026-11-23T20:00:00-05:00"
    }
  ],
  "createdAt": "2026-11-23T19:30:00-05:00",
  "updatedAt": "2026-11-23T20:00:00-05:00"
}
```

### `examples/challenge-template.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "challenge.disable-tracking-device",
  "label": "Disable the Tracking Device",
  "challengeLevel": 9,
  "complexityMode": "standard",
  "complexity": 2,
  "targetSuccesses": 8,
  "failureLimit": 3,
  "skills": [
    {
      "skillKey": "useComputer",
      "role": "primary",
      "difficulty": {
        "type": "fixed",
        "value": 28
      },
      "requiresGmApproval": true
    },
    {
      "skillKey": "mechanics",
      "role": "primary",
      "difficulty": {
        "type": "fixed",
        "value": 30
      },
      "requiresGmApproval": true
    }
  ],
  "effects": [
    {
      "effectId": "skill-challenge.catastrophic-failure",
      "enabled": true,
      "gmControlled": true,
      "configuration": {
        "threshold": 10,
        "extraFailures": 1
      }
    }
  ],
  "aidAnother": {
    "requiresTrained": true,
    "totalBonusCap": 10
  },
  "publishedElapsedTime": {
    "kind": "variable",
    "text": "Narrative scene time determined by the GM.",
    "gmAdjudicated": true
  },
  "provenance": {
    "sources": [
      {
        "book": "Galaxy of Intrigue",
        "printedPage": 41,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-090"
    ]
  },
  "description": {
    "summary": "Disable a tracking device by completing a complexity-2 technical challenge.",
    "rulesTextStatus": "verified-paraphrase"
  }
}
```

### `examples/grant-feat-workflow-entitlement.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "grant.tech-specialist.workflow-access",
  "label": "Tech Specialist design gate",
  "sourceKind": "feat",
  "sourceIdentity": "feat.tech-specialist",
  "target": {
    "domain": "modification",
    "workflowId": "workflow.workbench.tech-specialist"
  },
  "effect": {
    "type": "workflow-entitlement",
    "workflowId": "workflow.workbench.tech-specialist",
    "permission": "start"
  },
  "provenance": {
    "sources": [
      {
        "book": "Core Rulebook",
        "printedPage": 88,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": {
    "summary": "Draft example of a feat controlling a workshop workflow, not a certified skill DC or automatic modifier.",
    "rulesTextStatus": "pending-verbatim-certification"
  }
}
```

### `examples/grant-near-human-empath-untrained.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "near-human.empath.untrained-telepathy",
  "label": "Empath: Untrained Telepathy Permission",
  "sourceKind": "near-human",
  "sourceIdentity": "near-human.empath",
  "target": {
    "skillKey": "useTheForce",
    "applicationId": "useTheForce.telepathy",
    "domain": "skill"
  },
  "effect": {
    "type": "permission-grant",
    "applicationId": "useTheForce.telepathy",
    "permission": "use-untrained"
  },
  "provenance": {
    "sources": [
      {
        "book": "The Unknown Regions",
        "printedPage": 15,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-104"
    ]
  },
  "description": {
    "summary": "Specific permission to use Telepathy without Use the Force training.",
    "rulesTextStatus": "verified-paraphrase"
  }
}
```

### `examples/grant-near-human-empath.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "near-human.empath.telepathy-exception",
  "label": "Empath: Untrained Telepathy",
  "sourceKind": "near-human",
  "sourceIdentity": "near-human.empath",
  "target": {
    "skillKey": "useTheForce",
    "applicationId": "useTheForce.telepathy",
    "domain": "skill"
  },
  "effect": {
    "type": "permission-grant",
    "applicationId": "useTheForce.telepathy",
    "permission": "bypass-force-sensitivity"
  },
  "provenance": {
    "sources": [
      {
        "book": "The Unknown Regions",
        "printedPage": 15,
        "authority": "supplement"
      }
    ],
    "certification": "source-reviewed",
    "auditFindings": [
      "P0-104"
    ]
  },
  "description": {
    "summary": "Specific Telepathy exception to the normal Force Sensitivity requirement.",
    "rulesTextStatus": "verified-paraphrase"
  }
}
```

### `examples/grant-talent-workflow-entitlement.synthetic.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "sample.talent.workflow-access",
  "label": "Illustrative talent workflow access",
  "sourceKind": "talent",
  "sourceIdentity": "sample.talent.unverified",
  "target": {
    "domain": "droid",
    "workflowId": "workflow.garage.droid-configuration"
  },
  "effect": {
    "type": "workflow-entitlement",
    "workflowId": "workflow.garage.droid-configuration",
    "permission": "assist"
  },
  "provenance": {
    "sources": [
      {
        "book": "Core Rulebook",
        "printedPage": 88,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": {
    "summary": "Schema coverage fixture only: no published talent is claimed to grant this entitlement.",
    "rulesTextStatus": "pending-verbatim-certification"
  }
}
```

### `examples/interaction-computer-spike.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.computer-spike",
  "label": "Activate a Computer Spike to attempt Improve Access",
  "invocation": {
    "sourceKind": "equipment",
    "sourceId": "equipment.computer-spike",
    "activation": "item-activation"
  },
  "context": {
    "surfaces": [
      "sheet",
      "workbench"
    ],
    "requiredRoles": [
      "operator",
      "target",
      "gm"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [
      "useComputer.improve-access"
    ],
    "grantIds": [],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "single",
    "checks": [
      {
        "checkId": "check.computer-spike.device",
        "kind": "device-check",
        "applicationId": "useComputer.improve-access",
        "role": "operator",
        "purpose": "resolution",
        "checkAuthority": "existing-device",
        "difficultyAuthority": "resolve-from-source-application-or-owner"
      }
    ]
  },
  "resultRoute": {
    "kind": "gm-adjudicated",
    "owner": "equipment",
    "reviewRequired": true,
    "reviewInstruction": "Resolve one device-generated check for Improve Access, not the operator Use Computer total; equipment owner must consume item on activation."
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "gm-review",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "equipment.computer-spike.device-check"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Threats of the Galaxy",
        "printedPage": 87,
        "authority": "supplement"
      }
    ],
    "certification": "draft"
  },
  "description": "Illustrative device operation: published Computer Spike is single use with a device-generated check; the equipment authority owns consumption and the Use Computer authority applies the check result only to Improve Access."
}
```

### `examples/interaction-construct-lightsaber.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.construct-lightsaber",
  "label": "Construct a personalized lightsaber",
  "invocation": {
    "sourceKind": "class-feature",
    "sourceId": "jedi.build-lightsaber",
    "activation": "player-initiated"
  },
  "context": {
    "surfaces": [
      "workbench",
      "sheet"
    ],
    "requiredRoles": [
      "operator",
      "owner",
      "payer",
      "asset",
      "gm"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [
      "useTheForce.build-lightsaber"
    ],
    "grantIds": [],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "single",
    "checks": [
      {
        "checkId": "check.lightsaber.utf",
        "kind": "actor-skill",
        "applicationId": "useTheForce.build-lightsaber",
        "skillKey": "useTheForce",
        "role": "operator",
        "purpose": "completion",
        "checkAuthority": "existing-skill-roll",
        "difficultyAuthority": "resolve-from-source-application-or-owner"
      }
    ]
  },
  "resultRoute": {
    "kind": "workflow",
    "owner": "equipment",
    "workflowTemplateId": "workflow.workbench.lightsaber-construction",
    "previewOnlyUntilCertified": true
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "gm-review",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "useTheForce.build-lightsaber",
    "workflow.workbench.lightsaber-construction"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Jedi Academy Training Manual",
        "printedPage": 54,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": "Construction is a class-feature initiated, multi-choice equipment workflow with a Use the Force construction check. Crystal, variant, accessories, cost and attunement remain owned by the lightsaber/workbench authority. Exact page and DC table must be source-verified before release."
}
```

### `examples/interaction-feat-passive.synthetic.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.feat-passive-synthetic",
  "label": "Synthetic passive feat grant evaluated on an existing check",
  "invocation": {
    "sourceKind": "feat",
    "sourceId": "feat.synthetic-passive-bonus",
    "activation": "feature-trigger"
  },
  "context": {
    "surfaces": [
      "sheet",
      "combat"
    ],
    "requiredRoles": [
      "operator"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [],
    "grantIds": [
      "grant.feat.synthetic-passive-bonus"
    ],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "none",
    "checks": []
  },
  "resultRoute": {
    "kind": "check-only",
    "owner": "skill"
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "no-state-write",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "feat.synthetic-passive-bonus",
    "grant.feat.synthetic-passive-bonus"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Core Rulebook",
        "printedPage": 70,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": "SYNTHETIC feat demonstration only. A passive source-scoped grant alters eligibility/modifiers when a real skill check happens; this facade adds zero new rolls and never mutates the actor."
}
```

### `examples/interaction-move-light-object.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.move-light-object",
  "label": "Move Light Object (Jedi Academy thrown-object variant)",
  "invocation": {
    "sourceKind": "skill-application",
    "sourceId": "useTheForce.move-light-object-catch",
    "activation": "reaction"
  },
  "context": {
    "surfaces": [
      "sheet",
      "combat"
    ],
    "requiredRoles": [
      "operator",
      "target",
      "gm"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [
      "useTheForce.move-light-object-catch"
    ],
    "grantIds": [],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "single",
    "checks": [
      {
        "checkId": "check.force-light-object",
        "kind": "actor-skill",
        "applicationId": "useTheForce.move-light-object-catch",
        "skillKey": "useTheForce",
        "role": "operator",
        "purpose": "resolution",
        "checkAuthority": "existing-skill-roll",
        "difficultyAuthority": "resolve-from-source-application-or-owner"
      }
    ]
  },
  "resultRoute": {
    "kind": "gm-adjudicated",
    "owner": "force",
    "reviewRequired": true,
    "reviewInstruction": "Resolve the ready-action/target attack check and object movement through the Force and combat authorities."
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "gm-review",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "useTheForce.move-light-object-catch"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Jedi Academy Training Manual",
        "printedPage": 10,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": "Demonstrates the printed trained Use the Force catch-and-redirect application, not the separate Move Object Force power. GM determines legal target, readied action and placement; no invented token mutation."
}
```

### `examples/interaction-palm-item.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.palm-item",
  "label": "Palm a hand-sized object with Stealth",
  "invocation": {
    "sourceKind": "skill-application",
    "sourceId": "stealth.sleight-of-hand",
    "activation": "player-initiated"
  },
  "context": {
    "surfaces": [
      "sheet",
      "combat"
    ],
    "requiredRoles": [
      "operator",
      "target",
      "gm"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [
      "stealth.sleight-of-hand"
    ],
    "grantIds": [],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "single",
    "checks": [
      {
        "checkId": "check.palm-item.stealth",
        "kind": "actor-skill",
        "applicationId": "stealth.sleight-of-hand",
        "skillKey": "stealth",
        "role": "operator",
        "purpose": "opposed",
        "checkAuthority": "existing-skill-roll",
        "difficultyAuthority": "resolve-from-source-application-or-owner"
      }
    ]
  },
  "resultRoute": {
    "kind": "gm-adjudicated",
    "owner": "gm",
    "reviewRequired": true,
    "reviewInstruction": "Compare against observer Perception and adjudicate concealment or any actual transfer separately."
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "gm-review",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "stealth.sleight-of-hand"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Core Rulebook",
        "printedPage": 73,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": "One central check routes Stealth sleight of hand against observers Perception, with item possession changes delegated to inventory authority when actually permitted; it never copies an item on success."
}
```

### `examples/interaction-repair-droid.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.repair-droid",
  "label": "Repair a damaged droid using Mechanics",
  "invocation": {
    "sourceKind": "skill-application",
    "sourceId": "mechanics.repair-droid",
    "activation": "player-initiated"
  },
  "context": {
    "surfaces": [
      "garage",
      "sheet"
    ],
    "requiredRoles": [
      "operator",
      "asset",
      "owner",
      "gm"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [
      "mechanics.repair-droid"
    ],
    "grantIds": [],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "single",
    "checks": [
      {
        "checkId": "check.repair-droid.mechanics",
        "kind": "actor-skill",
        "applicationId": "mechanics.repair-droid",
        "skillKey": "mechanics",
        "role": "operator",
        "purpose": "resolution",
        "checkAuthority": "existing-skill-roll",
        "difficultyAuthority": "resolve-from-source-application-or-owner"
      }
    ]
  },
  "resultRoute": {
    "kind": "owner-effect",
    "owner": "droid",
    "capabilityId": "droid.record-repair-result",
    "previewOnlyUntilCertified": true
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "gm-review",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "droid.record-repair-result"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Core Rulebook",
        "printedPage": 70,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": "Canonical Mechanics repair of a droid provides a skill result. Droid damage, persistent conditions and self-repair restrictions are handled by the droid owner; GM controls one-hour elapsed work and failed attempts."
}
```

### `examples/interaction-repair-ship.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.ship-repair",
  "label": "Repair a damaged ship using Mechanics",
  "invocation": {
    "sourceKind": "skill-application",
    "sourceId": "mechanics.repair-object",
    "activation": "player-initiated"
  },
  "context": {
    "surfaces": [
      "shipyard",
      "sheet",
      "garage"
    ],
    "requiredRoles": [
      "operator",
      "asset",
      "owner",
      "gm"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [
      "mechanics.repair-object"
    ],
    "grantIds": [],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "single",
    "checks": [
      {
        "checkId": "check.repair-ship.mechanics",
        "kind": "actor-skill",
        "applicationId": "mechanics.repair-object",
        "skillKey": "mechanics",
        "role": "operator",
        "purpose": "resolution",
        "checkAuthority": "existing-skill-roll",
        "difficultyAuthority": "resolve-from-source-application-or-owner"
      }
    ]
  },
  "resultRoute": {
    "kind": "owner-effect",
    "owner": "vehicle",
    "capabilityId": "vehicle.record-repair-result",
    "previewOnlyUntilCertified": true
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "gm-review",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "vehicle.record-repair-result"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Core Rulebook",
        "printedPage": 70,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": "A source-backed Mechanics check provides a proposed repair result. The vehicle/hazard owner certifies applicable condition-track and HP changes. Published minimum repair duration is metadata; GM records time."
}
```

### `examples/interaction-talent-persuasion.synthetic.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "interaction.talent-persuasion-synthetic",
  "label": "Synthetic example: talent triggers a Persuasion check",
  "invocation": {
    "sourceKind": "talent",
    "sourceId": "talent.synthetic-persuasive-tactic",
    "activation": "feature-trigger"
  },
  "context": {
    "surfaces": [
      "sheet",
      "combat"
    ],
    "requiredRoles": [
      "operator",
      "target",
      "gm"
    ],
    "roleResolution": "validate-via-domain-authority"
  },
  "eligibility": {
    "skillApplications": [
      "persuasion.intimidate"
    ],
    "grantIds": [],
    "permissionSource": "published-rules-plus-scoped-grants",
    "failUnknown": true
  },
  "checkPlan": {
    "mode": "single",
    "checks": [
      {
        "checkId": "check.talent.persuasion",
        "kind": "actor-skill",
        "applicationId": "persuasion.intimidate",
        "skillKey": "persuasion",
        "role": "operator",
        "purpose": "resolution",
        "checkAuthority": "existing-skill-roll",
        "difficultyAuthority": "resolve-from-source-application-or-owner"
      }
    ]
  },
  "resultRoute": {
    "kind": "gm-adjudicated",
    "owner": "gm",
    "reviewRequired": true,
    "reviewInstruction": "Apply only the published talent-specific rider once its identity, trigger and prerequisites are certified."
  },
  "actionEconomy": "from-canonical-application-or-source-rule",
  "timePolicy": "gm-adjudicated",
  "statePolicy": {
    "mutation": "domain-owner-only",
    "authorization": "gm-review",
    "idempotency": "required-for-mutations",
    "receipt": "owner-produced-if-mutating"
  },
  "contentStatus": "design-only",
  "ownerCertification": "unverified",
  "releaseStatus": "design-only",
  "unresolvedRuleRefs": [
    "talent.synthetic-persuasive-tactic"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Core Rulebook",
        "printedPage": 70,
        "authority": "published"
      }
    ],
    "certification": "draft"
  },
  "description": "SYNTHETIC design fixture ONLY: no claim that a published talent has the fictional name or grants this rider. Demonstrates feat/talent source identity separated from the normal Persuasion check owner."
}
```

### `examples/skill-condition-fact-catalog.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "facts": [
    {
      "key": "vehicle.movementMode",
      "owner": "vehicle",
      "valueType": "string",
      "allowedTests": [
        "equals",
        "not-equals"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "actor.isDroid",
      "owner": "actor",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "actor.skillTrained",
      "owner": "skill",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "actor.hasGrant",
      "owner": "actor",
      "valueType": "string",
      "allowedTests": [
        "has-grant"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "target.isWilling",
      "owner": "actor",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "equipment.hasAvailableItem",
      "owner": "equipment",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "scene.isCombat",
      "owner": "gm",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "challenge.isActive",
      "owner": "skill-challenge",
      "valueType": "boolean",
      "allowedTests": [
        "is-true",
        "is-false"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "roll.margin",
      "owner": "skill",
      "valueType": "number",
      "allowedTests": [
        "at-least",
        "at-most"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "hazard.environmentKind",
      "owner": "hazard",
      "valueType": "string",
      "allowedTests": [
        "equals",
        "not-equals"
      ],
      "unknownPolicyDefault": "gm-review",
      "runtimeCertification": "unverified"
    },
    {
      "key": "actor.crewRoleVerified",
      "valueType": "boolean",
      "owner": "actor",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "asset.canModify",
      "valueType": "boolean",
      "owner": "actor",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "asset.ownerVerified",
      "valueType": "boolean",
      "owner": "actor",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "droid.componentHostEligible",
      "valueType": "boolean",
      "owner": "droid",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "droid.installationSourceClear",
      "valueType": "boolean",
      "owner": "droid",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "equipment.toolPresent",
      "valueType": "boolean",
      "owner": "equipment",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "facility.accessAuthorized",
      "valueType": "boolean",
      "owner": "gm",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "facility.capabilityAvailable",
      "valueType": "boolean",
      "owner": "gm",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "modification.hostEligible",
      "valueType": "boolean",
      "owner": "modification",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "modification.sourceCertified",
      "valueType": "boolean",
      "owner": "modification",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "transaction.snapshotCurrent",
      "valueType": "boolean",
      "owner": "economy",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "vehicle.emplacementPointsAvailable",
      "valueType": "boolean",
      "owner": "vehicle",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "vehicle.jobActive",
      "valueType": "boolean",
      "owner": "vehicle",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "vehicle.mountCompatible",
      "valueType": "boolean",
      "owner": "vehicle",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    },
    {
      "key": "wallet.fundsAvailable",
      "valueType": "boolean",
      "owner": "economy",
      "allowedTests": [
        "is-true",
        "is-false",
        "exists"
      ],
      "runtimeCertification": "unverified",
      "unknownPolicyDefault": "gm-review"
    }
  ]
}
```

### `examples/skill-difficulty-catalog.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "lookups": [
    {
      "id": "formula.example-margin-threshold",
      "kind": "linear-ceiling",
      "inputFact": "roll.margin",
      "base": 0,
      "numerator": 1,
      "denominator": 5,
      "minimum": 0,
      "description": "Design-only fixture for validating an arithmetic lookup; not a SWSE rule."
    },
    {
      "id": "table.example-margin-bands",
      "kind": "input-bands",
      "inputFact": "roll.margin",
      "rows": [
        {
          "minimumInput": 0,
          "maximumInput": 4,
          "dc": 10
        },
        {
          "minimumInput": 5,
          "maximumInput": 9,
          "dc": 15
        }
      ],
      "description": "Design-only table fixture, not a published difficulty table."
    }
  ]
}
```

### `examples/skill-effect-catalog.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "catalogVersion": "0.3.0",
  "effects": [
    {
      "effectId": "skill-challenge.antagonist",
      "label": "Antagonist",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.catastrophic-failure",
      "label": "Catastrophic Failure",
      "owner": "skill-challenge",
      "effectClass": "check-delta",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.changing-objectives",
      "label": "Changing Objectives",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.close-call",
      "label": "Close Call",
      "owner": "skill-challenge",
      "effectClass": "check-delta",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.containment",
      "label": "Containment",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.degenerating",
      "label": "Degenerating",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.degrees-of-failure",
      "label": "Degrees of Failure",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.degrees-of-success",
      "label": "Degrees of Success",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.extreme-success",
      "label": "Extreme Success",
      "owner": "skill-challenge",
      "effectClass": "check-delta",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.individual-effort",
      "label": "Individual Effort",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.initiative",
      "label": "Initiative",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.opposed-dc",
      "label": "Opposed DC",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "not-implemented",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.recovery",
      "label": "Recovery",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.restricted-skills",
      "label": "Restricted Skills",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.second-effort",
      "label": "Second Effort",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "gm-review-only",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "skill-challenge.timed-challenge",
      "label": "Timed Challenge",
      "owner": "skill-challenge",
      "effectClass": "state-transition",
      "runtimeDisposition": "implemented-partial",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "vehicle.increase-speed",
      "label": "Vehicle movement speed rider",
      "owner": "vehicle",
      "effectClass": "modification",
      "runtimeDisposition": "unverified",
      "defaultExecution": "existing-owner-authorized",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "vehicle.condition-step-loss",
      "label": "Vehicle condition track loss",
      "owner": "vehicle",
      "effectClass": "condition",
      "runtimeDisposition": "unverified",
      "defaultExecution": "existing-owner-authorized",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    },
    {
      "effectId": "equipment.consume-item",
      "label": "Consume an owned equipment item exactly once at activation",
      "owner": "equipment",
      "effectClass": "state-transition",
      "runtimeDisposition": "unverified",
      "defaultExecution": "gm-confirmed",
      "parameterContractStatus": "typed-provisional",
      "parameterSchemaId": "https://schemas.swse.local/skills/v0.3/skill-effect-parameters.schema.json#/$defs/typedEffectRef"
    }
  ]
}
```

### `examples/skill-effect-decision.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "decisionId": "skill-decision.example-001",
  "requestId": "skill-request.example-001",
  "decision": "approve",
  "decidedByGMUserId": "gm-user-001",
  "gmAuthorized": true,
  "decidedAt": "2026-11-23T21:00:00-05:00",
  "reason": "Design-only example; no actual vehicle mutation performed."
}
```

### `examples/skill-effect-intent.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "requestId": "skill-request.example-001",
  "idempotencyKey": "skill-pilot:roll-001:condition-step-1",
  "applicationId": "pilot.increase-vehicle-speed",
  "effect": {
    "effectId": "vehicle.condition-step-loss",
    "owner": "vehicle",
    "moment": "failure",
    "execution": "gm-confirmed",
    "parameters": {
      "steps": 1,
      "ownerReviewRequired": true
    }
  },
  "actorId": "actor-001",
  "targetId": "vehicle-001",
  "rollMessageId": "roll-message-001",
  "initiatingUserId": "user-001",
  "proposalState": "proposed",
  "proposedAt": "2026-11-23T21:00:00-05:00"
}
```

### `examples/skill-effect-receipt.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "receiptId": "skill-receipt.example-001",
  "requestId": "skill-request.example-001",
  "idempotencyKey": "skill-pilot:roll-001:condition-step-1",
  "owner": "vehicle",
  "status": "pending-review",
  "processedAt": "2026-11-23T21:00:00-05:00",
  "reason": "Fixture stops before owner-approved execution."
}
```

### `examples/skill-facility-capability.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "facility.shipyard-ui",
  "label": "Shipyard UI access point",
  "kind": "ui-surface",
  "surface": "shipyard",
  "capabilities": [
    "vehicle.start-installation-job",
    "vehicle.log-work-days",
    "vehicle.record-install-check"
  ],
  "grantsAutomaticBonus": false,
  "accessRule": "owner-authorized",
  "description": "Shipyard screen is not proof of a physical shipyard or tool bonus.",
  "sourceStatus": "design-only"
}
```

### `examples/skill-operation-context.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "contextId": "context.shipyard.demo-one",
  "surface": "shipyard",
  "bindings": [
    {
      "role": "operator",
      "refKind": "actor",
      "referenceId": "hero-tech-01",
      "verification": "unverified"
    },
    {
      "role": "owner",
      "refKind": "actor",
      "referenceId": "hero-owner-01",
      "verification": "unverified"
    },
    {
      "role": "payer",
      "refKind": "actor",
      "referenceId": "hero-owner-01",
      "verification": "unverified"
    },
    {
      "role": "asset",
      "refKind": "actor",
      "referenceId": "vehicle-01",
      "verification": "unverified"
    }
  ],
  "ownerValidationRequired": true,
  "gmTimePolicy": "gm-adjudicated",
  "validationStatus": "pending-owner-validation"
}
```

### `examples/skill-operation-plan.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "planId": "plan.shipyard.demo-one",
  "workflowInstanceId": "workflow-instance.shipyard.demo-one",
  "contextId": "context.shipyard.demo-one",
  "proposalState": "proposed",
  "coordination": "gm-sequenced",
  "ownerCapabilities": [
    "vehicle.record-install-check",
    "economy.owner-payer-transaction"
  ],
  "resourceRequirementIds": [
    "resource.shipyard.credits",
    "resource.shipyard.emplacement"
  ],
  "steps": [
    {
      "stepId": "shipyard.record-check",
      "capabilityId": "vehicle.record-install-check",
      "authorization": "gm-confirmed",
      "idempotencyKey": "shipyard-job-001:record-check",
      "status": "proposed",
      "requiresPreflight": true
    }
  ],
  "gmApprovalRequired": true,
  "snapshotEvidence": [],
  "transactionCertification": "unverified",
  "compensationPolicy": "not-certified",
  "publishedTiming": {
    "kind": "not-specified",
    "text": "GM determines elapsed work from the published vehicle job rules.",
    "gmAdjudicated": true
  }
}
```

### `examples/skill-owner-capability-catalog.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "capabilities": [
    {
      "id": "vehicle.start-installation-job",
      "owner": "vehicle",
      "label": "Start shipyard installation job",
      "operation": "open-job",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/engine/vehicles/vehicle-installation-service.js",
        "exportName": "VehicleInstallationService.startJob"
      },
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Observed static method, current behavior must be runtime certified."
    },
    {
      "id": "vehicle.log-work-days",
      "owner": "vehicle",
      "label": "Record work days on installation job",
      "operation": "record-work",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/engine/vehicles/vehicle-installation-service.js",
        "exportName": "VehicleInstallationService.logWorkDays"
      },
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "GM controls passage of work days; no automatic timer."
    },
    {
      "id": "vehicle.record-install-check",
      "owner": "vehicle",
      "label": "Record vehicle installation skill result",
      "operation": "record-check",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/engine/vehicles/vehicle-installation-service.js",
        "exportName": "VehicleInstallationService.recordCheck"
      },
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "The owner verifies job identity and acceptance."
    },
    {
      "id": "droid.preview-configuration",
      "owner": "droid",
      "label": "Preview droid garage changes",
      "operation": "preview",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/engine/customization/droid-customization-engine.js",
        "exportName": "DroidCustomizationEngine.previewDroidCustomization"
      },
      "mutatesState": false,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Must resolve owner and payer independently."
    },
    {
      "id": "droid.apply-configuration",
      "owner": "droid",
      "label": "Apply authorized garage change set",
      "operation": "commit",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/engine/customization/droid-customization-engine.js",
        "exportName": "DroidCustomizationEngine.applyDroidCustomization"
      },
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Transaction authority must verify payer and droid ownership."
    },
    {
      "id": "modification.preview-provisional",
      "owner": "modification",
      "label": "Review provisional modification installation",
      "operation": "validate",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/engine/customization/modification-v2-runtime/modification-install-service.js",
        "exportName": "reviewProvisionalInstall"
      },
      "mutatesState": false,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Provisional, source-blocked definitions are not production selectable."
    },
    {
      "id": "modification.install-provisional",
      "owner": "modification",
      "label": "Install an approved provisional modification",
      "operation": "commit",
      "implementationStatus": "source-blocked",
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Provisional development-only path; unavailable to production schema release."
    },
    {
      "id": "economy.owner-payer-transaction",
      "owner": "economy",
      "label": "Owner/asset split-account transaction",
      "operation": "commit",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/engine/store/transaction-engine.js",
        "exportName": "TransactionEngine.executeAssetCustomizationTransaction"
      },
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Cross-actor transaction only for its certified scope; no generic global atomicity."
    },
    {
      "id": "skill.roll-canonical",
      "owner": "skill",
      "label": "Roll with V2 skill authority",
      "operation": "roll",
      "implementationStatus": "api-observed-static",
      "codeEvidence": {
        "path": "scripts/rolls/skills.js",
        "exportName": "rollSkill"
      },
      "mutatesState": false,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "No secondary skill calculation in a workflow."
    },
    {
      "id": "vehicle.quote-installation",
      "owner": "vehicle",
      "label": "Resolve vehicle installation price and EP quote",
      "operation": "quote",
      "implementationStatus": "design-only",
      "mutatesState": false,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Proposed stable adapter contract over existing vehicle installation planners, not a claim of an existing exported quote API."
    },
    {
      "id": "vehicle.record-repair-result",
      "owner": "vehicle",
      "label": "Apply or record an authorized ship repair result",
      "operation": "commit",
      "implementationStatus": "design-only",
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Proposed domain route only; inspect current V2 vehicle repair state and transactions before declaring a callable API."
    },
    {
      "id": "droid.record-repair-result",
      "owner": "droid",
      "label": "Apply or record a certified Mechanics droid repair result",
      "operation": "commit",
      "implementationStatus": "design-only",
      "mutatesState": true,
      "gmApprovalDefault": true,
      "requiresPublishedRuleCertification": true,
      "notes": "Proposed adapter; do not claim existing DroidCustomizationEngine implements repair of HP or persistent conditions."
    }
  ]
}
```

### `examples/skill-pilot.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "skill.pilot",
  "key": "pilot",
  "name": "Pilot",
  "ability": "dex",
  "baseUntrainedAllowed": true,
  "armorCheckPenaltyApplies": false,
  "description": {
    "summary": "Operate and maneuver vehicles and starships.",
    "rulesTextStatus": "pending-verbatim-certification"
  },
  "applications": [
    "pilot.increase-vehicle-speed"
  ],
  "provenance": {
    "sources": [
      {
        "book": "Star Wars Saga Edition Core Rulebook",
        "printedPage": 72,
        "authority": "published"
      }
    ],
    "certification": "draft",
    "auditFindings": [
      "P0-154"
    ]
  },
  "mode": "canonical"
}
```

### `examples/skill-resource-obligation.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "requirements": [
    {
      "requirementId": "resource.shipyard.credits",
      "kind": "credits",
      "owner": "economy",
      "determination": "owner-quote",
      "quoteCapabilityId": "vehicle.quote-installation",
      "requiredBefore": "attempt",
      "onFailure": "owner-rule",
      "requirementStatus": "pending-source"
    },
    {
      "requirementId": "resource.shipyard.emplacement",
      "kind": "emplacement-points",
      "owner": "vehicle",
      "determination": "owner-quote",
      "requiredBefore": "preflight",
      "onFailure": "no-consumption",
      "requirementStatus": "pending-source",
      "quoteCapabilityId": "vehicle.quote-installation"
    }
  ]
}
```

### `examples/skill-workflow-instance.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "instanceId": "workflow-instance.shipyard.demo-one",
  "templateId": "workflow.shipyard.installation",
  "contextId": "context.shipyard.demo-one",
  "status": "draft",
  "ownerJobRefs": [],
  "stepStates": [
    {
      "stepId": "shipyard.preflight",
      "state": "not-started"
    }
  ],
  "linkedReceiptIds": [],
  "gmTimeEntries": [],
  "gmControlsTime": true,
  "createdAt": "2026-11-23T23:00:00Z",
  "updatedAt": "2026-11-23T23:00:00Z"
}
```

### `examples/skill-workflow-template-garage.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "workflow.garage.droid-configuration",
  "label": "Droid Garage configuration",
  "family": "droid-configuration",
  "surface": "garage",
  "requiredRoles": [
    "owner",
    "payer",
    "asset",
    "gm"
  ],
  "resources": [],
  "steps": [
    {
      "stepId": "garage.preview",
      "kind": "owner-gate",
      "capabilityId": "droid.preview-configuration",
      "onBlocked": "stop"
    },
    {
      "stepId": "garage.approve",
      "kind": "gm-review",
      "prompt": "Verify component host, source status, payer authority and quote. Skill checks apply only when a published procedure requires them.",
      "decision": "approve",
      "dependsOn": [
        "garage.preview"
      ]
    },
    {
      "stepId": "garage.apply",
      "kind": "owner-operation",
      "capabilityId": "droid.apply-configuration",
      "authorization": "gm-confirmed",
      "writePolicy": "delegate-to-owner",
      "idempotencyRequired": true,
      "afterCheck": false,
      "dependsOn": [
        "garage.approve"
      ]
    }
  ],
  "sourceStatus": "design-only",
  "contentCertified": false,
  "timePolicy": "gm-adjudicated",
  "atomicity": "owner-native-transaction",
  "description": "Proposed workflow binds Garage UI to the existing droid customization owner, without inventing a blanket Mechanics check for every component.",
  "provenance": {
    "sources": [
      {
        "book": "Starships of the Galaxy",
        "printedPage": 38,
        "authority": "supplement"
      }
    ],
    "certification": "draft"
  },
  "unresolvedRuleRefs": [],
  "ownerCertification": "unverified",
  "releaseStatus": "design-only"
}
```

### `examples/skill-workflow-template-workbench.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "workflow.workbench.tech-specialist",
  "label": "Tech Specialist item workbench",
  "family": "modification",
  "surface": "workbench",
  "requiredRoles": [
    "operator",
    "owner",
    "payer",
    "asset",
    "gm"
  ],
  "resources": [],
  "steps": [
    {
      "stepId": "workbench.preview",
      "kind": "owner-gate",
      "capabilityId": "modification.preview-provisional",
      "onBlocked": "gm-review"
    },
    {
      "stepId": "workbench.gm-rule-review",
      "kind": "gm-review",
      "prompt": "Review source blockers, host legality, price and skill procedure before any installation.",
      "dependsOn": [
        "workbench.preview"
      ],
      "decision": "approve"
    },
    {
      "stepId": "workbench.check",
      "kind": "check",
      "applicationId": "mechanics.install-upgrade",
      "operatorRole": "operator",
      "purpose": "completion",
      "rollSource": "actor-skill",
      "resultOwner": "modification",
      "requiresGMReview": true,
      "dependsOn": [
        "workbench.gm-rule-review"
      ]
    },
    {
      "stepId": "workbench.install-blocked",
      "kind": "owner-operation",
      "capabilityId": "modification.install-provisional",
      "authorization": "gm-confirmed",
      "writePolicy": "delegate-to-owner",
      "idempotencyRequired": true,
      "afterCheck": true,
      "dependsOn": [
        "workbench.check"
      ]
    }
  ],
  "sourceStatus": "design-only",
  "contentCertified": false,
  "timePolicy": "gm-adjudicated",
  "atomicity": "no-commit",
  "description": "An illustrative gated workbench workflow. Provisional Modification V2 installation is source-blocked for production; these stages grant no permission to execute.",
  "provenance": {
    "sources": [
      {
        "book": "Starships of the Galaxy",
        "printedPage": 38,
        "authority": "supplement"
      }
    ],
    "certification": "draft"
  },
  "unresolvedRuleRefs": [
    "mechanics.install-upgrade",
    "D-013",
    "D-014",
    "D-015"
  ],
  "ownerCertification": "unverified",
  "releaseStatus": "design-only"
}
```

### `examples/skill-workflow-template.draft.json`

```json
{
  "schemaVersion": "0.3.0",
  "id": "workflow.shipyard.installation",
  "label": "Starship system installation",
  "family": "vehicle-installation",
  "surface": "shipyard",
  "requiredRoles": [
    "operator",
    "owner",
    "payer",
    "asset",
    "gm"
  ],
  "resources": [
    "resource.shipyard.credits",
    "resource.shipyard.emplacement"
  ],
  "steps": [
    {
      "stepId": "shipyard.preflight",
      "kind": "owner-gate",
      "capabilityId": "vehicle.start-installation-job",
      "onBlocked": "stop"
    },
    {
      "stepId": "shipyard.work-review",
      "kind": "gm-review",
      "prompt": "GM records the elapsed work period using the vehicle job owner.",
      "decision": "confirm-time",
      "dependsOn": [
        "shipyard.preflight"
      ]
    },
    {
      "stepId": "shipyard.final-check",
      "kind": "check",
      "applicationId": "mechanics.install-starship-system",
      "operatorRole": "operator",
      "purpose": "completion",
      "rollSource": "actor-skill",
      "resultOwner": "vehicle",
      "requiresGMReview": true,
      "dependsOn": [
        "shipyard.work-review"
      ]
    },
    {
      "stepId": "shipyard.record-check",
      "kind": "owner-operation",
      "capabilityId": "vehicle.record-install-check",
      "authorization": "gm-confirmed",
      "writePolicy": "delegate-to-owner",
      "idempotencyRequired": true,
      "afterCheck": true,
      "dependsOn": [
        "shipyard.final-check"
      ]
    }
  ],
  "sourceStatus": "design-only",
  "contentCertified": false,
  "timePolicy": "gm-adjudicated",
  "atomicity": "owner-native-transaction",
  "description": "Proposed orchestration only; source mechanics and the application identity require independent certification.",
  "provenance": {
    "sources": [
      {
        "book": "Starships of the Galaxy",
        "printedPage": 38,
        "authority": "supplement"
      }
    ],
    "certification": "draft"
  },
  "unresolvedRuleRefs": [
    "mechanics.install-starship-system"
  ],
  "ownerCertification": "unverified",
  "releaseStatus": "design-only"
}
```

## Checkpoint 13D — Design-time semantic validator and observed results

The validator makes no external requests and does not import or test Foundry.

### `tests/validate_v03.py`

```python
#!/usr/bin/env python3
"""Design-time JSON Schema + cross-record semantic validation. NO Foundry runtime calls."""
import json,copy,sys
from pathlib import Path
from jsonschema import Draft202012Validator,FormatChecker
from referencing import Registry,Resource
P=Path(__file__).resolve().parent.parent
BASE='https://schemas.swse.local/skills/v0.3/'
schemas={p.name:json.loads(p.read_text()) for p in sorted((P/'schemas').glob('*.json'))}
examples={p.name:json.loads(p.read_text()) for p in sorted((P/'examples').glob('*.json'))}
links={
 'interaction-repair-droid.draft.json':'skill-interaction-contract.schema.json',
 'interaction-computer-spike.draft.json':'skill-interaction-contract.schema.json',
 'interaction-feat-passive.synthetic.json':'skill-interaction-contract.schema.json',
 'interaction-repair-ship.draft.json':'skill-interaction-contract.schema.json',
 'interaction-move-light-object.draft.json':'skill-interaction-contract.schema.json',
 'interaction-palm-item.draft.json':'skill-interaction-contract.schema.json',
 'interaction-construct-lightsaber.draft.json':'skill-interaction-contract.schema.json',
 'interaction-talent-persuasion.synthetic.json':'skill-interaction-contract.schema.json',
 'skill-pilot.draft.json':'skill-definition.schema.json',
 'application-pilot-increase-speed.draft.json':'skill-application.schema.json',
 'application-climb-accelerated.draft.json':'skill-application.schema.json',
 'grant-near-human-empath.draft.json':'skill-rule-grant.schema.json',
 'grant-near-human-empath-untrained.draft.json':'skill-rule-grant.schema.json',
 'challenge-template.draft.json':'skill-challenge-template.schema.json',
 'challenge-instance.draft.json':'skill-challenge-instance.schema.json',
 'actor-skill-state.draft.json':'actor-skill-state.schema.json',
 'skill-effect-catalog.draft.json':'skill-effect-catalog.schema.json',
 'skill-condition-fact-catalog.draft.json':'skill-condition-fact-catalog.schema.json',
 'skill-difficulty-catalog.draft.json':'skill-difficulty-catalog.schema.json',
 'skill-effect-intent.draft.json':'skill-effect-intent.schema.json',
 'skill-effect-decision.draft.json':'skill-effect-decision.schema.json',
 'skill-effect-receipt.draft.json':'skill-effect-receipt.schema.json',
 'application-device-computer-spike.draft.json':'skill-application.schema.json',
 'application-procedure-environmental-adaptation.draft.json':'skill-application.schema.json',
 'skill-owner-capability-catalog.draft.json':'skill-owner-capability-catalog.schema.json',
 'skill-operation-context.draft.json':'skill-operation-context.schema.json',
 'skill-facility-capability.draft.json':'skill-facility-capability.schema.json',
 'skill-resource-obligation.draft.json':'skill-resource-obligation.schema.json',
 'skill-workflow-template.draft.json':'skill-workflow-template.schema.json',
 'skill-workflow-instance.draft.json':'skill-workflow-instance.schema.json',
 'skill-operation-plan.draft.json':'skill-operation-plan.schema.json',
 'grant-feat-workflow-entitlement.draft.json':'skill-rule-grant.schema.json',
 'skill-workflow-template-garage.draft.json':'skill-workflow-template.schema.json',
 'skill-workflow-template-workbench.draft.json':'skill-workflow-template.schema.json',
 'grant-talent-workflow-entitlement.synthetic.json':'skill-rule-grant.schema.json',
}
errors=[];neg=0;semantic=0
reg=Registry().with_resources([(BASE+k,Resource.from_contents(v)) for k,v in schemas.items()])
for name,schema in schemas.items():
 try:Draft202012Validator.check_schema(schema)
 except Exception as e:errors.append(f'schema {name}: {e}')
def validate(schema_name,obj):
 return list(Draft202012Validator(schemas[schema_name],registry=reg,format_checker=FormatChecker()).iter_errors(obj))
for example_name,schema_name in links.items():
 for e in validate(schema_name,examples[example_name]):errors.append(f'valid fixture {example_name} {list(e.path)}: {e.message}')
def reject(name,schema_name,modified):
 global neg
 neg+=1
 if not validate(schema_name,modified):errors.append('NEGATIVE UNEXPECTEDLY VALID: '+name)
def must(ok,msg):
 global semantic
 semantic+=1
 if not ok:errors.append('SEMANTIC: '+msg)
def fixture(name):return copy.deepcopy(examples[name])
# Known v0.1 fundamentals
c=fixture('challenge-template.draft.json');c['targetSuccesses']=4;reject('nonstandard successes without GM override','skill-challenge-template.schema.json',c)
c=fixture('challenge-template.draft.json');c['skills'][0]['difficulty']={'type':'fixed'};reject('unknown DC disguised as missing fixed value','skill-challenge-template.schema.json',c)
a=fixture('application-pilot-increase-speed.draft.json');a['publishedElapsedTime']['gmAdjudicated']=False;reject('world clock automated','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['primaryCheck']['difficulty']={'type':'fixed','value':-5};reject('negative DC','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['primary']='1 hour';reject('elapsed time as action','skill-application.schema.json',a)
a=fixture('application-climb-accelerated.draft.json');a['modifier']['value']='-5';reject('numeric modifier must not be text','skill-application.schema.json',a)
a=fixture('grant-near-human-empath.draft.json');a['effect']['type']='arbitrary-code';reject('inline arbitrary code grant','skill-rule-grant.schema.json',a)
a=fixture('application-climb-accelerated.draft.json');del a['modifier'];reject('modifier kind without modifier','skill-application.schema.json',a)
a=fixture('application-climb-accelerated.draft.json');a['description']['rulesTextStatus']='source-certified';reject('falsely certified source description','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['primary']='multiple-swift';reject('missing multiple swift count','skill-application.schema.json',a)
c=fixture('challenge-template.draft.json');c['complexityMode']='gm-custom';c['targetSuccesses']=4;reject('custom complexity requires written reason','skill-challenge-template.schema.json',c)
# v0.3 typed effects and execution safety
a=fixture('application-pilot-increase-speed.draft.json');a['onFailure'][0]['effectId']='combat.arbitrary-damage';reject('unregistered effect ID','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['onFailure'][0]['owner']='actor';reject('wrong effect owner','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');del a['onFailure'][0]['parameters']['steps'];reject('missing exact required parameter','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['onSuccess'][0]['parameters']['js']='some code';reject('extra arbitrary effect parameter','skill-application.schema.json',a)
c=fixture('challenge-template.draft.json');c['effects'][0]['configuration']={'threshold':10};reject('incomplete challenge effect config','skill-challenge-template.schema.json',c)
c=fixture('challenge-template.draft.json');c['effects'][0]['effectId']='skill-challenge.made-up';reject('unknown challenge effect','skill-challenge-template.schema.json',c)
c=fixture('challenge-template.draft.json');c['effects'][0]['gmControlled']=False;reject('unapproved challenge automation','skill-challenge-template.schema.json',c)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['conditionalAlternatives'][0]['when']['fact']='actor.fakeFact';reject('non-allowlisted condition fact','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['conditionalAlternatives'][0]['when']['test']='not-valid';reject('bad fact predicate','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');del a['action']['conditionalAlternatives'][0]['when']['value'];reject('equals requires value','skill-application.schema.json',a)
a=fixture('application-pilot-increase-speed.draft.json');a['action']['conditionalAlternatives'][0]['when']['unknownPolicy']='assume-true';reject('undefined context cannot be assumed true','skill-application.schema.json',a)
i=fixture('skill-effect-intent.draft.json');i['proposalState']='applied';reject('client intent cannot assert applied','skill-effect-intent.schema.json',i)
i=fixture('skill-effect-intent.draft.json');i['applyActorUpdate']={'system.hp':0};reject('arbitrary actor mutation fields forbidden','skill-effect-intent.schema.json',i)
d=fixture('skill-effect-decision.draft.json');d['gmAuthorized']=False;reject('GM decision must be explicit','skill-effect-decision.schema.json',d)
d=fixture('skill-effect-decision.draft.json');d['decision']='deny';del d['reason'];reject('denial must contain reason','skill-effect-decision.schema.json',d)
r=fixture('skill-effect-receipt.draft.json');r['status']='applied';reject('applied receipt needs owner txn and revision','skill-effect-receipt.schema.json',r)
r=fixture('skill-effect-receipt.draft.json');r['idempotencyKey']='bad whitespace';reject('invalid idempotency key','skill-effect-receipt.schema.json',r)
r=fixture('skill-effect-receipt.draft.json');r.update({'status':'applied','ownerTransactionId':'owner-txn-001','ownerStateRevision':'rev-002'});reject('applied receipt missing proof of authorization','skill-effect-receipt.schema.json',r)
a=fixture('application-device-computer-spike.draft.json');del a['deviceCheck'];reject('device use without device check','skill-application.schema.json',a)
a=fixture('application-procedure-environmental-adaptation.draft.json');del a['steps'];reject('procedure missing steps','skill-application.schema.json',a)
a=fixture('application-device-computer-spike.draft.json');a['deviceCheck']['usesActorSkillModifiers']=True;reject('device roll cannot inherit actor skill modifiers','skill-application.schema.json',a)
a=fixture('application-device-computer-spike.draft.json');a['onActivation'][0]['parameters']['quantity']=0;reject('cannot consume zero items','skill-application.schema.json',a)
a=fixture('application-device-computer-spike.draft.json');a['onActivation'][0]['moment']='success';reject('device consumption must occur at activation','skill-application.schema.json',a)
l=fixture('skill-difficulty-catalog.draft.json');l['lookups'][0]['kind']='inline-js';reject('scripted formula expression','skill-difficulty-catalog.schema.json',l)
# Specific manual-only effect must reject automation and source-less descriptors
ref={'effectId':'skill-challenge.antagonist','owner':'skill-challenge','moment':'success','execution':'existing-owner-authorized','parameters':{'reviewInstruction':'GM review the antagonist effect.','automation':'prohibited','sourceCertification':'pending-parameter-certification'}}
i=fixture('skill-effect-intent.draft.json');i['effect']=ref;reject('manual-only effect claimed automatic','skill-effect-intent.schema.json',i)
ref['execution']='gm-confirmed';i['effect']=ref
must(not validate('skill-effect-intent.schema.json',i),'manual-only effect must allow GM review')
# Challenge template explicit GM alternate should be legal
c=fixture('challenge-template.draft.json');c['complexityMode']='gm-custom';c['customReason']='GM intentionally customizes the target number of successes.';c['targetSuccesses']=4
must(not validate('skill-challenge-template.schema.json',c),'explicit GM-custom complexity should validate')
# Cross-record references and typed condition-fact alignment
cat=examples['skill-effect-catalog.draft.json']['effects']
ids={item['effectId'] for item in cat}
ref_schema=schemas['skill-effect-parameters.schema.json']
branch_ids=[variant['properties']['effectId']['const'] for variant in ref_schema['$defs']['typedEffectRef']['oneOf']]
config_ids=[variant['properties']['effectId']['const'] for variant in ref_schema['$defs']['challengeEffectConfig']['oneOf']]
must(len(ids)==len(cat),'unique catalog effect IDs')
must(len(branch_ids)==len(set(branch_ids))==19,'one typed branch per effect ID')
must(ids==set(branch_ids),'effect catalog matches strict effect parameter contracts')
must(len(config_ids)==16 and set(config_ids)=={x for x in ids if x.startswith('skill-challenge.')},'all 16 challenge effects have typed or explicit GM-review config')
must(examples['challenge-instance.draft.json']['templateId']==examples['challenge-template.draft.json']['id'],'live challenge references its template')
must('pilot.increase-vehicle-speed' in examples['skill-pilot.draft.json']['applications'],'skill definition references known Pilot application')
fact_rows=examples['skill-condition-fact-catalog.draft.json']['facts'];facts={f['key']:f for f in fact_rows}
must(len(facts)==len(fact_rows)==25,'unique condition facts')
for condition in examples['application-pilot-increase-speed.draft.json']['action']['conditionalAlternatives']:
 when=condition['when'];fact=facts.get(when['fact']);must(fact is not None and when['test'] in fact['allowedTests'],'fact test is supported by allowlist')
 if fact:
  pytype={'string':str,'number':(int,float),'boolean':bool}[fact['valueType']]
  must(isinstance(when.get('value'),pytype),'condition value matches fact type')
for e in cat:
 must(e['parameterSchemaId']==BASE+'skill-effect-parameters.schema.json#/$defs/typedEffectRef',e['effectId']+' has exact parameter schema ref')
 if e['parameterContractStatus']=='gm-review-only':
  must(e['defaultExecution']!='existing-owner-authorized',e['effectId']+' cannot promise automatic execution')
for item in examples['application-pilot-increase-speed.draft.json']['onSuccess']+examples['application-pilot-increase-speed.draft.json']['onFailure']:
 must(item['effectId'] in ids and item['owner']==next(c['owner'] for c in cat if c['effectId']==item['effectId']),'effect-ref ownership matches catalog')
# lifecycle is proposed -> GM decision -> owner receipt only, must not simulate apply
intent=examples['skill-effect-intent.draft.json']; decision=examples['skill-effect-decision.draft.json'];receipt=examples['skill-effect-receipt.draft.json']
must(intent['requestId']==decision['requestId']==receipt['requestId'],'requests and decisions share id')
must(intent['idempotencyKey']==receipt['idempotencyKey'],'idempotency key passes through to owner receipt')
must(intent['effect']['owner']==receipt['owner'],'requested owner matches receipt owner')
must(receipt['status']!='applied','sample must not claim real owner mutation')
# Semantic gate for no crossing table bands, conditions alone not executable
for entry in examples['skill-difficulty-catalog.draft.json']['lookups']:
 if entry['kind']=='input-bands':
  ranges=sorted((r['minimumInput'],r['maximumInput']) for r in entry['rows'])
  must(all(lo<=hi for lo,hi in ranges),'band lower <= upper')
  must(all(ranges[i][1]<ranges[i+1][0] for i in range(len(ranges)-1)),'lookup bands do not overlap')
# v0.3 cross-domain capability and workflow contracts
cap=fixture('skill-owner-capability-catalog.draft.json');caps=cap['capabilities'];capids={x['id'] for x in caps}
ctx=fixture('skill-operation-context.draft.json');facility=fixture('skill-facility-capability.draft.json')
res=fixture('skill-resource-obligation.draft.json');resources=res['requirements'];resids={x['requirementId'] for x in resources}
flow=fixture('skill-workflow-template.draft.json');instance=fixture('skill-workflow-instance.draft.json');plan=fixture('skill-operation-plan.draft.json')
grant=fixture('grant-feat-workflow-entitlement.draft.json')
droidflow=fixture('skill-workflow-template-garage.draft.json');workflow=fixture('skill-workflow-template-workbench.draft.json')
talent=fixture('grant-talent-workflow-entitlement.synthetic.json')
# Negative schema cases
x=fixture('skill-owner-capability-catalog.draft.json');x['capabilities'][0]['implementationStatus']='runtime-certified';reject('static API cannot claim runtime certification without evidence','skill-owner-capability-catalog.schema.json',x)
x=fixture('skill-owner-capability-catalog.draft.json');x['capabilities'][0]['codeEvidence']['path']='../../system.json';reject('capability code evidence must stay in known module tree','skill-owner-capability-catalog.schema.json',x)
x=fixture('skill-workflow-template.draft.json');x['timePolicy']='auto-advance';reject('workflow time always GM controlled','skill-workflow-template.schema.json',x)
x=fixture('skill-workflow-template.draft.json');x['contentCertified']=True;reject('draft workflow cannot assert source certification','skill-workflow-template.schema.json',x)
x=fixture('skill-workflow-template.draft.json');x['releaseStatus']='runtime-ready';reject('runtime-ready needs source and owner evidence','skill-workflow-template.schema.json',x)
x=fixture('skill-workflow-template.draft.json');x['steps'][2]['rollSource']='force-power';del x['steps'][2]['applicationId'];reject('force power must refer to a canonical force rule','skill-workflow-template.schema.json',x)
x=fixture('skill-facility-capability.draft.json');x['authorizedBonusGrantIds']=['grant.uncertified'];reject('UI surface cannot become a bonus source','skill-facility-capability.schema.json',x)
x=fixture('skill-workflow-template.draft.json');x['steps'][2]['inlineFormula']='(roll.total + 1000)';reject('no arbitrary inline skill calculator','skill-workflow-template.schema.json',x)
x=fixture('skill-workflow-template.draft.json');x['steps'][3]['writePolicy']='direct-actor-update';reject('no direct state writes in workflow','skill-workflow-template.schema.json',x)
x=fixture('skill-workflow-template.draft.json');del x['steps'][2]['applicationId'];reject('skill check must name one canonical application','skill-workflow-template.schema.json',x)
x=fixture('skill-workflow-template.draft.json');x['steps'][3]['idempotencyRequired']=False;reject('owner mutation must be idempotent','skill-workflow-template.schema.json',x)
x=fixture('skill-operation-context.draft.json');x['ownerValidationRequired']=False;reject('ownership never inferred from surface','skill-operation-context.schema.json',x)
x=fixture('skill-operation-context.draft.json');x['gmTimePolicy']='world-time-automatic';reject('context cannot schedule world time','skill-operation-context.schema.json',x)
x=fixture('skill-facility-capability.draft.json');x['grantsAutomaticBonus']=True;reject('UI surface must not grant skill bonus','skill-facility-capability.schema.json',x)
x=fixture('skill-resource-obligation.draft.json');x['requirements'][0]['amount']=0;reject('owner quote cannot be replaced by silently free cost','skill-resource-obligation.schema.json',x)
x=fixture('skill-resource-obligation.draft.json');x['requirements'][0]['determination']='published-fixed';reject('fixed resource price needs amount and source identity','skill-resource-obligation.schema.json',x)
x=fixture('skill-resource-obligation.draft.json');x['requirements'][0]['determination']='gm-ruling';reject('GM ruling requires review status','skill-resource-obligation.schema.json',x)
x=fixture('skill-workflow-instance.draft.json');x['gmControlsTime']=False;reject('workflow instance never auto-advances time','skill-workflow-instance.schema.json',x)
x=fixture('skill-workflow-instance.draft.json');x['creditsCharged']=123;reject('workflow tracker cannot become finance authority','skill-workflow-instance.schema.json',x)
x=fixture('skill-operation-plan.draft.json');x['proposalState']='applied';reject('client plan never proves applied','skill-operation-plan.schema.json',x)
x=fixture('skill-operation-plan.draft.json');x['coordination']='existing-owner-transaction';reject('uncertified transaction cannot be presumed atomic','skill-operation-plan.schema.json',x)
x=fixture('skill-operation-plan.draft.json');x['gmApprovalRequired']=False;reject('provisional plan must request GM authorization','skill-operation-plan.schema.json',x)
x=fixture('skill-operation-plan.draft.json');x['steps'][0]['status']='committed';reject('client step cannot claim commit','skill-operation-plan.schema.json',x)
x=fixture('skill-operation-plan.draft.json');x['actorUpdate']={'system.credits':0};reject('plan must not contain arbitrary mutations','skill-operation-plan.schema.json',x)
x=fixture('grant-feat-workflow-entitlement.draft.json');x['effect']['writeActor']='system.installedSystems';reject('feat cannot write asset state','skill-rule-grant.schema.json',x)
x=fixture('grant-feat-workflow-entitlement.draft.json');x['effect']['permission']='grant-free-ship';reject('unknown feat workflow entitlement denied','skill-rule-grant.schema.json',x)
# Semantic cross-record integrity; JSON Schema alone cannot prove relational constraints.
must(len(caps)==len(capids),'all capability ids unique')
must(len(resids)==len(resources),'all resource ids unique')
must(facility['kind']=='ui-surface' and facility['grantsAutomaticBonus'] is False,'Shipyard screen does not prove a physical workshop')
must(set(facility['capabilities'])<=capids,'facility references only known capabilities')
must(ctx['ownerValidationRequired'] is True,'owner must validate identities')
must({'operator','owner','payer','asset'} <= {r['role'] for r in ctx['bindings']},'operator/owner/payer/asset are separate roles')
must(all(r['verification']=='unverified' for r in ctx['bindings']),'sample labels do not claim actor ownership')
must(flow['timePolicy']=='gm-adjudicated' and instance['gmControlsTime'],'source time policy survives workflow state')
must(flow['sourceStatus']=='design-only' and not flow['contentCertified'],'uncertified workflow is not released')
must(set(flow['resources'])<=resids,'workflow resources resolve to resource catalog')
for r in resources:
 if r.get('quoteCapabilityId'):
  must(r['quoteCapabilityId'] in capids,'quote capability must exist')
  match=next((x for x in caps if x['id']==r['quoteCapabilityId']),None)
  must(match is not None and match['operation']=='quote','resource quote resolves to a quote operation, not a transaction commit')
ids={x['stepId'] for x in flow['steps']}
must(len(ids)==len(flow['steps']),'workflow step ids unique')
for step in flow['steps']:
 must(set(step.get('dependsOn',[]))<=ids-{step['stepId']},'step dependencies valid and not self-referential')
 if step['kind'] in ('owner-gate','owner-operation'):must(step['capabilityId'] in capids,'workflow owner capability must be allowlisted')
 if step['kind']=='check':must(step['applicationId'] in flow['unresolvedRuleRefs'],'unknown skill application is explicitly held, not silently certified')
must(instance['templateId']==flow['id'] and instance['contextId']==ctx['contextId'],'live workflow binds template and context')
must(set(s['stepId'] for s in instance['stepStates'])<=ids,'instance step references valid')
must(plan['workflowInstanceId']==instance['instanceId'] and plan['contextId']==ctx['contextId'],'plan references exact instance/context')
must(set(plan['resourceRequirementIds'])<=resids,'proposal resources resolve')
must(set(plan['ownerCapabilities'])<=capids,'proposed owner operations resolve')
for s in plan['steps']:
 must(s['capabilityId'] in capids and s['status']=='proposed','owner step is allowlisted and proposed only')
must(plan['coordination']=='gm-sequenced' and plan['transactionCertification']=='unverified','multi-owner plan does not falsely claim global atomicity')
must(plan['gmApprovalRequired'] and plan['compensationPolicy']=='not-certified','failure and rollback remain explicit unresolved issues')
must(grant['effect']['workflowId']==grant['target']['workflowId'],'feat workflow permission target is scope-aligned')
must(talent['sourceKind']=='talent' and talent['effect']['workflowId']==droidflow['id'],'synthetic talent contract binds a workflow without granting a game rule')
must(droidflow['surface']=='garage' and not any(x.get('kind')=='check' for x in droidflow['steps']),'garage does not invent universal Mechanics check')
must(workflow['atomicity']=='no-commit' and 'D-013' in workflow.get('unresolvedRuleRefs',[]),'workbench source-blocked rules are held')
must(any(x.get('capabilityId')=='modification.install-provisional' for x in workflow['steps']),'workbench references existing provisional authority rather than inventing installer')
must(all(x['releaseStatus']=='design-only' and x['ownerCertification']=='unverified' for x in [flow,droidflow,workflow]),'all workflow fixtures remain uncertified')
must(grant['description']['rulesTextStatus']!='source-certified','design grant cannot certify rule claims')
for cap in caps:
 must(cap['implementationStatus']!='runtime-certified','no owner capability is called runtime certified by code inspection')
 if cap['implementationStatus']=='api-observed-static':
  must(cap['codeEvidence']['path'].startswith('scripts/'),'observed API has code evidence')
# Deliberate extra semantic mutation test: schema shape alone is insufficient
z=fixture('skill-workflow-template.draft.json');z['steps'][3]['capabilityId']='vehicle.unknown-write'
must(not validate('skill-workflow-template.schema.json',z),'schema alone cannot enforce foreign-key IDs; requires semantic validator')
must(z['steps'][3]['capabilityId'] not in capids,'semantic validator catches nonexistent capability despite shape validity')
z=fixture('skill-workflow-template.draft.json');z['steps'][3]['dependsOn']=['shipyard.unknown-step']
must(not validate('skill-workflow-template.schema.json',z),'schema alone cannot enforce dependency references')
must(not set(z['steps'][3]['dependsOn'])<=ids,'semantic validator catches unresolved step reference')

# Central interaction facade: five representative end-to-end domain scenarios (design-only).
interaction_files=[
 'interaction-repair-ship.draft.json',
 'interaction-move-light-object.draft.json',
 'interaction-palm-item.draft.json',
 'interaction-construct-lightsaber.draft.json',
 'interaction-talent-persuasion.synthetic.json'
]
ints=[fixture(name) for name in interaction_files]
assert len(ints)==5
# Deliberately malformed envelopes must fail structural validation.
q=fixture(interaction_files[0]);q['timePolicy']='auto-advance';reject('interaction cannot auto advance time','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[0]);q['directActorUpdate']={'system.hp':99};reject('interaction cannot write document paths','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[0]);q['checkPlan']['checks'][0]['checkAuthority']='existing-force-power';reject('Mechanics check cannot use force-power calculator','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[0]);del q['resultRoute']['capabilityId'];reject('ship repair needs owner capability','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[2]);q['resultRoute']['kind']='check-only';reject('check-only route has no GM review fields','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[0]);q['releaseStatus']='runtime-ready';reject('runtime-ready requires source certification and owner runtime evidence','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[0]);q['checkPlan']['mode']='none';reject('check mode none cannot include roll','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[0]);q['eligibility']['failUnknown']=False;reject('cannot assume missing context','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[3]);q['resultRoute']['kind']='owner-effect';reject('workflow route cannot pass as owner-effect without capability','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[2]);q['checkPlan']['checks'][0]['difficultyAuthority']='fixed-inline-DC';reject('no competing skill difficulty calculator','skill-interaction-contract.schema.json',q)
q=fixture(interaction_files[4]);q['statePolicy']['mutation']='direct-document-update';reject('feat/talent cannot mutate actor directly','skill-interaction-contract.schema.json',q)
# Cross-record constraints: schema shape cannot verify foreign keys or source ownership.
interaction_ids={x['id'] for x in ints}
must(len(interaction_ids)==5,'each example interaction identity unique')
must({x['invocation']['sourceKind'] for x in ints}=={'skill-application','class-feature','talent'},'single facade accepts skill, feature and talent sources')
must(all(x['releaseStatus']=='design-only' and x['ownerCertification']=='unverified' for x in ints),'examples cannot claim runtime certification')
must(all(x['timePolicy']=='gm-adjudicated' for x in ints),'GM is elapsed time authority')
must(all(x['checkPlan']['mode']=='single' for x in ints),'five very different operations share one roll request representation')
must(all(x['statePolicy']['mutation']=='domain-owner-only' for x in ints),'interaction cannot mutate directly')
must(all(x['checkPlan']['checks'][0]['checkAuthority']=='existing-skill-roll' for x in ints),'single shared skills resolver handles mechanics, UTF, stealth, persuasion')
must(ints[0]['resultRoute']['kind']=='owner-effect' and ints[0]['resultRoute']['capabilityId'] in capids,'ship repair routes through registered domain capability')
must(next(c for c in caps if c['id']=='vehicle.record-repair-result')['implementationStatus']=='design-only','repair write adapter not claimed already implemented')
must(ints[1]['resultRoute']['kind']=='gm-adjudicated' and ints[1]['resultRoute']['owner']=='force','Force application uses Force/GM consequence owner')
must(ints[2]['resultRoute']['kind']=='gm-adjudicated' and ints[2]['checkPlan']['checks'][0]['purpose']=='opposed','palm item opposed vs Perception; no inventory duplication')
must(ints[3]['resultRoute']['kind']=='workflow' and ints[3]['resultRoute']['owner']=='equipment','lightsaber construction is a workflow, not generic repair')
must(ints[4]['invocation']['sourceKind']=='talent' and ints[4]['checkPlan']['checks'][0]['skillKey']=='persuasion','talent trigger is separate from Persuasion check')
must('SYNTHETIC' in ints[4]['description'],'talent example explicitly fictional')
for r in ints:
 must(set(r['eligibility']['skillApplications'])=={c['applicationId'] for c in r['checkPlan']['checks']},r['id']+' references one corresponding skill application')
 must(r['eligibility']['permissionSource']=='published-rules-plus-scoped-grants',r['id']+' does not infer permissions')
 must(r['actionEconomy']=='from-canonical-application-or-source-rule',r['id']+' does not redefine actions')
 must(set(r['unresolvedRuleRefs'])!=set() or r['releaseStatus']=='design-only',r['id']+' unresolved references never authorize release')
q=fixture(interaction_files[0]);q['checkPlan']['checks'][0]['applicationId']='mechanics.unrelated-use'
must(not bool(validate('skill-interaction-contract.schema.json',q)),'shape remains valid when skill application FK broken')
must(q['checkPlan']['checks'][0]['applicationId'] not in q['eligibility']['skillApplications'],'semantic validator must catch inconsistent check/application identity')

# Additional facade variants confirm zero-roll feat, device-generated check and droid domain separation.
extras=[fixture(x) for x in ['interaction-repair-droid.draft.json','interaction-computer-spike.draft.json','interaction-feat-passive.synthetic.json']]
must(extras[0]['resultRoute']['owner']=='droid' and extras[0]['resultRoute']['capabilityId'] in capids,'droid repair uses droid domain instead of vehicle domain')
must(next(x for x in caps if x['id']=='droid.record-repair-result')['implementationStatus']=='design-only','new droid repair adapter remains unimplemented')
must(extras[1]['checkPlan']['checks'][0]['kind']=='device-check' and extras[1]['checkPlan']['checks'][0]['checkAuthority']=='existing-device','device check cannot use actor Use Computer total')
must(extras[1]['resultRoute']['owner']=='equipment','device owner controls activation/consumption')
must(extras[2]['invocation']['sourceKind']=='feat' and extras[2]['checkPlan']=={'mode':'none','checks':[]},'passive feat cannot invent roll')
must(extras[2]['resultRoute']['kind']=='check-only' and extras[2]['statePolicy']['authorization']=='no-state-write','passive feat does not mutate actor')
q=fixture('interaction-computer-spike.draft.json');q['checkPlan']['checks'][0]['checkAuthority']='existing-skill-roll';reject('device use cannot inherit actor skill modifiers','skill-interaction-contract.schema.json',q)
q=fixture('interaction-feat-passive.synthetic.json');q['checkPlan']['checks'].append(fixture('interaction-repair-ship.draft.json')['checkPlan']['checks'][0]);reject('passive feat with no-roll mode cannot create a check','skill-interaction-contract.schema.json',q)

assert set(examples)==set(links),(set(examples)-set(links),set(links)-set(examples))
result={'draftVersion':'0.3.0','metaSchemasValid':len(schemas),'positiveExampleChecks':len(links),'negativeCasesRejected':neg,'semanticAssertions':semantic,'errors':errors,'runtimeTestsPerformed':False,'notes':'Local design-only JSON Schema and semantic reference validation. No Foundry runtime or owner-transaction certification.'}
(P/'tests'/'validation-results.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
sys.exit(1 if errors else 0)
```

### `tests/validation-results.json`

```json
{
  "draftVersion": "0.3.0",
  "metaSchemasValid": 22,
  "positiveExampleChecks": 35,
  "negativeCasesRejected": 75,
  "semanticAssertions": 153,
  "errors": [],
  "runtimeTestsPerformed": false,
  "notes": "Local design-only JSON Schema and semantic reference validation. No Foundry runtime or owner-transaction certification."
}
```

## Checkpoint 13E — SHA-256 manifest and reconstruction

Every payload above is byte-for-byte recoverable; the manifest below includes SHA-256 hashes of README, full specification, schema JSON, example JSON, validator and validation results. The stand-alone ZIP contains the same files and is only a convenience copy.

```json
{
  "draftVersion": "0.3.0",
  "implementationStatus": "proposed-design-only",
  "baseline": "docflowGM/foundryvtt-swse main @ 82c2b083c9a03273863c0a35a7acd59a29427740",
  "priorAuditFindings": 158,
  "priorFoundryRegressionsProposed": 126,
  "sourceContentStatus": "Full published rules text still needs certification; not production source data",
  "recordCounts": {
    "schemas": 22,
    "examples": 35,
    "validationScripts": 1,
    "validationResultFiles": 1,
    "supportDocuments": 2
  },
  "validationResults": {
    "draftVersion": "0.3.0",
    "metaSchemasValid": 22,
    "positiveExampleChecks": 35,
    "negativeCasesRejected": 75,
    "semanticAssertions": 153,
    "errors": [],
    "runtimeTestsPerformed": false,
    "notes": "Local design-only JSON Schema and semantic reference validation. No Foundry runtime or owner-transaction certification."
  },
  "timePolicy": "GM-controlled elapsed time; action and duration published metadata only",
  "embeddedPayloads": {
    "README.md": "0198ff16e0a5d4e2e290f86dfcc0566df44bd46fbb2283962cdaff760e79f888",
    "SCHEMA_DESIGN_SPEC_v0_3.md": "7beb5d510babe55a935ef8c6a9f7dd77cdfbb080ba16b161bc8b6b59b8c374d6",
    "schemas/actor-skill-state.schema.json": "325efc0daabc80dbf506f5704d136ffabcf50680a42cd95acb1a5a3b21137ce1",
    "schemas/common.schema.json": "02eb625a772e72f0e939872ac53964d14352c3a6ca04150bb9e3dacf0c822f99",
    "schemas/skill-application.schema.json": "750cebc9fc4f271bdc149b75fffd7cd59929b111b788155bb751b3f3d1ed4d34",
    "schemas/skill-challenge-instance.schema.json": "ab1a1905aea8b2b425fc45242b702b2a5cfa345e4734b9606477da9b954aa565",
    "schemas/skill-challenge-template.schema.json": "822f369432e2e9988c02aeb940b6619bce459341792573debda91c5c4f88d317",
    "schemas/skill-condition-fact-catalog.schema.json": "c02d9d7c31df6dbc8fae36221590f771f6474513bf82dd4c7f3b8c361476e067",
    "schemas/skill-definition.schema.json": "f491740a4af402033a341a84ab600ae1ce0c4eb5d97317bef15f0850f7a97edc",
    "schemas/skill-difficulty-catalog.schema.json": "258f1a8b401fe326d37cb16568494cc1b58d21f3a4b2a0087e8144db1ee88ebc",
    "schemas/skill-effect-catalog.schema.json": "9a32815103c03d9b0ea68eec209c5fb632afd0c2eca35ff7e61e1ec8b36f1e60",
    "schemas/skill-effect-decision.schema.json": "b07a846e414f2484cb6bd0a0fb4817e08a3d494bafb5663215d696e14913335a",
    "schemas/skill-effect-intent.schema.json": "1e8fe5b467247a475934dd685f6603d570229c06d8bac088a6d1c81b366523e3",
    "schemas/skill-effect-parameters.schema.json": "e39c6db569615b6d656b0902d33e117ffd51aaeca86bdd84fc5b8c3c2f32006f",
    "schemas/skill-effect-receipt.schema.json": "985d75f7a1d40a593847b973242e546f0e6ea9198fcbd0930d7bfbcd89960f1c",
    "schemas/skill-facility-capability.schema.json": "7f8e9ad8ce78dece9acbed8154bc1ebd86622f1f84f6f4600428cf45bf0c43d6",
    "schemas/skill-interaction-contract.schema.json": "429a4c72b2b571ac8d79794a37f17946938351355d518c2e4001d05104f395a5",
    "schemas/skill-operation-context.schema.json": "3520466d14d0612df40381b268105f4be1534ab2b306c19ef14e89facdbe3bc1",
    "schemas/skill-operation-plan.schema.json": "d9ab2193ef200f07f39727e7460452a6b91c0a1bbbc569582392ee09e0adb524",
    "schemas/skill-owner-capability-catalog.schema.json": "333ac466eb819fa3c7d896d8b69cbf47674cc933e121aeb05d7243d736f26396",
    "schemas/skill-resource-obligation.schema.json": "0c7e5cef0cafe63c83416d41950c52e7bc3103871d79366d079a20cccc88ace2",
    "schemas/skill-rule-grant.schema.json": "44b31dd947a3ac0ddbd75114b6032621de3201186e9ec9ef99cdecdfeaa0369d",
    "schemas/skill-workflow-instance.schema.json": "906c4dffff99a6fe6f1750cf08e041f5ce5ccff09a0126bb74889f5b8cbec41b",
    "schemas/skill-workflow-template.schema.json": "69cf3ebbbd26fce0fe983724c10465736e46a95126dc38ed590997a2112e6d5f",
    "examples/actor-skill-state.draft.json": "95865a84350e8fad9ad4af498209a729e49b46a4f7739b3dcd7054cf2382bbc4",
    "examples/application-climb-accelerated.draft.json": "17749d5c4ebdb6af6c80b8abbcbd7cd316719da7c49cea09e408d4383cc2933a",
    "examples/application-device-computer-spike.draft.json": "df77a279164df2e19e58703cc92fecdc70cbc3d3fca1c2918a691e78887e52ea",
    "examples/application-pilot-increase-speed.draft.json": "2aa8e28f2eb0825de73044d59bc56c88c96d88bb42706acddbd84ba8cd4c1443",
    "examples/application-procedure-environmental-adaptation.draft.json": "d6d10814702b13a77ae7b7ef941962cdf38af77d5ab6c54a66c66ea39c93a9d8",
    "examples/challenge-instance.draft.json": "b7b495a6560bdf7a168168e181e291f5df60879e1beb9add1832e11a82145471",
    "examples/challenge-template.draft.json": "48251d7b921a0c4cc7e621afa2c689a61ec44777f2701a5c48d44d684abfcd7f",
    "examples/grant-feat-workflow-entitlement.draft.json": "857b80650edbdc2508a71ea18b88aa13632efd0240f206013b45361515948523",
    "examples/grant-near-human-empath-untrained.draft.json": "e1cc13618f6e44a40898ae16c816aa66e393cca271c283ec7603a2f49b45204a",
    "examples/grant-near-human-empath.draft.json": "1da07872beb597ff4e9239ade2cfd4eb889f72d7c2879edb87a00a1fc54822fe",
    "examples/grant-talent-workflow-entitlement.synthetic.json": "9d9e7d07aa1323ed6c02d879a99271ed8edca73d7bbac404e11a250f77107c0d",
    "examples/interaction-computer-spike.draft.json": "417f2e9eab320b6d7681b72a1c8f45af4754a8081d59d519504266bf9601a59d",
    "examples/interaction-construct-lightsaber.draft.json": "fd302c8576981722e5b67ca9ffbdc00d19d3182c4766fdc781204ab043b6e1f0",
    "examples/interaction-feat-passive.synthetic.json": "54d7ea9b8f7fb80a5ba8867b214227b88ee38331cc49872839c86590d33d7b10",
    "examples/interaction-move-light-object.draft.json": "18116d588e0fd013ce793ac073ee803626b5a50765541e8eecaad022e6a91cf1",
    "examples/interaction-palm-item.draft.json": "a364d33cc8acf561d9dd3d47dd93864d16f35a82740c86d5d203cb9885f4e6ba",
    "examples/interaction-repair-droid.draft.json": "04b17dffa9c00b15f66671f42408246ffd43f080ffedbc87733afb936173b2f3",
    "examples/interaction-repair-ship.draft.json": "603c8ee8d373cd8ffa477d27514253c6a573eebf2c025c3e2cc3a1f8860398c5",
    "examples/interaction-talent-persuasion.synthetic.json": "bceda39db9d47961278ba5c3af301b64703a9c214b06e8392ba9a15e1c04cd2f",
    "examples/skill-condition-fact-catalog.draft.json": "cd1db170fc7f9047edebb334e4a4921c92fe02d4a88c3b01a69b9544560715f1",
    "examples/skill-difficulty-catalog.draft.json": "4f1780c1cd66d37d8392158ba55f323fca0044f7cbdd8d4d7282628d77e99bd6",
    "examples/skill-effect-catalog.draft.json": "f1b3b1a4fed78a5403ed872c7c438d6abebe4459e93b5c1dd8a3fcd252832eb1",
    "examples/skill-effect-decision.draft.json": "14dfe91600b69a13df64997503eb491bb12504879c298a6eccbe522bf389e083",
    "examples/skill-effect-intent.draft.json": "34a44113d9b44b0fe31d5d0f8c1950cb347e8a0eab7097591f5d7cf42e4068bb",
    "examples/skill-effect-receipt.draft.json": "a03a0c3cf405ab682a2a59fb8a80c8e2edb7186c2f9c127775be349b407475b8",
    "examples/skill-facility-capability.draft.json": "d53ab71d7fa558e00be7818e5c7bfbfb3831c9199bf832a541a7982f35bbcaf8",
    "examples/skill-operation-context.draft.json": "d73812d4045614ea1911fece8abd5f099307bb89a531800a3f3c0a7aababd8e5",
    "examples/skill-operation-plan.draft.json": "495e58eb76b95d574431b6a0d6e5f1374f8627efe950f20f92ba3fd88825a150",
    "examples/skill-owner-capability-catalog.draft.json": "21123c7facf8db6e1f4ecd8e78522ff1c5a0b16750e3878f4b03ccb9fa442a51",
    "examples/skill-pilot.draft.json": "7425b328815bda846e975e9b4523a8b435107e97907d9e8b377f8933c4894df5",
    "examples/skill-resource-obligation.draft.json": "be25040582f8cf11fd7d527e3460da14f1fdbc22d5b5f78aa15a7a43a70b5101",
    "examples/skill-workflow-instance.draft.json": "adc664ca1808809486e59f6df47c656ce84895abd95cfc5215f2e37f64859988",
    "examples/skill-workflow-template-garage.draft.json": "acb832b3069a7ada10594083dc5a3a34e148d1ce07accf33a88c2ab6b11bb64d",
    "examples/skill-workflow-template-workbench.draft.json": "e99dd68d469cf80a24c205f3d7039d7c81ebe874dc96ab935221ca617a2f613e",
    "examples/skill-workflow-template.draft.json": "e85e82a7c46a98c63ad3d48418cd1d272f299527e2bbee8e25c9f79849a9626d",
    "tests/validate_v03.py": "aa73291ff6e2c731f8e4153d7155f3e2d499f9d595cbf829a77045fc3802c326",
    "tests/validation-results.json": "8c57be66990f86fabfaba97fbf1903ce9ffac05728a8ee8bf7854f538d1fcdde"
  },
  "newCentralContract": "schemas/skill-interaction-contract.schema.json",
  "coreUserScenarios": [
    "examples/interaction-repair-ship.draft.json",
    "examples/interaction-move-light-object.draft.json",
    "examples/interaction-palm-item.draft.json",
    "examples/interaction-construct-lightsaber.draft.json",
    "examples/interaction-talent-persuasion.synthetic.json"
  ],
  "useOfExistingRules": "All effects must delegate to existing domain owners; no universal skill calculator or writer"
}
```

## Checkpoint 13F — Production release hold

These are schema **design files**, not implementation, shipped pack content, or permissions to write assets. A future user-authorized Claude implementation must (1) complete source/errata certification; (2) reconcile real feat/talent and application identities; (3) certify owner APIs and payer/asset ownership; (4) ensure exactly-once native transactions / reconciliation; (5) run Foundry v13 regression tests; and (6) preserve GM time control. No compatibility shims, legacy migrations, manual write shortcuts or new calculators are permitted.

<!-- SWSE_SCHEMA_CHECKPOINT_13_V03_END -->

---

# Checkpoint 14 — Comprehensive Skill Roll Formation, Adjudication, and V2 Cutover Architecture

**Date:** 2026-11-23 (America/New_York). **Audited read-only repository:** `docflowGM/foundryvtt-swse`, `main @ 82c2b083c9a03273863c0a35a7acd59a29427740`. **Execution status:** static source inspection ONLY; no Foundry client launched, tests run against GitHub checkout, code written, branch changed or GitHub push. **Audit state:** major live and candidate entry paths mapped; full repository-wide dynamic reachability and every feat integration are still OPEN. This chapter is a design/refactor recommendation, not an authorization to implement. **Source hierarchy and DECISION-001 remain unchanged.**

## 14A — Canonical math and permission trace, as implemented

The currently intended normal skill calculation is **one d20 plus the actor's derived skill modifier, applicable contextual contributions, and an optional legally spent Force Point modifier**. This is distributed across distinct layers:

1. **Actor projection — `scripts/actors/derived/derived-calculator.js:470–775`.** For each canonical skill, `system.derived.skills[skillKey].total` includes the ability modifier; `system.skills.<key>.miscMod`; species/passive grants; +5 training (or ranked-mode ranks); half heroic level unless disabled by an approved house rule; +5 Skill Focus, with special dedup against separately collected Skill Focus modifiers; appropriate occupation benefits; `ModifierEngine` feat/talent/item/effect contributions; eligible passive state; armor/shield check penalty; and condition-track penalty. **Some substitutions are currently applied here by rewriting the derived target total** (`:780–839`), notably Force Deception, Force Treatment, Force Persuasion and Insight of the Force. The actor projection must remain a *static calculation authority*, not become a dispatcher for every possible action.
2. **Normal skill application — `scripts/rolls/skills.js:190–418`.** It reads the derived modifier (`:214–222`), asks `SkillEnforcementEngine.evaluate` for eligibility (`:225–232`), then directly adds optional `customModifier`, feat/talent-derived `SkillFeatResolver.getSkillCheckBonuses`, equipment-specific skill hooks, Shaper Lore, and observed-target bonuses. It handles custom 2d20-keep-highest cases, Force Point request options, Take 10/Take 20 and a species-reroll prompt. `RollCore.execute({ domain: 'skill.<skillKey>', baseBonus: ..., skipStaticModifiers: true })` is used at `:293–329`. It posts an SWSE skill chat message and returns a **bare Foundry Roll or `null`**, not a structured check decision.
3. **Dice/modifier engine — `scripts/engine/roll/roll-core.js:8–165`.** With `skipStaticModifiers: true`, it obtains contextual SWSE Active Effect intents, resolves typed stacking using `ModifierUtils`, adds the dice result and an authorized Force Point bonus, and returns a structured internal execution result. `ModifierEngine.getAllModifiers` scans feat/talent/species/background/condition/item/droid/vehicle/custom/active effect sources (`scripts/engine/effects/modifiers/ModifierEngine.js:308–373`). The applied/suppressed modifier ledger is generated from the resolved modifier list. **Do not replace RollCore or ModifierEngine with a second skill dice engine.**
4. **Feature-specific checks and dispatch — multiple files below.** Feats and talents can supply permanent modifiers, targeted use bonuses, optional ability substitutions, action-economy overrides, rerolls, different dice, and successful-roll outcomes. Force-power, lightsaber, shipyard and droid workflow owners also invoke checks. Their check evaluation needs to converge; the **outcome owners and economic/installation/combat validators must stay separate**.
5. **Present/adjudicate.** The regular skill chat card lists some provenance, but its output lacks a stable canonical application/interaction ID, a single final result after possible rerolls, normalized DC/margin and check authorization evidence. Skill Challenge review uses `scripts/engine/skill-challenges/SkillChallengeRollAdapter.js`, but there is no verified invocation from `rollSkill()` itself. Do not infer that an available adapter implies universal real-world activation.

**Formula boundary:**

```text
STATIC SKILL COMPONENTS  = ability modifier
                         + half heroic level (if enabled)
                         + training bonus OR optional ranked-mode ranks
                         + Skill Focus contribution (once, respecting typed stacking)
                         + misc contribution
                         + eligible static feat/talent/species/background/gear effects
                         + eligible passive/condition/armor contributions

CONTEXTUAL COMPONENTS    = eligible application-specific feat/talent/species/equipment effects
                         + explicit environment/target/crew/workflow contributions
                         + typed and source-aware stacking, once

CHECK TOTAL              = selected die result OR permitted Take 10/20 value
                         + STATIC SKILL COMPONENTS
                         + CONTEXTUAL COMPONENTS
                         + lawfully spent Force Point bonus, if any
```

This is a **structural decomposition**, not permission to sum the published bonuses blindly. The same source must have one stable `sourceId + ruleId + applicationId` identity. Competence/equipment/etc bonuses must follow the actual SWSE stacking rules. Skill-use DCs, defenses, opposed rolls, tier tables, formula thresholds, prerequisites and action costs are **not themselves numeric bonus modifiers**. Ordinary ability checks use ability math, not half-level skill math. Device-generated checks and generic crew checks use their **own** published stat sources but return the same normalized check-result envelope.

## 14B — Verified call-path and owner matrix

| Entry point / consumer | Current path and source evidence | Check-math treatment | Cutover ruling |
|---|---|---|---|
| Character/Droid/NPC common skill check | `scripts/rolls/skills.js:190–418`, V2 sheet dispatch | Derived total + contextual RollCore | **PRESERVE** core math; front with interaction admission; return a typed outcome |
| Extra Skill Use menus | `scripts/utils/skill-use-filter.js:305–406`; sheet `scripts/sheets/v2/character-like-sheet.js:6725–6790` | Delegates to `rollSkill`, but training is partly sheet-specific | **REALIGN** permission, DC and effect ownership within central request |
| Enhanced/compatibility skill roller | `scripts/combat/rolls/enhanced-rolls.js:1302–1371` | Calls canonical roller, then expects `result.roll` | **REPAIR RETURN ADAPTER**; test all actual callers |
| Feat-sourced situational skill bonus | `scripts/engine/skills/skill-feat-resolver.js:270–299` | Flat sum of rule values despite stored types | **REALIGN TYPED LEDGER** and stacking |
| Team and Rebellion species skill-feat bonuses | `scripts/engine/feats/team-feat-runtime-patches.js:151–164`; `rebellion-species-skill-feat-runtime-patches.js:183–193` | Monkey-patched addition of sums | **REPLACE PROVIDER INTERFACE** in clean V2 cutover; retain precise feature rules |
| General passive feats/talents | `scripts/engine/effects/modifiers/ModifierEngine.js:308–373,775–920` | `skillBonuses` scalar emitted as untyped modifier | **CERTIFY TYPES** and source identity, keep modifier engine |
| Dynamic feat rule families | `scripts/engine/feats/skill-feat-normalization-hooks.js`; `skill-feat-expanded-normalization-hooks.js`; `skill-feat-expanded-addendum-normalization-hooks.js`; `skill-feat-runtime-patches.js` | Mixed metadata sources: bonuses, access, substitution, reroll, economy | **NORMALIZE GRANTS** onto one typed rule-grant contract; effects still owned by their domains |
| Skill Feat rule resolver | `scripts/engine/skills/skill-feat-rule-resolver.js:132–270` | Separate `abilityMeta.rules` collector; grants and rerolls outside base modifier path | **SINGLE RULE-ID CENSUS**; all findings remain conditional on source verification |
| Athletics/ranked house rules | `scripts/engine/skills/SkillRules.js`; `scripts/engine/skills/ranked-skills-engine.js`; `scripts/rolls/skills.js:77–127` | Alternative legitimate configured math | **KEEP POLICY VARIANTS** explicit, selected once per request |
| Custom noncanonical skills | `scripts/rolls/custom-skill-roller.js:27–120` | Separate local ability/trained/half-level/focus calculator | **ISOLATE/ADAPT** as sanctioned custom-skill kind; never corrupt 25 canonical IDs |
| Force-power use | `scripts/rolls/force-powers.js:63–107` | UTF-derived base, RollCore domain `force-power.activation` | **SHARED CONTRACT, FORCE DOMAIN**; preserve power-specific legality/targets |
| Force execution/regimens | `scripts/engine/force/force-executor.js:199–265,820–845`; `force-regimen-executor.js:173–243` | Separate RollCore domains and contextual bonuses | **NORMALIZE CHECK OUTPUT**; retain Force resource/effect authority |
| Consular talent actions | `scripts/engine/talent/consular-talent-actions.js:255,424,658,680,702,728,879` | Already calls `rollSkillCheck` | **LOW-RISK ADAPTER** to source-ID contract and typed outcomes |
| Sentinel/Lightsaber/Guardian Spirit talents | `sentinel-talent-actions.js:351,397`; `lightsaber-talent-actions.js:267,325,395,491`; `guardian-spirit-actions.js:263` | Already canonical check calls | **PRESERVE ACTION OWNERS**, surface application/check contexts |
| Jedi Prestige activated reroll | `scripts/engine/talent/jedi-prestige-talent-actions.js:142–146` | Two `RollEngine.safeRoll(1d20 + derivedTotal)` | **REPLACE INDEPENDENT SKILL ROLL** with unified reroll lineage |
| Sith talent skills | `scripts/engine/talent/sith-talent-actions.js:403–405,437–439,556–559,588–592` | Own UTF bonus accessor and d20 formulas | **REPLACE INDEPENDENT CHECK**, preserve target damage/healing/Force point owners |
| Force Adept talent skills | `scripts/engine/talent/force-adept-talent-actions.js:134,303–308,635–637` | Manual Persuasion, UTF, and rerolls | **REPLACE INDEPENDENT CHECK**, preserve talent outcome owners |
| Lightsaber construction | `scripts/engine/crafting/lightsaber-construction-engine.js:363–398,563–607` | Re-derives UTF; `safeRoll(1d20 + modifier)` or manual Take10 | **REPLACE CHECK ARITHMETIC ONLY**; preserve construction, item, crystal, economics |
| Provisional weapon/armor modification | `scripts/engine/customization/modification-v2-runtime/modification-install-service.js:257–287` | Calls canonical Mechanics or GM-entered total | **PRESERVE SERVICE**, require unified check receipt and GM provenance |
| Tech Specialist upgrades | `scripts/engine/customization/tech-specialist-modification-service.js:425–442` | Calls canonical Mechanics | **PRESERVE**, use typed interaction and ownership/economics guard |
| Shipyard installation job | `scripts/engine/vehicles/vehicle-installation-service.js:375–403` | Reads `actor.system.skills.mechanics.total` and rolls bare d20 | **REPLACE CHECK**; preserve job ledger/EP/credits/GM workday authority |
| Custom vehicle construction | `scripts/engine/vehicles/custom-vehicle-construction-service.js:172–193` | Same raw Mechanics total + bare d20 | **REPLACE CHECK**; preserve design/approval/asset delivery |
| Named vehicle crew Pilot/astrogate/sensors | `scripts/engine/vehicles/vehicle-operating-context-service.js:33–70`; `crew-skill-router.js:193–212` | Delegates to `rollSkill`, but vehicle gear bonus is folded into customModifier | **TYPED EQUIPMENT PROVENANCE** via vehicle owner/context |
| Abstract/unassigned crew | `scripts/sheets/v2/vehicle-sheet/crew-skill-router.js:100–136`; `vehicle-operating-context-service.js:41` | Generic crew-quality d20/bonus, no normal trained actor | **PRESERVE DISTINCT ABSTRACT CREW CHECK**, fail closed for training-gated uses |
| Personal/vehicle shields (skill consequence) | `SkillUseFilter.rollSkillUseApplication` and shield dispatcher | Skill roll followed by ActorEngine shield effect | **ONE RESULT -> ONE OWNER EFFECT**, target may differ from operator |
| Legacy independent skill-use helpers | `scripts/skills/skill-uses.js` (~3,454 lines, 17 classes), `scripts/rolls/skills-reference.js:343–359` | Own `safeRoll('1d20')`, add potentially stale `actor.system.skills` totals; hyphenated skill keys | **QUARANTINE PENDING LIVE CALLER PROOF**; do not promote as V2 authority or delete blindly |
| Skill Challenge checks | `scripts/engine/skill-challenges/SkillChallengeRollAdapter.js:137–249` | Adapter reads roll/chat and requests GM review | **INTEGRATE TYPED FINAL RESULT** at one stable dispatch, never automatic success/time advancement |
| Ability checks | `scripts/combat/rolls/enhanced-rolls.js:1379–1528` | RollCore `ability.<key>`, no skill half-level base | **PRESERVE DISTINCT CHECK KIND**, accepted by Skill Challenge if GM permits |
| Device-generated checks / non-actor hazards | `packs/equipment-tech.db` Computer Spike; `scripts/engine/vehicles/vehicle-mine-service.js:48–49` | Some roll fixed device modifier independent of character | **UNIFIED RESULT SHAPE, NOT CHARACTER SKILL MATH** |

**Scope note:** All 24 `.js` files under `scripts/engine/talent` were inspected by pinned-source search for direct `rollSkill`, `rollSkillCheck`, `RollCore`, `safeRoll`, and hardcoded skill formulas. Only the named modules above show material direct skill-roll construction; other talent behaviors may be indirect via imported services, metadata or dynamic dispatch. There are at least 94 feat modules in `scripts/engine/feats`; source-focused modules above were reviewed, **not all 94 feat files or every possible registration path**. Full dynamic callsite, hook and addon reachability remains OPEN. Repository code-search findings are NOT proof of non-execution.

## 14C — New Checkpoint 14 findings (read-only, source-supported)

### P0-159 — Enhanced skill wrapper assumes the wrong return shape — VERIFIED STATIC, HIGH
`SWSERoll.rollSkill()` in `scripts/combat/rolls/enhanced-rolls.js:1302–1371` assigns the result of `canonicalRollSkillCheck()` to `result` and then tests `result?.roll`, whereas `scripts/rolls/skills.js:418` aliases that function to one returning a Foundry `Roll` or `null`. The wrapper also attempts `result.roll.total` and `result.success`. This is a source-level contract incompatibility. **Action:** legacy/public entry must adapt the normalized V2 `SkillCheckResult`, not guess the shape. **Acceptance:** real wrapper invocation returns the same final total/result as a direct sheet skill check and retains DC evidence.

### P0-160 — Bare Roll return cannot certify application adjudication — VERIFIED STRUCTURAL GAP, HIGH
The canonical `rollSkill()` returns `chatRoll` rather than a typed result with check kind, application ID, DC/target defense, success, margin, provenance and final reroll. The lower-level RollCore result already holds some decomposition, but the public seam drops it. **Action:** standardized `SkillCheckResult`; optional UI adapters for Roll-only consumers, no persistent compatibility shim. **Acceptance:** result and chat share the same authoritative outcome and receipt ID.

### P0-161 — Permission decisions are not fully consumed — VERIFIED STATIC, HIGH
`SkillEnforcementEngine.evaluate()` returns `penalties`, `substitutions`, `overrides` and `warnings` (`skill-enforcement-engine.js:35–80`), but `rolls/skills.js:225–232` checks only `.allowed`. Independent `training-rule.js` reads skill configuration with permissive fallback; the `substitution-rule.js` and `feat-species-rule.js` remain pass-through placeholders. **Action:** one preflight permission contract with typed outcomes; do not blindly add penalty arrays until double-application is excluded. **Acceptance:** forced DC, substituted skill, treated-as-trained, AutoSuccess/Fail and explanation each have one executor and one receipt when source-justified.

### P0-162 — Trained-only application gates depend on which UI calls the service — VERIFIED STATIC, HIGH
`SkillUseFilter.canAccessSkillUse()` accepts structured non-Force applications after very limited typed requirements; `rollSkillUseApplication()` does not generally reject `trainedOnly` (`skill-use-filter.js:51–86,305–370`). Character sheet `character-like-sheet.js:6735–6742` checks training, while the vehicle-crew router checks Recharge Shields specially (`crew-skill-router.js:250–266`). **Action:** put application eligibility in the same shared preflight, independent of UI. **Acceptance:** direct programmatic calls and every screen enforce the same trained-only/exception rule.

### P0-163 — Contextual feat/talent bonuses bypass typed stacking — VERIFIED STATIC, HIGH
`SkillFeatResolver.getSkillCheckBonuses()` iterates `abilityMeta.skillCheckBonuses` and returns simple sum (`skill-feat-resolver.js:270–299`) even though bonuses retain a `type` and `ModifierUtils.resolveStacking` implements typed stacking. **Action:** emit normalized `Modifier` entries, and resolve them against the static modifier ledger once. **Acceptance:** two overlapping competence/equipment grants do not both add; untyped legitimate distinct grants stack; suppressed items appear in the breakdown.

### P0-164 — Monkey-patched feat/species bonus providers add totals outside one ledger — VERIFIED STATIC, HIGH
`team-feat-runtime-patches.js:151–164` and `rebellion-species-skill-feat-runtime-patches.js:183–193` patch the same resolver and add numeric total fragments. **Action:** make each a registered source of typed candidates with stable IDs; evaluate once in a deterministic order, preserving their conditional feature rules. **Acceptance:** feature enablement order cannot change the final bonus, and no rule is added twice.

### P0-165 — Generic feat/talent `skillBonuses` lose published bonus types — VERIFIED STATIC, HIGH
`ModifierEngine._getFeatModifiers()` and `_getTalentModifiers()` convert numeric `system.skillBonuses` entries into `ModifierType.UNTYPED` (`ModifierEngine.js:775–920`). **Action:** certify published types and route from source-specific `RuleGrant` metadata; unknown types fail certification rather than default to stackable. **Acceptance:** identical source bonus manifests produce rules-accurate typed stacking, not raw addition.

### P0-166 — Static and conditional modifier pools need an explicit once-only reconciliation ledger — VERIFIED ARCHITECTURAL RISK, HIGH
`DerivedCalculator` already aggregates base static modifiers, whereas `rollSkill()` adds selected feat/equipment/target bonuses, and `RollCore` uses `skipStaticModifiers` to avoid re-adding normal base modifiers. That split is intentional, but source identity is not reconciled across the ad hoc conditional numeric additions. **Action:** preserve single derived scalar and RollCore; expose a reconciled candidate ledger with `staticIncluded`, `applied`, `suppressed`, `sourceId`, `ruleId`, `type`, `scope`, `context`. **Acceptance:** base total plus truly contextual total equals the exact reported formula with no duplicate grant.

### P0-167 — Canonical roller's fallback skill math is incomplete — VERIFIED STATIC, MEDIUM
If `derived.skills` is missing, `rolls/skills.js:213–222` computes an abbreviated total lacking passive/species/condition/armor contributions. **Action:** either fail closed until the canonical projection exists, or use the same verified derivation authority; no local formula guess. **Acceptance:** unavailable derived state never silently produces a partial 'valid' total.

### P0-168 — `calculateSkillModifier()` is a second incomplete formula — VERIFIED STATIC, MEDIUM
`rolls/skills.js:420–438` recomputes a skill modifier without half-level and many other components. Reachability not yet proven. **Action:** remove its role as a calculation authority in the clean cutover after importer inspection; replace with read-only canonical derived access. **Acceptance:** zero independent numeric skill-math helpers in live canonical consumers.

### P0-169 — Custom skill roller independently calculates bonus and has different eligibility — VERIFIED STATIC, MEDIUM
`rolls/custom-skill-roller.js:27–120` uses a local ability + half-level + trained/focused/misc algorithm and `RollCore` domain `customSkill.<id>`. **Action:** define a distinct custom-skill check kind with explicit house-rule policy and no collision with 25 published skill identities; reuse central check math policy where applicable. **Acceptance:** custom skill cannot masquerade as canonical Knowledge/UTF or satisfy skill prerequisites without a legal grant.

### P0-170 — Sith talent actions directly assemble independent UTF/skill rolls — VERIFIED STATIC, HIGH
`engine/talent/sith-talent-actions.js:403–405,437–439,556–559,588–592` reads UTF totals and uses direct `safeRoll('1d20 + ...')`; e.g. Dark Healing Field and Entreat Beast. These rolls are not guaranteed to receive the same conditional feat/equipment/target handling as `rollSkill`. **Action:** dispatch a typed skill interaction to canonical check; retain Sith talent damage/heal/Force Point/actor ownership rules. **Acceptance:** same actor/context yields same UTF check bonus independent of calling surface, and special outcomes remain intact.

### P0-171 — Force Adept talent actions directly assemble skill rolls and independent rerolls — VERIFIED STATIC, HIGH
`engine/talent/force-adept-talent-actions.js:134,303–308,635–637` contains direct Persuasion and UTF d20 construction. **Action:** typed talent-granted `SkillInteractionContract` + common check-result/reroll lineage; source-specific outcomes stay in talent owners. **Acceptance:** feats, species and target-context modifiers are not lost.

### P0-172 — Jedi Prestige reroll duplicates the original check — VERIFIED STATIC, HIGH
`engine/talent/jedi-prestige-talent-actions.js:142–146` creates two fresh `1d20 + derivedTotal` rolls for a skill reroll, rather than referring to the original roll's receipt. **Action:** one canonical reroll request linked to original attempt; preserve feature-specific choose-better policy. **Acceptance:** exactly one result is final, original not replaced with an unrelated sample, no repeat cost unless published.

### P0-173 — Lightsaber construction rolls against a private UTF calculation — VERIFIED STATIC, HIGH
`engine/crafting/lightsaber-construction-engine.js:363–398,563–607` has its own `getUseTheForceTotal` fallback and manual Take10/`safeRoll` logic. **Action:** central skill check request for lightsaber construction, including prohibited Take20 and its published DC, with the existing construction engine solely owning crystal/chassis, material/cost and committed item. **Acceptance:** player-facing construction and character-sheet UTF produce identical allowed check components; construction fails closed on unsupported training/choice.

### P0-174 — Shipyard installation check uses possibly stale stored Mechanics `.total` and raw d20 — VERIFIED STATIC, HIGH
`engine/vehicles/vehicle-installation-service.js:375–403` reads `installerActor.system.skills.mechanics.total`, then rolls an isolated `new Roll('1d20')` and adds its own retry bonus. The primary published V2 actor projection is `derived.skills.mechanics.total`. **Action:** provide one canonical skill check result to `VehicleInstallationService.recordCheck`; retain GM-recorded days, ownership, EP reservations, retry bonus, jobs, transaction receipts and sealed installation ledger. **Acceptance:** trained installer with valid derived Mechanics may roll; retry modifier applied once; no charges/installation from rejected check; GM input remains explicit recorded override.

### P0-175 — Custom vehicle design repeats the stale-bonus/raw-d20 pattern — VERIFIED STATIC, HIGH
`engine/vehicles/custom-vehicle-construction-service.js:172–193` uses `designerActor.system.skills.mechanics.total` plus bare `new Roll('1d20')` or a GM-supplied total. **Action:** central check result bound to design ID; preserve design progress, approval, asset creation and transaction authority. **Acceptance:** check success, paid cost and created asset refer to the same unique attempt/receipt.

### P0-176 — Vehicle sensor/navicomputer equipment bonuses lose their typed provenance — VERIFIED STATIC, HIGH
`engine/vehicles/vehicle-operating-context-service.js:50–70` adds `vehicleSkillEquipmentBonus().total` to `options.customModifier`, despite the source being vehicle equipment, not an untyped GM bonus. **Action:** publish a vehicle context modifier candidate with source, type and target use; pass it into the normal resolver, not `customModifier`. **Acceptance:** nonstacking equipment sources obey published type and sensor bonuses apply only to appropriate applications.

### P0-177 — Abstract crew and device checks need explicit different check kinds — VERIFIED DESIGN GAP, MEDIUM
`crew-skill-router.js:100–136`, `vehicle-operating-context-service.js:41`, `vehicle-mine-service.js:48–49`, and Computer Spike data describe checks where no heroic character training-derived skill total should be assumed. **Action:** `checkKind='abstractCrew'|'device'|'skill'|'ability'|'forcePower'`, with one envelope but source-specific formula/authority. **Acceptance:** generic crew does not silently pass trained-only Recharge Shields; Computer Spike never gains operator UTF/UseComputer ability bonus.

### P0-178 — Force-power/regimen rolls use alternate domains and result contracts — VERIFIED STATIC, MEDIUM
`rolls/force-powers.js:70–108`, `engine/force/force-executor.js:199–260,820–845` and `force-regimen-executor.js:173–243` feed derived UTF or other force total into RollCore under custom domains, which can have a different modifier target than `skill.useTheForce`. **Action:** shared check request with explicit Force domain and source rule, and deliberate type/target mapping; do **not** automatically merge all Force power activation effects with ordinary UTF application bonuses. **Acceptance:** each feature's published eligible bonuses apply, ineligible ones do not; no duplicate FP resource spending.

### P0-179 — Automatic species reroll posts old check first and has no usage-marking call on that path — VERIFIED STATIC, HIGH
`rolls/skills.js:343–412` posts original chat then calls `SpeciesRerollHandler.offerReroll()`. `species-reroll-handler.js:114–174` computes a subsequent final roll but its `_markTraitUsed` appears in a *different* chat-button handler (`:388`), not that auto path. **Action:** one pre/post-roll receipt with reroll selection and resource record. **Acceptance:** an encounter-limited species reroll is consumed once even when launched from the normal skill prompt; challenge/outcome consumes the chosen final value, not stale chat.

### P0-180 — Feat reroll chat button creates an independent formula roll outside a common final-result envelope — VERIFIED STATIC, HIGH
`skill-feat-resolver.js:385–456` pulls a formula from button data, executes `RollEngine.safeRoll` and posts a separate result. Encounter use is marked with `EncounterUseTracker`, but the system does not issue an authoritative replacement for the prior skill check. **Action:** structured `SkillRerollLineage` keyed by original attempt ID, re-evaluate context legality, preserve resource receipt and keep/replace semantics. **Acceptance:** a single final accepted total updates downstream challenge/adjudication consistently without double-counting effects.

### P0-181 — Take 10/20 eligibility is not enforced centrally — VERIFIED STATIC, HIGH
`rolls/skills.js:265–266,293–329` accepts requested Take10/Take20 modes; feature owners such as `lightsaber-construction-engine.js:563–577` independently prohibit Take20 or require Take10 sufficiency. **Action:** source-certified per-application take-X permissions and context gate before entering RollCore; no universal unvalidated Take20. **Acceptance:** same source/application disallows Take20 via sheet, skill use, talent, vehicle, and workbench equally.

### P0-182 — Old consolidated skill-use library is an alternate unverified calculator — VERIFIED CODE, REACHABILITY OPEN, MEDIUM
`scripts/skills/skill-uses.js:1–145,210–275,3400–3454` contains 17 classes building their own d20 + skill stored `total` via `RollEngine.safeRoll` with inconsistent legacy names. `rolls/skills-reference.js:343–359` provides another independent roll path. Repo search did not establish live imports for most class names; do **not** claim gameplay presently follows them. **Action:** quarantine from future V2 authoring, enumerate every static/dynamic call site before removal, replace any confirmed live caller with central contract. **Acceptance:** no canonical use bypasses normal roll once conversion is complete.

### P0-183 — Skill Challenge and GM adjudication lack a shared final-outcome receipt — VERIFIED STRUCTURAL GAP, HIGH
`SkillChallengeRollAdapter` can read skill messages and submit GM review (`:137–249`), but the regular roll path does not call it; multiple reroll sources can create later totals without altering the initial message. **Action:** the central result envelope includes original attempt and `finalResultId`; challenge attachment only after final roll/review, and GM explicitly accepts success/failure/contribution. **Acceptance:** no auto-increment from a passed DC, no accidental duplicate advancement, no automatic timed challenge expiration (DECISION-001).

### P0-184 — Adjudication may be applied before the final permitted reroll — VERIFIED ARCHITECTURAL RISK, HIGH
Different modules act on raw `roll.total`, while others post their own cards or alter results after the initial message. The new contract must define one canonical **preflight → roll → optional reroll/choice → final check → GM/domain outcome** transition, with explicit `pending` vs `final` states. **Action:** outcome owners consume only a final receipt, not an arbitrary original Roll, and idempotency/revision prevents duplicate application. **Acceptance:** resending or reopening a chat card does not repeat a ship repair, droid change, payment, or condition effect.

### P0-185 — Daily feat-use limiter reads real calendar date, contrary to GM-controlled in-world days — VERIFIED STATIC / POLICY CONFLICT, MEDIUM
`engine/feats/skill-feat-runtime-patches.js:100–116` uses `new Date().toISOString().slice(0,10)` for once-per-day use tracking. This is a real calendar, not the GM's adjudication of an in-world day. **Action:** GM scene/day epoch metadata/explicit reset, never wall-clock event for published once-per-day benefits. **Acceptance:** no in-world ability replenishes solely because local midnight passes; GM may advance adjudicated day. This is source policy `DECISION-001`, not a call for real-time timers.

## 14D — V2 canonical skill-check contract (draft requirements, not release-certified)

**Do not build a new `SkillCalculator`.** The proposed **universal entry** is `resolveSkillInteraction(request)`, consuming the existing Checkpoint 13 `SkillInteractionContract`. It produces a typed **check request/receipt** and delegates all numeric dice arithmetic to `RollCore` and static actor math to the V2 derived authority. Feature domains retain their own effect execution interfaces. The name is conceptual; no executable API has been added.

The proposed request contract needs **stable immutable IDs**, not name-snipe or JSON fallback identities:

```json
{
  "schemaVersion": "0.4.0-draft",
  "interactionId": "lightsaber.construct-standard",
  "requestId": "unique-attempt-id",
  "initiatorActorId": "actor-id",
  "source": { "kind": "skillApplication", "id": "use-the-force.construct-lightsaber" },
  "check": {
    "kind": "skill",
    "skillKey": "useTheForce",
    "mode": "roll",
    "dc": { "kind": "fixed", "value": 20 }
  },
  "context": {
    "targetActorId": null,
    "targetItemId": null,
    "vehicleActorId": null,
    "workflowInstanceId": "construction-job-id",
    "facts": []
  },
  "approval": { "gmReview": false, "timeAdjudicatedByGM": true }
}
```

The object above is **illustrative** and is **not** an assertion that `lightsaber.construct-standard`/its application or a fixed DC of 20 is an approved production record; the canonical construction rule's actual DC may depend on the selected item and circumstances. The existing v0.3 source-certified interaction, application and workflow schemas remain authoritative **design drafts** until reconciled.

Required record families for **v0.4 design**:

| New draft contract | Minimum fields | Owner / invariant |
|---|---|---|
| `SkillCheckRequest` | `requestId, interactionId, checkKind, rollerActorId, skillKey?, applicationId?, rollMode, targetDcSpec, contextFacts, inputSourceIds, ruleEdition` | One attempt, no arithmetic or mutation |
| `SkillModifierLedgerEntry` | `entryId, sourceId, ruleId, bonusType, value, targetDomain, scope, stage, applied, suppressedReason?, snapshotId` | `ModifierEngine` resolves types and source identities exactly once |
| `SkillPermissionDecision` | `allowed, reasonCodes, trainedSource, legalUses, substitutions, actionCost, takeXAllowed, ruleEvidence` | Approved skill/application legality (including narrow species exceptions) |
| `SkillCheckExecution` | `requestId, effectiveRoller, effectiveSkill, staticTotal, eligibleContextualModifierIds, dieFormula, FPReceipt?, RollCoreReceipt` | `DerivedCalculator` projection + `RollCore`; no new calculator |
| `SkillRerollLineage` | `originalResultId, rerollRuleId, sourceGrantId, previousTotal, rerollTotal, keepPolicy, chosenResultId, usageReceiptId` | One final result, once-only spend, no fee for abandoned attempt |
| `SkillCheckResult` | `resultId, requestId, finality, checkKind, skillKey?, appliedModifierIds, suppressedModifierIds, total, dc?, margin?, outcome, gmReviewStatus, rollMessageId?` | Immutable result, no implicit world-state mutation |
| `SkillOutcomeDispatch` | `resultId, ownerCapabilityId, ownerActorId, targetAssetId, workflowInstanceId, effectProposalIds, idempotencyKey, GMDecisionRef?` | Only the certified domain owner may commit; preserve vehicle/droid/transaction rules |

**Order of operations:**

1. Resolve canonical `interactionId` and source/errata version; assert published rule eligibility and scene/target context. Unknown source/application IDs **fail closed**; a GM manual exception is explicit and has provenance.
2. Determine **who rolls** (PC, droid, named crew, abstract crew, device) separately from **who owns the target** and **who pays** (v0.3 role/context schemas). An abstract crew or autonomous device does not borrow the PC's trained skills.
3. Select published skill, optional talent/feat substitution, and applicable action cost. Apply training/legal-use policy, take-X policy, once-per-round/encounter/day limitations, and equipment/feat requirements. Preserve `DECISION-001`: action economy is explicit; in-world elapsed time is GM metadata.
4. Read the canonical derived scalar for skill checks; ability/device/abstract crew have distinct `checkKind` and their own certified base authority. No `actor.system.skills.<key>.total` guess and no formula duplication.
5. Gather feat/talent/species/gear/background/condition/vehicle/Force candidates into **one provenance-bearing typed ledger**. Static already-included grants are marked non-additive; roll-only candidates are evaluated with a known context and `ModifierEngine` typed stacking. Precedence of substitutions/rerolls is defined, not determined by patch registration order.
6. Display the identical pre-roll breakdown the resolver will use. Optional Force Point resource spending occurs through existing `ForcePointSpendCoordinator`, with the receipt bound to this attempt; cancellation or failed execution follows existing refund semantics. No mutation happens merely from an unfired preview.
7. Execute **one** RollCore check (or legal Take10/20). Capture full natural die/selected dice, static total, eligible contextual total, suppressed entries, Force Point die receipt, DC and comparison policy. A roll *result* is not an installation permit.
8. Offer any authorized reroll or choose-better **against the original receipt**, mark usage once, select one final result. Chat/UI/Skill Challenge displays refer to the final result ID and retain audit trail. No ad hoc second formula or free double-spending.
9. Compute success, failure, margin and tiers only after finality, with explicit GM-review semantics where the rule requires them. Never infer narrative success merely from any 20 or a GM-only modifier.
10. Dispatch a typed effect proposal to the preexisting domain owner (vehicle, droid, Workbench, Force, combat, inventory, Skill Challenge). The owner performs legality/revision/funds/slot/ownership checks and commits with one idempotent receipt. Game-world downtime remains GM adjudicated, without wall-clock automation.

**Important nuance:** Some rules do not require a roll at all; passive feats/talents or an allowed Take10 affect permission or selected result. These still use a `SkillInteractionContract` but `checkPlan` may be zero-check. Conversely, opposing Perception, Knowledge challenges and multiple target repairs may require multiple **distinct** check receipts in one interaction. Do not overwrite the source's published number of checks.

## 14E — Prioritized refactor phases (proposal; nothing authorized)

| Gate | Phase and exact targets | Acceptance before next gate |
|---|---|---|
| R0 | **Freeze published call-path manifest**: list every importer/dispatcher/hook for `rollSkill`, `rollSkillCheck`, `safeRoll('1d20')`, `RollCore`, feat and talent activation, Force, item use, construction, vehicle jobs, droid and GM challenge. Pin sha, classify reachability `VERIFIED_CALLER` / `CANDIDATE` / `DORMANT` / `UNKNOWN`. | Every *live* skill check entry is captured; unknown dynamic routes documented, not silently deleted |
| R1 | **Certify skill total and types**: `derived-calculator.js`, `ModifierEngine.js`, `ModifierUtils.js`, `skill-feat-resolver.js`, team/Rebellion species patches, training rules, Skill Focus and house-rule variants. | Source-backed stacking, exactly once; signed ledger matches actual `RollCore` formula and display |
| R2 | **Implement in draft only for approval** `SkillCheckRequest`, `SkillPermissionDecision`, `SkillCheckResult`, `SkillRerollLineage` and `SkillOutcomeDispatch` as proposed v0.4 extensions of v0.3 `SkillInteractionContract`. No source rules changes. | Structural+semantic validation and all eight v0.3 user scenarios still pass |
| R3 | **Rewire existing common entry surfaces** `rolls/skills.js`, `SkillUseFilter`, V2 sheet, `enhanced-rolls.js`, crew-sheet, skill-augment dialog and chat. | Identical check from each UI; trained-only and take-X decisions stable; reliable typed result |
| R4 | **Feat/talent/Force convergence**: all feature normalization providers, `.abilityMeta` grants, seven direct-check talent action families, Force powers/regimens, rerolls, Skill Challenge. | Published feat/talent effects still work; no second skill formula; source/target/FP/encounter use correct |
| R5 | **Workbench/garage/shipyard/crafting/repair integration**: `lightsaber-construction-engine.js`, `VehicleInstallationService.recordCheck`, `CustomVehicleConstructionService.recordDesignCheck`, Tech Specialist, Modification V2, droid repair, vehicle sensors/navicomputer and SkillChallengeRollAdapter. | Credits, EP, job/workday status, ownership, inventory and effects remain owner-certified and exactly once |
| R6 | **Clean V2 cutover and deletion proofs**: eliminate *confirmed live* alternate calculator/patch paths only after tests, remove duplicate registries and string-based application routing per earlier checkpoints. No migrations/shims/crosswalks. | Offline schema+semantic, unit, integration, Foundry v13 live tests; no unclassified skill-roll caller; GM acceptance |

**Do not treat this phased list as a directive to refactor the entire combat dice engine.** Attack and damage roll domain owners are intentionally out of scope unless a *published skill check* is being implemented using their machinery.

## 14F — Proposed acceptance tests T-127 through T-160 (not executed)

127. `rollSkill` direct return and `SWSERoll.rollSkill` adapter produce equivalent authoritative totals and final statuses.
128. Typed `SkillCheckResult` includes source/application/version, DC kind, margin, breakdown and ID; never fabricated from bare Roll alone.
129. SkillEnforcementEngine `allowed=false` blocks every surface, including via action card, vehicle crew and talent.
130. Trained-only Mechanics, Knowledge(Tactics), Treat Injury and other uses block direct dispatch when untrained; legitimate exceptions permit use only when published.
131. Empath allows only the authorized untrained Telepathy use without Force Sensitivity, not all UTF uses.
132. Skill Focus +5 counted exactly once when both checkbox and feat exist; separate Skill Focus copies do not stack.
133. Two equipment +2 and +5 bonuses to same eligible check give appropriate typed maximum, not +7.
134. Two competence bonuses from different feat/talent sources obey published type; two legal untyped independent grants stack.
135. Source-level duplicate grant emitted by actor flags + embedded item is detected by stable provenance and counted once.
136. Persistent + contextual bonus sourced from same feat is included once; stale context does not leak into static sheet total.
137. Species reroll may keep-better or must-accept according to the specific rule, with encounter usage recorded once.
138. Feat reroll chat action refers to existing check ID and updates final result and challenge preview without extra effect commit.
139. No reroll inherits or spends an extra Force Point unless the source explicitly allows/requires it.
140. `Take10` obeys eligibility, modifiers and prohibition per application; `Take20` cannot bypass time and risk restrictions.
141. Failed or canceled Force Point spend leaves a traceable result/decline and cannot imply paid bonus without receipt.
142. Force Deception/Force Treatment/Force Persuasion/Insight of the Force substitute only on published permitted checks, with no double application of target+UTF bonuses.
143. Ranked skill and Athletics consolidation modes preserve selected skill authority, alternate ability and published application identity.
144. Generic unknown skill/modifier target fails closed; custom skill never satisfies canonical prerequisites by name alone.
145. Sith talent direct UTF actions and ordinary UTF in equivalent context derive equal check values after certified refactor.
146. Force Adept Persuasion target-context effects apply once while nonmatching feature bonuses remain suppressed.
147. Jedi Prestige keep-better talent uses one original check plus one legal reroll, not two unrelated attempts.
148. Lightsaber construction UTF check respects all selected crystal/chassis DC modifiers and disallows unauthorized Take20.
149. Lightsaber construction failure creates no item/economic mutation; successful receipt still requires construction owner commit.
150. Shipyard `recordCheck` succeeds for legitimate derived Mechanics even when raw `system.skills.mechanics.total` is absent.
151. Shipyard retry +5 (when due) applied exactly once; reserved EP and costs never double charge on replay.
152. Custom-vehicle design receipt and delivered vehicle refer to same design and transaction; GM-entered checks show provenance.
153. Sensor and navicomputer bonuses retain source/type and apply only to certified vehicle-specific operations.
154. Named crew uses its actor skill; abstract crew uses only authorized crew-quality formula; trained-only actions fail closed for unqualified abstract crew.
155. Computer Spike device check does not use operator Use Computer skill; consumption is independent item authority and once-only.
156. Skill Challenge does not count noncontributing ability/skill checks, and counts only the GM-approved final roll after rerolls.
157. Repeated effect dispatch with same final result / idempotency key does not install a second upgrade or restore HP twice.
158. GM control of scene/hour/day work progress is preserved; no wall-clock daily feat reset or automated cooldown.
159. Published feat/talent training grants are distinguishable from bonus-to-check and skill substitution; only authorized grants satisfy trained-only applications.
160. Verified live caller census proves all rolling surfaces use the approved central request or certified domain-specific checks; dormant `skills/skill-uses.js` is identified before any deletion.

**Test count:** 34 new proposed tests (T-127–T-160); **160 total proposed** across previous checkpoints if earlier 126-numbered baseline is unchanged. **No Foundry or GitHub checkout test was executed here.**

## 14G — Open investigations for a genuine exhaustive completion

- **Feat module reachability:** enumerate all ~94 `scripts/engine/feats/*.js` modules and actual hook registrations. Distinguish feat *metadata authors* from callable runtime behavior and confirm all permission/reroll/action-economy paths.
- **Talent effect indirect invocation:** inspect downstream helpers of all 24 `scripts/engine/talent` modules, `scripts/talents`, item-use and reaction paths; the direct-roll scan does not certify all passive/indirect rules.
- **Startup imports and old paths:** use repository tree/import graph, dynamic imports, sheet/template action `data-action` bindings and actual Foundry v13 load tests to establish reachability before removal. Existing grep/search results are not execution proof.
- **Passive/condition/math parity:** verify `ModifierUtils` stacking precedence, positive versus negative type handling, filter semantics, `ModifierEngine` actor signature/cache, focused checkbox and equipment hook stacking under actual edge cases.
- **Roll result semantics:** certify final roll and reroll card linkage, receipt lookup, GM challenge attachment and timed-effect rule metadata against published source pages; keep DECISION-001.
- **No source text hallucination:** this checkpoint is code/math-focused. Every feat/talent-specific claimed DC, action, reroll policy and amount still needs previously established source/errata certification before promotion to production schemas.

**Checkpoint 14 decision recommendation:** Approve **design work on a unified SkillCheckRequest/SkillCheckResult and reconciled typed bonus ledger**, but do **not** authorize implementation until the complete live call-path census, remaining feat module pass, owner-interface review, source certification and Foundry acceptance tests are in place.

<!-- SWSE_SKILL_ROLL_AUDIT_CHECKPOINT_14_END -->

---

## Checkpoint 15 — Exhaustive FEAT interface audit: canonical identity, skill grants, modifiers, roll triggers, and runtime registration

**Date / audit baseline:** 2026-11-23/24; `docflowGM/foundryvtt-swse`, pinned `main` SHA `82c2b083c9a03273863c0a35a7acd59a29427740`. **Audit-only; no GitHub changes or Foundry execution.** This checkpoint expands Checkpoint 14's feat-module and indirect skill-roll census, **without changing** the v0.3 embedded schemas or DECISION-001.

### 15.0 — What “exhaustive for feats” can and cannot mean here

- **Canonically indexed every feat identity:** The repository's certified `data/audits/feat-phase-1a-canonical-identity-manifest.json` contains **353** canonical feat IDs, **352 distinct normalized names**, **355 full-publication entries**, two full reprints, and one *two-distinct-feats/same-name* collision. Its older reconciliation snapshot enumerates **390 historical production records**, not a verified count of the currently mounted Foundry pack. `data/audits/feat-tags-semantic-authority.json` provides **353/353 certified semantic classifications** from its own prior project audit. This checkpoint *reuses those existing authorities*; it is not a claim of independently re-reading all 353 sourcebook entries here.
- **All 353 considered for skill interactions:** **119** canonical feats have an explicit skill-related final ontology tag; **234** do not. The full 119-ID name/source/page ledger follows, and the 234 are represented in the source census and counterexamples. Tag exclusion is **not** evidence of no indirect skill effect. The previous skill-completeness scan found **seven lexical candidates** needing adjudication, with known false-positive risks.
- **All 94 local feat module files inspected:** fetched and scanned 94/94 JavaScript files under `scripts/engine/feats/`. The boot registrar directly imports 33 of those plus two adjacent-domain modules, calling 35 registration functions. Some of the other 61 have separate entry points (for example `feat-action-listeners.js` from `init-hooks.js` and `condition-track-feat-actions.js` from `index.js`), so “not in the central registrar” **does not mean unused**.
- **Source verification boundary:** The team's skill feat bonuses were independently visually rechecked in the user-provided *Galaxy at War*, printed p.29 (PDF p.30). Other book/page labels and mechanical summaries in the 119-feat ledger are sourced from the repository's already-certified 353-row canonical feat authority. The feat catalog / pack itself was not bulk-readable through the current GitHub connector due to size, so **current pack materialization, item metadata, and live runtime outcomes remain OPEN**. A literal complete 353-row live actor-feat test must be performed in a pinned checkout and Foundry v13.
- **Classifications mean routing proposal:** `K` check, `B` bonus, `P` permission, `S` substitution, `R` reroll, `T` take-X, `A` action/downtime, `O` outcome, `X` defense/opposed interaction, `W` workbench, `V` vehicle, `F` Force Point, `C` contextual scope. Multiple facets can apply to one feat. They do NOT mean every feat directly rolls a skill.

### 15A — Complete feat-module directory census (94/94 files; static)

`VERIFIED`: The pinned repository directory `scripts/engine/feats/` has 94 JavaScript files. Every file was fetched and subjected to a focused token/entrypoint scan. The **registration** column means *directly imported and invoked by* `scripts/engine/feats/register-feat-runtime.js`; `other path / unverified` never means proven dead, because modules can be invoked from index, hooks, UI, data, or dynamic imports. Scan counts are not execution tests. The central registrar invokes 35 register functions, 33 of which originate in this directory and two of which are external domain modules.

| # | Feat module (prefix `scripts/engine/feats/`) | Family | Central ready registrar |
|---:|---|---|---|
| 1 | `ability-meta-schema-default-hooks.js` | State / defense / status | Other path / unverified |
| 2 | `action-speed-feat-resolver.js` | Registrar / shared rule utility | Other path / unverified |
| 3 | `action-speed-runtime-patches.js` | Registrar / shared rule utility | Other path / unverified |
| 4 | `area-explosives-feat-normalization-hooks.js` | Registrar / shared rule utility | Direct registered |
| 5 | `area-explosives-runtime-patches.js` | Registrar / shared rule utility | Other path / unverified |
| 6 | `attack-negation-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 7 | `attack-negation-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 8 | `attack-options-feat-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 9 | `combat-feat-damage-rule-resolver.js` | Attack / combat / mobility | Other path / unverified |
| 10 | `combat-feat-damage-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 11 | `combat-feat-runtime-support.js` | Attack / combat / mobility | Other path / unverified |
| 12 | `combat-mobility-power-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 13 | `combat-mobility-power-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 14 | `condition-track-feat-actions.js` | State / defense / status | Other path / unverified |
| 15 | `condition-track-feat-normalization-hooks.js` | State / defense / status | Other path / unverified |
| 16 | `core-attack-option-action-economy.js` | Attack / combat / mobility | Other path / unverified |
| 17 | `core-attack-option-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 18 | `core-attack-option-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 19 | `core-combat-reaction-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 20 | `core-combat-reaction-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 21 | `damage-threshold-feat-normalization-hooks.js` | Registrar / shared rule utility | Direct registered |
| 22 | `defense-avoidance-feat-normalization-hooks.js` | State / defense / status | Direct registered |
| 23 | `defense-avoidance-runtime-patches.js` | State / defense / status | Other path / unverified |
| 24 | `defense-feat-runtime-patches.js` | State / defense / status | Direct registered |
| 25 | `droid-combat-feat-normalization-hooks.js` | Droid / vehicle / asset | Direct registered |
| 26 | `droid-combat-runtime-patches.js` | Droid / vehicle / asset | Direct registered |
| 27 | `dual-weapon-mastery-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 28 | `dual-wield-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 29 | `encounter-use-tracker.js` | Registrar / shared rule utility | Other path / unverified |
| 30 | `feat-action-listeners.js` | Registrar / shared rule utility | Other path / unverified |
| 31 | `force-point-feat-actions.js` | Force Point / Force entitlement | Direct registered |
| 32 | `force-point-feat-normalization-hooks.js` | Force Point / Force entitlement | Direct registered |
| 33 | `force-point-feat-rules.js` | Force Point / Force entitlement | Other path / unverified |
| 34 | `force-point-service-runtime-patches.js` | Force Point / Force entitlement | Direct registered |
| 35 | `force-scoundrel-combat-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 36 | `force-scoundrel-combat-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 37 | `force-training-entitlement-runtime-patches.js` | Force Point / Force entitlement | Direct registered |
| 38 | `galaxy-intrigue-combat-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 39 | `galaxy-intrigue-combat-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 40 | `grapple-expanded-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 41 | `grapple-feat-actions.js` | Attack / combat / mobility | Direct registered |
| 42 | `grapple-feat-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 43 | `grapple-rules-reader.js` | Attack / combat / mobility | Other path / unverified |
| 44 | `grapple-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 45 | `legacy-clone-combat-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 46 | `legacy-clone-combat-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 47 | `legacy-weapon-proficiency-alias.js` | Attack / combat / mobility | Other path / unverified |
| 48 | `martial-arts-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 49 | `melee-close-combat-feat-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 50 | `meta-resource-feat-resolver.js` | Force Point / Force entitlement | Other path / unverified |
| 51 | `mobility-positioning-feat-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 52 | `mobility-positioning-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 53 | `pistoleer-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 54 | `pistoleer-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 55 | `rage-feat-normalization-hooks.js` | State / defense / status | Direct registered |
| 56 | `ranged-combat-feat-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 57 | `rebellion-combat-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 58 | `rebellion-combat-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 59 | `rebellion-species-skill-feat-normalization-hooks.js` | Skill/grant integration | Other path / unverified |
| 60 | `rebellion-species-skill-feat-runtime-patches.js` | Skill/grant integration | Other path / unverified |
| 61 | `register-feat-runtime.js` | Registrar / shared rule utility | Other path / unverified |
| 62 | `relentless-attack-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 63 | `remaining-weapon-armor-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 64 | `return-fire-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 65 | `return-fire-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 66 | `riflemaster-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 67 | `riflemaster-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 68 | `second-wind-feat-normalization-hooks.js` | State / defense / status | Other path / unverified |
| 69 | `second-wind-rider-runtime-patches.js` | State / defense / status | Other path / unverified |
| 70 | `skill-feat-expanded-addendum-normalization-hooks.js` | Skill/grant integration | Other path / unverified |
| 71 | `skill-feat-expanded-normalization-hooks.js` | Skill/grant integration | Other path / unverified |
| 72 | `skill-feat-normalization-hooks.js` | Skill/grant integration | Other path / unverified |
| 73 | `skill-feat-runtime-patches.js` | Skill/grant integration | Other path / unverified |
| 74 | `sniper-normalization-hooks.js` | Attack / combat / mobility | Direct registered |
| 75 | `sniper-runtime-patches.js` | Attack / combat / mobility | Direct registered |
| 76 | `species-origin-feat-normalization-hooks.js` | State / defense / status | Direct registered |
| 77 | `sport-hunter-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 78 | `sport-hunter-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 79 | `starship-vehicle-feat-normalization-hooks.js` | Droid / vehicle / asset | Other path / unverified |
| 80 | `starship-vehicle-runtime-patches.js` | Droid / vehicle / asset | Other path / unverified |
| 81 | `team-feat-normalization-hooks.js` | Skill/grant integration | Other path / unverified |
| 82 | `team-feat-runtime-patches.js` | Skill/grant integration | Other path / unverified |
| 83 | `unarmed-style-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 84 | `unknown-regions-combat-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 85 | `unknown-regions-combat-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 86 | `unknown-regions-weapon-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 87 | `weapon-armor-rider-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 88 | `weapon-armor-rider-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 89 | `weapon-autofire-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 90 | `weapon-autofire-rider-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |
| 91 | `weapon-critical-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 92 | `weapon-foundation-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 93 | `weapon-leftover-feat-normalization-hooks.js` | Attack / combat / mobility | Other path / unverified |
| 94 | `weapon-miss-rider-runtime-patches.js` | Attack / combat / mobility | Other path / unverified |

**Coverage check:** 94 unique files; 33 direct central registrations, 61 without direct central registration. Registration/reachability elsewhere is a separate runtime/import-graph question. `register-feat-runtime.js` itself is a registrar, not one of the 33 registered feat-feature providers.

### 15B — 119 canonically skill-tagged feats: exhaustive interaction-candidate ledger

`VERIFIED SOURCE-METADATA BASIS`: This exactly reconciles the **119/353** canonical feat identities whose `finalTags` include the skill/skill-family ontology in `data/audits/feat-tags-semantic-authority.json` (pinned repository). Pages and names are the source-certified registry citations. `PROPOSED INTEGRATION CLASS`: The facets below were assigned from each canonical mechanic summary and are a *routing proposal*, not Foundry runtime proof or a new rules source. Some skills-tagged feats affect a defense or an attack **while** piloting/riding, and **do not roll the skill**. No effect is assumed automated merely from a tag.

| # | Feat | Published source/page | Proposed integration facets |
|---:|---|---|---|
| 1 | Starship Designer | Starships of the Galaxy p. 20 | `K,W,V,P` |
| 2 | Tactical Genius | Starships of the Galaxy p. 21 | `V,O` |
| 3 | Tech Specialist | Saga Edition Web Enhancement 1: The Tech Specialist p. 3 | `K,W,A,O` |
| 4 | A Few Maneuvers | Threats of the Galaxy p. 64 | `V,X` |
| 5 | Momentum Strike | Threats of the Galaxy p. 127 | `V,O` |
| 6 | Mounted Defense | Threats of the Galaxy p. 127 | `V,X` |
| 7 | Distracting Droid | Scavenger's Guide to Droids p. 22 | `K,X,O` |
| 8 | Droid Focus | Scavenger's Guide to Droids p. 22 | `B,C` |
| 9 | Droid Shield Mastery | Scavenger's Guide to Droids p. 22 | `P,A,O` |
| 10 | Logic Upgrade: Skill Swap | Scavenger's Guide to Droids p. 22 | `S,P,A` |
| 11 | Sensor Link | Scavenger's Guide to Droids p. 24 | `B,A,O` |
| 12 | Biotech Specialist | Legacy Era Campaign Guide p. 34 | `K,W,P` |
| 13 | Biotech Surgery | Legacy Era Campaign Guide p. 35 | `K,W,A` |
| 14 | Feat of Strength | Legacy Era Campaign Guide p. 35 | `T,K,A` |
| 15 | Vehicle Systems Expertise | Legacy Era Campaign Guide p. 37 | `K,A,V` |
| 16 | Conditioning | Knights of the Old Republic Campaign Guide p. 32 | `R,X` |
| 17 | Gearhead | Knights of the Old Republic Campaign Guide p. 33 | `A,K` |
| 18 | Increased Agility | Knights of the Old Republic Campaign Guide p. 33 | `O,C` |
| 19 | Quick Skill | Knights of the Old Republic Campaign Guide p. 34 | `T,A,P` |
| 20 | Tumble Defense | Knights of the Old Republic Campaign Guide p. 35 | `X,C` |
| 21 | Withdrawal Strike | Knights of the Old Republic Campaign Guide p. 35 | `C,O` |
| 22 | Bad Feeling | The Force Unleashed Campaign Guide p. 32 | `A,C` |
| 23 | Focused Rage | The Force Unleashed Campaign Guide p. 33 | `P,B,C` |
| 24 | Informer | The Force Unleashed Campaign Guide p. 33 | `S,P,A` |
| 25 | Powerful Rage | The Force Unleashed Campaign Guide p. 34 | `B,C` |
| 26 | Rapport | The Force Unleashed Campaign Guide p. 34 | `B,O` |
| 27 | Recall | The Force Unleashed Campaign Guide p. 35 | `R` |
| 28 | Scavenger | The Force Unleashed Campaign Guide p. 35 | `K,W,A,O` |
| 29 | Droidcraft | Clone Wars Campaign Guide p. 28 | `A,W` |
| 30 | Experienced Medic | Clone Wars Campaign Guide p. 29 | `K,W,A` |
| 31 | Expert Droid Repair | Clone Wars Campaign Guide p. 29 | `K,W,A` |
| 32 | Overwhelming Attack | Clone Wars Campaign Guide p. 31 | `X,C` |
| 33 | Pall of the Dark Side | Clone Wars Campaign Guide p. 31 | `B,C` |
| 34 | Unstoppable Force | Clone Wars Campaign Guide p. 31 | `X` |
| 35 | Unwavering Resolve | Clone Wars Campaign Guide p. 32 | `X` |
| 36 | Acrobatic Ally | The Unknown Regions p. 24 | `K,O` |
| 37 | Combat Trickery | The Unknown Regions p. 24 | `K,X,A` |
| 38 | Elder's Knowledge | The Unknown Regions p. 24 | `S,P,R` |
| 39 | Frightening Cleave | The Unknown Regions p. 24 | `C,X` |
| 40 | Hyperblazer | The Unknown Regions p. 26 | `A,C` |
| 41 | Improved Sleight of Hand | The Unknown Regions p. 26 | `K,X,P` |
| 42 | Intimidator | The Unknown Regions p. 27 | `K,O` |
| 43 | Maniacal Charge | The Unknown Regions p. 27 | `K,A,X` |
| 44 | Mounted Combat | The Unknown Regions p. 27 | `K,R,V` |
| 45 | Nikto Survival | The Unknown Regions p. 28 | `R,C` |
| 46 | Trample | The Unknown Regions p. 28 | `O,V` |
| 47 | Wilderness First Aid | The Unknown Regions p. 28 | `K,P,A` |
| 48 | Cut the Red Tape | Galaxy of Intrigue p. 27 | `S,P,R` |
| 49 | Demoralizing Strike | Galaxy of Intrigue p. 27 | `K,A,O` |
| 50 | Disturbing Presence | Galaxy of Intrigue p. 27 | `S,K,A` |
| 51 | Expert Briber | Galaxy of Intrigue p. 27 | `K,O` |
| 52 | Master of Disguise | Galaxy of Intrigue p. 28 | `B,A` |
| 53 | Silver Tongue | Galaxy of Intrigue p. 29 | `A,K` |
| 54 | Skill Challenge: Catastrophic Avoidance | Galaxy of Intrigue p. 29 | `C,O` |
| 55 | Skill Challenge: Last Resort | Galaxy of Intrigue p. 29 | `R,C` |
| 56 | Skill Challenge: Recovery | Galaxy of Intrigue p. 29 | `C,O` |
| 57 | Close Combat Escape | Scum and Villainy p. 21 | `K,A,O` |
| 58 | Friends in Low Places | Scum and Villainy p. 21 | `S,K,W` |
| 59 | Hasty Modification | Scum and Villainy p. 22 | `K,W,A` |
| 60 | Hideous Visage | Scum and Villainy p. 22 | `K,A,X` |
| 61 | Impersonate | Scum and Villainy p. 23 | `K,P` |
| 62 | Knife Trick | Scum and Villainy p. 23 | `P,O` |
| 63 | Metamorph | Scum and Villainy p. 23 | `B,C` |
| 64 | Signature Device | Scum and Villainy p. 24 | `K,T,W` |
| 65 | Superior Tech | Scum and Villainy p. 24 | `K,W,O` |
| 66 | Dive for Cover | Galaxy at War p. 23 | `K,X,A` |
| 67 | Mission Specialist | Galaxy at War p. 24 | `B,P,C` |
| 68 | Never Surrender | Galaxy at War p. 24 | `K,X` |
| 69 | Risk Taker | Galaxy at War p. 25 | `K,F,O` |
| 70 | Staggering Attack | Galaxy at War p. 26 | `C,X` |
| 71 | Aquatic Specialists | Galaxy at War p. 28 | `B,O,C` |
| 72 | Ascension Specialists | Galaxy at War p. 28 | `B,O,C` |
| 73 | Covert Operatives | Galaxy at War p. 28 | `B,O,C` |
| 74 | Medical Team | Galaxy at War p. 29 | `B,O,C` |
| 75 | Mounted Regiment | Galaxy at War p. 29 | `B,K,V` |
| 76 | Nimble Team | Galaxy at War p. 29 | `B,O,C` |
| 77 | Slicer Team | Galaxy at War p. 29 | `B,O,C` |
| 78 | Technical Experts | Galaxy at War p. 29 | `B,O,C` |
| 79 | Tireless Squad | Galaxy at War p. 30 | `B,O,C` |
| 80 | Unhindered Approach | Galaxy at War p. 30 | `B,O,C` |
| 81 | Unified Squadron | Galaxy at War p. 30 | `B,P,V` |
| 82 | Wary Sentries | Galaxy at War p. 30 | `B,T,C` |
| 83 | Wilderness Specialists | Galaxy at War p. 30 | `B,O,C` |
| 84 | Ample Foraging | Rebellion Era Campaign Guide p. 31 | `K,O,A` |
| 85 | Confident Success | Rebellion Era Campaign Guide p. 31 | `K,F,O` |
| 86 | Darkness Dweller | Rebellion Era Campaign Guide p. 31 | `B,C` |
| 87 | Disarming Charm | Rebellion Era Campaign Guide p. 31 | `B,C,O` |
| 88 | Fast Swimmer | Rebellion Era Campaign Guide p. 33 | `O` |
| 89 | Flawless Pilot | Rebellion Era Campaign Guide p. 33 | `R` |
| 90 | Forest Stalker | Rebellion Era Campaign Guide p. 33 | `R` |
| 91 | Hunter's Instincts | Rebellion Era Campaign Guide p. 33 | `R` |
| 92 | Imperceptible Liar | Rebellion Era Campaign Guide p. 34 | `F,C` |
| 93 | Instinctive Perception | Rebellion Era Campaign Guide p. 34 | `R,F` |
| 94 | Lasting Influence | Rebellion Era Campaign Guide p. 34 | `K,C,O` |
| 95 | Master Tracker | Rebellion Era Campaign Guide p. 34 | `F,C` |
| 96 | Mind of Reason | Rebellion Era Campaign Guide p. 34 | `S,B,C` |
| 97 | Mon Calamari Shipwright | Rebellion Era Campaign Guide p. 34 | `A,P,V` |
| 98 | Nature Specialist | Rebellion Era Campaign Guide p. 34 | `F,C` |
| 99 | Perfect Intuition | Rebellion Era Campaign Guide p. 34 | `R` |
| 100 | Perfect Swimmer | Rebellion Era Campaign Guide p. 34 | `R` |
| 101 | Read the Winds | Rebellion Era Campaign Guide p. 34 | `P,C` |
| 102 | Sharp Senses | Rebellion Era Campaign Guide p. 35 | `F,C` |
| 103 | Shrewd Bargainer | Rebellion Era Campaign Guide p. 35 | `X,K` |
| 104 | Spacer's Surge | Rebellion Era Campaign Guide p. 35 | `K,F,O` |
| 105 | Sure Climber | Rebellion Era Campaign Guide p. 36 | `P,O,C` |
| 106 | Survivor of Ryloth | Rebellion Era Campaign Guide p. 36 | `K,X,C` |
| 107 | Unwavering Focus | Rebellion Era Campaign Guide p. 36 | `X,C` |
| 108 | Veteran Spacer | Rebellion Era Campaign Guide p. 36 | `B,V,C` |
| 109 | Acrobatic Strike | Saga Edition Core Rulebook p. 82 | `K,O` |
| 110 | Armor Proficiency (Heavy) | Saga Edition Core Rulebook p. 82 | `P,B,C` |
| 111 | Armor Proficiency (Light) | Saga Edition Core Rulebook p. 82 | `P,B,C` |
| 112 | Armor Proficiency (Medium) | Saga Edition Core Rulebook p. 82 | `P,B,C` |
| 113 | Cybernetic Surgery | Saga Edition Core Rulebook p. 83 | `K,W,A` |
| 114 | Force Sensitivity | Saga Edition Core Rulebook p. 85 | `P` |
| 115 | Skill Focus | Saga Edition Core Rulebook p. 88 | `B,P` |
| 116 | Skill Training | Saga Edition Core Rulebook p. 88 | `P` |
| 117 | Surgical Expertise | Saga Edition Core Rulebook p. 88 | `A,W` |
| 118 | Vehicular Combat | Saga Edition Core Rulebook p. 89 | `K,R,V,X` |
| 119 | Dreadful Countenance | Behind the Threat: The Sith, Part 2 — The Becoming p. web-article-archived-rendering-page-4-of-4 | `R,C` |

**Facet legend:** `K` Explicit skill/check procedure or skill-driven test; `B` Typed skill-related bonus or penalty; `P` Permission/training/eligibility grant; `S` Skill/ability substitution; `R` Reroll or chosen result; `T` Take 10/20 or special check mode; `A` Action cost or downtime metadata; `O` Downstream success rider or effect; `X` Target defense or opposed check interaction; `W` Workbench / crafting / repair / modification; `V` Vehicle, ship, crew, mount context; `F` Force Point die/resource trigger; `C` Scoped context, condition, encounter, or passive state.

**Scope precision:** Starship Tactics, Jedi Academy feat identities, and other feats with no ontology skill tags do not appear in this table; that is **not** a conclusion of no skill interaction. Section 15C specifically scans exceptions and the entire non-tagged population. Skill-tagging is a discovery lens, not skill-mechanics authority.

### 15C — Entire 353-feat canonical population / published-source reconciliation

The 119-feat ledger is a *positive candidate census*, not the whole feat registry. This matrix reconciles the entire certified canonical corpus and explicitly shows the **234** without skill tags, which remain in scope for interactions such as Force Point modifiers, reactive defenses, attack-to-skill effects, and eligibility. Source is the exact named repository authority above.

| Primary publication | Canonical feats | Skill-tagged in certified ontology | No explicit skill tag |
|---|---:|---:|---:|
| Starships of the Galaxy | 3 | 2 | 1 |
| Saga Edition Web Enhancement 1: The Tech Specialist | 1 | 1 | 0 |
| Threats of the Galaxy | 4 | 3 | 1 |
| Jedi Academy Training Manual | 5 | 0 | 5 |
| Scavenger's Guide to Droids | 17 | 5 | 12 |
| Legacy Era Campaign Guide | 19 | 4 | 15 |
| Knights of the Old Republic Campaign Guide | 21 | 6 | 15 |
| The Force Unleashed Campaign Guide | 21 | 7 | 14 |
| Clone Wars Campaign Guide | 21 | 7 | 14 |
| The Unknown Regions | 21 | 12 | 9 |
| Galaxy of Intrigue | 26 | 9 | 17 |
| Scum and Villainy | 27 | 9 | 18 |
| Galaxy at War | 41 | 18 | 23 |
| Rebellion Era Campaign Guide | 60 | 25 | 35 |
| Saga Edition Core Rulebook | 64 | 10 | 54 |
| Behind the Threat: The Sith, Part 2 — The Becoming | 1 | 1 | 0 |
| Saga Edition FAQ — Official Optional Rules | 1 | 0 | 1 |
| **TOTAL** | **353** | **119** | **234** |

**At least these non-skill-tagged feats still intersect the unified skill ecosystem (source-classification verified):**

| Feat | Publication | Real cross-system obligation | Why skill tag alone misses it |
|---|---|---|---|
| Strong in the Force | Core Rulebook p.88 | d8 rather than d6 Force Point bonus dice on a skill check (and other checks); use ForcePointSpendCoordinator's existing die authority | Force Point resource modifier rather than a single skill target |
| Force Readiness | KotOR p.33 | exceptional off-turn Force Point spending, including where a legal skill reaction uses a FP | FP timing permission, not a skill bonus |
| Bothan Will | Rebellion Era p.31 | reactive +2 Will Defense after a check/attack fails against the character's Will | defender-side post-outcome effect |
| Increased Resistance | Rebellion Era p.34 | reactive +2 Fortitude Defense after a check/attack fails against the character's Fortitude | defender-side post-outcome effect |
| Jedi Heritage | Rebellion Era p.34 | modifies Force Training power acquisition calculation, not an ordinary Use the Force roll | progression entitlement, not skill check math |
| Pincer | Scavenger's Guide to Droids p.24 | changes a grapple sequence/action economy; grapple is a separate combat domain | word “check” is not proof of skill roll |
| Gunnery Specialist | Clone Wars p.31 | vehicle-weapon attack proficiency and encounter-limited attack reroll | vehicle gunner attack, **not Pilot skill check** |
| Vehicular Surge | Rebellion Era p.30 | piloted-vehicle temporary HP action; Pilot in context/prerequisites does not imply a Pilot check | vehicle effect with skill-adjacent role |
| Slammer | Scavenger's Guide to Droids p.25 | unarmed attack/damage/condition effects; Treat Injury lexical mention is not its check owner | combat attack, not Treat Injury roll |

**Seven existing lexical-review names** in `data/audits/feat-tags-skill-completeness-report.json`: Vehicular Surge, Gunnery Specialist, Slammer, Mounted Defense, Mission Specialist, Momentum Strike, Logic Upgrade: Skill Swap. Interpret against *benefits*, not prerequisite words. The repository's report explicitly labels its checks advisory and warns about false positives; none is silently relabeled as a confirmed missing feat tag here.

### 15D — Verified static design defects and integration concerns (P0-186–P0-215)

**P0-186 — VERIFIED canonical scope:** The prior 353-feat certified identity registry and 353-tag semantic authority already exist. Earlier skill audits should not re-create their identities or infer duplicates from display name. Repository: `data/audits/feat-phase-1a-canonical-identity-manifest.json`, `data/audits/feat-tags-semantic-authority.json`.

**P0-187 — VERIFIED classification scope:** Explicit skill tags identify 119 feats, while 234 are not tagged. Feats acting on target defenses, Force Point dice, attacks, progression, or the workbench may still affect skill interactions. Neither “skill-tagged” nor “no skill tag” is an execution-status certificate.

**P0-188 — VERIFIED distinct same-name collision:** The canonical identity manifest certifies TWO different `Staggering Attack` feats: `feat::scum-and-villainy::p24::staggering-attack` and `feat::galaxy-at-war::p26::staggering-attack`. `scripts/engine/feats/weapon-armor-rider-normalization-hooks.js` (`rulesForFeat`) dispatches on `normalized === 'staggering attack'` to a forced-movement attack rider; `scripts/engine/feats/skill-feat-expanded-normalization-hooks.js` (`rulesForExpandedSkillFeat`) also dispatches on `normalized === 'staggering attack'` to `staggeringAttackGawRules()`. Canonical feat **ID** plus rule ID and source are required at every normalization and runtime branch; name-based matching is ambiguous.

**P0-189 — VERIFIED cross-domain collisions:** `Recall` is a Force Unleashed feat and also a Rebellion Era **talent**; `Autofire Assault` is a Legacy Era feat and a Galaxy at War **talent** (per certified identity manifest). Only the feat item type plus certified feat identity may grant feat-specific skill rights; talents remain independent rule sources.

**P0-190 — VERIFIED centralized boot manifest coverage:** `scripts/engine/feats/register-feat-runtime.js` imports/explicitly invokes **33** of the 94 `scripts/engine/feats/*.js` files, plus external telekinetic and droid action registrars. `scripts/infrastructure/hooks/init-hooks.js` calls that registrar. Other modules may be live through distinct imports; this is a registration-surface fact, not proof of total dead code.

**P0-191 — VERIFIED boot registration gap for foundational skill-feat normalization:** `scripts/engine/feats/skill-feat-normalization-hooks.js` exports `registerSkillFeatNormalizationHooks()` and contains ten explicit feat rule authors (Cybernetic Surgery, Surgical Expertise, Conditioning, Gearhead, Increased Agility, Quick Skill, Advantageous Cover, Informer, Rapport, Recall). No registration of this function was found in central feat ready registrar or `index.js`/`init-hooks.js` static boot path. A declared hook is not equivalent to an installed hook.

**P0-192 — VERIFIED boot registration gap for expanded skill feats:** `scripts/engine/feats/skill-feat-expanded-normalization-hooks.js` exports `registerExpandedSkillFeatNormalizationHooks()` and authors numerous action/skill-use grants, including Scavenger, Experienced Medic, Expert Droid Repair, Mission Specialist, Droid Focus, Skill Challenge-adjacent context. No static startup registration found in inspected root registrars; imported item records may still have pre-existing metadata and must be checked separately.

**P0-193 — VERIFIED boot registration gap for supplementary skill feats:** `scripts/engine/feats/skill-feat-expanded-addendum-normalization-hooks.js` provides Improved Sleight of Hand, Intimidator, Nikto Survival, Wilderness First Aid and Dreadful Countenance. Its registration function likewise is not present in inspected startup path. Published ability metadata therefore cannot be assumed present on newly added actor feats.

**P0-194 — VERIFIED boot registration gap for Team Feat metadata:** `scripts/engine/feats/team-feat-normalization-hooks.js` exports the rule-authoring hook for Galaxy at War Team Feats; this function is absent from the inspected startup registrar. `scripts/rolls/skills.js` still calls a team-feat *prompt helper*; a prompt import is not proof that the metadata authoring hook ran.

**P0-195 — VERIFIED boot registration gap for Team Feat numeric bonus patch:** `scripts/engine/feats/team-feat-runtime-patches.js` exposes `registerTeamFeatRuntimePatches()` that patches `SkillFeatResolver.getSkillCheckBonuses`. `scripts/rolls/skills.js` imports only `TeamFeatRuntime` helper, and `register-feat-runtime.js` does not call this patch registrar. The +3..+7 computation exists as code but is not demonstrated as invoked by normal boot. This is a **static call-path gap**, not a Foundry result test.

**P0-196 — VERIFIED boot registration gap for Rebellion feat metadata:** `scripts/engine/feats/rebellion-species-skill-feat-normalization-hooks.js` defines feat rules for Mind of Reason, Lasting Influence, Flawless Pilot, Spacer's Surge, Veteran Spacer and others; its hook registration was not found on the inspected default boot path.

**P0-197 — VERIFIED boot registration gap for Rebellion modifier and reroll overrides:** `scripts/engine/feats/rebellion-species-skill-feat-runtime-patches.js` exposes `registerRebellionSpeciesSkillFeatRuntimePatches()` to patch `SkillFeatResolver` bonus and reroll accessors. `scripts/rolls/skills.js` imports the helper for FP die upgrade but does not install its patch. Distinguish accessible helper methods from an activated prototype/function patch.

**P0-198 — VERIFIED boot registration gap for general skill-feat rule bridge:** `scripts/engine/feats/skill-feat-runtime-patches.js` exports `registerSkillFeatRuntimePatches()` to connect feat rule metadata to rerolls, substitutions, action speed and other helpers. No registration of it in the central ready manifest / root startup files. Do not conclude those features run merely because `SkillFeatRuleResolver` can parse them.

**P0-199 — VERIFIED metadata channel divergence:** The skill-feat normalization providers generally append `system.abilityMeta.rules` with typed rule objects. The ordinary `SkillFeatResolver.getSkillCheckBonuses()` reads `system.abilityMeta.skillCheckBonuses` directly, not the general rule array. The `SkillFeatRuleResolver.collect*()` bridge is a distinct pathway. Without an installed adapter or pre-hydrated alternative field, published feat rule metadata does not automatically reach the normal roll bonus path. Required: one canonical rule-grant projection, not duplicate metadata channels.

**P0-200 — VERIFIED unstacked feat bonus sum:** `scripts/engine/skills/skill-feat-resolver.js:270–300` gathers matching feat/talent bonuses and adds them as raw numbers without `ModifierUtils.resolveStacking`. A source declaring `type:'competence'` does not by itself enforce competence stacking in this direct-total lane. Source/feat/item identities must be reconciled with the same typed ledger as ModifierEngine.

**P0-201 — SOURCE+CODE VERIFIED Team Feat value, stacking OPEN:** *Galaxy at War* printed p.29 specifies +3 competence to named skill, +1 per qualifying ally who has the same feat within 12 squares, capped +7; several team feats add separate Aid Another or reaction effects. `team-feat-runtime-patches.js:74–95` matches the raw +3..+7 arithmetic, but its patch at `:151–161` adds the bonus directly to the feat total. It must resolve against other competence bonuses; Aid Another and reaction effects are separate facets, not blanket skill modifiers. A Foundry roll test is still required.

**P0-202 — VERIFIED dual Skill Focus representation:** `derived-calculator.js` already has special logic for a `focused` checkbox and Skill Focus feat modifiers to avoid duplicate +5. The same feat must not be re-added through a situational feat rule or copied actor metadata. Keep one provenance entry per selected skill, with a single source-of-truth training and focus decision.

**P0-203 — VERIFIED substitutions and training not interchangeable:** Informer and Cut the Red Tape grant narrow skill substitution/treated-as-trained permissions; Logic Upgrade: Skill Swap explicitly leaves the swapped-in skill UNTRAINED and forbids trained-only applications; Elder's Knowledge substitutes specific Knowledge checks for certain Wisdom-based checks. Those must be modeled as scoped permission/skill-selection grants, not as a blanket `trained = true` or a replacement of all actor totals.

**P0-204 — VERIFIED untargeted global Force Point feat:** Strong in the Force is NOT skill-tagged but applies to Force Point dice on skill checks. The proper authorizer is `ForcePointsService`/`ForcePointSpendCoordinator`; the registered `force-point-feat-normalization-hooks.js` and `force-point-feat-rules.js` already recognize this feat. The interaction should request the approved bonus-die receipt and **not** invent a flat skill bonus or a second Force Point dice roller.

**P0-205 — VERIFIED post-result defensive feat category:** Bothan Will and Increased Resistance are triggered by incoming failed checks/attacks targeting Will/Fortitude. Their owners are defense/status or post-roll trigger authorities; neither changes the attacker's skill roll. These feats require results and target identity even when the initiating action was a skill check.

**P0-206 — VERIFIED conditional resource outcomes:** Confident Success grants a Force Point only after qualifying successful Gather Information; Spacer's Surge only on a natural 20 Pilot check; Instinctive Perception may grant conditional FP on a reroll outcome. Such feats require **finalized check receipts**, natural-die metadata, application IDs and once-only resource dispatch. They cannot operate on a current total alone or fire on intermediate rerolls.

**P0-207 — VERIFIED reroll family / finality obligation:** Conditioning, Recall, Flawless Pilot, Forest Stalker, Hunter's Instincts, Perfect Intuition/Swimmer, Nikto Survival, Dreadful Countenance, Skill Challenge: Last Resort and Vehicular Combat involve materially different reroll or replacement-check semantics. `SkillFeatResolver` chat reroll and `SpeciesRerollHandler` remain separate; inherit a single check ID, keep policy, eligibility, source, usage receipt and final result. **Vehicular Combat is a reaction Pilot check replacing defense, not a reroll of the incoming attack.**

**P0-208 — VERIFIED source-owned workshop feats:** Tech Specialist, Superior Tech, Biotech Specialist, Biotech Surgery, Hasty Modification, Signature Device, Starship Designer, Scavenger and cybernetic/surgical feats modify workbench eligibility, modification caps, special materials, repair targets, or time/credit rules. Their resulting Mechanics/Treat Injury rolls share the skill contract, but ownership/funds/asset legality and actual mutation belong to existing installation/transaction/crafting authorities.

**P0-209 — VERIFIED droid feat context not generic:** Droid Focus is scoped to a selected droid degree and multiple different skills; Droid Shield Mastery changes shield restoration behavior; Logic Upgrade: Skill Swap alters eligibility without training; Sensor Link is a receiver/team awareness context. A droid-tagged feat must not become a universal passive +N to all listed skills.

**P0-210 — VERIFIED Challenge Feats separate from effects:** *Galaxy of Intrigue* has `Skill Challenge: Catastrophic Avoidance`, `Skill Challenge: Last Resort`, and `Skill Challenge: Recovery`. Their feats are not the same records as the named skill-challenge special effects. `scripts/engine/skill-challenges/SkillChallengeFeatHooks.js` provides GM-reviewed feat actions; the universal check ledger must supply finality/skill/use IDs, and the Skill Challenge owner must remain the only tracker committer.

**P0-211 — VERIFIED risk: feat action speed vs GM duration:** Quick Skill, Gearhead, Hyperblazer, Droidcraft, Surgical Expertise, Biotech Surgery, and other feat rules change **action cost** or **published task time** with very different restrictions. `skill-feat-runtime-patches.js` detects minute/hour strings and uses `new Date().toISOString()` for daily-use eligibility. Under **DECISION-001**, real-world calendar dates cannot silently expire game-day use restrictions; retain GM-adjudicated game-day metadata and action economy separately.

**P0-212 — VERIFIED House Rule / skill-mode variability:** Ranked Skills and consolidated Athletics may alter skill ability/training/skill names while feats still refer to canonical Climb, Jump, Swim, etc. `SkillRules`, `DerivedCalculator`, and feat aliases must preserve the published feat/application ID even when a house-rule skill projection changes the rolled key. Never let name-aliased feats satisfy the wrong canonical feat prerequisite.

**P0-213 — VERIFIED prereq vs benefit filter:** The canonical `feat-tags-skill-completeness-report.json` found seven advisory lexical mismatches and explicitly warns that prerequisites and ordinary language can produce false positives. Feat detection must use *benefit triggers* and a typed rule registry, not grep of the feat name/description. Examples Gunnery Specialist, Momentum Strike and Vehicular Surge concern vehicle attacks or conditions, not necessarily Pilot checks.

**P0-214 — VERIFIED source-certification limit:** The semantic audit reports 331 of 353 canonical feats with full rules text in its inspected text source and 22 summary-only. Classification is evidence-backed but does not replace source/PDF text certification of every conditional DC, action, reroll, timing, target or resource. Keep the 22 in `source-review-required` unless already covered by primary-source verification elsewhere.

**P0-215 — VERIFIED live-certification gap:** We fetched and scoped all 94 feat modules and 353 certified feat identities, but Foundry v13 runtime, pack materialization, module import graph beyond central registrars, `actor.items` hydration, and source-by-source feat execution were **not run**. Do not mark this feat stream DONE or delete unregistered code until every skill-adjacent feat reaches a definite `CERTIFIED_ACTIVE`, `CERTIFIED_NOT_SKILL`, `ADVISORY_ONLY`, or `REQUIRES_OWNER_IMPLEMENTATION` status with tests.

### 15E — Feat-to-skill execution contract (proposed v0.4 extension, NO second calculator)

Each canonical feat identity can have zero or more typed `FeatInteractionGrant` records, each with:

```json
{
  "featCanonicalId": "<certified 16-char canonical ID>",
  "featSource": { "book": "<publication>", "page": "<printed locator>" },
  "featItemInstanceId": "<actor-owned Item ID>",
  "ruleId": "<stable published-mechanic ID>",
  "trigger": "preCheck | checkModifier | actionPermission | takeX | postCheck | postReroll | targetDefense | ownerOperation",
  "applicationIds": ["<canonical SkillApplication or domain interaction IDs>"],
  "checkKind": "actorSkill | deviceSkill | ability | attack | passive | none",
  "requirements": { "trainedPolicy": "published-rule-dependent", "contextPredicates": [] },
  "modifier": { "bonusType": "competence | circumstance | insight | untyped | other-certified", "valueRule": "<typed formula or literal>", "stackingAuthority": "ModifierEngine" },
  "substitution": { "fromSkill": null, "toSkill": null, "treatedAsTrainedForUse": false },
  "reroll": { "eligible": false, "keepPolicy": "published-rule-dependent", "usageRuleId": null },
  "action": { "publishedActionCost": null, "publishedElapsedTime": null, "gmTimeAdjudicated": true },
  "outcome": { "requiresFinalCheckReceipt": true, "targetOwner": "<existing registered domain authority>" },
  "certification": "PROPOSED_NOT_EXECUTABLE"
}
```

**The above is a conceptual shape, not an added/validated JSON schema or a claim that all listed fields are mandatory for all grants.** E.g. a passive defensive feat has `checkKind:none`; a feat that increases action speed has no numeric `modifier`; an opposition-to-skill feat does not change the roller's check. Existing v0.3 data structures, common `SkillInteractionContract`, grant, condition registry, and proposed `SkillCheckResult` are extended rather than forked. Mandatory typed variants should be defined in v0.4 before implementation.

**Binding and precedence requirements:**

1. Identity by `featCanonicalId + actorOwnedItemId + ruleId`, never by case-insensitive feat display name. Keep source and reprint identity; fail on same-name cross-source collisions.
2. Resolve training/permission, substitution and action-cost eligibility **before** calculating the roll, while preserving the original canonical application identity for source-specific feat grants.
3. Distinguish sheet-static feat projection (already in `system.derived.skills` and the stable ledger) from situational/target feat projection; identical source rule cannot be applied twice.
4. Gather feat candidates alongside talent/species/equipment/conditions, then make `ModifierEngine` resolve **one typed stacking set**. Team feat ally counts remain player/GM-provided facts (12-square/same-feat), never implied by merely having an ally token.
5. Route rerolls, Force Point modifiers and natural-20/conditional grant triggers through the final check lineage. Do not repeat a full underlying skill roll to apply a feat rider.
6. Dispatch feat outcomes only after finalized result to V2 domain owners (Force Point, Skill Challenge, Workbench, vehicle, droid, combat, inventory). Owners handle idempotent mutation/permission and produce receipts.
7. Published elapsed duration is GM-owned metadata, while action economy is separately validated. A new in-game day does not come from the operating system wall clock.

### 15F — Acceptance tests T-161 to T-200 (proposed, NONE executed)

161. Match exactly 353 canonical feat IDs and 352 distinct normalized names to certified source registry; no ID is generated from name alone.
162. Reconcile each of 355 full-publication entries to 353 identities, preserving Tech Specialist and Echani Training full reprint identities.
163. Reconcile two *different* Staggering Attack feats, never share rule IDs or award each other's benefits.
164. Do not treat Recall talent as Recall feat, or Autofire Assault talent as feat, when activating skill/reroll rules.
165. Enumerate all 94 feat-family JS files from actual tree; classify each as boot-imported, imported by another owner, dormant, or unresolved via full import graph.
166. Assert central feat ready registration has its expected 33 internal feat files and two external registered providers, then fail coverage if any authorizing feat rule lacks a verified consumer.
167. Test freshly created and pre-existing actor feats both receive certified feat rule grants **without** relying on new create/update hooks running later.
168. Every foundational skill feat normalizer has one certified runtime wiring path; `SkillFeatRuleResolver.collect` metadata must reach the central interaction when applicable.
169. Expanded skill feat rules are reachable and do not silently remain advisory; all unresolved effects get explicit GM review.
170. Addendum skill feat rules for Improved Sleight of Hand, Intimidator, Nikto Survival, Wilderness First Aid and Dreadful Countenance reach their respective legal applications.
171. Team Feat normalization and +3..+7 runtime bonus consumption are explicitly registered or replaced by approved clean V2 provider, with no unsupported runtime monkey-patch stacking order.
172. Rebellion feat reroll/Force Point/species-skill contextual rules are projected without double-counting their contribution.
173. General skill feat runtime bridge resolves reroll, Take10/20, substitute and action speed from typed grants; not from direct name sniffing.
174. New feat metadata present only under `abilityMeta.rules` is still visible to the central rule-grant resolver; no requirement for duplicate `abilityMeta.skillCheckBonuses` authoring.
175. Two competence bonuses including Team Feat +5 and equipment +2 resolve to +5, not +7 (assuming both eligible under published types).
176. Team Feat: zero matching allies = +3 competence; four matching allies = +7; five or more cap at +7, and source conditions include matching feat within 12 squares.
177. Two Team Feats affecting different skills do not boost each other's skill; secondary Aid Another rider remains separately typed and triggers only for its named skill.
178. Mission Specialist grants only selected trained-skill support to eligible untrained allies; Use the Force grant respects Force sensitivity.
179. A feat passive bonus included in derived skill total is not re-applied in roll-time feat bonuses or inherited multiple times from duplicate metadata.
180. Skill Focus +5 competence appears exactly once for selected trained skill with checkbox and feat both present; no stacking with higher competence feat/equipment bonus.
181. Skill Training feat makes one legally selected class skill trained and reveals eligible trained-only uses only after progression authority commits choice.
182. Force Sensitivity grants regular Use the Force eligibility; narrow Empath Telepathy exception still operates independently without opening all UTF applications.
183. Informer / Cut the Red Tape / Elder's Knowledge substitutions change check source and application eligibility without globally training irrelevant skills.
184. Logic Upgrade: Skill Swap swaps temporary training usage exactly as printed and does NOT confer trained-only application rights on swapped-in skill.
185. Gearhead / Quick Skill / Surgical Expertise / Droidcraft permit their specific shortened action/downtime rules but never auto-advance world time.
186. Powerful Rage applies only to the qualifying Strength skills under appropriate Rage context; Focused Rage restores eligible concentration uses with published penalty, not passive +N.
187. Droid Focus only modifies its chosen droid-degree target checks; no bonus on other droid degrees or non-droid targets.
188. Droid Shield Mastery applies the correct shield-restoration permission/speed and dispatches to droid shield owner only once.
189. Sensor Link grants skill support only to eligible receiver/ally links and does not create a generic Perception bonus always on.
190. Strong in the Force changes the Force Point bonus die and FP receipt only, not the derived Use the Force modifier.
191. Imperceptible Liar / Master Tracker / Nature Specialist / Sharp Senses upgrade FP dice only on their named skill checks; no upgrade leakage.
192. Force Readiness off-turn FP spending follows its entitlement and does not allow spend without sufficient resources or outside certified context.
193. Bothan Will / Increased Resistance trigger once after the final incoming check fails against correct defense and never modify the incoming roller's total.
194. Confident Success grants FP only once on certified Gather Information success; replay/reroll of same result cannot gain multiple points.
195. Spacer's Surge tests the actual natural d20 (20) in final Pilot check; a total of 20 produced by modifiers is insufficient.
196. Each reroll feat preserves original check ID, original context and applicable modifiers, legal keep policy and once-per-use receipt; downstream result uses final chosen total.
197. Vehicular Combat uses a separate reaction Pilot check for the incoming attack, not an attack reroll, and interacts with correct target vehicle defense.
198. All three Galaxy of Intrigue Skill Challenge feats affect the GM-reviewed challenge through existing Challenge owner, never direct actor skill bonus mutation.
199. Tech Specialist / Superior Tech / Signature Device / Starship Designer / Biotech Specialist modifiers and fees are source-specific, requiring approved Mechanics/Treat Injury receipts and separate asset owner transaction.
200. No feat effect application changes GM-adjudicated in-world days/hours automatically; daily use refresh requires an explicit GM/in-game calendar policy, not `new Date()`.

**Checkpoint 15 scope verdict:** `STATIC_CENSUS_EXHAUSTIVE` for all 353 feat identities and 94 feat module files; `RULE_INTERACTION_CLASSIFICATION_REVIEWED` for all 119 explicitly skill-tagged entries plus named exceptions, **not** full runtime certification. Further integration work before `CERTIFIED_READY`: pinned in-repository automated 353-feat matrix build and item-pack hydration readback; rule-by-rule source/PDF acceptance (especially 22 summary-only source entries); all indirect non-feat-directory feat consumers; full import/registration graph; live Foundry v13 feature/item/actor tests. No write, migration, shim, refactor, commit, or push authorized.

### 15G — Name-level census of the other 234 canonical feats (NO explicit skill tags)

`VERIFIED`: These are the other **234** canonical feat names and primary source books in the certified 353-feat authority. They were included in the tag/summary cross-system review. A blank skill-tag status means **not indexed as directly skill-related** by the prior ontology; it is NOT a finding that the feat is unused, nonfunctional, or never influences a skill interaction. The explicit indirect exceptions are marked. Published behavior remains controlled by canonical source/errata and domain owners.

| # | Canonical feat (un-tagged skill) | Primary book | Indirect skill-system intersection / owner cue |
|---:|---|---|---|
| 1 | Starship Tactics | Starships of the Galaxy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 2 | Suppression Fire | Threats of the Galaxy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 3 | Follow Through | Jedi Academy Training Manual | No direct skill-tag signal; standard domain owner or further cross-system review |
| 4 | Force Regimen Mastery | Jedi Academy Training Manual | Force regimen grant (future UTF action) |
| 5 | Long Haft Strike | Jedi Academy Training Manual | No direct skill-tag signal; standard domain owner or further cross-system review |
| 6 | Relentless Attack | Jedi Academy Training Manual | No direct skill-tag signal; standard domain owner or further cross-system review |
| 7 | Unswerving Resolve | Jedi Academy Training Manual | No direct skill-tag signal; standard domain owner or further cross-system review |
| 8 | Aiming Accuracy | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 9 | Damage Conversion | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 10 | Erratic Target | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 11 | Ion Shielding | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 12 | Mechanical Martial Arts | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 13 | Multi-Targeting | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 14 | Pincer | Scavenger's Guide to Droids | combat grapple check, not skill |
| 15 | Pinpoint Accuracy | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 16 | Shield Surge | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 17 | Slammer | Scavenger's Guide to Droids | unarmed attack, not Treat Injury skill |
| 18 | Tool Frenzy | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 19 | Turn and Burn | Scavenger's Guide to Droids | No direct skill-tag signal; standard domain owner or further cross-system review |
| 20 | Attack Combo (Fire and Strike) | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 21 | Attack Combo (Melee) | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 22 | Attack Combo (Ranged) | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 23 | Autofire Assault | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 24 | Autofire Sweep | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 25 | Brink of Death | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 26 | Fatal Hit | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 27 | Galactic Alliance Military Training | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 28 | Grapple Resistance | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 29 | Knock Heads | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 30 | Multi-Grab | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 31 | Rancor Crush | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 32 | Return Fire | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 33 | Returning Bug | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 34 | Zero Range | Legacy Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 35 | Accelerated Strike | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 36 | Critical Strike | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 37 | Echani Training | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 38 | Force Readiness | Knights of the Old Republic Campaign Guide | off-turn FP permission |
| 39 | Flurry | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 40 | Implant Training | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 41 | Improved Rapid Strike | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 42 | Logic Upgrade: Self-Defense | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 43 | Logic Upgrade: Tactician | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 44 | Mandalorian Training | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 45 | Poison Resistance | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 46 | Power Blast | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 47 | Republic Military Training | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 48 | Sith Military Training | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 49 | Sniper Shot | Knights of the Old Republic Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 50 | Advantageous Attack | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 51 | Advantageous Cover | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 52 | Angled Throw | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 53 | Blaster Barrage | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 54 | Controlled Rage | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 55 | Crossfire | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 56 | Cunning Attack | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 57 | Improved Bantha Rush | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 58 | Mighty Throw | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 59 | Natural Leader | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 60 | Savage Attack | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 61 | Strafe | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 62 | Swarm | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 63 | Unleashed | The Force Unleashed Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 64 | Anointed Hunter | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 65 | Artillery Shot | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 66 | Coordinated Barrage | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 67 | Droid Hunter | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 68 | Flash and Clear | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 69 | Flood of Fire | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 70 | Grand Army of the Republic Training | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 71 | Gunnery Specialist | Clone Wars Campaign Guide | vehicle gunner ATTACK reroll; NOT skill roll |
| 72 | Jedi Familiarity | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 73 | Leader of Droids | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 74 | Separatist Military Training | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 75 | Spray Shot | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 76 | Trench Warrior | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 77 | Wary Defender | Clone Wars Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 78 | Acrobatic Dodge | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 79 | Grab Back | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 80 | Halt | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 81 | Heavy Hitter | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 82 | Hold Together | The Unknown Regions | vehicle damage reaction; NOT skill roll |
| 83 | Improvised Weapon Mastery | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 84 | Instinctive Attack | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 85 | Instinctive Defense | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 86 | Targeted Area | The Unknown Regions | No direct skill-tag signal; standard domain owner or further cross-system review |
| 87 | Adaptable Talent | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 88 | Bone Crusher | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 89 | Brilliant Defense | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 90 | Channel Rage | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 91 | Flèche | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 92 | Forceful Recovery | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 93 | Grazing Shot | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 94 | Hobbling Strike | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 95 | Improved Opportunistic Trickery | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 96 | Indomitable Personality | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 97 | Meat Shield | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 98 | Opportunistic Trickery | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 99 | Recurring Success | Galaxy of Intrigue | feat/talent use budget can affect skill actions |
| 100 | Resolute Stance | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 101 | Sadistic Strike | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 102 | Stand Tall | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 103 | Wookiee Grip | Galaxy of Intrigue | No direct skill-tag signal; standard domain owner or further cross-system review |
| 104 | Burst of Speed | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 105 | Collateral Damage | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 106 | Cornered | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 107 | Deadly Sniper | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 108 | Deceptive Drop | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 109 | Desperate Gambit | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 110 | Duck and Cover | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 111 | Fleet-Footed | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 112 | Impetuous Move | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 113 | Impulsive Flight | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 114 | Lightning Draw | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 115 | Opportunistic Retreat | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 116 | Resurgence | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 117 | Slippery Maneuver | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 118 | Staggering Attack | Scum and Villainy | Scum feat distinct from Galaxy at War same-name feat |
| 119 | Stay Up | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 120 | Tactical Advantage | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 121 | Wicked Strike | Scum and Villainy | No direct skill-tag signal; standard domain owner or further cross-system review |
| 122 | Bantha Herder | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 123 | Battering Attack | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 124 | Destructive Force | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 125 | Disabler | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 126 | Fight Through Pain | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 127 | Forceful Blast | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 128 | Force of Personality | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 129 | Fortifying Recovery | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 130 | Officer Candidacy Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 131 | Opportunistic Shooter | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 132 | Pistoleer | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 133 | Predictive Defense | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 134 | Resilient Strength | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 135 | Riflemaster | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 136 | Sport Hunter | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 137 | Steadying Position | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 138 | Hijkata Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 139 | K'tara Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 140 | K'thri Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 141 | Stava Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 142 | Tae-Jitsu Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 143 | Teräs Käsi Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 144 | Wrruushi Training | Galaxy at War | No direct skill-tag signal; standard domain owner or further cross-system review |
| 145 | Assured Attack | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 146 | Deft Charge | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 147 | Fast Surge | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 148 | Imperial Military Training | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 149 | Moving Target | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 150 | Prime Shot | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 151 | Rapid Reaction | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 152 | Rebel Military Training | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 153 | Recovering Surge | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 154 | Unstoppable Combatant | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 155 | Vehicular Surge | Rebellion Era Campaign Guide | piloted vehicle effect, not Pilot check |
| 156 | Vitality Surge | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 157 | Binary Mind | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 158 | Bothan Will | Rebellion Era Campaign Guide | reactive defense after check |
| 159 | Bowcaster Marksman | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 160 | Clawed Subspecies | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 161 | Deep Sight | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 162 | Devastating Bellow | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 163 | Fringe Benefits | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 164 | Gungan Weapon Master | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 165 | Inborn Resilience | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 166 | Increased Resistance | Rebellion Era Campaign Guide | reactive defense after check |
| 167 | Jedi Heritage | Rebellion Era Campaign Guide | Force power entitlement |
| 168 | Justice Seeker | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 169 | Keen Scent | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 170 | Pitiless Warrior | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 171 | Primitive Warrior | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 172 | Quick Comeback | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 173 | Regenerative Healing | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 174 | Resurgent Vitality | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 175 | Scion of Dorin | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 176 | Strong Bellow | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 177 | Thick Skin | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 178 | Warrior Heritage | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 179 | Wroshyr Rage | Rebellion Era Campaign Guide | No direct skill-tag signal; standard domain owner or further cross-system review |
| 180 | Bantha Rush | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 181 | Burst Fire | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 182 | Careful Shot | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 183 | Charging Fire | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 184 | Cleave | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 185 | Combat Reflexes | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 186 | Coordinated Attack | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 187 | Crush | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 188 | Deadeye | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 189 | Dodge | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 190 | Double Attack | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 191 | Dreadful Rage | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 192 | Dual Weapon Mastery I | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 193 | Dual Weapon Mastery II | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 194 | Dual Weapon Mastery III | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 195 | Exotic Weapon Proficiency | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 196 | Extra Rage | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 197 | Extra Second Wind | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 198 | Far Shot | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 199 | Force Boon | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 200 | Force Training | Saga Edition Core Rulebook | Force power grant (future UTF action) |
| 201 | Great Cleave | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 202 | Improved Charge | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 203 | Improved Defenses | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 204 | Improved Disarm | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 205 | Improved Damage Threshold | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 206 | Linguist | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 207 | Martial Arts I | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 208 | Martial Arts II | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 209 | Martial Arts III | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 210 | Melee Defense | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 211 | Mighty Swing | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 212 | Mobility | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 213 | Pin | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 214 | Point-Blank Shot | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 215 | Power Attack | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 216 | Powerful Charge | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 217 | Precise Shot | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 218 | Quick Draw | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 219 | Rapid Shot | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 220 | Rapid Strike | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 221 | Running Attack | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 222 | Shake It Off | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 223 | Sniper | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 224 | Strong in the Force | Saga Edition Core Rulebook | FP die on skill check |
| 225 | Throw | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 226 | Toughness | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 227 | Trip | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 228 | Triple Attack | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 229 | Triple Crit | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 230 | Weapon Finesse | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 231 | Weapon Focus | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 232 | Weapon Proficiency | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 233 | Whirlwind Attack | Saga Edition Core Rulebook | No direct skill-tag signal; standard domain owner or further cross-system review |
| 234 | Rapid Assault | Saga Edition FAQ — Official Optional Rules | No direct skill-tag signal; standard domain owner or further cross-system review |

**Reconciliation:** 234 rows across 15 publication groups. Combined with the **119** explicitly skill-tagged rows in 15B, this lists **353/353 canonical feat names** individually. Full runtime/source-certification is still required; see 15D and 15F.

**Exact roster verification:** Independently computed UTF-8 FNV-1a multiset digests (XOR, sum and squared-hash sum modulo 2^32) for `(feat name, primary source)` from the live GitHub 353-row semantic authority and the local 119+234 roster. All three checks matched for all 353, for the 119, and for the 234: `ALL=(3678540718,2364683452,625298362)`; `119=(1680080492,4221377184,2252942428)`; `234=(3210866114,2438273564,2667323230)`. That independently detects source/name transcription mistakes in the included tables with high confidence, although it does not verify runtime behavior or source rules text.

<!-- SWSE_SKILL_FEAT_AUDIT_CHECKPOINT_15_END -->