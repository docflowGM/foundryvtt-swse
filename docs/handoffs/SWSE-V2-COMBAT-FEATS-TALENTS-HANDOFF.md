# SWSE V2 — Handoff: Combat + Skills feats (and possibly talents)

**For:** a new Claude session with no access to earlier conversations. **Written:** 2026-12-09, at the close of PR #1193 (V2 Skill Engine
hard cutover and architectural consolidation). **Read first:** `CLAUDE.md` (standing rules; they are mandatory), then
`docs/architecture/ARCHITECTURE.md` (architecture entry point).

Do not restart the audits. Everything below points to committed evidence; regenerate generated files rather than recounting by hand.

---

## A. Project history (why this workstream exists)

1. **V2 architectural realignment** (PRs up to #1190): one authority per responsibility (ActorEngine, TransactionEngine, DerivedCalculator,
   ProgressionFinalizer, RollCore, SWSEChat, HouseRuleService). Verified map: `docs/architecture/V2-REALIGNMENT-END-STATE.md`; Level A/B
   contracts in `docs/architecture/v2-contracts/`; decisions in `DECISIONS.md` (append-only).
2. **Phase 5C feat convergence:** a canonical 353-feat registry (`data/canonical/feats.json`), an immutable combat-contract ratchet
   protecting 227 certified combat files, and a per-feat, per-effect convergence review. Owner policies: hybrid tabletop adjudication
   (declared context and manual resolution are valid implementations) and "rules coverage, not automation" (both in `CLAUDE.md`).
3. **Skill Engine hard cutover** (PR #1193): one skill calculation, permission, execution and final-result path; legacy skill calculators,
   patches and handlers deleted; canonical skill data converged (25 skills, Skill Use applications). Record:
   `docs/audits/skill-engine-hard-cutover.md`.
4. During #1193 a Combat + Skills feat completion workstream ran in batches (5a, 5b, the ECG-008 batch). The owner then closed #1193 as the
   Skill Engine release and moved the remaining feat work here, to be done in **smaller PRs** on top of the finished Skill Engine.

## B. Repository state

- **Repository:** `docflowGM/foundryvtt-swse`. **Default branch:** `main`.
- **Merged foundations:** PR #1190 (V2 consolidation, Command System, Dice Console; merge `560490975`) and PR #1193 (this cutover). Find the
  #1193 merge commit with `git log --merges --grep '#1193' origin/main` (or the squash commit titled for #1193).
- **Start new work from** the latest `origin/main` after #1193 merges. Suggested first branch: `claude/feat-workstream-1-skill-team-feats`
  (one branch per family PR).
- **Authoritative documents:** `CLAUDE.md`; `docs/architecture/ARCHITECTURE.md`; `docs/architecture/v2-contracts/B-FEA-feats.md` §0,
  `B-SKL-skills.md` §0, `B-TAL-talents.md`, `B-CMB-combat.md`; `docs/audits/phase-5c-engine-contract-gaps.md` (ECG register);
  `docs/audits/swse-rules-decisions-pending.md` (rules register, append-only); `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`.
- **Authoritative evidence (generated, never hand-edited):**
  - `data/audits/phase-5c-ratchet/feat-convergence-review.json` (the hand-maintained per-feat review: effects, owners, gaps, nextAction);
  - `data/audits/architecture-census/implementation/feat-mechanical-matrix.json` and `docs/audits/feat-mechanical-matrix.md` (derived);
  - `data/audits/feat-scope/combat-skill-feat-inventory.json` and its `.md` (derived scope and status inventory);
  - `data/audits/phase-5c-ratchet/executable-feat-declarations.json` (append-only registry of executable declarations).

## C. Feat inventory (from `combat-skill-feat-inventory.json` at the close of #1193)

Domain counts overlap; status counts are mutually exclusive and count each feat once.

| Measure | Count |
|---|---|
| Canonical feat identities | 353 |
| In scope (Combat and/or Skills) | 323 |
| Deferred (out of scope) | 30 — outside domains 15, other system 8, incidental 7 |
| Combat-related / skill-related / both | 257 / 110 / 44 (overlapping) |
| VERIFIED (complete, verified) | 25 |
| ADVISORY (complete as manual/advisory) | 14 |
| **Complete total** | **39** |
| MISSING (no runtime implementation) | 26 |
| NEEDS_CORRECTION (incorrect implementation) | 31 |
| PARTIAL | 67 |
| BLOCKED (rules evidence or owner ruling needed) | 27 |
| PENDING_REVIEW (not yet reviewed) | 133 — provisional: 99 implemented-unverified, 30 partial, 4 advisory |
| Live Foundry validated | 0 |

The inventory's `nextAction` per feat is the work queue. Regenerate after every change (section I).

## D. Remaining feat work (known open problems)

| Feats | Problem | IDs |
|---|---|---|
| Dodge, Mobility, Slippery Maneuver | attacker-specific and movement-provoked dodge bonuses never evaluated at attack time; Dodge/Mobility data typed untyped instead of dodge; every file on the path is protected (`attacks.js`, `passive-state.js`, `defense-calculator.js`) | ECG-025 part C |
| Moving Target, Wary Defender, Resolute Stance | conditional/timed defense bonuses calculated but not consumed by the final defense authority; shared with fighting defensively | ECG-025 part A, ECG-016 part A |
| Unwavering Resolve | conditional defense bonus with no applier | ECG-025 part B |
| Metamorph | whether it changes size category or only applies listed bonuses (double-count risk); its Stealth ±5 never applies | AUD-RQ-FEA-014, ECG-026 |
| Powerful Rage | Climb/Jump/Swim +4 while raging works (do not reimplement). Plain Strength ability checks get nothing; `RageEngine.getStrengthCheckBonus` returns the rage attack bonus and has no caller; the rage condition note wrongly says Powerful Rage suppresses the patience restriction. Protected `rage-engine.js` | review JSON `e9d1e9099a3e4ecc` |
| Focused Rage | −5 rule depends on the declared `requiresPatience` flag; the no-feat restriction is GM-enforced | review JSON `c2da9691c1bb9742` |
| Controlled Rage, Dreadful Rage | rules decisions | AUD-RQ-FEA-004, AUD-RQ-FEA-003 |
| Unstoppable Force | the feat-contract validator (protected) has no contract type for conditional Force defense bonuses | Layer B contract needed |
| Pin, Trip, Throw, Crush, Bone Crusher, Pincer, Rancor Crush, Stava Training | grapple outcomes not executed; declarations unread; grapple damage omits ½ heroic level | ECG-020 (A–E), ECG-015 |
| 13 team feats (e.g. Wary Sentries) | ECG-008 competence stacking fixed (`P5C-RATCHET-AMEND-02`); still PARTIAL: live Foundry tests, ECG-010/011 where cited | ECG-010, ECG-011 |
| Binary Mind, Darkness Dweller, Lasting Influence, Quick Comeback, Logic Upgrade: Self-Defense, Tumble Defense, Wilderness First Aid | no verified printed Benefit | AUD-RQ-FEA-013 |
| Skilled Advisor | scope of "+5 on their next Skill Check" | AUD-RQ-SKL-002 |
| Shapeshift, Energy Surge (and four talents' former paths) | raw ActiveEffect skill keys have no reader; species bonus type missing | ECG-026, ECG-003 (approved in principle) |
| Thick Skin, Scion of Dorin | species ModifierType | ECG-003 |
| Power Attack; Rapid Shot, Deadeye, Burst Fire, Rapid Strike, Mighty Swing; Weapon Focus; Extra Second Wind; Advantageous Attack | attack-option slider bound; exclusivity/non-stacking; same-choice duplicates; nonheroic Second Wind input; full heroic level damage | ECG-001, ECG-004, ECG-005, ECG-006, ECG-007 |
| On-hit riders (Battering Attack, Deceptive Drop, Blaster Barrage, Flash and Clear, …) | on-hit effects cannot reach execution surfaces | ECG-014 |
| Precise Shot, Sniper, Heavy Hitter, Acrobatic Strike | attack dialog context flags / attack-margin inputs | ECG-018 |
| Dual Weapon Mastery I–III, Wookiee Grip | flag-only weapon rules; identity-keyed penalties | ECG-019 |
| Impetuous Move, Regenerative Healing | Second Wind choices with no input/executor | ECG-021 |
| 17 BLOCKED feats with AUD-RQ-FEA-003 residual decisions (Critical Strike, Great Cleave, Weapon Finesse, …; plus Dreadful Rage) | normalization hooks vs pack rules | AUD-RQ-FEA-003 |
| Duplicate handlers | `register-feat-runtime.js` still registers combat/grapple/Force Point/droid/weapon-family normalization hooks and runtime patches (`A-09`) | B-FEA §0 |

Full per-feat lists by status: the inventory `.md`, or filter `feats[].classification` in the JSON.

## E. Talents: coordinate, do not merge

Why coordinate: both add mechanical modifications, depend on canonical source records, flow into the same authorities (Skill Engine,
DerivedCalculator/ModifierEngine, combat), need prerequisite and stacking enforcement, and need per-effect provenance and certification.

Why not merge: talents have their own identity contract (`docs/audits/talent-phase-3f-identity-contract.md`), talent trees
(`data/audits/talent-canonical-tree-registry.json`), tree-access and prerequisite rules, progression steps and certification corpus
(`data/audits/talent-certification/`, `docs/audits/talent-certification-amendment-01.md`, the pass 3a/3b owner packets). Do not reuse feat
statuses or registries for talents.

**Recommendation:** begin with feats (families 1–8 below). Before any talent implementation, review the existing talent certification
corpus and propose scope to the owner; do not start an exhaustive talent audit.

## F. Rules and source authority

- Precedence: published SWSE rules and official errata → explicit owner rulings (rules register, `CLAUDE.md`) → certified source records
  (`certifiedPublications` in `data/canonical/feats.json`). Code and older audits are evidence of behavior, never of correctness.
- Example of a ruling: the October 2008 errata governs over the first printing (SKL-CUT-RD-004, Jedi class skills).
- **Never adjudicate.** An ambiguity, conflict or missing value goes to `docs/audits/swse-rules-decisions-pending.md` as
  `DEFERRED_RULES_REVIEW` (fields per `CLAUDE.md` §5, no recommended ruling), the mechanic stays unimplemented, and work continues on
  other feats. Batch questions into one consolidated list for the owner.

## G. Architectural integration requirements

- **DerivedCalculator / ModifierEngine:** static numeric effects are typed modifiers or EffectIntents; stacking only through
  `ModifierUtils.resolveStacking` / `STACKING_RULES`. No feat-local totals.
- **Skill Engine:** skill effects are pack carriers read by `SkillFeatResolver`; checks run only through `rollSkill`; permission only through
  `SkillEnforcementEngine`; results only through `skill-check-result.js`.
- **Combat:** attack/damage through `combat-roll-math.js`, `CombatOptionResolver`, the damage packet builder; defenses through
  `DefenseCalculator`. Protected files need an owner-authorized `P5C-RATCHET-AMEND-xx` with failure-first proof.
- **ActorEngine:** every committed write. **Progression:** acquisition and prerequisites (`PrerequisiteEvaluator`).
- **RollCore:** dice and Force Point spending (once per check). **Force:** `force-points-service.js`, Force engine.
- **Vehicles and equipment:** existing vehicle/crew and equipment authorities; crew skills through the Skill Engine.
- No new feat or talent runtime, registry, ledger or roller. Retire a duplicate handler only after parity is shown.

## H. Roadmap (one PR per family)

1. Skill feats and team feats (remaining PENDING_REVIEW skill feats; ECG-010/011).
2. Attack and damage feats (ECG-001, ECG-004, ECG-005, ECG-007, ECG-018, ECG-019).
3. Defensive feats (ECG-025 A/B/C, ECG-016, ECG-003) — one shared defense integration, not per-feat patches.
4. Combat action and movement feats (ECG-021, Burst of Speed, Charge family).
5. Grapple and condition-track feats (ECG-020, ECG-015).
6. Vehicle combat feats.
7. Force-related combat/skill feats (Unstoppable Force contract type).
8. Cross-domain interactions (ordering, stacking, resource costs, duplicate prevention).
9. Talent integrations, only if the owner approves scope (section E).

Within each family: missing → incorrect → partial → pending review → regression of completed feats.

## I. Validation and merge strategy

Run before each commit (focused) and before each PR (full):

```bash
node tools/run-rolling-tests.mjs
```
```bash
node tools/phase-5c-ratchet/protected-contracts.mjs --check --verify-baseline --base-ref origin/main
```
```bash
node tools/phase-5c-ratchet/feat-contract-validator.mjs --check
```
```bash
npm install --prefix /tmp/census-deps --no-save --no-audit --no-fund acorn@8.18.0 acorn-walk@8.3.5
```
```bash
NODE_TOOLS=/tmp/census-deps node tools/architecture-census/check-architecture.mjs
```
```bash
node tools/architecture-census/tracker.mjs check
```

- Talent-pack certification tests need the runner's certified pack view; run them through `run-rolling-tests.mjs`, not directly.
- Regenerate derived evidence after editing the review JSON or data (matrix, inventory, skill-check caller census, weapon 3-gate ledger);
  the generators are `tools/architecture-census/build-census.mjs`, `feat-mechanical-matrix.mjs`, `skill-check-callers.mjs`, `tools/feat-scope/combat-skill-feat-inventory.mjs` and `tools/audit-weapon-v2-3gate-field-consumers.mjs` (see the CI workflow `rolling-system-validation.yml` for the exact steps).
- Ratchet limits only go down unless the owner records a `DECISIONS.md` entry. Protected combat files need an owner amendment.
- A feat is complete only when its whole applicable mechanic is verified (metadata tests alone never qualify). Certification is derived
  from effect findings, never assigned by hand. `FOUNDRY_TESTED` only from a live Foundry v13 run.
- Smaller PRs per family; green GitHub CI before review; never merge without the owner's approval.

## J. Unresolved decisions carried forward

- **Rules (owner):** AUD-RQ-FEA-003 residuals, AUD-RQ-FEA-004, AUD-RQ-FEA-013, AUD-RQ-FEA-014, AUD-RQ-SKL-002, and every other
  `DEFERRED_RULES_REVIEW` entry in the rules register (e.g. RECON-007, SPECIES-RD-013, TPS-RD-001, WEALTH-Q1).
- **Architecture/governance (owner):** protected-contract amendments for ECG-025 (attack-time defenses) and the RageEngine findings; a
  validator contract type for conditional Force defense bonuses (Unstoppable Force); ECG-003 implementation in ModifierTypes; the remaining
  ECG entries.
- **Live Foundry v13 acceptance (not performed):** `docs/audits/skill-engine-foundry-v13-acceptance-checklist.md` (rows E1, F1–F6 and the
  rest), `docs/audits/post-merge-foundry-acceptance-register.md`, and the feat `FOUNDRY_TEST` items in the inventory.

## K. Unified feat + talent campaign (owner directives, 2026-12-11)

Recorded so a new session can resume. These are owner directions; the CLAUDE.md rules policies and protected-contract governance still apply.

- **Unification (supersedes "feats first, talents later"):** implement feats and talents together by shared mechanical family (F01–F16), organized by which V2
  authority executes the mechanic. Identity, prerequisites, tree membership and certification stay separate: feats keep the convergence review and
  executable-declaration registry; talents keep `data/canonical/talents.json` and the append-only Talent Certification Amendments. Do not re-audit the
  1,187 talent identities. Derived view: `node tools/talent-scope/talent-family-crosswalk.mjs --write` (planning labels only; not a registry or completion count).
- **Rules-text authority:** the certified canonical descriptions (`data/canonical/feats.json`, `data/canonical/talents.json` and production records) are the
  rules authority. Consult sourcebooks only for uncertified/disputed records, contradictions, unresolved registered questions, errata/ruling conflicts or
  insufficient text. Text certification is not implementation, tests or live Foundry validation.
- **Batch policy:** one major family per batch. Focused tests while working; one consolidated validation at the family boundary (regenerate derived files,
  family tests, feat-contract and protected-contract validators, architecture/tracker/data checks, full rolling suite once); one commit or a few; one draft PR
  per family; verify the remote head. A recovery checkpoint commit on the workstream branch is allowed for durability and must not be labelled validated.
- **Blocker skipping:** record the blocker ID, keep the classification, move on. Read-only subagents may prepare families; one lead session implements. Never merge
  without the owner.
- **Reference material (not committed):** Doc's `SWSE_Talent_Review_Handoff_2026-12-09` (provisional tiers T0–T4; reverify against the repo) and
  `SWSE_Talent_Audits_and_Handoffs.zip` were supplied in the project thread; treat as data.
- **Owner decisions pending as of this checkpoint:** one protected amendment covering a damage-die reroll executor, on-hit riders (ECG-014) and conditional defense
  (ECG-025); whether the four team-feat movement clauses (Ascension Specialists, Aquatic Specialists, Nimble Team, Unhindered Approach) are certified manual resolution.
- **Done so far in this campaign:** PR #1198 (Burst of Speed action, Assured Attack declaration correction), stacked on #1196.

### K.1 Talent findings (F11 Condition Track talents, 2026-12-11)

- **Resilience (Core p.40), fixed:** `ConsularTalentActions.promptResilience` spent no Force Point and posted a Full-Round Action card; the certified rule is "spend a Force Point as a swift action
  to move +2 steps". It now pays through the contracted Force Point path (`consular:promptResilience`, swift) and refunds on failure (tests/force-v2-03b-talent-contracts.test.mjs).
- **Focus Terror (Sith, open):** `SithTalentActions.promptFocusTerror` writes `system.conditionTrack.current` directly through `ActorEngine.updateActor` (not `applyConditionShift`, so persistence
  rules are bypassed) and does not debit the printed Swift Action. Same missing-action-debit pattern is likely across the hand-written `prompt*` talent handlers (candidate F10 sweep).
- **Hardiness, Indomitable, Hold Steady, Regroup, Tested in Battle, Dull the Pain, Battlefield Remedy, Resist Enervation, Dark Preservation, Soft Reset:** no executing handler found; several records declare
  no executionModel. Not classified broken or manual yet (a missing declaration is not proof of a missing mechanic); each needs a per-effect review or an approved manual-resolution record.
- `talents.js` TALENT_EFFECTS carries a stale wrong description for Hardiness ("+2 Fortitude"); it has no effects attached, so it is inert.

### K.2 Condition Track talent dispositions (2026-12-11, certified text read from the pack; sourcebooks not reopened)

| Talent | Certified text (summary) | Disposition | Why |
|---|---|---|---|
| Tested in Battle (GaW p.22) | Second Wind also moves +2 steps | **Implemented** (TCA-03) | Declared on the existing `resourceRules.secondWind` `CONDITION_RECOVERY_ON_USE` carrier; `MetaResourceFeatResolver.getSecondWindRules` now also reads talents; `ActorEngine.applySecondWind` already consumes it. Test: `tests/tested-in-battle-second-wind.test.mjs`. |
| Hold Steady / Regroup | group +1 step, standard action, once per encounter | Implemented (this PR) | Shared `declaredGroupConditionShift`. |
| Dull the Pain (FUCG p.102) | Full-round, DC 15 Treat Injury on an adjacent living creature, +1 step | **Implemented (OFFLINE_VERIFIED), no sheet button yet** | `TreatInjuryTalentActions.dullThePain` (`scripts/engine/talent/treat-injury-talent-actions.js`): full-round via `ActionEconomyConsumption` (refunded if the roll is cancelled, kept if the check fails), `rollSkillCheck(treatInjury, dc 15)`, `ActorEngine.applyConditionShift(-1)`. Target legality reuses the existing Treat Injury exclusion (no droids/vehicles) plus permission; adjacency is table-resolved by the player/GM (owner decision 2026-12-11, MANUAL_RESOLUTION for that clause; the adapter does not check it). Interface need for the UI refactor: a sheet/Holopad entry point that supplies the declared target (the talent has no combat action link yet). Test: `tests/treat-injury-talent-adapter.test.mjs`. |
| Battlefield Remedy (GaW p.21) | Successful First Aid also moves the tended creature +1 step | **Implemented (OFFLINE_VERIFIED)** | Rider `TreatInjuryTalentActions.afterFirstAidSuccess`, called from the existing First Aid authority (`GMCombatRecoveryService.performTreatInjury`, workflow first-aid, success only) when a treating actor is chosen in the Combat & Recovery surface. No second check or action. Also fixed: a blank DC input made every Treat Injury and repair check pass (Number(null) = 0); it now uses the workflow default DC. |
| Resist Enervation (CWCG p.56), Dark Preservation (LECG p.55) | When an effect would move you down the track, spend a Force Point (Dark Preservation also +1 Dark Side Score) to negate it | **Blocked on protected interception** | Negation must intercept `ActorEngine.applyConditionShift`/damage CT movement (protected `scripts/governance/actor-engine/**`). Current records carry a reaction "Use / Note" manual card that spends nothing, so these are not certified manual yet (five standards unmet: Force Point and Dark Side Score are not debited). Needs an owner decision: protected interception amendment, or approved manual resolution. |
| Soft Reset (FUCG p.47) | If moved to the bottom of the track by other than damage over threshold, +1 step after 2 rounds disabled | **Blocked** | Needs a Condition Track lifecycle timer (round tracking, source of the move). No such authority exists; record owner direction before building one. |
| Indomitable, Hardiness | | Deferred | AUD-RQ-TAL-001 / 002. |

## L. Swarm waves 1-3 evidence ledger (PR #1201; written 2026-12-14)

Worker evidence consolidated from the family reports. Statuses are OFFLINE_VERIFIED / PARTIAL / BLOCKED_* / MANUAL candidates; nothing here is FOUNDRY_TESTED. Proposed per-effect edits to `feat-convergence-review.json` (below) are NOT yet applied; apply them in a dedicated coordinator commit so each state change is reviewed.

**Implemented and offline-verified:** Advantageous Cover writer (F10); Gunnery Specialist reroll cost/vehicle-weapon fix (F15); Desperate Gambit penalty + per-use identity (F06); Gungan Weapon Master Force Point die-step reader (F02, PARTIAL: attack path lacks weapon context); Channel Vitality via applyConditionShift, Triage Scan (F11); Riflemaster declared non-proficient context (F14); declared-context timed defenses for Increased Resistance, Bothan Will, Brilliant Defense, Indomitable Personality (F09, PARTIAL: no declaring UI); Damage Conversion carrier (F08, PARTIAL: no UI caller); Advantageous Attack resolver honours declared targetHasNotActed (F16, PARTIAL: adapter compat rule in `damage-timing-rider-adapter.js` still adds an overlapping bonus; route to its combat authority with one-application regression coverage); Battlefield Remedy hardening (identity, verified step, fail-closed).

**Held / not integrated:** F10 adapters (encounter-action gate, Lightning Draw, vehicle swift-cost resolver, Surge/Make a Break for It/Weak Point/Seize Object) - no runtime caller (testOnlyRuntimeModules); Accelerated Strike adapter dropped (bypasses sheet eligibility gate); F01 Force Recovery / Champion's Pride - wraps `ActorEngine.applySecondWind` (needs a sanctioned post-success rider hook); Poison Resistance runtime - extracted to the poison workstream. Snapshots: project files `swarm/held/`.

**Proposed convergence-review changes (pending):** Gunnery Specialist attackRerolls OFFLINE_VERIFIED, proficiencyRules ENGINE_CONTRACT_GAP; Technical Experts / Slicer Team / Tireless Squad / Wilderness Specialists Aid Another +4 implemented (only validator contract type outstanding); Skill Challenge feats (Catastrophic Avoidance, Last Resort, Recovery) DECLARED_CONTEXT covered; Instinctive Defense CERTIFIED_OFFLINE; Fleet-Footed / Returning Bug / Frightening Cleave MANUAL candidates (owner authority + Frightening Cleave source certification needed); Whirlwind Attack, Imperial Military Training, Cybernetic Surgery COMPLETE_MANUAL candidates (standard 5 pending); Droid Shield Mastery, Shield Surge, Distracting Droid cards claim `executable` with no executor (false-automation, read-only files); Deep Sight data defect (scope, colour clause, mechanical flag); Rapid Assault card text defect; Fleet Tactics automation flag; Grapple Resistance / Rancor Crush (rulings AUD-RQ-FEA-020/021, protected amendment); Improved Bantha Rush hook `targetPushSquares` divergence; Cornered dead advisory option.

**Engine/contract dependencies (for the engine workstream, not #1201):** bonus-HP pool (ECG-033, about 27 effects); persistent Condition Track step representation (about 15 talents); Force Point + weapon context in attack rolls (enhanced-rolls); sanctioned Second Wind post-success hook; Skill Engine readers (CONSIDERED_TRAINED on substitution, REROLL_SUBSTITUTION, TIME_REDUCTION, ACCELERATE_SKILL_ACTION, `rerolls`); pilot-sourced vehicle defense carrier; deferred vehicle damage and post-shield reaction point; pre-0-HP reaction (EXT-3); Force/deflection bonus typing; nested prerequisites (#1203); role-aware vehicle proficiency; ECG-001/002/004/005/014/015/016/018/019/020/022/024/029.

**Pack/data defects (coordinator-side):** Informer prerequisites conflict (SOURCE_INTERNAL_CONFLICT); Rapid Assault; Deep Sight; Shield Gauntlet Defense card text; Make a Break for It action type (authorized correction, pack-level); Exotic Weapon Proficiency / Armor Proficiency carriers; Heuristic Mastery `rerolls` vs `skillRerolls`; talents-granted-abilities.json wrong descriptions (Skirmisher, Keen Shot, Knockdown Shot).

### L.1 Convergence reconciliation commit (2026-12-14)
`feat-convergence-review.json` (review INPUT) updated at effect level from the Wave 1-3 evidence: 33 effect entries across 30 feats (blockers ENGINE_CONTRACT_GAP / AUTOMATABLE_NOT_IMPLEMENTED, FOUNDRY_TEST_REQUIRED for offline-tested effects awaiting live validation, DECLARED_CONTEXT annotations, rules IDs AUD-RQ-FEA-020/021/022/024). No OFFLINE_VERIFIED written, no registry/certification change, no MANUAL_RESOLUTION added (worker recommendations do not satisfy the five standards without recorded authority), no runtime change. Derived matrix effect statuses moved UNREVIEWED 163 to 130 and into blocker statuses; AUTOMATED 44, DECLARED_CONTEXT 5, MANUAL 65 and rulesCoverageComplete 74 are unchanged; generator `problems` is empty.
Kept as stated by the owner: Advantageous Attack incomplete (duplicate damage in `damage-timing-rider-adapter`); Grapple Resistance and Rancor Crush blocked on their protected amendments; F01 Second Wind riders held pending EXT-7; declared-context effects without UI callers (Damage Conversion, Increased Resistance, Bothan Will, Brilliant Defense, Indomitable Personality, Stay Up) remain partial. No completion claims were imported from #1204, #1209 or #1211.

### L.2 Wave 4 (2026-12-14, base 937a83bc4)

Families chosen from the effect-level matrix by UNREVIEWED count: F10, F05, F08, F09, F03, F16. All six workers produced evidence tests only; no runtime, engine, pack or canonical-data change (each family is one test-file commit). Review-input updated with 21 blocker / FOUNDRY_TEST_REQUIRED effect entries; no MANUAL_RESOLUTION and no certified status added (worker manual candidates still lack recorded owner authority, standard 5). Matrix: UNREVIEWED effects 130 to 109; AUTOMATED 44, DECLARED_CONTEXT 5, MANUAL 65, rulesCoverageComplete 74 unchanged.

Held manual candidates awaiting owner authority (standard 5): Accelerated Strike, Close Combat Escape, Lightning Draw, Deft Charge, Dive for Cover, Bad Feeling, Duck and Cover, Impulsive Flight, Turn and Burn, Multi-Grab, Whirlwind Attack, Suppression Fire, Mon Calamari Shipwright, Vehicle Systems Expertise, Multi-Targeting, Fleet-Footed (F10); Meat Shield, Erratic Target, Increased Agility (F09); Tactical Advantage (F08); Distracting Droid, Quick Skill, Feat of Strength (F05); Imperial Military Training, Mission Specialist, Deep Sight (F16).

Remaining blockers found: droid combat-action cards (Aiming Accuracy, Turn and Burn, Sensor Link, Droid Shield Mastery, Distracting Droid) claim executable:true with no executor in protected droid-combat-action-adapter.js (false-automation risk); Rapid Assault declaration contradicts certified text (pack/catalog); six Unknown Regions feats lack certified source text; Informer prerequisite conflict; Vehicular Combat legacy +2 in dogfight path (unsourced, owner direction needed); Improvised Weapon Mastery scope and penalty questions; Sensor Link bonus type; Brink of Death needs a spare-the-kill contract; Droid Focus needs an attacker-degree defense reader.

### L.3 Wave 5 (2026-12-14)

- Rapid Assault (4be60753991eec43): canonical production record corrected to the certified FAQ E2 official optional rule (exactly two attacks as a standard action for one Force Point, normal multiattack penalties). The FULL_ATTACK_AFTER_MOVEMENT declaration and the "one less attack" card text are removed; the manual Use / Note card states the certified rule. Pack and catalog regenerated through build-feat-production. Remaining: the optional-rule declaration still lives in the Unknown Regions module (relocation is a later refactor).
- Droid action cards: separate protected draft PR #1216 (AMEND-14). Four other droid cards (Shield Surge, Logic Upgrade: Skill Swap, Erratic Target, Damage Conversion) have the same pattern and are not covered.
- Vehicular Combat dogfight +2: `computeDogfightingModifier` is reachable only through the deprecated VC-12 `CombatEngine.initiateDogfight/breakFree` pass-through, which has no caller in this repository (macro/global use not verifiable statically). The certified Vehicular Combat text (Core p.89) contains no dogfight bonus, and no source for the +2 forward-arc bonus was found in the certified records. Not changed; a protected amendment is warranted only if the owner confirms reachability or decides the macro-compatibility policy for VC-12.

### L.4 VC-12 known legacy deviations (owner decision 2026-12-14, PR #1201 comment)

`computeDogfightingModifier` (reached only through the deprecated, non-Core `CombatEngine.initiateDogfight` / `breakFree` VC-12 path) carries two unsourced modifiers: +2 for owning Vehicular Combat (the feat grants no such bonus, Core p.89) and +2 for the forward arc (no certified authority). Owner policy: the VC-12 path is not an authoritative V2 API; macro compatibility is best-effort and not a ratcheted contract. No standalone protected correction during the integration freeze. Do not certify, connect to UI or add consumers. Neither value may be propagated to the canonical dogfight replacement; correct or remove both when a source-accurate assigned-pilot dogfight entrypoint is built, or sooner only if a supported caller or runtime regression is demonstrated.
