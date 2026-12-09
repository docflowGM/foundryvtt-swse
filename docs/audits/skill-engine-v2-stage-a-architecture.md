# SWSE V2 Skill Engine — Stage A: Architecture Foundation (2026-12-07)

**Status:** Stage A checkpoint (architecture, contract, plan, failure-first specs). **No production behavior is changed.** The production
Skill Engine rewrite (Stage B onward) is not started and waits for owner review of this document.

**Branch:** `claude/loving-babbage-4cnd2s`, based on `refactor/coordinated-backlog-completion` (PR #1190) at `063069ab6`. Draft PR targets
that branch. The Phase 5C feat workstream (PR #1191, `feature/phase-5c-mechanical-convergence`) is a separate branch and is not modified here.

**Authority:** the repository at `063069ab6` is the implementation authority. Published SWSE rules and errata are the rules authority. Rules
questions found during this audit are registered (`AUD-RQ-SKL-001`–`003`) and are not decided here.

---

## A. Current-state verification

### A.1 Branches, PRs and ancestry (verified 2026-12-07)

| Item | Finding |
|---|---|
| Architecture workstream | PR #1190 `refactor/coordinated-backlog-completion` → `main`, head `063069ab6` |
| Phase 5C feat workstream | PR #1191 `feature/phase-5c-mechanical-convergence` → `refactor/coordinated-backlog-completion`, head `63b746d14`, forked at `325c5ee8f` (the base has since moved; see the Phase 5C governance blocker) |
| Skill Engine workstream | This branch, from the #1190 head. Ancestry: `main` ← #1190 ← (this branch, sibling of #1191) |
| Skill-domain code already changed on #1191 but not on #1190 | `scripts/engine/skills/skill-feat-resolver.js` (team-feat scaling folded in, identity dedupe), `scripts/engine/feats/team-feat-runtime-patches.js`, `scripts/utils/canonical-ability-identity.js` |
| Phase 5C protected-contract ratchet | Exists on #1191 only (`data/audits/phase-5c-ratchet/protected-combat-contracts.json`). It protects skill-path files: `scripts/rolls/skills.js`, `rolls/roll-config.js`, `rolls/custom-skill-roller.js`, `rolls/force-powers.js`, `rolls/skills-reference.js`, `combat/rolls/enhanced-rolls.js`, `actors/derived/derived-calculator.js`, `engine/effects/modifiers/ModifierEngine.js`, `ModifierTypes.js`, `engine/roll-engine.js`, `governance/actor-engine/derived-recalc.js` |
| Phase 5C skill contract | `docs/audits/phase-5c-skill-feat-compatibility-contract.md` exists on #1191 only. This document adopts it as the feat-side input (section B.6) |
| Other in-flight work touching skill execution | Class/Force phase chain PRs #1122–#1164 (Force Point receipts, Temptation, Serenity: RollCore and ForcePointsService paths); none edits the skill files listed above (by PR title and branch scope; not diffed individually) |

### A.2 Prior audit material

| Reference | Availability | Use in this document |
|---|---|---|
| `SWSE_Skill_Ecosystem_Canonical_Audit_Master.md` (Checkpoints 11–15, SkillInteractionContract v0.3/v0.4, roadmap R0–R6) | **Recovered 2026-12-08** (owner commit `454ac3a27`, `docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md`); reconciled in section J. *At the Stage A date:* not available. Not in the repository on any branch (`git grep` over every remote branch, `docs/` and `data/`), and not on this machine | Not cited as fact. Its findings as summarized in the owner's directive are treated as hypotheses and re-verified below; its contract text could not be compared |
| `docs/audits/phase-5c-skill-feat-compatibility-contract.md` (#1191) | Available | Feat-side requirements R-1–R-10, acceptance tests, HP-Q1/HP-Q2 rulings |
| `docs/audits/skill-roll-dialog-base-authority.md` | Available | Dialog base total = derived total (fixed defects A and B) |
| `data/audits/architecture-census/contracts/domain-facts/skills.json`, `domains/skills.json` | Available, audited at `f734b4d33` (older) | Re-derived at the current head (A.3) |
| Skill Challenge audits (`docs/audits/skill-challenge-*.md`) | Available | Skill Challenge boundary (C-SKL-1) |

### A.3 Skill domain at the current head

- **Census refresh.** `tools/architecture-census/build-census.mjs --current` was run at `063069ab6` (output not committed). 64 skill-named
  files under `scripts/`, about 19,460 lines in total (the `f734b4d33` census counted 34 runtime modules and 7,059 SLOC under a narrower
  domain assignment; the numbers are not comparable one to one).
- **Unreachable** (census `orphan-unreferenced` / `unreachable-importers-only`):
  - `scripts/skills/skill-uses.js` (3,453 lines);
  - `scripts/rolls/skills-reference.js`;
  - the four skill-feat normalization-hook modules (`skill-feat-normalization-hooks.js`, `skill-feat-expanded-normalization-hooks.js`,
    `skill-feat-expanded-addendum-normalization-hooks.js`, `rebellion-species-skill-feat-normalization-hooks.js`);
  - `houserules/houserule-skill-training.js` and `houserules/houserule-healing-skill-integration.js` (reachable only from unreachable
    importers).
  - Every other skill-named module is statically or dynamically reachable.
- **Identity data:**
  - Skills: 25 records in `data/skills.json` versus 19 in `packs/skills.db`. The difference is entirely Knowledge: the data file has seven
    Knowledge fields, the pack has one "Knowledge" record (18 shared skills + 7 versus 18 + 1). See `AUD-RQ-SKL-003`.
  - Extra skill uses: 140 entries in `data/extraskilluses.json` versus 138 in `packs/extraskilluses.db`. Neither set has duplicate names;
    the two use different identity schemes (several data entries carry no skill key; titles differ, for example "Catch self when falling"
    versus "Catch self when falling | climb"). Reconciliation is required before either is treated as canonical.
  - Skill definitions also live in code: `CANONICAL_SKILL_DEFS` (`utils/skill-normalization.js`, 11 importers), the progression
    `skill-registry.js` (12 importers), and `CONFIG.SWSE.skills`.
  - Two modules export the same `ExtraSkillUseRegistry` symbol: `engine/skills/extra-skill-use-registry.js` and
    `utils/extra-skill-use-registry.js`.

### A.4 Live skill-check path (as executed today)

1. **Entry points:**
   - sheet/shell → `rollSkillWithConfig` (dialog: `rolls/roll-config.js`) → `rollSkill` (`scripts/rolls/skills.js`);
   - `SWSERoll.rollSkill` (`combat/rolls/enhanced-rolls.js`, used by grappling, reactions, fire state and the Atlas shell) → the same
     `rollSkill`;
   - extra skill uses → `SkillUseFilter.rollSkillUseApplication`.
2. **Base:**
   - `system.derived.skills[key].total` (DerivedCalculator).
   - It sums these buckets: ability, misc, species/special-ability passive bonuses, trained or ranks, half level, the Skill Focus checkbox,
     occupation, the ModifierEngine `skill.<key>` aggregate (typed stacking applies inside this bucket only), passive-state modifiers and
     the condition penalty.
3. **Permission:**
   - `SkillEnforcementEngine.evaluate` runs the rule pipeline (`engine/skills/rules/*`).
   - Only `allowed` is read; its penalties, substitutions and overrides are discarded.
4. **Roll-time contributors**, added to the base as plain numbers:
   - `SkillFeatResolver.getSkillCheckBonuses`;
   - equipment skill hooks (`resolveEquipmentForSkillUse`);
   - Shaper Lore and Targeted Suspect;
   - the custom modifier;
   - team-feat ally counts (prompt) and the Force Point die upgrade.
5. **Execution:** `RollCore.execute` (Take 10/20 handling, Force Point, keep-better dice for Master Saboteur, Score and Master of
   Movement).
6. **After the roll:**
   - chat card;
   - feat reroll buttons (`SkillFeatResolver.buildRerollChatOptions`) and implant Knowledge rerolls;
   - species reroll offer (`SpeciesRerollHandler`). Its result is returned to the direct caller only.

### A.5 Prior findings re-verified against current code

| # | Finding (owner's summary of the earlier audit) | Status at `063069ab6` | Evidence |
|---|---|---|---|
| F1 | Skill bonuses are summed without respecting bonus type | **Reproduced** | `skill-feat-resolver.js:269-300` records `type` then sums all values; `skills.js:294` adds that sum to the derived total; DerivedCalculator sums species, focus, state and occupation buckets untyped (`derived-calculator.js:536-715`). Spec **S1** |
| F2 | Trained-only restrictions depend on which interface starts the check | **Reproduced** | Application-level `trainedOnly` is enforced by callers only (`character-like-sheet.js:1021`, `:6535`; `crew-skill-router.js:282`), each reading raw `system.skills[key].trained`; `rollSkill`/`rollSkillUseApplication` do not enforce it (comment at `crew-skill-router.js:275-280`) |
| F2b | (new) Considered-trained is not honored at the canonical gate | **Found** | Three training answers coexist: raw `skill.trained` (`rules/training-rule.js`, sheet, crew router); DerivedCalculator (hard-coded talent names Force Intuition, Force Deception, Force Treatment, Force Persuasion, plus Logic Upgrade and ranks, `derived-calculator.js:519-641`); passive rule tokens `TREAT_SKILL_AS_TRAINED` (`enhanced-rolls.js:1298-1304`). `SWSERoll.rollSkill` pre-checks the token, then `rollSkill`'s gate re-checks the raw flag. Spec **S2** |
| F3 | Rerolls produce separate results without updating the original check | **Reproduced** | Feat rerolls post a separate card with their own `finalTotal` (`skill-feat-resolver.js:386-462`); the original message is not updated, and Skill Challenge review reads the original message total (`SkillChallengeRollAdapter.js:38-45`). Species rerolls return a new roll to the direct caller only (`skills.js:409-413`) |
| F4 | Substitutions are not routed through the authoritative calculation | **Partly reproduced** | Skill-use substitutions resolve a target skill (`resolveSkillUseSubstitution`) but the pipeline's `substitutionRule` is an empty stub; ability substitution (Mind of Reason class) has no general mechanism. DerivedCalculator honors only `selectedAbility` |
| F5 | Some systems use their own skill-roll formula | **Reproduced** | Rolling outside `rollSkill` with a separately read total: Force powers and regimens (`RollCore.execute` with UtF total), lightsaber construction (`RollEngine.safeRoll`), Sith talent actions (9 × `RollEngine.safeRoll`), vehicle installation and custom vehicle design (`new Roll('1d20')` + raw `system.skills.mechanics.total`). These skip roll-time contributors (feat bonuses, equipment, team, rerolls). Primary reads of the non-schema `system.skills.<key>.total`: spec **S3** |
| F6 | (new) Take 10/20 legality is advisory only | **Found** | The dialog shows a note ("not threatened or distracted"); no engine check, and no reader for published exceptions (Wary Sentries, Quick Skill, droid-part `take10Threatened`) |
| F7 | (new) Rule-pipeline outputs are computed and dropped | **Found** | Armor and condition penalties from `SkillEnforcementEngine` are discarded (correctly, since the derived total already contains them), so the pipeline duplicates logic it never applies |

---

## B. Reconciled architecture

### B.1 Principles

1. **One lifecycle, one result.** Every skill check, from any entry point, runs one pipeline and produces one `SkillCheckResult`. Domain
   owners consume the result; none recalculates or rerolls a skill.
2. **Declarations in, execution out.** Feats, talents, species, equipment, conditions and effects publish typed declarations in one
   vocabulary (B.3). The engine evaluates them. No source name appears in skill math.
3. **Reuse, do not rebuild.**
   - `ModifierTypes` stacking rules;
   - `ModifierEngine` collection (its source registry already spans feats, talents, species, items, conditions, passives and effects);
   - `DerivedCalculator` for the static sheet value;
   - `RollCore` for dice, Take X and Force Points;
   - the existing equipment and armor authorities (`armor-usage-resolver`, `equipment-skill-hook-resolver`, `engine/equipment/*`);
   - `EncounterUseTracker` for usage limits;
   - the Skill Challenge store and adapter for challenges.
4. **Hybrid tabletop adjudication** (owner policy; HP-Q1 Option B). Context facts may be verified, player-declared or GM-declared. Verified
   state only prefills. The submitted declaration governs. Provenance is kept on the result.
5. **Clean cutover.** *(Superseded in part by OD-6, section I: no world migration; source-data conversion only.)* No permanent dual paths. Legacy readers are migrated by a one-time, tested data migration where shape changes;
   compatibility shims are time-boxed to one stage and listed for deletion (section D).

### B.2 Pipeline (execution order)

| Step | Responsibility | Reused authority | New code |
|---|---|---|---|
| 1. Request | Normalize the `SkillCheckRequest` (B.4): canonical skill and skill-use identity, mode, declared context with provenance | `canonicalizeSkillKey`; extra-skill-use registry (after reconciliation) | Request builder (replaces ad hoc option bags) |
| 2. Identity | Fold embedded legacy copies into canonical identities; one grant per non-repeatable identity | `canonical-ability-identity.js` (#1191 changes) | none |
| 3. Permission | One `PermissionDecision`: trained / considered-trained (single training authority), application `trainedOnly`, Take 10/20 legality and exceptions, retry rules, resource availability | rule pipeline structure (`engine/skills/rules/*`) kept as the evaluation frame; `SkillAttemptRegistry` for retries | training authority consolidation; Take X legality; trainedOnly enforcement moved from callers into the gate |
| 4. Substitution | Skill-for-skill (skill-use substitutions) and ability-for-ability (Mind of Reason class) before contributions are collected | `resolveSkillUseSubstitution` logic (re-homed) | ability-substitution declaration support |
| 5. Contributions | Collect every contribution as a typed ledger entry: static sheet entries and situational entries | `ModifierEngine` collectors; DerivedCalculator buckets emitted as typed entries instead of a summed number; equipment hooks; armor ACP from `armor-usage-resolver` | ledger entry emission |
| 6. Stacking | One pass over the whole ledger with `STACKING_RULES` | `ModifierTypes`, ModifierEngine stacking resolver | none beyond calling it once over the full ledger |
| 7. Roll | Dice, Take X, Force Point, die upgrades, keep-better dice | `RollCore.execute` | none |
| 8. Reroll lineage | Reroll grants and outcome upgrades attach to the original check (same `checkId`); the final result is recomputed once; usage limits enforced | `EncounterUseTracker`; existing reroll declarations | lineage on the result; chat update of the original card |
| 9. Result | `SkillCheckResult` (B.4) with final total, success against DC when given, ledger, provenance, outcome riders | `SWSEChat` card | result object; outcome-rider list |
| 10. Hand-off | Domain owners apply outcomes (healing, Force resources, vehicle and crafting transactions, Skill Challenge progress, GM adjudication) | existing domain engines | none in the skill engine |

The static sheet value is steps 2, 5 and 6 over static entries only: the same code path, without situational entries or the roll. That
removes the current split where the sheet total and roll-time contributors are computed in different places.

### B.3 Shared mechanical-effect contract: `SkillEffect` declarations (v1, proposed)

Every source declares skill effects as a list of `SkillEffect` objects. All share an envelope:

| Field | Meaning |
|---|---|
| `kind` | One of the kinds below |
| `source` | Canonical identity of the owning document (`identityKey` / canonicalId), item id, item type |
| `scope` | `skill` (canonical key or list), optional `skillUse` (canonical use identity), optional `application` |
| `when` | Conditions: a list of named context facts (B.5), each satisfied by verified or declared input |
| `limit` | Optional usage limit `{ per: 'round' \| 'encounter' \| 'day', key }`; enforced or player/GM-tracked per owner HP-Q3 |
| `cost` | Optional resource cost `{ resource: 'forcePoint' \| 'destinyPoint' \| ..., amount }`; paid through the owning resource authority |

| `kind` | Payload | Replaces today |
|---|---|---|
| `bonus` | `value` (number or formula), `type` (ModifierTypes) | `abilityMeta.skillCheckBonuses`, skill-target `modifiers`, species `passiveSkillBonuses`, equipment skill hooks' bonuses, team `TEAM_FEAT_SKILL_BONUS` (with `scaling: { perAlly, max, fact }`) |
| `penalty` | `value`, `type` | armor check penalty (from armor authority), condition track, movement penalties (Stealth) |
| `trained` | `treatAs: 'trained'` | `TREAT_SKILL_AS_TRAINED` tokens; DerivedCalculator's hard-coded talent names; Logic Upgrade swap |
| `permission` | `allow` or `deny` of an action mode: `take10`, `take20`, `untrainedUse`, `retry`, with the circumstances it overrides (`threatened`, `rushed`, `distracted`) | `skillUseRules` Take 10/20 variants, droid-part `take10Threatened` |
| `abilitySubstitution` | `from`, `to` ability | Mind of Reason class (no general carrier today) |
| `skillSubstitution` | `fromSkill`, `toSkill` | `abilityMeta.skillUseSubstitutions` |
| `reroll` | `outcome: 'keepBetter' \| 'mustAccept'`, `trigger` (always, on failure, natural 1, ...) | `abilityMeta.skillRerolls`, species rerolls, implant Knowledge rerolls, Master of Movement |
| `rerollUpgrade` | changes the outcome of a reroll granted elsewhere; grants none | `abilityMeta.skillRerollOutcomeUpgrades` (Perfect Swimmer class) |
| `dieUpgrade` | Force Point die step upgrade | `RebellionSpeciesSkillFeatRuntime.getForcePointDieUpgrade` |
| `override` | `dc`, `actionCost`, `time` overrides for a skill use | `skillUseRules` DC/time overrides |
| `aid` | Aid Another modifiers: amount override (+4 with the same team feat), eligibility | `abilityMeta.aidAnotherRules` |
| `outcome` | rider produced on a result (`onSuccess`, `onFailure`, `byMargin`) for a domain owner: debuff, healing amount, auto-success, enable application | `skillUseRules` debuff-on-success, Medical Team healing rider, `buildSkillResultRiders` |

**Migration of carriers** *(superseded by OD-6, section I: canonical source data is converted directly; no world/pack migration of player data)*: current `abilityMeta.*` skill carriers on feats, talent rule tokens, species flags,
special-ability `passiveSkillBonuses` and equipment `skillHooks` are rewritten to `SkillEffect` lists by a world/pack migration (D.3). The
engine reads `SkillEffect` only. No runtime translator from old shapes is kept after the cutover stage.

### B.4 Request, decision and result objects

- **`SkillCheckRequest`:**
  - `actor`;
  - `skill` (canonical key) and optional `skillUse` (canonical identity);
  - `mode`: `roll`, `take10` or `take20`;
  - optional `dc`;
  - `context`: named facts with provenance (B.5);
  - `options`: Force Point, chosen rerolls, custom modifier with reason;
  - `origin`: sheet, shell, extra use, talent, Force, vehicle, crafting, Skill Challenge or GM;
  - `requestId`.
- **`PermissionDecision`:**
  - `allowed` and `reasons[]`;
  - `trainedState`: `trained`, `considered-trained` (with source) or `untrained`;
  - `modeAllowed` (with the exception source when one applied);
  - `costs[]`.
- **`SkillLedgerEntry`:** `{ source, kind, type, value, scope, condition satisfied (fact + provenance), applied | suppressed (stacking reason) }`.
- **`SkillCheckResult`:**
  - `checkId`, request echo, decision;
  - ledger and `staticTotal` / `situationalTotal` / `bonus`;
  - roll data (dice, natural, Take X value);
  - reroll lineage (`attempts[]`, `finalAttempt`) and `finalTotal`;
  - `success` / `margin` when a DC is given;
  - `outcomes[]` (riders for domain owners);
  - `provenance` (facts used).
  - Consumers read `finalTotal`, never a component.

### B.5 Context facts and provenance

- Facts are named, versioned identifiers, for example:
  - `threatened`, `rushed`, `distracted`;
  - `alliesWithFeat(<identity>)` (count);
  - `targetAttitude`;
  - `movedMoreThanSpeed`, `movedTwiceSpeed` (HP-Q2 Stealth movement);
  - `aboardStarship`, `biotechDevice`, `observedTarget`, `aidedBy`.
- Each fact carries `value` and `provenance`: `verified` (from tracker, tokens or state), `player-declared` or `gm-declared`.
- Verified values prefill only. The submitted value governs (HP-Q1). A fact used by two declarations is applied once.
- The engine performs no geometry and runs no timers. It accepts facts and applies deterministic math.

### B.6 Reconciliation with the Phase 5C compatibility contract (#1191)

The Phase 5C requirements map onto this design without a new schema:

| Phase 5C requirement | Here |
|---|---|
| R-1 typed bonuses (ECG-008: team competence vs Skill Focus) | Steps 5–6; `bonus` kind with `type`; Skill Focus emitted as a `competence` entry |
| Conditional modifiers | `when` facts with provenance (B.5) |
| Skill-use-specific bonuses by identity | `scope.skillUse` canonical identity |
| R-4 rerolls, upgrades, die upgrades | `reroll`, `rerollUpgrade`, `dieUpgrade`; lineage (step 8) |
| ECG-010 Take 10/20 and exceptions | `permission` kind; step 3 |
| Movement-related modifiers | `penalty` with movement facts; distances/rates as `outcome` for movement owners |
| ECG-011 Aid Another | `aid` kind; aid check is a normal request with `skillUse: aid-another` |
| Declared vs verified context | B.5 |
| Resource effects and special outcomes | `cost`, `limit`, `outcome` |
| R-10 identity and lifecycle | Step 2; migration D.3 refreshes embedded copies by canonical identity |

---

## C. Source-to-consumer matrix

| Source (declaration today) | Where it is evaluated today | Applied by | Proposed consumer (step) | Migration |
|---|---|---|---|---|
| Feat `abilityMeta.skillCheckBonuses` (21 feats) | `SkillFeatResolver.getSkillCheckBonuses` | `skills.js` adds sum at roll time | Contributions (5) as `bonus` | carrier rewrite (D.3) |
| Feat `TEAM_FEAT_SKILL_BONUS` (13) and `teamworkRules` (13) | resolver (+ #1191 scaling); teamwork rules mostly unread | roll time | `bonus` with `scaling`; `aid`/`outcome` | rewrite; ECG-010–013 per Phase 5C |
| Feat `skillRerolls` (9), `skillRerollOutcomeUpgrades` (4) | resolver → chat buttons | separate chat card | Reroll lineage (8) | rewrite |
| Feat `skillUseSubstitutions` (4) | `resolveSkillUseSubstitution` | caller-dependent | Substitution (4) | rewrite |
| Feat `skillUseRules` (23) | partly `SkillFeatRuleResolver`, skill-use registry | varies | `permission`, `override`, `outcome`, `trained` | rewrite after family review (feat workstream) |
| Feat `aidAnotherRules` (4) | `collectAidAnotherRiders` (display) | none | `aid` | rewrite |
| Feat/talent skill-target `modifiers` (Skill Focus selected choice) | ModifierEngine `skill.<key>` | derived total | Contributions (5) | none (already typed) |
| Skill Focus checkbox `system.skills[key].focused` | DerivedCalculator | derived total | Contributions (5) as `competence` entry tied to the Skill Focus identity | none |
| Talent considered-trained by name (Force Intuition, Force Deception, Force Treatment, Force Persuasion) | DerivedCalculator hard-coded names | derived trained flag | `trained` declaration on the talents | talent data change (talent workstream) |
| Passive `TREAT_SKILL_AS_TRAINED` tokens | ResolutionContext / RuleRegistry | `SWSERoll.rollSkill` pre-gate only | Permission (3) | token → `trained` |
| Logic Upgrade skill swap (droid) | DerivedCalculator | derived trained | `trained` | rewrite |
| Species `flags.speciesPassiveBonuses`; special-ability `passiveSkillBonuses` (4) | DerivedCalculator (untyped sum) | derived total | `bonus` with type | rewrite; type per source rules |
| Species rerolls | `SpeciesRerollHandler` | caller only | Reroll lineage (8) | rewrite |
| Equipment `skillHooks` (136 items across equipment packs) | `equipment-skill-hook-resolver.js` | roll time | Contributions (5) via the equipment authority (not rebuilt) | none to the authority; adapter emits ledger entries |
| Armor check penalty | `armor-usage-resolver` → ModifierEngine | derived total | Contributions (5) | none |
| Condition track | DerivedCalculator | derived total | `penalty` entry | none |
| Passive state modifiers | DerivedCalculator | derived total | Contributions (5) | none |
| Occupation bonus (actor flag) | DerivedCalculator | derived total | `bonus` entry | none |
| Implants (Knowledge rerolls) | `ImplantEffectRules` | chat buttons | `reroll` | rewrite |
| Class features (Shaper Lore, Targeted Suspect/Score, Master Saboteur, Master of Movement) | dedicated helpers called from `skills.js` | roll time | `bonus` / `reroll` with `when` facts; resource costs via owners | rewrite to declarations; helpers retire |
| Rage skill context flags | `RageEngine.getSkillContextFlags` | context | fact provider (B.5) | none |
| Force Point die upgrade (Rebellion species feats) | `RebellionSpeciesSkillFeatRuntime` | RollCore option | `dieUpgrade` | rewrite |

| Consumer of skill results | Today | Proposed |
|---|---|---|
| Sheet and shell skill rolls | `rollSkill` | request → result |
| Extra skill uses | `rollSkillUseApplication` (callers enforce trainedOnly) | request with `skillUse`; gate enforces |
| Grapple escape, reactions, fire state, Atlas | `SWSERoll.rollSkill` → `rollSkill` | request → result |
| Force powers and regimens | own `RollCore.execute` with UtF total | request (`origin: force`); Force engine applies power outcomes |
| Lightsaber construction, item customization workbench | `RollEngine.safeRoll` / raw total | request (`origin: crafting`); workbench owns the transaction |
| Vehicle design and installation | `new Roll('1d20')` + raw `system.skills.mechanics.total` | request (`origin: vehicle`); vehicle services own the transaction |
| Sith / Force Adept / Jedi prestige talent actions | own rolls over derived total | request (`origin: talent`) |
| Holonet decryption | derived total read | request |
| Initiative (combat) | derived/raw initiative total | static value from the engine (no change in ownership of turn order) |
| Skill Challenges | reads the posted message total | reads `SkillCheckResult.finalTotal` (after rerolls) |
| GM-initiated checks | sheet path | request (`origin: gm`) |
| Prerequisite checks (athletics total) | raw total read | static value from the engine |

---

## D. Migration and deletion plan

### D.1 Preserve (reuse as authorities)

`ModifierTypes`, `ModifierEngine` (collection and stacking), `DerivedCalculator` (static value producer, refactored to emit ledger
entries), `RollCore`, `SWSEChat`, `EncounterUseTracker`, `armor-usage-resolver` / `armor-data-resolver`, `equipment-skill-hook-resolver`,
`engine/equipment/*`, `canonical-ability-identity.js`, `SkillAttemptRegistry`, the Skill Challenge engine/store/adapter, `skill-normalization.js`
(canonical key function).

### D.2 Replace or consolidate (after behavioral equivalence tests pass)

| Module | Disposition | Condition |
|---|---|---|
| `scripts/rolls/skills.js` `rollSkill` | Becomes a thin entry that builds a request and renders the result | Stage C equivalence suite green; ratchet authorization (OD-1) |
| `engine/skills/skill-feat-resolver.js` | Logic moves into contribution/reroll/substitution steps; resolver retires | carrier migration done; #1191 changes merged first (OD-2) |
| `engine/skills/skill-feat-rule-resolver.js`, `skill-resolution-layer.js` | Fold into permission/override steps | traced per function in Stage B |
| `engine/skills/skill-enforcement-engine.js` + `rules/*` | Keep the pipeline frame as step 3; delete the stub rules and the discarded-output armor/condition rules | single training authority in place |
| Hard-coded talent names in DerivedCalculator | Removed | talents carry `trained` declarations |
| Caller-side trainedOnly checks (`character-like-sheet.js`, `crew-skill-router.js`) | Removed | gate enforces (spec S2 and an application spec green) |
| Own-roll consumers (Force, regimens, lightsaber, workbench, vehicle design/installation, talent actions, decryption) | Call the engine | per-consumer acceptance test |
| Duplicate `ExtraSkillUseRegistry` (engine vs utils) | One registry | extra-use identity reconciliation (OD-5) |
| `team-feat-runtime-patches.js`, `rebellion-species-skill-feat-runtime-patches.js`, `skill-feat-runtime-patches.js` | Retire once declarations are evaluated by the engine | reachability re-check |

### D.3 Data migration (proposed; not executed) — CANCELLED by OD-6 (section I.2)

- One world migration rewrites embedded skill carriers on actors' owned items to `SkillEffect` lists, keyed by canonical identity. Packs
  regenerate from canonical data.
- Embedded copies are refreshed by canonical identity (Phase 5C R-10). Legacy copies keep their current benefit until refreshed, and are
  never double-counted.
- The migration is idempotent and versioned, with dry-run reporting (counts per carrier, skipped and repaired records). It is gated by the
  owner.

### D.4 Delete (unreachable now; delete only in a prune stage with path and symbol greps)

`scripts/skills/skill-uses.js` (still cited by docs and guarded by tests: retire those references in the same change),
`scripts/rolls/skills-reference.js` (also listed in the ratchet manifest: needs ratchet reconciliation),
the four skill-feat normalization-hook modules, and `houserule-skill-training.js` / `houserule-healing-skill-integration.js` (confirm the
house-rule settings they read are served elsewhere first).

---

## E. Joint integration plan (Skills × Feats)

| Responsibility | Skill workstream | Feat workstream (Phase 5C) |
|---|---|---|
| Published feat effect | Consumes `SkillEffect` | Owns the canonical declaration and its source verification |
| Skill calculation, typed stacking | Owns | Declares `type`; never recalculates |
| Rerolls | Owns lineage and final result | Declares grants, upgrades, limits |
| Take 10/20 | Owns legality | Declares exceptions |
| Context facts | Accepts verified or declared facts | Names the facts a feat needs |
| Outcomes | Produces riders | Declares riders; domain owners apply them |
| Base skill rules | Verifies (Core skill chapter) | — |
| Feat-specific rules | — | Verifies |

**Branch and file ownership:**

1. Merge order: **#1191 merges into #1190 before Stage B edits** `skill-feat-resolver.js`, `team-feat-runtime-patches.js` or
   `canonical-ability-identity.js` (OD-2). Until then Stage B builds new modules only (request, ledger, permission, result) and touches no
   file #1191 changed.
2. The feat workstream does not add new capability to `SkillFeatResolver` (Phase 5C legacy freeze, section 5 of its contract). New
   skill-related feat declarations are written in the `SkillEffect` vocabulary once the owner approves v1. Until then they stay on today's
   carriers with the Phase 5C field read-sets.
3. Protected files: once #1191 merges, every Stage C/D edit to a ratchet-protected file needs general-workstream approval and a recorded
   baseline update (OD-1). Neither workstream re-baselines the ratchet on its own.
4. Shared acceptance tests (G) live in one place. Specs move from `tests/skill-engine-specs/` into the rolling suite when they pass.

---

## F. Phased roadmap

| Stage | Scope | Acceptance criteria | Depends on |
|---|---|---|---|
| **A** (this checkpoint) | Architecture, contract v1 proposal, matrix, plan, failure-first specs | Owner approval of B.3–B.5 and decisions OD-1–OD-6 | — |
| **B1** Contract modules | `SkillEffect` schema + validator, `SkillCheckRequest` builder, `SkillLedgerEntry`, `SkillCheckResult` (new files only, unused by runtime) | Unit tests; validator rejects unknown kinds/types; no runtime import | A approved |
| **B2** Static ledger | DerivedCalculator emits typed entries for skills; the total is computed by one stacking pass. **Equivalence:** identical totals for all fixture actors except the documented F1 corrections | Golden-total suite (fixture actors: trained/untrained, focus, species, armor, condition, droid, ranked mode); S1 passes | B1; OD-1 (DerivedCalculator protected after #1191) |
| **B3** Permission | Single training authority; application trainedOnly in the gate; Take 10/20 legality and exception declarations | S2 passes; application trainedOnly spec; Wary Sentries / Quick Skill cases | B1 |
| **C1** Roll path | `rollSkill` builds a request and renders the result; roll-time contributors become ledger entries; reroll lineage updates the original card and result | ECG-008 (team competence vs Skill Focus), Mind of Reason, Perfect Swimmer, Covert Operatives, Aid Another +4, legacy-copy dedupe, equipment modifiers, Force Point die upgrade; Skill Challenge reads the final result | B2, B3, OD-2 |
| **C2** Carrier migration *(replaced by source-data conversion, I.2)* | `SkillEffect` migration for feats, talents, species, special abilities, equipment hooks (dry run, then apply) | record counts before/after; idempotence; existing-actor fixtures | C1; owner go-ahead |
| **D1** Consumer cutover | Force, regimens, lightsaber, workbench, vehicle design/installation, talent actions, decryption, initiative/prerequisite static reads | per-consumer test; S3 passes | C1 |
| **D2** Prune | Delete D.4 and retired modules with full path/symbol greps; ratchet reconciliation | census shows no unreachable skill modules; validation suite | D1; OD-1 |
| **D3** Live Foundry v13 | Sheet, shell, extra uses, crew router, Force, crafting, vehicle, Skill Challenge, GM checks; existing world actors | live checklist signed off | D1/D2 |

Regression coverage carried through every stage: the rolling suite; `skill-uses-ability-authority`, `shield-recharge-skill-dispatch-authority`,
`class-phase-6f9-shaper-lore` and the skill-dialog base-authority tests; Phase 5C skill acceptance tests (its section 9).

---

## G. Failure-first acceptance tests (added in Stage A; non-mutating)

Specs live under `tests/skill-engine-specs/` (not run by the rolling suite). The rolling guard
`tests/skill-engine-stage-a-specs-are-failure-first.test.mjs` asserts each fails by assertion at its first unmet expectation.

| Spec | Requirement | Fails today because |
|---|---|---|
| `s1-typed-skill-bonus-stacking.spec.mjs` | SE-R1 one typed ledger (competence highest-only) | two competence feat bonuses (+2, +3) and an untyped +1 total +6, not +4 |
| `s2-considered-trained-gate.spec.mjs` | SE-R3 one training authority | a considered-trained character (derived trained, `isTrained` passed) is refused a trained-only skill |
| `s3-no-raw-skill-total-consumers.spec.mjs` | SE-R6 one authoritative result | five primary runtime reads of the non-schema `system.skills.<key>.total` (workbench ×2, prerequisite checker, vehicle design, vehicle installation) |

*Update (Skill Engine hard cutover, stage 4b):* S3 is met. The workbench reads `system.derived.skills`; the unreferenced prerequisite-checker
reader is deleted; vehicle design and installation make the canonical Mechanics check. The spec now runs in the rolling suite as
`tests/skill-engine-s3-no-raw-skill-total-consumers.test.mjs`.

**Owner's ten integration cases → contract acceptance tests (written in Stage B/C against the contract, not as feat patches):**

| # | Case | Contract parts exercised | Existing evidence |
|---|---|---|---|
| 1 | Skill Focus + Galaxy at War team competence stacking | `bonus`/`type`, `scaling`, stacking | ECG-008 spec on #1191 (`tests/contract-gap-specs/ecg-008-...`) |
| 2 | Mind of Reason ability substitution | `abilitySubstitution`, step 4 | none (no carrier today) |
| 3 | Perfect Swimmer reroll upgrade, no extra reroll | `rerollUpgrade`, lineage | #1191 batch 1 tests |
| 4 | Wary Sentries / Quick Skill Take 10/20 | `permission`, step 3 | ECG-010 design |
| 5 | Covert Operatives Stealth movement | `penalty` + movement facts (HP-Q2) | HP-Q2 ruling |
| 6 | Aid Another incl. team +4 override | `aid`, request `skillUse: aid-another` | ECG-011 design; `aid-another-action-adapter.js` |
| 7 | Training and considered-trained | `trained`, step 3 | spec S2 |
| 8 | Legacy feat copies and identity dedupe | step 2 | `tests/feat-team-legacy-lifecycle.test.mjs` (#1191) |
| 9 | Equipment-derived modifiers | contributions via equipment authority | `equipment-skill-hook-resolver` tests |
| 10 | Feat resource expenditure and special outcomes | `cost`, `limit`, `outcome` | Force Point die upgrade path |

---

## H. Owner decisions and risks

### H.1 Decisions required before Stage B

| ID | Decision | Why it blocks |
|---|---|---|
| OD-1 | Authorize the path for Skill Engine edits to Phase 5C ratchet-protected files (`skills.js`, `roll-config.js`, `enhanced-rolls.js`, `derived-calculator.js`, `ModifierEngine`, `ModifierTypes`, `roll-engine.js`) and who records the baseline update | B2, C1, D2 edit these files |
| OD-2 | Merge order: #1191 into #1190 before Stage B touches the skill files #1191 changed (recommended), or the skill branch rebases onto #1191 | avoids conflicting edits to `skill-feat-resolver.js` and identity code |
| OD-3 | Approve `SkillEffect` v1 (B.3) and the request/result objects (B.4) as the shared vocabulary for both workstreams | the feat workstream writes new skill declarations against it |
| OD-4 | Derived skill shape: may `system.derived.skills[key]` gain a typed `ledger` alongside `total` (derived data, not persisted source data)? | B2 |
| OD-5 | Which extra-skill-use set is canonical (data 140 vs pack 138), and the identity key scheme | registry consolidation, `skillUse` scope |
| OD-6 | Approve the one-time carrier migration (D.3) in principle, including embedded actor items | C2 |

### H.2 Rules questions registered (not decided here)

`AUD-RQ-SKL-001` Take 10 with Use the Force (the dialog asserts a restriction without a source citation); `AUD-RQ-SKL-002` vehicle Reflex
and a pilot value (`vehicle-calculations.js` reads a field vehicles do not have); `AUD-RQ-SKL-003` Knowledge as one skill or seven fields
(25 vs 19 identities). Details in `docs/audits/swse-rules-decisions-pending.md`.

### H.3 Risks

- **Total drift.** Correcting F1 changes some displayed totals. Every change must be listed per fixture in B2 and explained by a stacking
  rule. No silent changes.
- **Existing actors.** Embedded legacy carriers are not refreshed by pack rebuilds. C2 must run before legacy readers are removed.
- **Ratchet and merge order.** The skill path overlaps the Phase 5C protected set and #1191's resolver changes (OD-1, OD-2).
- **Live-only paths.** Chat reroll updates, sheet and shell entry points and vehicle crew routing need Foundry v13 verification (D3). Offline
  tests do not prove them.
- **Lost prior audit.** The Skill Ecosystem audit master is unavailable. If it is supplied later, its contract and roadmap should be diffed
  against B.3–F, and any divergence resolved by the owner.

---

## I. Owner decisions (2026-12-08) and the revised plan

Recorded from the project owner's directive "SWSE V2 Skill Engine — Owner Decision: Clean Break Authorized". There are no existing
players, campaigns or worlds to preserve. Text above that conflicts with this section is superseded and marked where it appears.

### I.1 Decisions

| ID | Decision | Effect on this plan |
|---|---|---|
| OD-1 | **Approved with governance.** The Skill Engine may modify the protected skill, modifier, derived-stat and roll files through the architecture governance process. The general architecture workstream approves and reconciles ratchet baselines. | Each protected-file change records the exact files, commit provenance and regression evidence. No bypass, no silent baseline reset. |
| OD-2 | **Approved.** One coordinated strategy across #1190, #1191 and #1192. Nonconflicting foundation work starts now; shared files are edited only on an explicitly approved, synchronized integration baseline. | B1 proceeds now (new files only). B2 and later wait for that baseline. |
| OD-3 | **Approved in principle.** `SkillEffect` v1 and the request, permission, ledger and result contracts are the common architecture. The schema and validation rules are finalized before consumers depend on them. The Skill Engine is the single execution authority for skill checks. | B1 implements the contract modules (I.3). They stay unwired until finalized. |
| OD-4 | **Approved.** The derived skill representation may carry a typed contribution ledger next to the total. It is computed data, not persisted. Existing modifier and stacking authorities are reused; every corrected number is explained. | `skill-ledger.js` delegates stacking to `ModifierUtils.resolveStacking`. |
| OD-5 | **Source-driven reconciliation approved.** Neither extra-skill-use dataset (140 / 138) is chosen by size. Both are reconciled against the published rules and errata into one registry with stable identities. The seven Knowledge specialties are verified against the Core Rulebook, keeping their separately applicable training and Skill Focus behavior. Duplicate registries and name-based identity conversions retire. | Registry work is a source-verification task. `CANONICAL_SKILL_DEFS` already carries the seven Knowledge keys, and the B1 schema validates against it. |
| OD-6 | **Legacy world migration not required.** Clean source-data conversion instead (I.2). No permanent legacy adapters; one authoritative execution path. | D.3 is cancelled. C2 becomes source-data conversion. |

### I.2 Source-data conversion (replaces D.3 and stage C2)

- Convert the canonical feat, talent, species, equipment and skill declarations to `SkillEffect` v1.
- Update production packs, bundled NPCs, templates and fixtures that depend on the old schemas.
- Rebuild generated data from the authoritative sources.
- Remove obsolete readers, fields, normalizers and compatibility paths once their replacements have passing tests.
- Rewrite tests to verify the new architecture, not obsolete behavior.
- Do not support obsolete embedded records, run a dual calculator or keep shims after cutover.
- Unreachable modules are deleted only after any unique canonical mechanic they hold is covered by the replacement.
- Corrections that change a number (for example F1 stacking) are documented with their rule basis. Numerical parity with incorrect
  behavior is not a goal.

### I.3 Stage B1 delivered (contract modules; not wired into runtime)

*Revised by the master audit reconciliation (J.6): `source.ruleId`, `checkKind`, `interactionId`, `finality`, `onNatural`,
`treatAsTrained`. The modules are committed in the checkpoint after section J.*

| Module | Content |
|---|---|
| `scripts/engine/skills/contract/skill-effect-schema.js` | `SkillEffect` v1: kinds, envelope (`schema`, `kind`, `source`, `scope`, `when`, `limit`, `cost`) and per-kind payload validation. Bonus types are the `ModifierTypes` set; skill keys are the `CANONICAL_SKILL_DEFS` set; unknown fields are rejected. Usage periods are those the existing trackers record (`round`, `turn`, `encounter`, `day`). |
| `scripts/engine/skills/contract/skill-ledger.js` | Typed ledger entries with fact provenance; one stacking pass through `ModifierUtils.resolveStacking`; each entry is marked applied or suppressed, with the winning source. |
| `scripts/engine/skills/contract/skill-check-contract.js` | `SkillCheckRequest` (canonical skill, mode, origin, context facts with provenance; a declared value governs a verified prefill), `PermissionDecision` (considered-trained requires its source; refusals require reasons), `SkillCheckResult` (one `finalTotal` from the standing attempt of the reroll lineage; success and margin against a DC). |
| `tests/skill-engine-b1-contract.test.mjs` | Unit tests for the three modules, plus a boundary check that no runtime module imports them yet. |

Open schema points to settle before consumers depend on the contract (OD-3):

- the context-fact vocabulary (identifiers are format-checked only);
- the reroll `trigger` values;
- the resource names for `cost`;
- the `outcome` rider owners and effects;
- formula-string grammar for `value` and `dc`.

These are settled together with the feat, talent, species and equipment workstreams, and reconciled with the Skill Ecosystem audit master
(section A.2) once it is supplied.

### I.4 Next stages under the decisions

1. **B2 typed static ledger** in `DerivedCalculator` (protected): needs the OD-2 integration baseline and OD-1 governance record.
2. **B3 single training authority and permission gate:** touches `skill-enforcement-engine.js`, which is unprotected. It still waits for
   the integration baseline because `SWSERoll.rollSkill` (protected) pre-gates the same decision.
3. **C1 roll path**, then **source-data conversion (I.2)**, **D1 consumer cutover**, **D2 prune**, **D3 Foundry v13 runtime testing**
   (mandatory before final certification).

---

## J. Master Audit Reconciliation Addendum (2026-12-08)

**Inputs:**

- `docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md`: 17,572 lines; owner commit `454ac3a27`.
- This document, sections A–I.
- `phase-5c-skill-feat-compatibility-contract.md` (#1191).
- `skill-roll-dialog-base-authority.md`.
- The census.
- The code on this branch after syncing with #1190 (merge `24c337837`).

The master audit was written read-only against `main @ 82c2b083c`. Its findings are historical evidence. Each is re-checked here, and none is
reported as implemented unless the code shows it.

**Precedence:** the owner's 2026-12-08 decisions (section I) govern where the audit's migration guidance conflicts with them.
DECISION-001 (the GM owns elapsed in-world time) is an owner-approved ruling recorded in the audit. It remains in force here.

### J.1 Previously missing requirements recovered from the master audit

| ID | Requirement | Master audit source | Disposition here |
|---|---|---|---|
| MR-1 | **Separate layers:** the `SkillInteractionContract` describes the attempted action (who, against what, which application, `checkPlan` none/single/staged, `resultRoute`). `SkillEffect` describes what a source contributes. The check result resolves the check. Domain owners apply outcomes. | CP13 §1–2A; CP14 14D | **Adopted** (J.6). Stage A had merged invocation and contribution into `SkillCheckRequest`. The interaction layer is now explicit, and the request is one check within it. |
| MR-2 | **Check kinds:** skill, ability, Force power, device and abstract crew share one result envelope. Each keeps its own base authority. A device or abstract crew never borrows an actor's trained skills. | P0-177; 14D step 2 | **Added** to B1 (`CheckKind`). |
| MR-3 | **Roles:** operator, assistant, asset owner, payer, crew and GM are separate bindings. Foundry document permission is not in-world ownership. | CP13 §6, SCHEMA-D018 | **Carried** into the interaction layer (J.6). Not part of `SkillCheckRequest`. |
| MR-4 | **Declaration identity** is canonical identity + `ruleId` (+ owned item id), never a display name. Same-name collisions fail closed (two Staggering Attack feats; feat and talent name collisions such as Recall). | 15E.1; P0-188, P0-189 | **Added:** `source.ruleId` is required in `SkillEffect`; ledger entries carry `ruleId`. |
| MR-5 | **Finality:** preflight → roll → optional reroll or choice → final → GM/domain outcome. Outcome owners consume only final results; dispatch is idempotent. | P0-183, P0-184; `SkillOutcomeDispatch` | **Added:** `finality` on results; outcomes only on final results. The idempotency key belongs to the dispatch stage (C1). |
| MR-6 | **Natural-die outcomes:** for example a natural 20 Pilot check. A modified total of 20 does not qualify. | P0-206; T-195 | **Added:** `outcome` trigger `onNatural`. |
| MR-7 | **Substitution is not training** (Logic Upgrade: Skill Swap stays untrained). | P0-203; T-184 | **Added:** optional `skillSubstitution.treatAsTrained`, default false. |
| MR-8 | **Force Point bonus dice** (Strong in the Force and named-skill die upgrades) go through `ForcePointSpendCoordinator`. They are not a flat skill bonus and not a second die roller. | P0-204; T-190, T-191 | **Confirmed** for `dieUpgrade`. Execution reuses the coordinator (C1). |
| MR-9 | **GM-owned time:** action cost is enforced; published elapsed time and durations are metadata. A "day" is an in-world day, never the wall clock. | DECISION-001; P0-185, P0-211 | **Added** to the `limit` documentation; `override.time` is display metadata only. |
| MR-10 | **Workflow/owner capabilities:** cross-domain work (shipyard, garage, workbench, lightsaber construction) runs owner gate → check → GM review → owner operation, with owner receipts. No skill-side ledgers. | CP13 §5–7; SCHEMA-D017–D025 | **Carried** to stages D1 and R5. No new workflow engine in B. |
| MR-11 | **Multiple checks:** one interaction can need several distinct check receipts (opposed Perception, staged work). Zero-check interactions exist (passive feats). | 14D nuance; CP13 `checkPlan` | **Carried** to the interaction layer. |
| MR-12 | **Census before deletion:** classify every caller as `VERIFIED_CALLER` / `CANDIDATE` / `DORMANT` / `UNKNOWN` before removing anything. | R0; T-160; T-165 | **Adopted** as an acceptance gate for D2 (J.7). |
| MR-13 | **House-rule modes** (ranked skills, Athletics consolidation) keep the published skill and application identity while the rolled key changes. | P0-212; T-143 | **Carried** to B2 and C1 tests. |
| MR-14 | **Custom skills** are a separate check kind. They never satisfy canonical prerequisites by name. | P0-169; T-144 | **Carried** to D1. `custom-skill-roller.js` is ratchet-protected. |

### J.2 Stage A requirements confirmed by the master audit

| Stage A | Master audit |
|---|---|
| F1 untyped roll-time feat bonuses; S1 | P0-163, P0-200; T-134 |
| F2/F2b permission outputs dropped; trainedOnly enforced only by callers; three training authorities; S2 | P0-161, P0-162; T-129, T-130, T-159 |
| F3 rerolls don't update the original; Skill Challenge reads stale totals | P0-179, P0-180, P0-183; T-137, T-138, T-156 |
| F4 substitutions partial | P0-161 (stub substitution rule); P0-203 |
| F5 own-roll consumers; S3 | P0-170–P0-175; T-145–T-152 |
| F6 Take X advisory only | P0-181; T-140 |
| F7 rule-pipeline outputs dropped | P0-161 |
| Reuse DerivedCalculator / ModifierEngine / RollCore; no new calculator | 14A.3, 14D ("Do not build a new SkillCalculator") |
| Seven Knowledge identities | 1A: Core p.62 Table 4-2 as corrected by the October 2008 errata, and p.68 (each discipline trained separately) |
| Typed ledger with applied/suppressed provenance | P0-166 |
| Duplicate extra-skill-use registries | CP13 §2A code boundaries; 0E (140/138 parity) |

### J.3 Original proposals superseded

| Master audit proposal | Superseded by | Reason |
|---|---|---|
| "Quarantine pending live caller proof" / migration-tolerant language for legacy carriers and embedded items | OD-6 (no world migration; source-data conversion) | No player worlds exist. Repository data is converted directly. |
| R2 "implement in draft only for approval" (`SkillCheckRequest`, decision, result, lineage, dispatch) | OD-3 (approved in principle) | B1 implements the contract modules now; they stay unwired until the schema is final. |
| "Do not authorize implementation until the full call-path census … is in place" (14D recommendation) | OD-2 (begin nonconflicting foundation work now) | The census becomes an acceptance gate for cutover and deletion (D1/D2), not for the foundation. |
| Optional UI adapters for Roll-only consumers (P0-160) | OD-6 (no permanent adapters) | Roll-only consumers are converted to read the result. Only a time-boxed adapter within one stage is allowed. |
| v0.3 schema family as 22 JSON Schema files | Section I.3 plus the existing V2 authorities | The production contract lives in ES modules with runtime validation. The JSON Schemas remain design references for fields and invariants. They are not ported wholesale; only the parts a consumer needs are implemented. |
| `SkillModifierLedgerEntry.staticIncluded` (static grants marked non-additive at roll time) | OD-4 (one typed ledger produces the derived total) | Static and situational entries are one ledger stacked once. `origin` records which collector produced an entry. |

### J.4 Current defects still reproducible (re-verified on this branch, 2026-12-08)

| Finding | Status | Evidence now |
|---|---|---|
| P0-159 `SWSERoll.rollSkill` expects `result.roll` from a function returning a bare Roll | **Reproducible** | `enhanced-rolls.js:1343–1354`; `rolls/skills.js:416` `return chatRoll` |
| P0-160 public seam returns a bare Roll | **Reproducible** | `rolls/skills.js:416, 419` |
| P0-161/P0-162/P0-163/P0-181 | **Reproducible** | F1, F2, F6, F7; specs S1, S2 |
| P0-165 feat/talent `skillBonuses` emitted as `UNTYPED` | **Reproducible** | `ModifierEngine.js:807–816` |
| P0-167 roll-time fallback formula when derived skills are missing | **Reproducible** | `rolls/skills.js:213–220` (`fallbackTotal`) |
| P0-168 `calculateSkillModifier()` second formula | **Resolved** | the function no longer exists in `rolls/skills.js`; no importer |
| P0-170–P0-173 Sith, Force Adept, Jedi Prestige and lightsaber own rolls | **Reproducible** | `safeRoll` uses: 9 / 6 / 3 / 1 |
| P0-174/P0-175 shipyard and custom vehicle raw `system.skills.mechanics.total` plus bare d20 | **Reproducible** | `vehicle-installation-service.js:378–383`; `custom-vehicle-construction-service.js:180–182`; spec S3 |
| P0-176 vehicle equipment bonus folded into `customModifier` | **Reproducible** | `vehicle-operating-context-service.js:38, 55, 69` |
| P0-179 automatic species reroll does not mark the trait used | **Reproducible** | `skills.js:411` calls `offerReroll`; `_markTraitUsed` is called only from the button handler (`species-reroll-handler.js:373`) |
| P0-183 normal roll does not feed the Skill Challenge adapter | **Reproducible** | no `SkillChallengeRollAdapter` reference in `rolls/skills.js`. `scripts/dev/audit-skill-challenge-complete.mjs` asserts one (dev tool; not in the rolling suite). |
| P0-185/P0-211 wall-clock daily limiter | **Reproducible** | `skill-feat-runtime-patches.js:94`; also `species/rage-engine.js:24` (same pattern, outside skills) |
| P0-188 name-keyed Staggering Attack dispatch | **Reproducible** | `skill-feat-expanded-normalization-hooks.js:684`; `weapon-armor-rider-normalization-hooks.js:159` |
| P0-191–P0-198 feat skill hooks and patches never registered | **Reproducible** (all eight `register*` functions have no caller) | skill-feat, expanded, addendum, team normalization, team runtime, Rebellion normalization, Rebellion runtime, skill-feat runtime |
| P0-199 two metadata channels (`abilityMeta.rules` vs `abilityMeta.skillCheckBonuses`) | **Reproducible** | `SkillFeatResolver` reads `skillCheckBonuses`; normalizers write `rules` |
| P0-202 Skill Focus checkbox plus feat | **Mitigated in DerivedCalculator** (one +5 cap, `derived-calculator.js:651–675`). Needs a B2 ledger test (T-132, T-180). | — |
| **SE-F8 (new)** `ModifierTypes` declares `equipment`, `armor` and `restriction`, but `STACKING_RULES` has no entry for them, so they stack by fallback. `ModifierUtils` comments say highest-only / lowest-only. The file's own Core p.241 citation says named types do not stack. | **Reproducible** | new failure-first spec **S4** (equipment +2 and +5 give +7). The fix is in `ModifierTypes` (protected; OD-1 governance). |

### J.5 Acceptance tests carried into Stage B and later

The master audit's tests T-127–T-200 are adopted as the acceptance catalogue under their original numbers. Mapping to stages:

| Stage | Tests |
|---|---|
| B1 contract | T-128 (typed result fields), T-144 (unknown fails closed), T-195 (natural-die trigger shape) — covered at contract level in `skill-engine-b1-contract.test.mjs`; runtime versions in C1 |
| B2 static ledger | T-132, T-133 (S4), T-134 (S1), T-135, T-136, T-143, T-175, T-179, T-180 |
| B3 permission | T-129, T-130, T-131, T-140, T-159, T-181, T-182, T-183, T-184 (S2) |
| C1 roll path | T-127, T-137, T-138, T-139, T-141, T-142, T-156, T-157, T-176, T-177, T-190, T-191, T-194–T-197 |
| Source-data conversion | T-161–T-164 (canonical identity), T-167–T-174 (one rule-grant channel replaces the unregistered hooks), T-178, T-185–T-189, T-198, T-199 |
| D1 consumers | T-145–T-155 (S3), T-200 |
| D2 prune | T-160, T-165, T-166 (caller census before deletion) |
| D3 Foundry v13 | live versions of the above; CP13 §8 production checklist |

### J.6 Revisions to SkillEffect v1 and the supporting contracts

**Applied to the B1 modules:**

1. `SkillEffect.source.ruleId` is required (MR-4).
2. `skillSubstitution.treatAsTrained` (optional boolean, MR-7).
3. `outcome` trigger `onNatural` with `natural` 1–20 (MR-6).
4. `SkillCheckRequest`:
   - `checkKind` (skill / ability / forcePower / device / abstractCrew), with no rolling actor for device and abstract crew (MR-2);
   - `interactionId` linking the check to its interaction (MR-1).
5. `SkillCheckResult.finality` (pending / final); outcomes only on final results (MR-5).
6. Ledger entries carry `ruleId`.
7. A `day` usage period is the GM-adjudicated in-world day (MR-9).

**Contract layering (MR-1),** each with its own module and no single oversized schema:

| Layer | Purpose | Status |
|---|---|---|
| `SkillEffect` | What a feat, talent, species trait, equipment item, condition or effect contributes | B1 (implemented, unwired) |
| `SkillInteraction` | What is attempted: interaction/application identity, roles (MR-3), `checkPlan` (none / single / staged, MR-11), `resultRoute` (check-only / gm-adjudicated / owner-effect / workflow) | **To add in B1b**, before C1. Fields follow CP13 `skill-interaction-contract`, reduced to what consumers need. |
| `SkillCheckRequest` / `PermissionDecision` / `SkillCheckResult` | One check within an interaction | B1 (implemented, unwired) |
| Reroll lineage | Attempts on one check id, keep policy, usage receipt | Inside `SkillCheckResult.attempts`; the usage receipt is recorded per attempt in C1 |
| Outcome dispatch | Final result → registered domain owner, idempotency key, GM decision reference | C1 (owners unchanged) |

Still open before consumers depend on the contract:

- the context-fact vocabulary (CP12/13 `skill-condition-fact-catalog` is the reference);
- reroll trigger values;
- `cost` resource names (CP13 §6 list as the reference);
- outcome rider owner/effect catalogue (CP13 `skill-effect-catalog` and owner capability catalogue);
- formula and DC grammar (CP12 `skill-difficulty-catalog`: table/formula data, never scripts).

### J.7 Roadmap and ownership changes

| Master audit gate | Mapped stage | Change |
|---|---|---|
| R0 call-path manifest | **Added gate:** before D1 and D2. A census of skill-roll callers classified VERIFIED_CALLER / CANDIDATE / DORMANT / UNKNOWN, built by the existing census tool | New acceptance gate (MR-12) |
| R1 total and type certification | B2 | Adds SE-F8 / S4 (`ModifierTypes` stacking for equipment, armor and restriction; protected) and P0-165 (typed `skillBonuses`) |
| R2 shared contracts | B1, plus B1b (`SkillInteraction`) | Implemented rather than draft-only (OD-3) |
| R3 common entry surfaces | C1 | Includes P0-159 (fix the `SWSERoll.rollSkill` return contract) and P0-176 |
| R4 feat/talent/Force convergence | Source-data conversion, plus C1 reroll lineage | One rule-grant channel replaces the eight unregistered hook/patch modules (P0-191–P0-199) through conversion, not by registering them. Name dispatch is removed (P0-188). |
| R5 workbench/garage/shipyard/crafting | D1 | Owner services keep jobs, credits and EP; only the check is replaced |
| R6 clean cutover and deletion proofs | D2, D3 | Unchanged: no migrations, shims or crosswalks |

**Ownership additions:**

- `ForcePointSpendCoordinator` owns Force Point dice and receipts.
- The Skill Challenge engine and store are the only tracker committers.
- Vehicle, droid, workbench and transaction owners commit only from final results.
- The feat workstream (#1191) owns the canonical feat declarations and their source verification. The 353-feat census in CP15 is
  historical input. Phase 5C's newer canonical registry and convergence ledger take precedence where they differ (P0-186).
- Phase 5C feat reviews continue independently.

### J.8 Rules questions after reconciliation

- **AUD-RQ-SKL-003 (Knowledge):** the master audit records source verification (Core p.62 Table 4-2 with the October 2008 errata, and
  p.68), and OD-5 directs preserving the separately trained disciplines as published. A resolution record is appended to the register.
- **AUD-RQ-SKL-001 (Take 10 with Use the Force):** the master audit cites Core p.61 for the general Take 10 conditions (recorded there as "no
  rush/threat/distraction and a trained skill", with exceptions by the GM or specific abilities). It records no Use the Force-specific prohibition. Still open; an evidence note is appended.
- **AUD-RQ-SKL-002 (vehicle Reflex and a pilot value):** the master audit has no evidence on this. Still open.

---

## K. Stage B1 owner review and ratchet ruling (2026-12-08)

### K.1 Decisions recorded

- **Stage B1 accepted** as the foundation, subject to finalizing the remaining contract details (K.4) before live consumers depend on it.
  The layering is approved: interaction → `SkillEffect` declarations → one check result → domain-owned outcomes.
- **Rules:** AUD-RQ-SKL-001 resolved (Core p.60, p.77). AUD-RQ-SKL-002 source-verified (Core p.168); the fix is owned by the vehicle
  workstream (VEH-DEF-001 dormant, VEH-DEF-002 suspected live gap). AUD-RQ-SKL-003 confirmed (Core p.68). See the register.
- **S4 stacking:** the correction goes through the existing `ModifierTypes` / `ModifierUtils` authority, with architecture-owner approval
  of the exact change (K.3).
- **B2/B3:** planning, failure-first tests and nonconflicting work are authorized. Protected-file edits wait for an explicit integration
  baseline covering the relevant #1190 and #1191 changes. #1191 is not force-merged; integrate specific committed dependencies where
  needed.

### K.2 Architecture ratchet exception (owner Option 1; applied by the general architecture workstream)

The owner approved a temporary, documented exception to `testOnlyRuntimeModules` for the staged contract modules. The general
architecture workstream applies it in the approved baseline and records it in `docs/architecture/v2-contracts/DECISIONS.md`.
**This workstream does not edit `ratchet-baseline.json` or `DECISIONS.md`.** Data for that record:

| Item | Value |
|---|---|
| Baseline before | 179 |
| Staged modules (B1) | `scripts/engine/skills/contract/skill-effect-schema.js`, `scripts/engine/skills/contract/skill-ledger.js`, `scripts/engine/skills/contract/skill-check-contract.js` |
| Introducing commit | `629c7467a` (contract modules); contract revisions recorded in J.6 |
| Staged module (B1b, if added) | `scripts/engine/skills/contract/skill-interaction-contract.js` (one module; identity and scope recorded in its own checkpoint) |
| Approved temporary maximum | 182 for B1; 183 with B1b |
| Why staged | OD-3: contracts stay unwired until their schema is finalized; wiring early to satisfy the metric is not allowed |
| Ends at | Stage C1: the roll path consumes the contracts. Re-run the census, remove the exception, lower the limit to the measured value |
| Preferred form | File-scoped (the exact paths above). If the ratchet can only express an aggregate, a guard must also prove that only these paths make up the increase |

Until the architecture workstream applies the exception, CI on #1192 fails at the architecture ratchet. That failure is reported as a
failure at every checkpoint.

### K.2a Retirement of the staged request/interaction contracts (owner architecture ruling, 2026-12-09)

The owner ruled that the K.2 exception is not applied and the test-only limit stays at 179. The two staged modules it covered were
deleted instead: `scripts/engine/skills/contract/skill-check-contract.js` and `scripts/engine/skills/contract/skill-interaction-contract.js`.
Before deletion they had no runtime importer, no dynamic import and no string reference outside the contract folder and three tests.
`skill-effect-schema.js` and `skill-ledger.js` stay, because the live skill total and skill check consume them.

The cutover's live authorities replaced the staged objects. The requirements are preserved as follows:

| Staged requirement | Live authority | Test |
|---|---|---|
| One final total per check; a reroll supersedes, never edits | `skill-check-result.js` (`authoritativeSkillCheckMessage`, `finalSkillCheckTotal`, `rerollFinalTotal`) | `skill-engine-cutover-final-result` |
| Outcomes only from a final result; idempotent outcome dispatch | `markSkillCheckResultConsumed`; rerolls offered before resolution | `skill-engine-cutover-immediate-result` |
| Considered-trained needs its source; a refusal states its reason | `SkillEnforcementEngine.evaluate` rule chain | `skill-engine-s2-considered-trained-gate`, `skill-engine-s5-take-x-legality-at-gate` |
| Canonical skill keys; context facts carry provenance | `skill-effect-schema.js`; declared contexts marked `player-declared` at the Skill Use seam | `skill-engine-b1-contract`, `skill-engine-cutover-stage6-skill-uses` |
| Multi-check interactions | Skill Challenge review reads final results | `skill-engine-cutover-final-result` |

Not carried forward: staged `checkPlan` objects and device or abstract-crew request envelopes. No live consumer needed them. Should a
future UI refactor need staged multi-check plans, it is designed against the live result authority and is not revived from these modules.

### K.3 B2 preparation: stacking authority points the exact change must cover

- **SE-F8 / S4:** `STACKING_RULES` lacks `equipment`, `armor` and `restriction`. The published stacking behavior of equipment and armor
  bonuses is to be verified against the source. Restriction values are caps (`lowestOnly` exists in `ModifierUtils` but is unreachable
  without a rule entry), not additive bonuses.
- **Signed semantics:** `ModifierUtils.resolveStacking` picks the winner of `highestOnly` and `stackUnlessSameSource` by `Math.abs(value)`.
  A larger negative value of the same type beats a smaller positive one. The correct winning rule for signed values must be specified
  (penalties are their own type). A failure-first test is to be added with the B2 proposal once the source rule is confirmed.
- Preserve `untyped`, `dodge`, `circumstance` and `penalty` behavior. Stack within one target and scope only. Test consequences for
  skills, combat, defenses and equipment. Explain every changed total. No skill-only workaround.

### K.4 Contract acceptance criteria before live consumers (owner list)

1. Context-fact identities and provenance.
2. Published source identity and rule identity.
3. Skill and application scope.
4. Reroll and outcome trigger semantics.
5. Resource costs and ownership.
6. Formula grammar and validation.
7. Multi-check interaction support.
8. Final results and idempotent outcome dispatch.

Contract fixtures must include at least one feat, talent, species and equipment declaration. No source type is treated specially by
display name.

### K.5 Validation reporting (owner requirement)

Each checkpoint reports separately:

- unit and integration tests (rolling suite);
- the architecture ratchet;
- protected-contract verification;
- GitHub CI on the exact pushed commit.

The local check runs every step of `.github/workflows/rolling-system-validation.yml`. The Phase 5C protected-contract ratchet exists
only on #1191. On this branch the check is reported as not present, not as passed.

### K.6 Contract acceptance criteria status (2026-12-08, before any live consumer)

| # | Criterion | Status | Where tested |
|---|---|---|---|
| 1 | Context-fact identities and provenance | Met. Fact identifiers are validated; request facts need provenance; a formula lists the facts it needs. | B1, B1c |
| 2 | Published source and rule identity | Met. `source.identity` + `source.ruleId`; never a display name. | B1 |
| 3 | Skill and application scope | Met. Canonical skill keys, skill-use identity. | B1 |
| 4 | Reroll and outcome triggers | Gap closed: `reroll.trigger` was a free string; now `RerollTrigger` (`always`, `onFailure`). Outcome triggers were already closed. | B1, B1c |
| 5 | Resource costs and ownership | Gap closed: `cost.paidBy` (`sourceOwner`, `operator`, `payer`) is required, with no default payer; resource is a lowerCamel identifier. Action costs are the action-economy authority's normalized vocabulary (parity-tested). Published elapsed time in an override follows DECISION-001. | B1c |
| 6 | Formula grammar and validation | Gap closed: any non-empty string used to pass. Now grammar v1 (integers, `@fact`, `+ - *`, `floor(x / n)`, `min`, `max`, parentheses) with a fail-closed evaluator: a missing fact is never 0. Values are integers. Dice formulas stay with the roll-expression authority. | B1c |
| 7 | Multi-check interactions | Met (B1b staged plans, dependencies, opposed and device steps). | B1b |
| 8 | Final results and idempotent dispatch | Met (B1b dispatch key; final results only). | B1b |

The resource vocabulary itself is not closed: no resource authority exists in `scripts/`. The subsystem that owns a resource spends it;
the contract only names it. The changes are confined to the staged contract modules (no runtime consumer; no protected file).

### K.7 R0 refinement and B2/B3 integration-baseline evidence (2026-12-08)

**R0 by mechanical responsibility** (`docs/audits/skill-check-caller-census.md`; reachability at `00571e3fa`). The 204 call sites are a
discovery baseline, not 204 checks to rewrite. Responsibility is a context heuristic: a RollCore domain on the call line decides first,
then skill words, then combat words.

| Responsibility | Live (verified + candidate) | Dormant | Conversion meaning |
|---|---|---|---|
| SKILL_CHECK_CANONICAL | 33 | 1 | Converted by rewiring the canonical entry (no per-site rewrite) |
| SKILL_CHECK_WRAPPER (`SWSERoll.rollSkill`) | 6 | 0 | Reroute to the canonical entry |
| SKILL_CHECK_ROLLCORE (skill domain) | 3 | 1 | Reroute to the canonical entry |
| SKILL_CHECK_BYPASS (independent 1d20 naming a skill) | 17 | 62 | Live ones convert; dormant ones are deletion candidates after D3 |
| SKILL_TOTAL_READ (stored total) | 6 | 57 | Read the derived total (S3) |
| FORCE_POWER_CHECK | 2 | 1 | Force executor owns it; it consumes the Skill Engine result, not replaced by it |
| NOT_SKILL_COMBAT (grapple, opposed grapple, poison attack, mine attack) | 10 | 0 | Out of Skill Engine scope; stays with the combat owner |
| REVIEW | 2 | 3 | Read before any decision (Deep-Space Gambit reroll; Atlas fallback roll) |

So B3 has 32 live non-canonical skill sites, plus the canonical entry itself. Grapple checks (BAB-based) and the Strength escape are
classified NOT_SKILL_COMBAT; only the Acrobatics escape is a skill check (wrapper).

**Shared files for the integration baseline (for the architecture workstream).**

- #1190 is fully merged into #1192 (no commits beyond the merge base at `25e27787f`).
- #1191 is 34 commits beyond its merge base with #1192. Files changed on both sides: `data/audits/phase-5c-authority-classification.json`
  and its `.md` (generated: regenerate after merging), and `docs/audits/swse-rules-decisions-pending.md` (append-only: keep both sides'
  appended entries).
- #1191 changes `scripts/engine/skills/skill-feat-resolver.js` (+89 lines). #1192 has not touched it, but B3 converts skill consumers
  there. Integrate that change before B3 edits the file.
- **#1191's protected-contract manifest** (`data/audits/phase-5c-ratchet/protected-combat-contracts.json`) protects
  `scripts/engine/effects/modifiers/**` and `scripts/rolls/**`. That covers the B2 targets (`ModifierTypes.js`, `ModifierUtils.js`) and
  the B3 targets (`roll-config.js`, `skills.js`). Once #1191 merges, B2/B3 edits there need a re-baseline of that manifest for the
  approved change, not a bypass.
- Regression requirements for B2: S8 turns green (then moves into the rolling suite per the guard's steps), the preservation lock stays
  green, the combat-math, attack-outcome and damage guards stay green, and every changed total is explained.

### K.8 B2 protected-file change plan (after AUD-RQ-SKL-004; for architecture-owner approval)

Authority: register AUD-RQ-SKL-004 resolution (Core p.241, owner-verified) and D-017. Target behavior: spec S8 (32 points across skill,
defense, damage-threshold and attack targets, plus 4 through the skill ledger boundary; see K.10). Must stay green: the preservation lock (57 checks, source-correct only).

**Files and exact changes.**

| File | Change |
|---|---|
| `scripts/engine/effects/modifiers/ModifierTypes.js` | `STACKING_RULES`: `equipment` and `armor` -> `highestOnly`; `restriction` -> `lowestOnly` (cap selection, never summed as a bonus); `penalty` -> `stack` (all independent penalties stack); `circumstance` -> a new `stackUnlessSameCircumstance` rule. `Modifier` typedef: two optional fields, `ruleId` (with `sourceId`, the mechanical identity) and `circumstance` (the circumstance identity). |
| `scripts/engine/effects/modifiers/ModifierUtils.js` | `resolveStacking`: (1) a pre-pass removing duplicate application of one contribution, keyed by the canonical contribution identity of K.10 (`sourceId` + `ruleId` + target + application + instance; entries without `ruleId` are never merged; display names never take part); (2) `highestOnly` selects the numerically highest value, not the largest magnitude (no `Math.abs`); (3) circumstance groups by `circumstance`, best per circumstance; (4) `lowestOnly` stays as is, now reachable. |
| `scripts/engine/effects/effect-intent-engine.js` (lines 379, 386) | Player-facing stacking help text currently says "only the largest circumstance bonus applies" and "penalties stack unless a rule names the same source". Correct it to Core p.241 in the same change, so the text never describes behavior the engine lacks. |

**Producers that feed these rules** (impact review): penalty modifiers in `ModifierEngine.js` (lines 1199, 1219, 1443, 1589),
`weapons-engine.js:148` and `effect-intent-engine.js` (decrease intents); restriction in `ModifierEngine.js:1399`; circumstance in
`StructuredRuleEvaluator.js:323` and `effect-intent-engine.js` presets; equipment in about 10 files and armor in about 5. None emits
`ruleId` or `circumstance` today.

**Design decisions for the architecture owner before implementing** (engineering, not rules):

1. A circumstance modifier without a `circumstance` identity: fail closed at creation (with every producer updated in the same
   change), or a named transitional policy. Grouping by `sourceId` is not an option: the ruling rejects it.
2. Producers emitting penalties: add `ruleId` so duplicate application is caught, or accept that penalties without identity always stack
   (source-correct for independent penalties; a duplicate-grant bug would then double-count instead of being hidden).
3. Field names `ruleId` / `circumstance` (S8 uses them; renaming is fine if S8 follows).

**Every changed total, explained:** two equipment bonuses or two armor bonuses on one target now give the best one, not the sum; two
independent penalties from one source now sum (previously the most severe only); one source's distinct circumstances now sum; the same
circumstance from two sources now counts once; a same-descriptor negative no longer displaces a positive bonus (such declarations are
refused at the SkillEffect boundary; three legacy species records are inventoried in AUD-RQ-SKL-004 for source verification).

**Regression requirements:** S8 green, then moved into the rolling suite (guard steps); preservation lock green; combat-math,
attack-outcome, reroll/damage supersession and damage-threshold guards green; a per-domain before/after total report for the changed
cases above; Foundry runtime check of one sheet per domain (D3).

**Governance, two separate approvals:** the four-module ratchet exception (approved; applied by the architecture workstream) and the
Phase 5C protected-contract manifest re-baseline (#1191 protects `scripts/engine/effects/modifiers/**` and `scripts/rolls/**`; needs its
own approval). Neither is applied by the Skill Engine workstream.

### K.9 R0 closure (2026-12-08)

The five REVIEW sites were read and decided in the tool's `REVIEWED` table (keyed by file + function; a stale key fails `--check`):
Deep-Space Gambit is an attack reroll (combat); highJump, senseForce and telepathy (dormant `scripts/skills/skill-uses.js`) are skill
checks outside the engine; the Atlas fallback is a bare 1d20 for a skill check. Every row now carries a domain owner. Live
non-canonical skill sites: **33** (the Atlas fallback joins the 32): talent actions 12, vehicles 7, combat 5 (grapple Acrobatics escape,
weapon mount check, Block and Deflect reactions), customization workbench 2, poison 2, Holopad shell 2, Skill Engine 2, progression
prerequisites 1. The R0 test fails if a new REVIEW row or an unowned row appears.

**Formula grammar coverage:** every value expression found in repository data (15 forms, e.g. `max(2,int.mod)`,
`halfHeroicLevel+chaMod`, `15+damageTaken`, `max(heroicLevel, armorBonus)`) has a grammar-v1 form with the same arithmetic (tested in
B1c). Dice, free text and credit riders are not SkillEffect values. Naming the context facts (`@intMod`, `@heroicLevel`, ...) is part of
conversion; the fact vocabulary is fixed when the first consumer is converted.

### K.10 Final B2 integration review (2026-12-08)

Owner review of the checkpoints through 9b4cf19b1. The skill ledger (`scripts/engine/skills/contract/skill-ledger.js`, contract-only,
no live consumer) was corrected so the B2 change has one exact contract to meet; tests in
`tests/skill-engine-b2-ledger-integration.test.mjs` (passing) and 4 ledger points in spec S8 (failing until B2).

**1. Canonical contribution identity.** One contribution is `sourceId + ruleId + target + application + instance`
(`contributionKey`). The same key collected twice is applied once; two entries with one key and different values throw (a producer
bug, never silently resolved). A different skill, target, skill application or item/grant instance is a different contribution, so
one species rule granting two skills, or a feat bonus to two applications, is never suppressed. Without `ruleId` there is no key and
nothing is merged. Display names are not identity. One ledger resolves one target; mixed targets throw.

**2. Circumstance identity across the boundary.** `circumstance` (a context-fact id) is required on circumstance entries, travels
through `toStackingModifiers` into the stacking authority with `ruleId` and target, and is kept on every receipt entry. Winner
matching uses circumstance before source. Two different circumstances from one source sum; one circumstance credited by two sources
counts once (S8, met when B2 lands; the ledger adds no selection rule of its own).

**3. Restrictions are constraints, not modifiers.** A restriction entry must name the component it constrains (`constrains`, e.g.
`ability.dex`). It has role `constraint`, never enters the additive total, and is reported under `constraints`. Every applied cap is
applied as a minimum to entries whose `component` matches, so the most restrictive cap binds and a cap never raises a value (a
negative Dex modifier stays negative). Each capped entry carries `effectiveValue` and `cappedBy` for the explanation. In the shared
authority, B2 selects restrictions with `lowestOnly` (S8); application stays with the owning derived-stat authority. Today the only
restriction producer is armor max Dex on `defense.dexLimit` (ModifierEngine:1399); nothing reads that aggregate, and
`DefenseCalculator` (scripts/actors/derived/defense-calculator.js:805-828) applies max Dex from armor and shield data. B2 does not move
that ownership; `dexterityLoss` stays a meta-modifier outside the ledger.

**4. Cross-domain checks.** S8 runs every point on skill, defense, damage-threshold and attack targets. The integration test uses the
real Wary Sentries (feat, +3 competence) and Aural Amplifier (equipment, +5) declarations on Perception (total 8) and shows the
Improved Stealth (talent) and Advozse (species) declarations are rerolls, which never enter an additive ledger. Two amplifier instances
on one character are distinct contributions that the equipment descriptor reduces to +5 (S8, met when B2 lands).

No new resolver or adapter was added: the ledger converts entries and calls `ModifierUtils.resolveStacking` once. Remaining blocker for
B2: the two approvals in K.8 (ratchet exception applied; Phase 5C manifest re-baseline).
