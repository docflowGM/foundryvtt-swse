# Phase 5C — Immutable V2 Combat Contract Ratchet

Owner directive (2026-12-04): **the existing V2 combat schemas and execution contracts are immutable to the Phase 5C feat workstream.** Feat
definitions, projections and adapters conform to them. Dependency is one-way: published rules → canonical feat declarations
(`data/canonical/feats.json`) → deterministic projection → existing V2 engines. This ratchet enforces that in CI. It does **not** stop the
general architectural workstream from making separately approved combat changes; those arrive through an explicit baseline update.

Baseline: `325c5ee8f298f5bf1959f5a70637c70fa6ef61eb` (Phase 5C-M1A head on `refactor/coordinated-backlog-completion`, CI green).

## Layer A — protected-source boundary (`tools/phase-5c-ratchet/protected-contracts.mjs`)
- Manifest `data/audits/phase-5c-ratchet/protected-combat-contracts.json`: 227 protected files (sha256 of the baseline commit's git blobs), the
  reviewed public interface of 15 core authorities, the frozen list of resolver middleware / feat-modifier-contributor registrations (16), and the
  frozen list of static reassignments onto protected classes (51). These last two are baseline debt that can shrink but not grow.
- Protected paths: `scripts/engine/combat/**`, `scripts/engine/effects/modifiers/**`, `scripts/engine/abilities/passive/**`,
  `scripts/engine/abilities/attack-option/**`, the ability execution coordinator/router, `defense-calculator.js`, `derived-calculator.js`,
  `scripts/items/weapon-runtime/**`, `weapon-branch-resolver.js`, `scripts/combat/**`, `scripts/rolls/**`, `roll-engine.js`,
  `chat-interaction-bridge.js`, `scripts/governance/actor-engine/**`.
- Fails on every branch (universal enforcement, owner ruling 2026-12-04; `--report` only for local inspection) on: a modified, added or removed protected file; any new
  `register*Middleware` / `registerFeatModifierContributor`; any new reassignment / `defineProperty` / `assign` onto `CombatOptionResolver`,
  `ModifierEngine`, `ModifierUtils`, `DamagePacketRules`, `ActionEngine`, `ActionEconomyConsumption`, `ReactionEngine`, `DefenseCalculator`,
  `DerivedCalculator`, `PassiveAdapter`, `ActorEngine`, `DamageEngine`, `RollEngine`.
- Tamper resistance: `--verify-baseline` recomputes every hash, the registration list and the patch list from the baseline commit (CI fetches it),
  so a hash cannot be regenerated to hide a change. `--base-ref` fails if any governance file (manifest, goldens, registry, checker, validator,
  ratchet tests and helper) differs from the PR base, and if a certified-executable registry entry present on the base was removed or
  changed (the registry is append-only; new certifications are added with the correction that certifies them): the feat branch cannot edit its own ratchet or approve its own exception. An exception
  must match the exact file content and carry `approvalRef` and `approvedBy`, and it can only enter through a separately reviewed change.
- The tool never writes the manifest; `--emit-baseline <commit>` prints a candidate for owner review.

## Approved protected changes and baseline updates (governance path)
Enforcement does not depend on branch names. A separately approved protected change (for example ECG-001, owned by the general
architectural workstream) enters only through the manifest:
1. **Exception** for the PR that makes the change: `exceptions[]` entry `{ path, sha256 (exact new content), approvalRef (e.g. ECG-001),
   approvedBy }`. Any other content still fails.
2. **Baseline advance** after the change has merged and passed: `baselineCommit` moves to that commit, hashes, registration and patch lists are
   regenerated from it with `--emit-baseline <commit>` (printed, reviewed, committed by hand), exceptions it absorbs are removed, and
   `--verify-baseline` recomputes everything from the new commit.
Either edits governance files. That fails unless the pull request carries the label **`phase-5c-ratchet-baseline-update`**, read from the GitHub
event payload (`GITHUB_EVENT_PATH`), never from the branch name. The workflow re-runs on `labeled`/`unlabeled`. The label only downgrades
*governance-file* differences to "REVIEW REQUIRED (general architectural authority)"; protected files must still match the manifest, the
baseline must verify, the certified registry stays append-only and golden changes still need approved records. The label is a declaration, not
an approval: anyone with triage rights can add it, so the real gate is required Code Owner review (next section).

## Goldens: correct invariants vs preserved behavior
`combat-invariant-goldens.json` classifies every invariant:
- `PRESERVED_BASELINE_BEHAVIOR`: frozen to detect drift; not a rules-correctness certification. **All 34 invariants currently have this
  status.** None is cited against a published source in this workstream: Targeted Area is `SOURCE_VERIFICATION_REQUIRED`
  (`docs/audits/feat-normalization-owner-decisions.md`), and the critical multiplier value is preserved, not certified (the standing project
  rule covers only "no confirmation roll").
- `SOURCE_CITED_CORRECT` (requires `sourceOrRuling`) and `KNOWN_DEFECT` (requires `defectRef`) are available for the owner to assign.
An approved, source-backed correction may change a golden. It must append a `goldenUpdates` record `{ invariant, from, to, approvalRef,
approvedBy, sourceOrRuling, failureFirstTest }`. `from`/`to` must equal the base and head values exactly, the failure-first test must exist,
and records are append-only. This is enforced by `goldenUpdateProblems` in the checker (against the PR base) and by the Layer C test.

## Required repository settings (the owner applies these; this workstream does not change repository settings)
`.github/CODEOWNERS` lists the general architectural authority (currently the repository owner) for every protected glob, every governance
file, the certified registry, the gap register, this document, the CI workflow and CODEOWNERS itself. Two facts limit what it does today:
1. **It is not active yet for the integration branch.** GitHub reads CODEOWNERS from the PR's *target* branch. The file exists only on the
   feat branch, so it protects nothing until it lands on `refactor/coordinated-backlog-completion` (and later `main`). It should land through
   the general workstream, together with the first reviewed baseline update (runbook below), not through a feat PR.
2. **CODEOWNERS only requests reviewers; it enforces nothing.** Enforcement needs a branch-protection rule or ruleset. GitHub does not let a PR
   author approve their own PR. If `@docflowGM` is the only human with write access and opens these PRs, then "Require review from Code
   Owners" would block every PR. Choose one:
   - **(a) A second reviewer exists:** add that account or team to CODEOWNERS. Enable: require a PR, 1 approval, Require review from Code
     Owners, dismiss stale approvals, require approval of the latest push.
   - **(b) Sole maintainer:** do *not* enable "Require review from Code Owners". The gate is then (i) the required status check
     `rolling-system-validation` (the ratchet runs in it), (ii) the `phase-5c-ratchet-baseline-update` label, which only the owner applies, and
     (iii) the owner being the only one who can merge. Restrict merge/push to the owner, give no bypass to automation, and block force pushes
     and deletions. In this mode CODEOWNERS only routes notifications. The real approval is the owner's own act of labelling and merging.
   In both modes, require `rolling-system-validation` with "require branches to be up to date".

## Baseline-update runbook (approved protected change, e.g. ECG-001 / ECG-002)
Owner: the general architectural workstream. The feat workstream supplies evidence and specs but never opens this PR.
1. **Implement** the approved change on the general branch. Move the matching failure-first spec into the rolling suite as a `*.test.mjs`
   (ECG-001: `tests/contract-gap-specs/ecg-001-power-attack-max-bound.spec.mjs`) and delete its failure-first guard. Run the full suite: every
   Layer C golden must still pass unchanged, unless step 3 applies.
2. **Exception for the integrating PR:** for each changed protected file, add an `exceptions[]` entry to the manifest:
   `{ path, sha256 (exact new content), approvalRef: "ECG-00x", approvedBy: "project owner" }`. Get the hash with
   `node -e "console.log(require('crypto').createHash('sha256').update(require('fs').readFileSync('<path>')).digest('hex'))"`.
   A new middleware registration or static reassignment is not covered by an exception; it needs an owner decision first.
3. **Golden changes (only if the approved change alters a frozen invariant):** change the value and append a `goldenUpdates` record
   `{ invariant, from, to, approvalRef, approvedBy, sourceOrRuling, failureFirstTest }`. If the owner certifies it against a source, set its
   `classification` to `SOURCE_CITED_CORRECT` with `sourceOrRuling`. Neither ECG-001 nor ECG-002 is expected to change any of the 34 goldens.
4. **Open the PR with the label `phase-5c-ratchet-baseline-update`.** CI then reports the governance edits as "REVIEW REQUIRED" and still
   enforces everything else. The owner reviews and merges.
5. **Baseline advance** (a later PR, same label): after merge, run `node tools/phase-5c-ratchet/protected-contracts.mjs --emit-baseline <merged
   commit>`. Review the diff against the committed manifest, commit it by hand, and drop the exceptions it absorbs. Set the goldens'
   `baselineCommit` to the same commit (the Layer C test requires equality). CI then re-derives every hash with `--verify-baseline`.
6. **Feat-side follow-up** (feat workstream, ordinary PR): declare the new field on the canonical record and regenerate the pack. Add the
   certification to the registry and flip the gap-evidence tests (ECG-001: `feat-m1b-power-attack-contract-gap.test.mjs`; ECG-002: gate the
   name-keyed PBS attack branch in the same release).
Protecting RageEngine (owner ruling, after Extra Rage is accepted) uses the same steps 4–5, with `rage-engine.js` added to `PROTECTED_GLOBS`.

## Layer B — contract compatibility (`tools/phase-5c-ratchet/feat-contract-validator.mjs`)
Vocabularies are read at run time from the real readers: roll-path damage targets (`DAMAGE_TARGET_ALIASES`) and predicates (the `case` labels
of `modifierAppliesToWeaponRoll`), `ModifierType` values and `VALID_TARGET_PATTERNS`, target literals read by ModifierEngine/DefenseCalculator/
DerivedCalculator, every field CombatOptionResolver reads from an attack option and the control literals it compares, and the `RAGE_*` types and
fields RageEngine reads. Every declaration in `executable-feat-declarations.json` must conform, resolve to exactly one generated declaration in
`packs/feats.db`, match its canonical identity, name an identified V2 consumer and have a regression test. Non-numeric values in numeric option
fields (sentinels such as `max: "BAB"`) and fields no reader reads (such as `maxBound`) are rejected. `--report` summarizes all 353 feats
(baseline: 70 of 380 shipped declarations conform; the rest are migration inventory, not failures).

## Layer C — behavioral invariants (`tests/phase-5c-ratchet-combat-invariants.test.mjs`)
34 scenarios executed on the real engines, frozen in `combat-invariant-goldens.json`: attack/damage totals, damage formula, extra weapon dice and
die steps, Rapid Shot and Martial Arts II, critical multiplier, typed stacking (competence/force highest-only, dodge/untyped stack,
circumstance same-source), passive defense aggregation, Targeted Area per-target packet (+5 once, before Improved Evasion, other targets 0),
Evasion on miss, attack-option dedupe by id, action costs and consumption, Rage base uses and duration.

## Known limitations
- CI cannot see a protected change already on the base branch (governance diffs compare with the base). Baseline verification still recomputes
  every hash from the fixed baseline commit.
- Exceptions, baseline updates and golden updates are only truly owner-gated when the repository settings above are applied. Until then
  CODEOWNERS only requests review.
- A label read from the event payload reflects the labels at that event; the workflow re-runs on label changes for that reason.
- Static scanning detects reassignments by name pattern. Aliasing (`const R = CombatOptionResolver; R.x = …`) is not detected; review still applies.
- Layer B checks shape and consumer. It is not execution proof; certification still needs the per-feat regression test it requires.
- `rage-engine.js` is deliberately outside the protected set for now (see `outOfScopeAuthorities`). Owner ruling 2026-12-04: its public
  mechanical contract and resource invariants are protected once the Extra Rage correction is accepted, through a reviewed baseline update.

## Certification amendment P5C-RATCHET-AMEND-01 (2026-12-09)

**Authority.** Owner authorization of 2026-12-09 ("controlled, evidence-backed recertification of the Phase 5C protected-contract baseline
for the V2 Skill Engine architectural changes"; it does not permit weakening combat regression protections).

**What it preserves.** The baseline commit (`325c5ee8f298`), all 227 baseline hashes, the 16 frozen registrations, the 51 frozen static
patches and the 34 goldens are unchanged. `--verify-baseline` still recomputes every hash from the baseline commit, so the historical
certification evidence stays verifiable. No golden changed, so no `goldenUpdates` record is needed.

**Mechanism (established governance path, step 2 of the runbook).** Eighteen `exceptions[]` entries in the manifest, one per changed
protected file, each matching the exact current content (`sha256: null` for an approved removal), with `approvalRef:
P5C-RATCHET-AMEND-01`, `approvedBy` and a `reason`. Any further edit to one of these files changes its hash and fails the ratchet
again. Every other protected file must still match the baseline. New middleware registrations and static reassignments are still
rejected (none were added). Governance files are absent on `main`, so on PR #1193 they are a first introduction (accepted by
`governanceDiff`); later edits on `main` need the `phase-5c-ratchet-baseline-update` label and owner review as before.

**Governance test amendment.** `tests/phase-5c-ratchet-protected-contracts.test.mjs` asserted `exceptions == []` ("none at
introduction"). It now asserts that every exception cites an approved amendment, names the project owner, is justified, has an exact
hash, covers a baseline-protected file, is not stale (its content differs from the baseline), and is listed in this record. All
detection assertions (modified, removed or added file; new middleware; monkey patch; tampered baseline; inexact or unapproved exception;
label scope; append-only registry and goldens) are unchanged.

**Combat invariant verification.** Layer C (`tests/phase-5c-ratchet-combat-invariants.test.mjs`): 34 of 34 goldens pass unchanged on the
real engines. Layer B (`feat-contract-validator.mjs --check`): all 94 certified-executable declarations conform. The only arithmetic change
in a protected file is the owner-approved Core p.241 circumstance stacking (AUD-RQ-SKL-004); the circumstance same-source golden passes
unchanged.

| Protected file | Change | Origin | Why it was necessary |
|---|---|---|---|
| `scripts/actors/derived/derived-calculator.js` | modified | cutover | Skill Engine cutover 1b+2 (34b7aa81b): skill totals come from the one skill ledger instead of a local calculator; defenses, BAB and HP paths unchanged. |
| `scripts/combat/rolls/enhanced-rolls.js` | modified | main + cutover | Main (88959b13b, Command System) plus cutover 3/4a (564e5ce1d, 38b25d98d): SWSERoll.rollSkill delegates to the canonical skill check and permission gate; the duplicate training check and skill math were removed. |
| `scripts/combat/systems/grappling-system.js` | modified | cutover | Cutover 4a/4 (38b25d98d, 2ae2c96e2): opposed grapple checks use the canonical skill check, and rerolls resolve before the grapple consumer reads the result. |
| `scripts/combat/utils/combat-actions-mapper.js` | modified | cutover | Stage 6 (da9712544): forwards dcText so table-DC Skill Uses do not show a false fixed DC. |
| `scripts/engine/combat/combat-executor.js` | modified | main | Main (d90ad30fa, Command System/Dice Console): /swse initiative launcher over the canonical workflow. Not changed on this branch. |
| `scripts/engine/combat/combat-roll-math.js` | modified | cutover | Cutover 1a (787d31857): explanation labels renamed stackUnlessSameSource -> stackUnlessSameCircumstance (Core p.241, AUD-RQ-SKL-004); no arithmetic change. |
| `scripts/engine/combat/damage-packet-builder.js` | modified | cutover | Cutover 5a (d235206d7): area-attack cover damage negation moved unchanged from the retired skill-feat-runtime-patches.js into its only consumer. |
| `scripts/engine/combat/fire-state-store.js` | modified | cutover | Cutover 4a/4: weapon-mount check uses the canonical skill check (rollSkill / rollSkillWithConfig) and names its result consumer. |
| `scripts/engine/combat/reactions/reaction-registry.js` | modified | cutover | Cutover 4a/4: reaction skill checks use the canonical skill check; rerolls resolve before the reaction consumes the result. |
| `scripts/engine/combat/sith-lord-temptation-service.js` | modified | cutover | Cutover 4 (2ae2c96e2): names its result consumer so rerolls resolve first. |
| `scripts/engine/combat/subsystems/vehicle/index.js` | removed | main | Main (1cf96ed1c, D-13(A)): verified-dead barrel retired. Not changed on this branch. |
| `scripts/engine/effects/modifiers/ModifierEngine.js` | modified | cutover | Cutover 1b+2 (34b7aa81b): skill modifiers aggregate through the skill ledger with the shared stacking authority. |
| `scripts/engine/effects/modifiers/ModifierTypes.js` | modified | cutover | Cutover 1a (787d31857): circumstance stacking per Core p.241 (same circumstance counts once; different circumstances from one source stack), AUD-RQ-SKL-004. |
| `scripts/engine/effects/modifiers/ModifierUtils.js` | modified | cutover | Cutover 1a (787d31857): the same Core p.241 stacking in the shared modifier utilities. |
| `scripts/rolls/roll-config.js` | modified | cutover | Cutover 1b+2 (34b7aa81b): Use the Force skill checks may Take 10 but never Take 20 (AUD-RQ-SKL-001, Core pp.60/77), mirroring the permission gate. |
| `scripts/rolls/skills-reference.js` | removed | cutover | Stage 5b (7bea3803c): unimported dormant reference module retired. |
| `scripts/rolls/skills.js` | modified | main + cutover | Main (699d62436, Command System) plus cutover 3-6: the one canonical skill check (ledger total, permission gate, final result after rerolls, FP die upgrades, Master Saboteur reroll, Aid Another context). |
| `scripts/ui/chat/chat-interaction-bridge.js` | modified | cutover | Cutover 3 (e2c284b0a): the species reroll chat button is retired; species rerolls run inside the canonical skill check before the result is final. |

**Follow-up (runbook step 5).** After PR #1193 merges, advance `baselineCommit` to the merge commit with `--emit-baseline` (reviewed and
committed by hand, in a PR with the baseline-update label), drop the absorbed exceptions, and set the goldens' `baselineCommit` to match.

## Certification amendment P5C-RATCHET-AMEND-02 (2026-12-09)

**Authority.** The owner directive of 2026-12-09 ("FINALIZE SKILL ENGINE…", section 1) authorizes a controlled Phase 5C amendment for the
ECG-008 Skill Focus competence correction, ruled 2026-12-05. It is not blanket permission to alter protected files.

**What it preserves.**
- The baseline commit, all 227 baseline hashes, the frozen registrations, the static patches and the goldens are unchanged.
- Amendment 01 and its table above are unchanged.
- The previously certified content of `scripts/actors/derived/derived-calculator.js` under amendment 01 (sha256
  `04534743f6c1882b34d21d8103b133151e3d166b3a727462d093821af80a446a`, the Skill Engine cutover state) is preserved in git history and
  recorded here.

**Mechanism.** The single existing exception for that file now cites `approvalRef: P5C-RATCHET-AMEND-02` with the exact new content hash.
`tests/phase-5c-ratchet-protected-contracts.test.mjs` lists the amendment as approved. Every detection assertion is unchanged.

| Protected file | Change | Origin | Why it was necessary |
|---|---|---|---|
| `scripts/actors/derived/derived-calculator.js` | modified | ECG-008 | The derived Skill Focus contribution is typed `competence` (Core p.88, printed). The shared stacking authority keeps only the highest competence bonus to a skill (Skill Focus vs team feats or equipment). Before this, Skill Focus +5 and Wary Sentries +3 summed to +8. |

**Evidence.**
- `tests/skill-engine-ecg008-competence-stacking.test.mjs`, failure-first: without the change it fails at the competence-type check. It
  uses the real DerivedCalculator and the real `rollSkill`.
- Layer C goldens: unchanged. The defense, BAB and HP paths are not touched.
- The ECG-008 contract-gap spec and its guard are retired as their header directs.


## Feat-validator amendment P5C-RATCHET-AMEND-03 — Amendment 01, A1 and A2 (2026-12-10)

**Authority.** Owner authorization of 2026-12-10 ("APPROVED — Amendment 01 A1 and A2"): add the `skill.forcePointDie` and `defense.betterAbility`
contract types to the Layer B validator, through this separately reviewable governance commit. It is not blanket permission to alter other
protected files. A3, A4, A5, A-gov, protected runtime changes and all rules questions remain unapproved.

**Governance files changed:** `tools/phase-5c-ratchet/feat-contract-validator.mjs` and its test `tests/phase-5c-ratchet-feat-contracts.test.mjs` (the contract-list assertion). The ratchet waives a governance-file change only on a pull
request carrying the `phase-5c-ratchet-baseline-update` label (applied by the owner); the baseline commit, the 227 protected hashes, the
registrations, the static patches, the goldens and amendments 01 and 02 are unchanged.

**What the amendment adds (both parsed from the live readers, never hand-listed):**
- `skill.forcePointDie` — carrier `abilityMeta.rules`, rule type `SKILL_FORCE_POINT_DIE_UPGRADE`. Reader: `SkillFeatResolver.getForcePointDieUpgrade`, called by
  `scripts/rolls/skills.js`. Field set = the reader's `rule.*` reads plus the skill-scope and context-gate readers. Requires a positive `dieUpgradeSteps`
  and an explicit `skillKeys` scope (an unscoped rule would upgrade every skill). Loader guards fail if the roll stops calling the resolver.
- `defense.betterAbility` — carrier `abilityMeta.defenseAbilityRules`, rule type `USE_BETTER_ABILITY`. Reader: the `defenseAbilityRules` loop in
  `DefenseCalculator._getDefenseSourceProfile`, consumed by `_resolveDefenseAbilityFromProfile` for each of reflex/fortitude/will in `calculate`. Requires a
  named defense and at least two ability keys.
- Registry route check: a `defense.*` entry must use its contract's carrier.

**Finding recorded, not fixed (protected file):** the module-level `collectDefenseAbilityRule` and `resolveDefenseAbility` in `defense-calculator.js` have
no caller; the live path is the profile loop. They are a dead duplicate of the live reader and a cleanup candidate for a later protected amendment. The
validator deliberately does not read them.

**Evidence.** `tests/feat-validator-amendment-01-contracts.test.mjs` (this amendment): shipped declarations conform; each shape the reader would
ignore is rejected. The registry-level assertions (wrong carrier rejected; the seven feats certified) ship with the certifications in the feat PR that
stacks on this one. Existing evidence: `tests/skill-force-point-die-upgrade.test.mjs`,
`tests/defense-best-ability-feats.test.mjs`. The existing 96 registry entries are unaffected (new contract keys only).


## Certification amendment P5C-RATCHET-AMEND-04 (2026-12-11)

**Authority.** Owner directive of 2026-12-11 approving Amendment Proposal 02 Part 1 (the damage-die reroll capability) for implementation through the
Phase 5C governance path (`docs/audits/phase-5c-amendment-proposal-02-damage-reroll-and-conditional-defense.md`). It is not blanket permission to alter
protected files; ECG-025 (Part 2) and ECG-014 B–E are separate and are not covered.

**What it preserves.** The baseline commit, all 227 baseline hashes, the frozen registrations, the static patches, the goldens and amendments 01 to 03
are unchanged. No middleware registration and no static reassignment onto a protected class was added.

**Mechanism.** Two manifest exceptions cite `approvalRef: P5C-RATCHET-AMEND-04` with exact content hashes. The new file's exception carries `"added": true`;
`tests/phase-5c-ratchet-protected-contracts.test.mjs` accepts an added-file exception only for a protected path that is absent from the baseline and
carries an exact hash (the `exceptions cover baseline-protected files only` and staleness assertions are unchanged for every other exception) and lists the
amendment as approved. Every detection assertion is unchanged. (An earlier revision of this PR kept the executor under `scripts/engine/feats/` to avoid a
new protected path; the owner review of PR #1199 rejected that: damage resolution belongs to the protected damage domain, with the file authorized explicitly.)

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/combat/rolls/damage.js` | modified | One declaration-gated, player-optional call after `RollEngine.safeRoll(formula)` and one card flavor line. Inert without a `damageRerolls` declaration. |
| `scripts/engine/combat/damage-die-reroll.js` | added | The executor: on the player's explicit choice, the lowest die of the damage roll is rerolled once through RollEngine and the reroll is kept (`keepSecond`). Any decline, cancel or error keeps the original and rolls nothing. |

**Evidence.** `tests/damage-die-reroll-executor.test.mjs` (failure-first: no damage path executed `damageRerolls` before; covers the optional choice, declined/cancelled/error paths, all damage dice eligible, once per roll). The Layer C goldens are unchanged
because the executor is inert without a declaration. The offline test uses stub dice terms; live Foundry v13 confirmation of the in-place total
recomputation is a separate, still-open gate (`FOUNDRY_TESTED` is not claimed).

## Certification amendment P5C-RATCHET-AMEND-05 (2026-12-11)

**Authority.** Owner approval in principle of the ECG-025 initiative (`docs/audits/phase-5c-amendment-proposal-02-damage-reroll-and-conditional-defense.md`, Part 2 part B) and the owner's 2026-12-11 directive naming branch `claude/phase5c-ecg025b-check-defenses` for it. Separate from ECG-025 parts A and C. Numbering note: AMEND-03 and AMEND-04 are used by other open PRs; AMEND-05 avoids a collision. The merge order may require renumbering.

**What it preserves.** Baseline commit, all 227 baseline hashes, frozen registrations and static patches, and the 34 goldens are unchanged (no `goldenUpdates` record needed). No middleware registration or static reassignment was added. The prior exception for the file (AMEND-01, sha256 `fe5a4dd7cfa1f3b9c422eef9dbb3911000bc5d907b17d3eb238146cbff0c3379`, the Skill Engine cutover content) is preserved in git history and recorded here; the single exception for the path now cites AMEND-05 (precedent: AMEND-02).

| Protected file | Change | Origin | Why it was necessary |
|---|---|---|---|
| `scripts/engine/combat/sith-lord-temptation-service.js` | modified | ECG-025 part B | The only automated Persuasion-vs-Will comparison now adds the bonuses the target holds against that kind of check (Unwavering Resolve, Clone Wars CG p.32: +5 insight to Will against Deception and Persuasion) via `scripts/engine/feats/check-specific-defense.js`, and reports base Will, the bonus rows and the effective Will. |

**Design note.** The reader lives in `scripts/engine/feats/` (unprotected) because it reads feat declarations (`abilityMeta.conditionalDefenseBonuses`) and delegates all stacking to the protected `ModifierUtils.resolveStacking`; it calculates no defense and adds no protected file. It does not read Unstoppable Force (own consumer) and fails closed on unknown context flags.

**Evidence.** `tests/ecg-025b-check-specific-defense.test.mjs` (failure-first: Persuasion 18 beats printed Will 15 before the change; fails against 15 + 5). Table-compared checks use the same reader with a declared source (`player-declared` / `gm-confirmed`); the declaring UI is a future UI-refactor item.

## Certification amendment P5C-RATCHET-AMEND-06 (2026-12-11)

**Authority.** Owner approval in principle of the ECG-025 initiative (`docs/audits/phase-5c-amendment-proposal-02-damage-reroll-and-conditional-defense.md`, Part 2 part A) and the owner's 2026-12-11 directive naming branch `claude/phase5c-ecg025a-timed-defenses`. Not blanket permission to alter other protected files.

**What it preserves.** Baseline commit, all 227 baseline hashes, frozen registrations and static patches, and the 34 goldens are unchanged (no `goldenUpdates` record needed). No middleware registration or static reassignment was added. No file other than the one below is touched.

| Protected file | Change | Origin | Why it was necessary |
|---|---|---|---|
| `scripts/actors/derived/defense-calculator.js` | modified | ECG-025 part A | Timed defense bonuses (Wary Defender, Resolute Stance, Moving Target) are carried by the existing lifecycle-stamped EffectIntent and reach Reflex/Fortitude/Will through `ModifierEngine` typed stacking and `DerivedCalculator` adjustments, which already work. The one defect: `DefenseCalculator.calculate` received the Reflex adjustment as a single stacked number, so a dodge-typed bonus survived into the flat-footed total (Dex 20, +1 dodge: flat-footed 11 instead of 10). It now takes the dodge-typed share (`options.adjustments.refDodge`, else resolved from the ModifierEngine static modifiers) and strips it with the Dexterity bonus. |

**Design note.** The applier is `scripts/engine/feats/timed-defense-bonuses.js` (unprotected, no defense arithmetic). It reads `abilityMeta.conditionalDefenseBonuses` entries that print `duration: untilStartOfNextTurn`, and on a declared circumstance (`fightingDefensively`, `fightingDefensivelyNoAttacks`, `movedAtLeast3SquaresThisTurn`) creates one EffectIntent per defense via `ActorEngine.createActiveEffects`; `EffectIntentEngine` expires it at the owner's next turn start. The condition source is recorded (`verified` for the canonical Fight Defensively stance effect, `player-declared`, `gm-confirmed`) and a bonus already active is never applied twice. Resolute Stance's +2 follows the Fight Defensively lifecycle by owner adjudication ECG-025A-001 (recorded on the canonical entry); its +5 supersedes it and is retracted if the actor attacks (`swse.attack-resolved`). Out of combat there is no turn boundary, so the effect persists until removed by the table.

**Evidence.** `tests/ecg-025a-timed-defense-bonuses.test.mjs` (failure-first: flat-footed 11 before the change, 10 after). Layer C goldens and Layer B validator unchanged. The declare-context UI is future UI-refactor work (API: `applyTimedDefenseBonuses(actor, contextFlag, { source })`).

## Certification amendment P5C-RATCHET-AMEND-07 — ECG-025 part C, designated Dodge and movement-provoked Mobility (2026-12-11)

**Authority.** Owner direction of 2026-12-11 approving the ECG-025 Part C governance workstream (`claude/phase5c-ecg025c-conditional-dodge`; delivered on the
combined ECG-025 governance branch per the owner's consolidation directive). It authorizes only the three files below and no other protected change.
The proposal text is `phase-5c-amendment-proposal-02-damage-reroll-and-conditional-defense.md` (Part 2, item 3) on the amendment 02 branch.

**What it preserves.** Baseline commit, the 227 baseline hashes, the 16 registrations, the 51 static patches and the 34 goldens are unchanged (no
`goldenUpdates` record). No middleware registration or static reassignment is added. `passive-state.js` and `ModifierEngine.js` are not changed: the
predicates `defense.designated-dodge-target` and `movement.opportunity-attack-from-movement` already existed and are now asked at attack time.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/actors/derived/defense-calculator.js` | modified | New `getContextualReflexBonus(actor, context)`: collects contextual Reflex modifiers of owned PASSIVE feats into a separate profile list (never read by the static calculation), evaluates predicates through PassiveState, stacks by type through ModifierUtils, drops dodge-typed bonuses when the defender loses its Dexterity bonus. |
| `scripts/combat/rolls/attacks.js` | modified | `resolveTargetContext` and `getTargetDefense` add that bonus to Reflex at hit determination, from declared attack options (`attackerActor`, `attackOfOpportunity`, `movementProvoked`, denied-Dex flags) and the defender's designation record. |
| `scripts/engine/combat/dodge-designation.js` | added | Defender-side designation record (Familiar Foe pattern), capacity 1 (Dodge) or 2 (with Slippery Maneuver), player-declared or GM-confirmed, no combat tracker required, persisted via ActorEngine. A new protected path needs its own exception. |

**Data (not protected).** The Dodge and Mobility Reflex modifiers are retyped `untyped` to `dodge` (printed text: dodge bonus) through the canonical corpus and
`tools/build-feat-production.mjs`; the typing defect recorded in the ECG-025 part C gap entry.

**Evidence.** `tests/ecg025c-designated-dodge-and-aoo.test.mjs` (failure-first: without the `attacks.js` change the first assertion, +1 against the designated
opponent, fails 15 vs 16). Layer C 34 of 34 unchanged; flat-footed dodge authority test unchanged. Not certified: no feat is marked complete by this amendment;
declaration UI and the "provoked by movement" prompt are interface needs for the UI refactor (the engine reads declared attack options).

**Combined exception.** `scripts/actors/derived/defense-calculator.js` carries parts A and C (one exception per path, `P5C-RATCHET-AMEND-06`, reason covers both); parts C's other files cite `P5C-RATCHET-AMEND-07`.

## Certification amendment P5C-RATCHET-AMEND-11 — weapon-proficiency gate `requiresProficientWeapon` (2026-12-14)

**Authority.** Owner authorization of 2026-12-14 (Sport Hunter, F08-PRQ-001): one narrow protected change adding a declarative proficiency predicate. It
authorizes only `scripts/engine/combat/combat-option-resolver.js` and the neutral shared module `scripts/engine/combat/weapon-target-gate-classifiers.js` (which hosts the predicate), and no other protected change. No new proficiency evaluator and no weapon-group mapping.

**Change.** `actorProficientWithWeapon(actor, weapon, context)` (in the shared `weapon-target-gate-classifiers.js`, imported by the resolver) is one pure, idempotent predicate over the existing weapon-runtime authority
(`resolveAttackWeaponRuntime` + `resolveCanonicalAttackProficiency` -> `resolveProficiency`; class, species, feat and ability routes, exotic identities).
A rule or option declaring `requiresProficientWeapon: true` is suppressed when it returns false. Consumers: the unprotected `ActionAvailabilityEngine` (new `weaponProficiency` predicate, so the groundwork reconciles with the live gate), `ruleAppliesToWeapon` (weapon damage / die / reroll
rules; it gains an optional trailing `actor`, passed at all 14 call sites) and `optionAllowedForWeapon` (attack options). Only the declaring rule is suppressed:
the attack itself and its normal non-proficiency penalty are untouched. A legacy, custom or unresolvable weapon identity never qualifies (no assumed match).
Rules without the field behave exactly as before.

**Preserves.** Baseline commit, the 227 baseline hashes, the 16 registrations, the 51 static patches and the 34 goldens (no `goldenUpdates`). No middleware
registration or static reassignment is added. The exception carries the exact new content hash; any later edit to the file must re-hash it (concurrent
amendments touching this file must be merged and re-hashed in order).

**First acceptance case.** Sport Hunter: the four benefit declarations carry `requiresProficientWeapon: true` (canonical record -> generated pack).
Tests: `tests/feat-f08-sport-hunter.test.mjs` (failure-first), `tests/feat-f08-sport-hunter-prerequisite.test.mjs`. Other feats that print a weapon-proficiency
requirement (Rapid Shot, Rapid Strike, Critical Strike, Aiming Accuracy) may adopt the predicate through their own canonical corrections; none is changed here.

## Certification amendment P5C-RATCHET-AMEND-10 — EXT-9 narrow correction, damage resolution no longer writes `system.hp.bonus` (2026-12-14)

**Authority.** Owner architectural decision on EXT-7..EXT-10 (2026-12-11): `system.hp.temp` is the damage-absorbing bonus-HP pool, `system.hp.bonus` is the maximum-HP accounting contribution, and the unconditional damage-resolution write to `system.hp.bonus` is an independently identified defect authorized for early, narrowly scoped correction. The identifier is the owner's provisional reservation for EXT-9 (AMEND-08 and AMEND-09 are reserved for EXT-7 and EXT-8 and are unused here). It authorizes only the file below.

**What it preserves.** Baseline commit, the 227 baseline hashes, the 16 registrations, the 51 static patches and the 34 goldens are unchanged. No registration or static reassignment is added.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/governance/actor-engine/damage-condition-orchestration.js` | modified | `applyDamageImpl` no longer persists `system.hp.bonus = resolution.bonusHpAfter`. `bonusHpAfter` is initialised to 0 and the write ran on every hit, erasing the max-HP ledger input. The `system.hp.temp` depletion write is unchanged. |

**Not changed.** The `bonusHitPoints` modifier branch in `damage-resolution-engine.js` is left in place; its removal waits for the producer audit in the full EXT-9 amendment.

**Evidence.** `tests/ext9-hp-bonus-write-regression.test.mjs` (failure-first: before the change the damage write contains `system.hp.bonus`). Offline only (OFFLINE_VERIFIED at most; LIVE_TEST_PENDING).

## Certification amendment P5C-RATCHET-AMEND-08 — EXT-7, post-success Second Wind rider interface (2026-12-14)

**Authority.** Owner architectural decision on EXT-7 (2026-12-11, approved with amendments; identifier is the owner's provisional reservation). It authorizes only the change to the file below. Because `damage-condition-orchestration.js` carries one exception per path, its single exception cites `P5C-RATCHET-AMEND-10` (the earlier narrow `hp.bonus` correction, same file) and its reason covers both; this amendment is recorded here and in that reason.

**What it preserves.** Baseline commit, hashes, registrations, static patches and goldens are unchanged. No middleware registration or static reassignment is added; `ActorEngine.applySecondWind` is not wrapped. Healing amount, action cost, eligibility, uses and the half-HP rule stay in the pre-commit declarative authority (`MetaResourceFeatResolver.getSecondWindRules` / `SecondWindRules`).

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/governance/actor-engine/damage-condition-orchestration.js` | modified | After the Second Wind commit, `applySecondWindImpl` builds a deep-frozen outcome from the values actually written (HP, Condition Track), and calls `runSecondWindRiders` once. The result gains `executionId`, `riders`, `conditionStepsApplied`; `conditionImproved` / `newCondition` now report the committed Condition Track change rather than the house-rule flag. |

**Registry (not protected).** `scripts/engine/second-wind/second-wind-rider-registry.js`: neutral executor registry, idempotent receipts per execution id and canonical source identity, optional riders require a player selection, a rider failure never changes the committed result.

**Evidence.** `tests/ext7-second-wind-riders.test.mjs`. Offline only; no feat or talent is certified by this amendment; Forceful Recovery and Champion's Pride are not migrated here.

## Certification amendment P5C-RATCHET-AMEND-09 — EXT-8, committed attack-result provenance and shared weapon-context resolution (2026-12-14)

**Authority.** Owner architectural decision on EXT-8 (2026-12-11, approved with amendments; identifier is the owner's provisional reservation). It authorizes only the four protected files below.

**What it preserves.** Baseline commit, hashes, registrations, static patches and goldens are unchanged. The Force Point transaction (`createForcePointTransaction`: commit/rollback/announce) is not modified and is never serialized: only a versioned projection of its committed state is stored. Attack formulas, outcomes and message rendering are unchanged.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/combat/rolls/attacks.js` | modified | `rollAttack` builds the provenance (attacker, execution id, weapon identity, the Force Point result THIS call committed), hands it to the reroll-option builder and stores it on the attack message flags and the returned result. Its exception also carries the AMEND-07 change (one exception per path). |
| `scripts/combat/rolls/enhanced-rolls.js` | modified | The autofire/burst attack message stores the same projection (the die is part of that roll's total there). |
| `scripts/engine/combat/full-attack-executor.js` | modified | Full-attack entries carry the per-attack provenance from `rollAttack`. |
| `scripts/engine/combat/full-attack-message-state.js` | modified | The per-attack entry stores provenance; a revision records `forcePointReused` so the original die can be reused at most once per attack. |

**Not protected (consumers).** `scripts/engine/attack-provenance/attack-provenance.js` (builder, verifier, fail-closed weapon resolver for owned, vehicle-mounted and virtual unarmed weapons) and the reroll consumers in `meta-resource-feat-resolver.js` (reroll rules may declare `requires: ['attackUsedForcePoint']` and `reusesForcePoint`; their eligibility, weapon, Force Point result and original total come from verified message data, never the button dataset). Rules without those fields behave exactly as before.

**Evidence.** `tests/ext8-attack-provenance.test.mjs`. Offline only. Instinctive Attack is NOT migrated here (separate feat-side integration).

### P5C-RATCHET-AMEND-10, part 2 — EXT-9 dead `bonusHitPoints` modifier path (2026-12-14)

The owner authorized removing the dead modifier path after confirming no legitimate producer (EXT-9 decision, 2026-12-11). Producer audit: no record under `data/`, no pack and no script emits a modifier whose target, domain or key is `bonusHitPoints`, `bonus-hit-points`, `bonusHp`, `hp.bonus`, `hp.temp` or `temporary-hit-points`; the feat declarations named `resourceRules.bonusHitPoints` are resource rules read by feat code, not ModifierEngine modifiers.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/engine/combat/damage-resolution-engine.js` | modified | Removes the `ModifierEngine.collectModifiers(... "bonusHitPoints")` block and the `bonusHpBefore` / `bonusHpAfter` result fields (the only consumer, the `system.hp.bonus` write, was removed under part 1). The alias in `ModifierEngine.js` is left in place (unchanged, no producer). `system.hp.temp` absorption (`temp-hp-resolver`) is untouched. |

Evidence: `tests/ext9-bonus-hp-pool.test.mjs` (source guard that the path is gone) and `tests/ext9-hp-bonus-write-regression.test.mjs`. The pool service itself is outside the protected globs (`scripts/engine/HP/bonus-hp-pool.js`).

## Certification amendment P5C-RATCHET-AMEND-12 — EXT-8b, single-attack committed Force Point die (2026-12-14)

**Authority.** Owner direction of 2026-12-14 (decisions relayed in thread and recorded on PR #1210): the single-attack path spends the Force Point but rolls `1d20 + atkBonus` without the committed die; this is a mechanical defect and a narrow protected correction is authorized. The identifier is a fresh unused id (08, 09, 10 are used by EXT-7, EXT-8, EXT-9; 11 stays reserved for EXT-10). It authorizes only the file below.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/combat/rolls/attacks.js` | modified | `rollAttack` adds the die the Force Point transaction already committed (`fpTx.result`) to the attack roll once. No new roll or spend; commit, rollback and readiness behavior are unchanged. `attackProvenance.forcePoint.includedInTotal` becomes true on this path. The formula rerolls start from stays `1d20 + atkBonus`. The one exception per path now also carries AMEND-07 and AMEND-09. |

Outcome, hit, reaction, damage and battery context and the card total all read `roll.total`, so they use the corrected total. Natural d20 handling is unchanged (the die roll, not the total). **Not changed:** the separate legacy `SWSERoll.rollFullAttack` path (adds one die to every attack) stays an independent investigation. Evidence: `tests/ext8b-single-attack-force-point.test.mjs` (failure-first: before the change the committed die is absent from the total).

**Review fix (2026-12-15, same amendment).** The added die must be a positive integer number, the single `isDieResult` rule exported by `attack-provenance.js` and shared with the provenance record. Coercible values (`"4"`, `[4]`, `null`, `''`, fractions) add nothing and are not recorded as used, so the total and the provenance cannot disagree. Test: `tests/ext8b-single-attack-force-point.test.mjs`.

## Certification amendment P5C-RATCHET-AMEND-13 — EXT-8c, ordinary attack rerolls and the committed Force Point die (2026-12-14)

**Authority.** Owner ruling and explicit confirmation of 2026-12-14 (PR #1214 comments; recorded as a project interpretation, the Core Rulebook p.92 not settling the interaction): an ordinary reroll does not carry the original attack's committed Force Point die; only a rule that explicitly reuses it does, once. The identifier is a fresh unused id (11 is held by #1213, 12 by #1214). It authorizes only the two protected files below.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/combat/rolls/attacks.js` | modified | `rollAttack` also returns `rerollFormula`, the formula without the committed die (the value reroll buttons already carry). |
| `scripts/engine/combat/full-attack-executor.js` | modified | Full-attack entries record `res.rerollFormula` instead of the rolled formula (which now contains the die after AMEND-12), so the stored fallback formula can never re-add the die. |

Runtime consumer `scripts/engine/feats/meta-resource-feat-resolver.js` (not protected): both reroll handlers now compare against the RECORDED original total (single: the message roll; full-attack: the active revision) instead of a button-supplied `data-original-total`. Evidence: `tests/ext8c-ordinary-attack-reroll.test.mjs` (failure-first: a forged button total of 999 previously replaced the recorded 21). Equal totals keep the reroll (owner ruling AUD-RQ-EEW-007). Both handlers fail closed when no recorded original total exists; no handler reads `data-original-total` any more.

## Certification amendment P5C-RATCHET-AMEND-14 — droid combat-action card capabilities (2026-12-14)

**Authority.** Owner direction of 2026-12-14 (Wave 5, confirmed in thread and recorded on PR #1201): five droid combat-action cards report an automated executor that does not exist, and a narrow protected draft is authorized to make their capabilities truthful. This is not authorization to add handlers or to mark GM/player-adjudicated rules executable.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/engine/combat/droid-combat-action-adapter.js` | modified | Aiming Accuracy, Turn and Burn, Sensor Link, Distracting Droid and Droid Shield Mastery cards change from `automationBoundary: 'runtime-helper'` (manualResolution false/unset) to `manualResolution: true`, `automationBoundary: 'guided'`. `CombatWorkflowRegistry` then routes them to the manual Use / Note handler instead of a handler for a `resolutionMode` that no code registers. |

Evidence: `tests/droid-action-card-capabilities.test.mjs` (failure-first: it fails on the pre-amendment adapter; also pins that no workflow handler is registered for the five descriptive resolution modes). **Not changed:** the other four droid cards (Shield Surge, Logic Upgrade: Skill Swap, Erratic Target, Damage Conversion) carry the same pattern and are listed for a follow-up decision; `resolutionMode` values, ruleData and requirements are untouched; no executor, rule or numeric behavior was added.

**AMEND-14 review follow-up (2026-12-14).** The owner review of #1216 found that the sheet's manual workflow debits one action of the card's `actionType`. Droid Shield Mastery (printed cost: two swift actions) and Turn and Burn (a move action, or a reaction plus a Force Point) therefore also set `spendAction: false` and state the cost the player must spend manually in the card description. No resource accounting or executor was added. Evidence: `tests/droid-action-card-economy.test.mjs` runs the real sheet methods and fails against the previous adapter; the other three cards keep their ordinary single-action debit.

## Feat-validator amendment P5C-RATCHET-AMEND-15 — Amendment 01 A3, `proficiency.armor` (2026-12-15; DRAFT pending owner approval)

**Authority.** Owner design approval of 2026-12-15 ("Claude may create a separate draft amendment implementing proficiency.armor in the existing contract
validator, with append-only certification declarations and the required Phase 5C governance evidence"). It is not authorization to merge; the
`phase-5c-ratchet-baseline-update` label and the final diff review belong to the owner. Number AMEND-15 is the next free number after AMEND-14 and may be renamed.

**Governance files changed:** `tools/phase-5c-ratchet/feat-contract-validator.mjs`, `tests/phase-5c-ratchet-feat-contracts.test.mjs` (contract-list assertion),
`data/audits/phase-5c-ratchet/executable-feat-declarations.json` (three appended entries; no existing entry changed). No protected runtime file, baseline hash,
registration, static patch or golden is changed.

**What it adds (parsed from the live readers):** contract `proficiency.armor`, carrier `abilityMeta.grants`, grant category `PROFICIENCY`, `proficiencyType` `armor`,
categories from `armorProficiencyRank` (light, medium, heavy), field read-set from `UnlockAdapter.processGrant` and `handleProficiency`. Loader guards fail if the
adapter stops routing PROFICIENCY grants, stops writing `_unlockGrants.proficiencies[type]`, or if `collectActorArmorProficiencies` stops reading the armor ledger.
Registry route check: a `proficiency.*` entry must use its contract's carrier.

**What it certifies:** the category grant effect of Armor Proficiency (Light), (Medium), (Heavy) (`OFFLINE_TESTED`, live sheet comparison still owed).
**What it does not certify:** any special equipment bonus other than the armor Fortitude equipment bonus (no other bonus is data-backed or proficiency-gated; for
example Stormtrooper armor's Perception bonus is `equipmentPerceptionBonus: 0`), retirement of the legacy `proficiencyGrants` carrier (blocked until Exotic
Weapon Proficiency is migrated), and the feat-name fallback in `collectActorArmorProficiencies`. The three feats stay NOT complete until those are resolved.

**Evidence.** `tests/feat-validator-amendment-a3-contracts.test.mjs` (new; converted from the failure-first spec of the Wave 6A audit, whose spec file is removed here),
`tests/armor-proficiency-grants-carrier.test.mjs`, `tests/armor-proficiency-feats.test.mjs`.

## Certification amendment P5C-RATCHET-AMEND-16 — ECG-003 Part A, `ModifierType.SPECIES` with `highestOnly` stacking (2026-12-15; DRAFT pending owner approval)

**Authority.** Owner confirmation of 2026-12-15 ("I confirm SPECIES: 'species' with highestOnly stacking. Claude may implement Part A in a separate draft protected amendment"), on top of
the 2026-12-05 approval in principle recorded under ECG-003. It is not authorization to merge; the `phase-5c-ratchet-baseline-update` label and the final diff review belong to the owner.

**Protected files changed (two):** (1) `scripts/engine/effects/modifiers/ModifierTypes.js` — `ModifierType.SPECIES: 'species'` and `STACKING_RULES.species: 'highestOnly'`; nothing else. (2) `scripts/engine/abilities/passive/passive-adapter.js` — `'species'` added to its hardcoded `validTypes` list (line 247) and its comment; nothing else. The second file was found while testing: PassiveAdapter keeps its own type list parallel to `ModifierType`, so Part A would have had no effect on Thick Skin's channel without it. **Finding recorded, not fixed:** that list also lacks `force`, `flanking` and `dexterityLoss`; deriving it from `ModifierType` is a cleanup candidate for a later amendment because it would widen what the adapter accepts. The ModifierTypes.js
file's existing exception entry (originally P5C-RATCHET-AMEND-01) is updated to the new exact content hash and now cites this amendment, keeping the previous hash and reference
(`previousSha256`, `previousApprovalRef`); passive-adapter.js gets a new exception entry. No registration, static patch or golden changes.

**Effect.** A ModifierEngine/PassiveAdapter modifier typed `species` is now valid (it was rejected with "Invalid modifier type 'species'") and the greatest applicable species bonus to
one calculation applies; a species bonus and an untyped bonus still stack. Skill-effect schemas that derive their type list from `ModifierType` now also accept `species`.

**Scope limits, stated so no certification claim outruns the evidence.** Part A does NOT make all species-bonus consumers stack correctly:
- `DefenseCalculator._sumPassiveStateDefenseModifiers` (Scion of Dorin's channel) still sums raw and ignores type. This is Part B, a general typed-stacking defect shown with
  morale bonuses (`tests/contract-gap-specs/defense-state-reader-typed-stacking.spec.mjs`, still failure-first); it needs its own amendment.
- Species trait defense bonuses (`_collectSpeciesDefenseBonus`, first non-zero source wins) and species skill bonuses (emitted untyped) are unchanged.
- No feat data is retyped here: Thick Skin stays `untyped` until this amendment is merged, then a data-only change retypes it (the adapter rejected the type before this change).

**Evidence.** `tests/feat-ecg003-species-type.test.mjs` (converted from the Wave 6A spec): the type and rule exist; Thick Skin typed species still gives +2; two species Fortitude bonuses give +2; species plus
untyped stack; Scion of Dorin is unchanged (+5 only against a natural hazard, never static). Existing: `tests/feat-m1c-passive-defense-family.test.mjs`, `tests/skill-engine-b1-contract.test.mjs`.

## Certification amendment P5C-RATCHET-AMEND-20 — F05-AMEND-QS, Quick Skill once-per-encounter recording (2026-12-16; DRAFT pending owner approval)

**Authority.** Owner direction of 2026-12-16 (Quick Skill implementation draft authorized after #1199, #1221 and #1223 integrated): use the Skill Engine and the encounter-use authority, one shared use per encounter across Take 10 and Take 20, no use consumed by a canceled or rejected check, elapsed-time adjustment table-adjudicated. Not authorization to merge; the `phase-5c-ratchet-baseline-update` label and final diff review belong to the owner. Number 20 is the next free after the reserved AMEND-17/18/19 and may be renumbered.

**Protected file changed (one):** `scripts/rolls/skills.js` — one call to `SkillEnforcementEngine.beginEncounterUse` (no new import, layer-ratchet neutral) before the Master of Movement spend and `RollCore.execute` (a refused use warns and returns null, spending nothing), and `encounterUse.release()` when Master of Movement is refused, in the roll `catch` and in the `!rollResult.success` branch. Its exception entry is updated to the new exact hash and cites this amendment, keeping `previousSha256`/`previousApprovalRef` (AMEND-01). Nothing else in the file changes.

**Unprotected files:** `scripts/engine/skills/skill-encounter-use.js` (new; asks `EncounterUseTracker.canUse`, records with `markUsed` before the roll, `release` calls `clearUse`), `scripts/engine/skills/rules/take-x-rule.js` (reports `result.encounterUse`).

**Behavior.** Quick Skill's use is reported when (a) Take 10 is permitted only because Quick Skill lifts the declared `rushed` fact (a Wary Sentries exception that also lifts it spends nothing), or (b) Take 20 is made with the declared fact `facts.quickSkill` (half-time alternative; requires the feat and a trained skill). Both alternatives share one key (`skill-quick-skill-<item id>`). Recorded and enforced only in a started combat (outside combat the table tracks it, same convention as Gearhead). Quick Skill is identified by its existing `TAKE_10_WHEN_RUSHED` declaration; `TAKE_20_HALF_TIME` stays a manual, unread declaration and the elapsed-time adjustment is table-adjudicated. No pack or canonical data changed.

**Not covered / limits.** A check that completes the roll but is later rejected at the table keeps the use (recorded at roll time, like Gearhead). Take 10 when rushed is only charged when `rushed` is declared. Live Foundry verification: LIVE_TEST_PENDING.

**Evidence.** `tests/skill-quick-skill-encounter-use.test.mjs` (failure-first: fails against the pre-amendment engine and caller); existing `tests/skill-take-x-feats.test.mjs`, `tests/feat-f05-followup-manual-closures.test.mjs`.


## Certification amendment P5C-RATCHET-AMEND-17 — ECG-003 Part B, typed stacking in the DefenseCalculator passive-state reader (DRAFT 2026-12-16)

**Authority.** Owner decision of 2026-12-16: Part B is prepared as a separate protected draft under the reserved id AMEND-17 (15 and 16 belong to the A3 and ECG-003 Part A drafts). It authorizes only the one protected file below, and no merge.

| Protected file | Change | Why it was necessary |
|---|---|---|
| `scripts/actors/derived/defense-calculator.js` | modified | `_sumPassiveStateDefenseModifiers` collected applicable PASSIVE/STATE defense modifiers as a raw sum, so two equal morale Will bonuses gave +4. It now builds the same allowed list and resolves it with `ModifierUtils.resolveStacking` (the authority `getContextualReflexBonus` already uses). A modifier with no type counts as untyped and keeps stacking. |

Unchanged: target matching, `isModifierAllowedInContext`, predicates, dodge isolation for flat-footed (`onlyDodge`), the static-sheet policy and the call sites. Evidence: `tests/feat-amend17-defense-state-typed-stacking.test.mjs` (failure-first until this change: two equal morale Will bonuses gave +4; the greatest of two morale bonuses applies; the atlatl/cesta gate is intact).

**Not claimed.** This fixes stacking only among modifiers read by this one state reader. Stacking between this reader and the other defense channels (adjustments, equipment, active effects, `getContextualReflexBonus`) is not asserted and remains an open cross-channel question. It does not certify species-bonus consumers, and it does not retype Thick Skin (that needs ECG-003 Part A to land first).

## Certification amendment P5C-RATCHET-AMEND-21 — declared cover/prone consumed in attack resolution (DRAFT, 2026-12-18)

**Authority and status.** The project owner requested completing the outstanding combat repair work on 2026-12-18. This is a draft implementation for final owner review, **not live Foundry certification or permission to merge without acceptance testing**. The earlier proposed amendment is superseded where its mechanical scope conflicted with this review.

| Protected file | Change | Guardrail |
|---|---|---|
| `scripts/combat/rolls/attacks.js` | `declaredTargetStatusFor`, `getTargetDefense`, `resolveTargetContext`, and pre-spend `rollAttack` Total Cover gate | Reuses `CombatStatusResolver` as the only declared-status authority; highest cover wins; prone follows selected attack branch; no state mutation, duplicated defensive-mode effect, or new bonus calculator. |

**Specific correctness safeguards.** Declared cover is read independently from optional contextual cover before the two are max-merged, preventing a contextual ordinary-cover value from hiding declared Improved Cover. Suppression zeroes only cover and leaves Dodge/Mobility/other contextual defenses and prone intact. A missing weapon/attack mode does not guess a ranged prone bonus. Both character and vehicle attack domains honor Total Cover before costs, subject to an explicit GM override or cover-suppressing context. The actual selected weapon and branch are propagated to `resolveTargetContext` for later hit resolution. Manual-target adjudication is unchanged.

**Previous protection:** `P5C-RATCHET-AMEND-13` at SHA-256 `5065e6b217b796f7873632e7a56cbcaac94c87e74d4cc8137e4d9cd102cdb42e`. The exception records both prior hash and reference, with an exact new SHA-256. The fixed baseline is not rewritten.

**Evidence:** `tests/combat-declared-status-attack-resolution.test.mjs` now exercises the actual attack resolver rather than skipping; `tests/class-command-cover.test.mjs` is adapted to the extended max-merge contract. The pre-spend guard receives an ordering assertion. `tests/phase-5c-ratchet-protected-contracts.test.mjs` admits only this exact-source amendment. CI and live Foundry acceptance are separate gates.

**Not yet certified:** live Foundry v13/v14 combat, active-effect double-counting on the Combat display, guide-projectile post-launch target state, and broad combat regression certification.

**AMEND-21 Total Cover follow-up:** Protected `scripts/combat/combat-status.js` now distinguishes ignoring a cover *bonus* from having line of effect. Declared Total Cover remains blocking even when an attack suppresses cover; an explicit GM override remains supported. Fixed baseline SHA-256 `488b2177c8c40a2f20f615a4056c7d979601188a9869105cd07673e4ed79c1ab`; exact-content exception SHA-256 `15244c7e394dab7e8210384c1ae7f898bac3e827492565955b70b43b35126fab`. Source evidence: `tests/combat-declared-status-attack-resolution.test.mjs`.

### AMEND-21 owner clarification — advisory spatial adjudication (2026-12-18)

The project owner explicitly directed that geometry, line of effect and spatial judgments are **advisory only** and adjudicated by the GM and players. Supersedes earlier AMEND-21 wording that automatically blocked attack resolution because Total Cover was declared. The combat status resolver now exposes `requiresAdjudication` rather than a hard attack lock. The attack pipeline shows an informational warning but does not cancel attack rolls, spend requests or resource operations for spatial reasons. Declared numerical cover and prone modifiers continue to apply to Reflex; the system does not infer those states from token placement, walls or LoS.

Protected exact-source fingerprints under AMEND-21: `combat-status.js` = `c03698cbfbb1b4ea885f06d630786cf0b58073403dba4ebd2bd8e0f824b45071`; `attacks.js` = `dbaca12201bfe20e61b20452ce527b74e038e971d8e0fe58b2c4c68fa8081832`. Original fixed baselines remain unchanged. The branch remains a draft; live Foundry certification belongs to the project owner.

### AMEND-21 — Command Cover uses declarations, never scene geometry

The owner explicitly barred geometry/spatial computation. The previous `class-command-cover.js` measured token positions, grid sizes, elevation and disposition, and therefore violated the advisory-only tactical policy. It now applies the printed Command Cover cap using only an explicit `combatStatus.commandCoverAdjacentAllies` count set in the Combat panel (shared actor status flag via ActorEngine). No declaration means zero bonus; a player/GM can update the count as tactical circumstances change. No adjacency or range is inferred. `sceneCommandCoverBonus` remains as a deprecated compatibility alias that reads declarations, never the canvas. These bonuses are cover bonuses: they do not stack with other cover and are suppressed only when an attack ignores cover.

Protected hashes (AMEND-21): `scripts/engine/combat/class-command-cover.js` `8bec909057381b15bf5797e0346420a450fe795dba508f916a354f9ec9fc0179`; `scripts/combat/combat-status.js` `f5c0ff42881d91c7f8a843fb530965ae2ad18378faf1a4b7564c178c5d524d59`; `scripts/combat/rolls/attacks.js` `653b886a105677da937694259757c5d572d6b00dacd0712b31256c5a1ae60eed`. Fixed baseline hashes are retained. `tests/class-command-cover.test.mjs` exercises cap, absent/invalid declarations, eligibility and source contract.

**AMEND-21 resolved option flags follow-up:** The canonical `rollAttack` now passes `CombatOptionResolver.collectAttackModifiers` output to `resolveTargetContext`. The shared `isSuppressCoverContext` reads the resolved `flags['suppresses.coverBonus']` / `flags['suppresses.cover']` fields, removing numeric declared and Command Cover as requested by the published option. Prone and other independent Reflex contributions remain; Total Cover remains GM/player advisory. Ratchet exceptions are exact-content for `scripts/combat/rolls/attacks.js` (`b54b1d65d778981b72086db807298c6672496461a307e0db28f5bc7f20121bad`) and `scripts/combat/combat-status.js` (`0d7a48694bc624ca92d18c1e455c58187bccedeb90039a16a365d9e47f4c6fa7`).


## Certification amendment P5C-RATCHET-AMEND-22 — shakedown corrections in protected files (APPROVED, 2026-12-21)

**Authority.** The project owner approved this amendment on 2026-12-21, in the consolidated shakedown PR session. The proposal and evidence are in `docs/audits/proposed-p5c-ratchet-amendment-22.md`. Approval covers these exact contents; live Foundry acceptance is a separate gate.

**Protected files changed (four).** Each exception entry carries the new exact hash plus `previousSha256` and `previousApprovalRef`.
- `scripts/actors/derived/derived-calculator.js`: the skill ledger indexes `skill.<display name>.untrained_competence` by canonical skill key and consumes it only while the skill is untrained. This is the Occupation +2 competence bonus (Yarek: Endurance 2→4, Ride 2→4, Treat Injury −1→+1). The legacy `occupationBonus` flag applies only when no canonical modifier exists, so the bonus is never applied twice. `speciesSource` is passed through for display.
- `scripts/actors/derived/defense-calculator.js`: `_collectSpeciesDefenseBonusDetail` adds a display provenance label. The values and `_collectSpeciesDefenseBonus` are unchanged.
- `scripts/engine/effects/modifiers/ModifierEngine.js`: the occupation source label "<profession> — Occupation" (display only).
- `scripts/rolls/roll-config.js`: the ability pre-roll dialog accents use the established `--swse-ability-*` palette (presentation only).

**Evidence.**
- `tests/occupation-untrained-competence-ledger.test.mjs` (failure-first).
- `tests/unified-misc-column.test.mjs`.
- `tests/ability-check-pre-roll-dialog.test.mjs`.
- Existing `tests/defense-calculator-species-bonus-hoist.test.mjs`.


## Certification amendment P5C-RATCHET-AMEND-23 — Damage Threshold and Speed provenance for the unified Misc display (APPROVED, 2026-12-22)

**Authority.** The project owner approved this amendment on 2026-12-22, conditionally. Both conditions were met before the hashes were recorded:
- `system.derived.speedContributions` is reset on every computation, so removing a speed-granting ability leaves no stale contribution;
- the override provenance reports the effective change after the existing zero floor (Speed 1 with −3 requested reports −1).

Approval covers presentation provenance only. It does not authorize changes to the Damage Threshold formula, movement rules, stacking, or resource calculations. Proposal: `docs/audits/proposed-p5c-ratchet-amendment-23.md`.

**Protected files changed (two).**
- `scripts/actors/derived/derived-calculator.js`, on top of AMEND-22:
  - `defense.damageThreshold` and `speed.base` join the per-source modifier breakdown;
  - `system.derived.damageThresholdParts` records the terms already summed;
  - `system.derived.speedContributions` is reset every computation and filled from the override callback.
- `scripts/engine/abilities/passive/derived-override-engine.js`: `apply()` takes an optional read-only `onApplied` callback, and `_applyToTarget` returns the effective applied change. Applied values and floors are unchanged, and no derived state is written outside `scripts/actors` (A-03).

**Evidence.** `tests/unified-misc-column.test.mjs` covers:
- Damage Threshold reconciles (Yarek 15);
- a speed override is recorded;
- removing the talent resets the contributions;
- the clamped delta is reported as −1 and the Misc reconciles.

Existing DerivedCalculator and override-engine suites pass unchanged.

**Not covered.** The armor and encumbrance speed-penalty gap is a separate mechanical amendment: see `docs/audits/proposed-mechanical-amendment-speed-penalties.md`.

## Certification amendment P5C-RATCHET-AMEND-24 — Movement and encumbrance per owner rulings SPD-RD-001..003 (APPROVED, 2026-12-22)

**Authority.** The project owner approved the mechanical direction and protected-file scope on 2026-12-22, conditionally. Hashes were recorded only after the conditions were met:
- published size multipliers (fine ×0.01 … huge ×5, gargantuan ×10, colossal ×20) on all three thresholds;
- heavy load begins at or above (Str/2)² (Str 12: 36 kg is heavy);
- −10 to the seven skills kept while overloaded (SPD-RD-003);
- Juggernaut (proficient) negates any armor's restriction, light armor included, never carried weight;
- overloaded: no move action and no Run, 1 square per round as a full-round action; over the strained lift: identified as exceeding carrying capacity, not an overloaded carry;
- other printed movement modes reduced by the same rule; a heavy load blocks flying.

This amendment **changes gameplay calculations**. Proposal and evidence: `docs/audits/proposed-p5c-ratchet-amendment-24.md`.

**Protected files changed (two).**
- `scripts/actors/derived/derived-calculator.js` (on top of AMEND-23): `system.derived.speed` is seeded from `resolveMovement (scripts/engine/encumbrance/EncumbranceEngine.js, via ModifierEngine.resolveMovement)` before DERIVED_OVERRIDE abilities add to it. It records `runMultiplier`, `canRun`, `canFly`, `overloaded`, `exceedsCapacity`, `restriction`, `altModes`, `altModesBase` and `blockedModes`, and the resolver's provenance in `speedContributions`.
- `scripts/engine/effects/modifiers/ModifierEngine.js` (on top of AMEND-22): the wrong, never-applied armor and encumbrance `speed.base` modifiers are removed. Encumbrance skill penalties and Dexterity loss follow the corrected load state. A one-line `resolveMovement` delegate lets DerivedCalculator reach the resolver over existing dependency edges, so the architecture ratchet stays within its limits.

**Evidence.** `tests/spd-rd-001-movement-encumbrance.test.mjs` (9 tests, through the real DerivedCalculator). Updated to the rulings: `talent-f14-armor-talents`, `talent-f14-equipment-talents`, `equipment-weight-convergence`, `unified-misc-column`.

**Not covered (recorded in the register).**
- Hover and glide are not treated as flying under a heavy load (SPD-RD-004).
- Species with no printed land speed (SPD-LIM-001): **closed 2026-12-22**, outside the protected files. The synchronous actor mirror (`character-actor.js`), the single writer of that speed state, applies the same resolver to the printed modes.

## Certification amendment P5C-RATCHET-AMEND-25 — Take 10 Initiative roll evaluation (APPROVED, 2026-12-22)

**Authority.** The project owner approved the protected change in PR #1262 on 2026-12-22.

**Protected file changed (one).**
- `scripts/engine/combat/SWSEInitiative.js`: the deterministic Take 10 chat roll calls `Roll#evaluate()` without the removed `async` option. No mechanical change.

**Evidence.** The rolling suite; no dedicated runtime test exists, and live Foundry verification is outstanding.

## Certification amendment P5C-RATCHET-AMEND-26 — FC-001 damage-application receipts only after confirmed application (APPROVED, 2026-12-29)

**Authority.** The project owner approved the amendment on 2026-12-29: id assigned, Option 1, legacy receipts fail closed. Text and evidence: `docs/audits/proposed-p5c-ratchet-amendment-26.md`.

**Protected file changed (one).**
- `scripts/ui/chat/chat-interaction-bridge.js` (on top of AMEND-01; the exception carries `previousApprovalRef`): `handleApplyDamageButton` writes a receipt only after `DamageSystem.applyPacketToActor` confirms the application (non-null, `success` not `false`); failed applications stay retryable; selected tokens are keyed by actor uuid (`<weapon>:selected:<uuid>`), deduplicated before applying; partial failures keep their successes; a legacy `<weapon>:selected` receipt fails closed with a GM-reconciliation message; the targeted-path key is unchanged. If the receipt cannot be saved after damage landed, the bridge warns that damage may already have applied and must be reconciled before retrying (no exactly-once claim). `damage-system.js` is untouched.

**Evidence.** `tests/fc001-damage-receipt.test.mjs` (15 cases through the real handler; 10 fail on main's bridge), `tests/phase4-damage-application-receipt.test.mjs` (static, updated). This does not fix FC-029 (Force power spend) or FC-003 (unowned-actor writes). Live Foundry verification is outstanding.

## Certification amendment P5C-RATCHET-AMEND-27 — FC-085 Second Wind swift action and own-turn rule (APPROVED, 2026-12-29)

**Authority.** The project owner approved the amendment on 2026-12-29 (code-owner review and governance label are applied separately by the owner). Full record: `docs/audits/proposed-p5c-ratchet-amendment-27.md`.

**Protected files changed (two).**
- `scripts/engine/combat/SecondWindRules.js`: the nonexistent `combatant.resources.swift` read is removed; in a started combat a swift Second Wind is refused unless it is the character's own turn (the actual combatant is identified, including unlinked token identity); a started combat with no current combatant refuses.
- `scripts/governance/actor-engine/damage-condition-orchestration.js`: `applySecondWindImpl` spends the rule-supplied action cost through the V2 action-economy tracker before any write; a refused spend changes neither HP nor uses; a failed HP/uses write refunds the spend.

**Evidence.** `tests/fc085-second-wind-swift-action.test.mjs` (OFFLINE VERIFIED, LIVE VALIDATION PENDING).

## Certification amendment P5C-RATCHET-AMEND-28 — FC-083 personal energy shields and droid generator threshold (APPROVED, 2026-12-29)

**Authority.** The project owner approved the amendment on 2026-12-29 (code-owner review and governance label are applied separately by the owner). Full record: `docs/audits/proposed-p5c-ratchet-amendment-28.md`. Rulings SH-1 to SH-7 (owner 2026-12-29).

**Protected files changed (five).**
- `scripts/actors/derived/derived-calculator.js`: a worn, active personal energy shield item projects read-only `derived.shield` (the item stays the SR authority; no editable actor SR); several SR sources or an unresolved shield operation project an adjudication flag.
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js`: personal shields stop only energy/sonic damage by declared type (no alias expansion) and lose 5 SR only when qualifying damage exceeds SR; a droid shield generator loses 5 at damage equal to or greater than SR; unresolved cases return an adjudication result.
- `scripts/engine/combat/damage-mitigation-manager.js`, `scripts/engine/combat/damage-component-mitigation.js`: an adjudication result stops mitigation (all-zero outcome); component SR distribution is limited to qualifying components.
- `scripts/governance/actor-engine/damage-condition-orchestration.js`: unresolved mitigation stops automatic application; item-SR depletion is written to the shield item through ActorEngine with settlement evidence (not atomic, not exactly-once).

**Evidence.** `tests/fc083-shield-*.test.mjs` (OFFLINE VERIFIED, LIVE VALIDATION PENDING).

**Owner corrections (2026-12-30), unprotected files only (`armor-data-resolver.js`, `armor-usage-resolver.js`, `InventoryEngine.js`; the five protected files above are unchanged).**
- The published SR band decides a shield's class (5-10 light, 15-20 medium, 25+ heavy). A stated class that contradicts its band (for example SR 25 labeled Light) is a conflict and is never honored silently; a nonstandard rating needs a GM determination even if a class is stated. No source-verified exception data exists in the shipped shields (all six match their band), so none is honored; a verified exception is represented by an explicit GM override.
- Activation of an unresolved shield is refused before any swift action, charge or write. A GM determination is stored in the separate item flag `shieldClassDetermination` (class, stated class, published class, GM, time, and the Shield Rating it was made for); the item's own class and rating are never rewritten. A changed rating invalidates the determination.
- An already-active unresolved shield is kept active with its SR. It is neither proficient nor nonproficient: no -5 Reflex and no Dex loss is applied, and `resolveArmorUsageEffects().unresolvedShieldClass` lists it. `projectPersonalShield` projects an adjudication (`shield-class-unresolved`), so the existing mitigation layer stops automatic damage settlement. After the GM reconciles, the required class and the wearer's actual proficiency feats decide the published penalties.
- Not built (needs a protected attack-side amendment, not drafted without owner direction): halting an attack roll against the Reflex Defense of a wearer whose active shield class is unresolved. Until then the Reflex Defense is computed without a fabricated penalty and the unresolved state is visible in the usage result and the damage stop.


**Owner correction 2026-12-30: refused damage settles nothing (extended scope, needs Doc's final review).** A refused, blocked or adjudication-required damage result (ActorEngine `adjudicationRequired`) must settle nothing: no damage threshold on raw damage, no condition-track shift, no on-hit riders, status, stun, weapon control, poison or recurring damage, no vehicle subsystem escalation, no damage receipt, no `swse.attack-resolved` / `swse.damage-applied` / `swse.coupDeGrace` event or talent hook; the GM can still apply the damage after reconciling (the button stays retryable, no receipt is written). ActorEngine already refused correctly; the callers read the refusal as applied (`SWSEActorBase.applyDamage` and `DamageEngine.applyDamage` returned `success:true`). Carried through as follows. Unprotected: `scripts/actors/base/swse-actor-base.js` (returns `success:false`, `adjudicationRequired`), `scripts/engine/feats/grapple-expanded-runtime-patches.js` (Bone Crusher ignores refused damage). Protected, added to the AMEND-28 manifest exceptions (`previousSha256` = baseline, or the AMEND-30 hash for the chat bridge): `scripts/engine/combat/damage-engine.js` (reports the refusal), `scripts/combat/damage-system.js` (returns before queuing recurring damage or posting a "takes N damage" notice), `scripts/engine/combat/CombatEngine.js` (`resolveAttack` stops after refused damage and returns a `CombatWorkflowResult` `adjudicated` outcome; covers the hit, Coup de Grace and vehicle subsystem-escalation paths), `scripts/engine/combat/recurring-damage-engine.js` (a refused tick keeps the instance), `scripts/engine/combat/subsystems/vehicle/vehicle-collisions.js` (no threshold, CT shift or escalation after refused damage), `scripts/ui/chat/chat-interaction-bridge.js` (Apply Damage treats the refusal as not applied; the effect-only Apply Effects action is blocked with a GM notice while the target has an active personal shield whose class is unresolved). The hit/miss decision (`attacks.js`) is untouched and belongs to AMEND-39. **Review defect fix (independent review):** the `adjudicated` refusal envelope nested the attack data in `payload`, but its only caller, `SWSECombat.rollAttack` (`scripts/combat/systems/enhanced-combat-system.js`, added to the AMEND-28 exceptions, `previousSha256` = baseline), read `hit`, `context`, `damageRoll` and `damageApplied` at the top level, so `_createAttackCard` threw on `hitContext.defenseValue` and the player saw an error instead of a GM-decides card. `CombatEngine.resolveAttack` now also carries the legacy fields at the top level (`hit` null, `adjudicated` true, `context`, `attackRoll`, `damageRoll`, `damage`, `damageApplied` 0, `attacker`, `target`, `weapon`; the same names as the AMEND-36 size-unresolved envelope), and `rollAttack` / `_createAttackCard` show `GM ADJUDICATES: <reason>` with no HIT/MISS claim, critical line or Roll Damage button, nothing settled and no resource spent. `DamageEngine.applyDamage` reports a genuine thrown exception as `Damage failed: <message>` (not `adjudicationRequired`), and `resolveAttack` uses the adjudication reason only for `adjudicationRequired` results. Exhaustive caller grep: the only code that reads `resolveAttack` results is `SWSECombat.rollAttack`; `CombatEngine.executeCoupDeGrace` discards the result and `SWSECombat.rollFullAttack` / `combat-action-bar.js` ignore the returned fields. Evidence: `tests/refused-damage-settles-nothing.test.mjs` cases 7, 7b, 8, 8b (OFFLINE VERIFIED, LIVE VALIDATION PENDING).

**Owner correction 2026-12-30, message leaks (extended scope, same amendment).** Callers that told the table refused damage had landed now read the engine result and report "damage refused, GM adjudication required" (shared reader `scripts/utils/damage-refusal.js`, unprotected, new). Additional protected files, added to the AMEND-28 manifest exceptions: `scripts/combat/rolls/damage.js` (`applyDamage` notice; previous AMEND-04 hash kept as `previousSha256`), `scripts/combat/damage-system.js` (`applyToSelected` and the Apply Damage dialog; exception hash updated), `scripts/engine/combat/damage-timing-rider-adapter.js` (`applyDamage` reports a refusal, no applied riders; previous hash = baseline). Unprotected: `scripts/apps/damage-app.js`, `scripts/engine/feats/grapple-feat-actions.js` (Knock Heads, Slammer), `scripts/engine/talent/sith-talent-actions.js` (Dark Healing, Dark Healing Field, Channel Aggression, Affliction: refused damage grants no healing, returns the Force Point, keeps the affliction pending), `scripts/engine/vehicles/vehicle-ion-bomb-service.js`, `scripts/engine/vehicles/vehicle-mine-service.js`, `scripts/sheets/v2/vehicle-sheet/vehicle-weapon-ops.js`, `scripts/engine/poison/poison-engine.js`, `scripts/holonet/subsystems/gm-combat-recovery-service.js`. Force Slam is not changed (FORCE-SLAM-REFUSED-DAMAGE-001, `DEFERRED_RULES_REVIEW`). Test: `tests/refused-damage-messages.test.mjs`. OFFLINE VERIFIED, LIVE VALIDATION PENDING.

**Owner ruling 2026-12-30, GM clear takes back every restored cost (all or nothing; no protected file changed).** `scripts/utils/damage-refusal.js` `clearHeldOperation` now reclaims every cost the refusal restored: the Force power suite use (spent/discarded again), the refunded Force Point (charged again through the Force Point authority, finalized last), and for Dark Healing the debited standard action (debited again only within the same combat turn it was returned in; later the action economy has already reset and the expiry is recorded). If any step cannot be confirmed the earlier steps are undone, nothing changes and the operation stays pending. The clear is serialized per actor and key and re-reads the held record inside, so a second clear is a no-op and charges nothing. Limitation: serialization is per client; two GMs on different clients clicking within the same instant are narrowed by the re-read and a pre-commit identity check but not eliminated (no cross-client lock exists). Operation ids now carry a random suffix so two operations in the same millisecond cannot share an identity. Unprotected files: `damage-refusal.js`, `contracted-force-point.js` (exposes the debited action handle), `sith-talent-actions.js` (records the returned action). Test: `tests/held-operation-gm-clear.test.mjs`. OFFLINE VERIFIED, LIVE VALIDATION PENDING.

## Certification amendment P5C-RATCHET-AMEND-30 — droid size in the chat bridge never produces invented damage (APPROVED TO IMPLEMENT, 2026-12-29)

**Authority.** The project owner approved droid draft B on 2026-12-29 ("build it after PR #1333, using a separate amendment and manifest exception"). Text and evidence: `docs/audits/proposed-p5c-ratchet-amendment-30.md`. Stacked on AMEND-26; not part of AMEND-26 to 29.

**Protected file changed (one).**
- `scripts/ui/chat/chat-interaction-bridge.js` (on top of AMEND-26; the exception carries `previousApprovalRef`): an actor with no recorded size has no size; size-scaled droid-part damage resolves only from the printed table for the known size; with no printed value no weapon is built, nothing is rolled or applied and the Size Unresolved notice is shown. Fixed published damage is unchanged.

**Evidence.** `tests/droid-size-amend-b-chat-bridge.test.mjs` (6 cases through the real roll-damage handler; all 6 fail on the AMEND-26 bridge, which rolls 1d6 for every droid). No FOUNDRY_TESTED claim.

## Certification amendment P5C-RATCHET-AMEND-29 — Combat workflow outcome-status contract (APPROVED, 2026-12-29)

**Authority.** Project owner (amendment approved 2026-12-29; code-owner review and governance label are applied separately by the owner). Full record: `docs/audits/proposed-p5c-ratchet-amendment-29.md`.

**Protected files changed (two).**
- `scripts/engine/combat/workflow/combat-workflow-result.js`: the five outcome statuses (resolved, adjudicated, manual, refused, cancelled); only `resolved` claims an applied effect.
- `scripts/engine/combat/workflow/combat-workflow-registry.js`: every handler return is classified into one status; a null, false, failed or skipped result is refused, never a success envelope.

**Evidence.** `tests/combat-workflow-outcome-status.test.mjs` (OFFLINE VERIFIED, LIVE VALIDATION PENDING).

## Certification amendment P5C-RATCHET-AMEND-38 — published "cannot be flanked" protections are enforced (APPROVED TO IMPLEMENT, 2026-12-30)

**Authority.** The project owner approved implementation now (flanking decision 4, 2026-12-30); code-owner review and the governance label are still owed. Design: `docs/audits/post-1294/flanking-authority-design.md` (PR 1345). This is the first slice of the flanking program and is independent of AMEND-37.

**Protected files changed (three) and added (one).**
- `scripts/engine/combat/combat-roll-math.js`: `getFlankingPrevention()` reads `RULES.CANNOT_BE_FLANKED` from the canonical rule snapshot; `resolveAttackBonus()` withholds FLANKING-typed situational contributions against a protected defender and lists them in the ledger as withheld. A GM or player position declaration cannot override it.
- `scripts/rolls/roll-config.js`: preview text only; the Flanking control says the selected target cannot be flanked. No number is computed in the dialog.
- `scripts/engine/abilities/ability-execution-coordinator.js`: one registration call, and the registration cache key now includes `publishedRules`.
- New `scripts/engine/abilities/passive/published-rule-passive-adapter.js`: registers published stock-creature rules carried as data (`flags.foundryvtt-swse.publishedRules`) through the existing passive pipeline. Allowlist of exactly one rule type, `CANNOT_BE_FLANKED` (the owner approved this rule, not a general mechanism); every other type is ignored. No actor-name matching and no text parsing.

**Data (not protected).** `packs/droids.db` Wanderer Scout Surveyor Droid ("360-Degree Vision ... cannot be Flanked") and `packs/beasts.db` Watch-Beast ("Defensive Awareness") each gain one `publishedRules` entry, as do the duplicate Watch-Beast in `packs/npc.db` and Durge (`packs/npc.db`, `packs/heroic.db`), whose embedded Uncanny Dodge II items are stripped copies that carry no executable rule. The Uncanny Dodge II talent record already carried the rule. Kissai and Massassi gain Uncanny Dodge II only as a once-per-encounter reaction, so they are not given an always-on rule.

**Scope note.** Today only the +2 flanking bonus is withheld, because no other flanking-dependent benefit exists in code yet (the talents are paused). Anything AMEND-37 or later work adds that depends on a successful flank must call `getFlankingPrevention()`.

**Not changed.** The live +2 still comes from the manual Flanking checkbox; confirmation, declaration sources and benefit-negation (Watch Your Back, FLANK-RQ-002) stay with AMEND-37. Talents that depend on a successful flank are not implemented (paused), so there is nothing of theirs to suppress yet.

**Evidence.** `tests/flanking-prevention-published-creatures.test.mjs` (6 cases, real pack records, real attack resolution; the first protected-defender assertion fails on main). OFFLINE VERIFIED, LIVE VALIDATION PENDING. Open: whether stock actors materialised in Foundry keep `flags.foundryvtt-swse.publishedRules` (static trace says flags are kept, as `beastData` is; runtime probe needed).

## Certification amendment P5C-RATCHET-AMEND-37 — flanking is resolved per attack; a declaration counts only when an authenticated GM confirms it (SLICE 1, APPROVED TO IMPLEMENT, 2026-12-30)

**Authority.** The project owner ruled on 2026-12-29/30: declared-only flanking (no token geometry); GM confirmation before an unverified declaration contributes; an authenticated GM declaration is itself confirmation; the published +2 melee flanking is independent of the optional house rule. Draft and design: `docs/audits/post-1294/amendment-flanking-DRAFT.md`, `flanking-authority-design.md` (PR 1345). Stacked on AMEND-38. Code-owner review and label still owed.

**Protected files changed (four).**
- `scripts/engine/combat/combat-option-resolver.js`: `resolveFlankingState()`, one pure resolver. Order: declared, eligible (melee, character scale), defender protection, confirmation. A GM confirmation never overrides a cannot-be-flanked defender.
- `scripts/engine/combat/combat-roll-math.js`: `resolveAttackBonus()` consults the resolver per attack; only a CONFIRMED declaration contributes; a withheld one stays in the ledger with its reason; `flags.flanking` carries state and source (`gm-confirmed` or `player-declared`).
- `scripts/rolls/roll-config.js`: preview text only. No number is computed in the dialog.
- `scripts/combat/rolls/attacks.js`: vehicle and starship attacks drop FLANKING contributions.

**Behavior change.** A player's flanking declaration yields no +2 until an authenticated confirmation path exists (WP-41, not built here); the attack itself still resolves normally and the dialog says why. An authenticated GM user's declaration gives +2 with source `gm-confirmed`.

**Not in this slice.** Declaration provenance beyond the two sources, the confirmation route, benefit negation (Watch Your Back, FLANK-RQ-002), damage-side and talent contributions (FLANK-RQ-001/003/004 and the feat/talent pause), retirement of the unreachable flanking code, defender-side "is flanked" facts.

**Evidence.** `tests/flanking-declaration-confirmation.test.mjs` (9 cases; the player-declaration case fails on AMEND-38). `attack-bonus-math-integrity` updated: its flanking block now runs as a GM user. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
## Certification amendment P5C-RATCHET-AMEND-31 — size-dependent operations refuse when the actor has no recorded size (APPROVED TO IMPLEMENT, 2026-12-29; first slice)

**Authority.** The project owner approved droid draft C on 2026-12-29 (strict fail-closed semantics; production-path tests; minimal protected changes). Text, scope and the part-2 boundary: `docs/audits/proposed-p5c-ratchet-amendment-31.md`.

**Protected files changed (seven).** `scripts/engine/combat/threshold-engine.js`, `scripts/engine/combat/combat-stat-rules.js`, `scripts/engine/combat/grapple-legality-engine.js`, `scripts/engine/combat/unarmed-attack-helper.js`, `scripts/engine/combat/dual-wield-combat-shape-resolver.js`, `scripts/items/weapon-branch-resolver.js`, `scripts/combat/utils/combat-utils.js`. Each exception carries `previousSha256` (baseline).

**Evidence.** `tests/droid-size-amend-c-size-readers.test.mjs` (7 cases; all fail on main). No FOUNDRY_TESTED claim.

## Certification amendment P5C-RATCHET-AMEND-34 — starship authorities return structured success/failure results (APPROVED, 2026-12-30)

**Authority.** The project owner approved the FC-030 vehicle authority feedback amendment on 2026-12-30 (structured success/failure responses; no unverified house-rule action costs, skill checks or repair expenses; every caller of a changed return value updated in the same change). Draft: `docs/audits/post-1294/wave20/amendment-34-FC030-vehicle-authority-feedback-DRAFT.md`. Register: `FC030-HOUSERULE-COSTS` stays `DEFERRED_RULES_REVIEW`.

**Contract.** Each state-changing method returns a `CombatWorkflowResult` (AMEND-29): success is `resolved` with `ok:true` and the existing payload; a refusal is `refused` with `ok:false`, a stable `reason`, a human `message` and, when the authority already showed a notification, `notified:true`. A refusal writes nothing, spends nothing and posts no success card. Reasons: `NOT_A_VEHICLE`, `RULE_OFF`, `DESTROYED_NEEDS_DRYDOCK`, `NOTHING_TO_REPAIR`, `UNKNOWN_MANEUVER`, `UNKNOWN_ORDER`, `OVER_BUDGET`, `INVALID_POWER_LEVEL`, `SAME_SYSTEM`, `AT_MINIMUM`, `AT_MAXIMUM`, `INVALID_ZONE`, `OVER_CAPACITY`, `NEGATIVE_VALUE`. No action cost, Mechanics DC or repair expense is added or changed.

**Protected files changed (six).** `scripts/engine/combat/starship/subsystem-engine.js` (`repairSubsystem`; no new gate, unchanged side effects), `scripts/engine/combat/starship/vehicle-turn-controller.js` (`startTurn`, `advancePhase`, `skipPhase`; advancing past the last phase still runs `endTurn`, clearing `crewActed`, and resolves `{ok:true, phase:null, turnEnded:true}`), `scripts/engine/combat/starship/enhanced-pilot.js` (`setManeuver`, `attemptTrickManeuver` honors a refusal), `scripts/engine/combat/starship/enhanced-commander.js` (`issueOrder`, `battleAnalysis` honors a refusal), `scripts/engine/combat/starship/enhanced-engineer.js` (`allocatePower`, `reroutePower`, `attemptRepair` honors a `repairSubsystem` refusal), `scripts/engine/combat/starship/enhanced-shields.js` (`redistribute`, `focusShields`, `equalizeShields`). Each exception carries `previousSha256` (baseline). `CombatEngine.js` is not edited: `startVehicleTurn` and `advanceVehiclePhase` are pass-throughs.

**Callers migrated (unprotected).** `scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js` (reads the result and notifies `message` on a refusal), `scripts/sheets/v2/vehicle-actor-sheet.js` (run table returns a `MISSING_TARGET` refusal instead of a bare falsy value).

**Evidence.** `tests/vehicle-authority-feedback-fc030.test.mjs` (failing first; includes the endTurn/crewActed parity regression; all pass), `tests/vehicle-authority-result-callers-fc030.test.mjs` (caller registry; fails if a caller treats a result as boolean/null or discards it), `tests/vehicle-optional-rules-isolation.test.mjs`, `tests/vehicle-rule-controls-fc030.test.mjs`. OFFLINE VERIFIED, LIVE VALIDATION PENDING; no FOUNDRY_TESTED claim.

## Certification amendment P5C-RATCHET-AMEND-36 — unresolved size is never an invented size term (FC-028/FC-144 part 2, PENDING FINAL REVIEW)

**Authority.** The project owner required the remaining invented size modifiers to be eliminated (2026-12-29). Design route A was selected by the coordinator and may be changed by the owner at review. Text and evidence: `docs/audits/proposed-p5c-ratchet-amendment-36.md`.

**Protected files changed (thirteen).** `scripts/engine/combat/combat-stat-rules.js`, `scripts/engine/combat/threshold-engine.js`, `scripts/engine/combat/grapple-legality-engine.js`, `scripts/engine/combat/CombatEngine.js`, `scripts/engine/combat/weapon-control-effects.js`, `scripts/combat/rolls/attacks.js`, `scripts/combat/rolls/enhanced-rolls.js`, `scripts/combat/utils/combat-utils.js`, `scripts/combat/systems/enhanced-combat-system.js`, `scripts/combat/systems/grappling-system.js`, `scripts/rolls/roll-config.js`, `scripts/actors/derived/defense-calculator.js`, `scripts/actors/derived/derived-calculator.js`: sizeUnresolved markers on Reflex, damage threshold and grapple; no defense value or verdict (GM adjudication) for an attack against an incomplete Reflex; the Grapple bonus is refused when incomplete; no Medium reach or Medium default size.

**Evidence.** `tests/droid-size-amend-d-derived-sizes.test.mjs` (OFFLINE VERIFIED, LIVE VALIDATION PENDING). FC-028 and FC-144 stay PARTIALLY_FIXED until the follow-up covering `CombatEngine` and the legacy attack paths.

## Certification amendment P5C-RATCHET-AMEND-39 — attacks against a Reflex made incomplete by an unresolved shield class are GM-adjudicated (PENDING OWNER REVIEW)

**Authority.** Build requested by the project owner on 2026-12-30 from the draft `docs/audits/post-1294/wave20/amendment-39-shield-class-attack-stop-DRAFT.md` (step 5 of the final review of PR 1347). The governance label, code-owner review and merge approval are NOT yet applied. Stacked on PR 1360 (AMEND-36) and PR 1347 (AMEND-28); it adds no second path and no damage pipeline.

**Ruling implemented (binding in the draft).** An already-active shield whose class is unresolved stays active, keeps its SR, and fabricates no -5 Reflex or Dex loss. Automatic attack and damage resolution against that wearer's Reflex halts until a GM reconciles. The attack is routed to the existing AMEND-36 adjudicated outcome (`hit: null`, `adjudicated: true`, status `adjudicated`, no effect applied, no resource spent). After reconciliation the normal calculators apply the published benefits and penalties. No stored state.

**Protected files changed (nine).**
- `scripts/engine/combat/combat-stat-rules.js`: `reflexIncompleteReasons`, `isReflexIncomplete`, `isReflexDefenseIncomplete` (the single shared predicate: `sizeUnresolved || incomplete`; reasons `size-unresolved` and `shield-class-unresolved` from `resolveArmorUsageEffects().unresolvedShieldClass`).
- `scripts/actors/derived/defense-calculator.js`: marks the derived Reflex `incomplete` / `incompleteReasons`; no number changes.
- `scripts/actors/derived/derived-calculator.js`: forwards `sizeUnresolved`, `incomplete`, `incompleteReasons` into `system.derived.defenses.reflex` (the AMEND-36 marker was previously not forwarded, so the target picker never saw it).
- Readers switched from the size-only check to the shared predicate: `attacks.js`, `enhanced-rolls.js`, `combat-utils.js`, `CombatEngine.js`, `weapon-control-effects.js`, `roll-config.js`.

Unprotected: `droid-size-presentation.js` (`reflexIncompleteNotice`), `PanelContextBuilder.js` and `defense-breakdown-tooltip.hbs` (reason display). Each exception carries `previousSha256` and `previousApprovalRef`.

**Evidence.** `tests/amend-39-shield-class-attack-stop.test.mjs` (9 cases, including a registry that fails the build for a reader using a size-only guard). OFFLINE VERIFIED, LIVE VALIDATION PENDING. No FOUNDRY_TESTED claim.

**AMEND-39 follow-up: hit-consumer audit (PR 1363).** Condition: no irreversible on-hit effect may fire from an attack resolved against an unresolved shield class (null verdict). One further protected edit: `scripts/combat/rolls/attacks.js` (exception `previousSha256` 8ae6c19e01315ebd4beb12119d0302c63b69a30677175ed1f9313055d42bd94b, new 49b7d1790fe6bc397ba66a5cc567b8bcf2339eb43b34eec5ced1534463a62d5d). Why: the guided-projectile follow-up called `VehicleProjectileService.resolve(..., { hit: isHit === true })`, so a null verdict was recorded as a miss and a second "miss" self-destructed the projectile (an `ActorEngine.updateActor` write). It now resolves only for a true/false verdict. Unprotected: `vehicle-ion-bomb-service.js` (a target with an incomplete Reflex is not decided by the number; no damage packet). Tests: `amend-39-guided-projectile-null-hit`, `amend-39-ion-bomb-null-hit` (failing first), `amend-39-vehicle-weapon-extras-null-hit`, `amend-39-hit-consumers-null` (characterization). OFFLINE VERIFIED, LIVE VALIDATION PENDING.

**Stack note (merge of PR 1360, PR 1347 and PR 1363 as they land on main: 1360, then 1347, then 1363).** `derived-calculator.js`, `CombatEngine.js`, `attacks.js`, `enhanced-rolls.js`, `combat-utils.js`, `combat-stat-rules.js`, `defense-calculator.js`, `roll-config.js` and `weapon-control-effects.js` carry changes from more than one of these amendments, so each has one combined exception per path. `previousSha256` is the file as PR 1360 and PR 1347 are combined on main; `sha256` adds this amendment. In `CombatEngine.resolveAttack` all three behaviours are kept: the AMEND-36/39 incomplete-Reflex adjudication stop (before the hit), the AMEND-28 refused-damage "settles nothing" envelope (after damage), and the AMEND-39 reader changes. The fixtures in `tests/refused-damage-settles-nothing.test.mjs` now record a size on the target so they exercise the damage-refusal path rather than the size-unresolved stop.


## Certification amendment P5C-RATCHET-AMEND-43 — the attack path carries the weapon damage type to the damage authority (DRAFT, PENDING OWNER FINAL REVIEW)

**Authority.** Draft built at the project owner's direction on 2026-12-30 (follow-up to the shield-integration gate of PR 1347 / PR 1363). The governance label, code-owner review and merge approval are NOT applied. Stacked on PR 1363 (base branch `claude/wave20r4-amend39-shield-attack-stop`). Ids: AMEND-41 = PR 1376, AMEND-42 = draft doc already on main; this is the next free id, 43.

**Defect.** `CombatEngine.resolveAttack` called `DamageEngine.applyDamage(target, damage)` with no options, so every hit resolved through `SWSECombat.rollAttack` was applied as type `normal`. A resolved personal shield stops energy damage only, so an energy weapon bypassed it (measured: HP 50 to 20, SR unchanged). The chat Apply Damage path carries the type and was already correct.

**Change (one protected file).** `scripts/engine/combat/CombatEngine.js`: imports the existing `resolveDamagePacketType` (the resolver `buildDamagePacket` uses for the chat path; no new type resolution), resolves the type from the weapon (`options.damageType`, then `system.combat.damageType` which this function already read for reactions, then the resolver's own order: ion/stun flags, `system.damageType`, `system.damage.type`, `system.damageTypes`) and passes `{ damageType }` to `DamageEngine.applyDamage`. The result gains `damageType` and `damageTypeResolved`. A weapon with no type at all resolves to `normal` exactly as before and reports `damageTypeResolved: false`; nothing is guessed. Exception chain 36 -> 28 -> 39 -> 43 (`previousSha256` 8dadbe53..., new 1b2899cb...). No other protected file changes.

**Not changed / limits.** `SWSECombat.rollAttack` (`enhanced-combat-system.js`) does not forward `damageTypeResolved` into its UI result, so the player card does not show it; forwarding it would be a second protected edit and is left for review. `rollAttack` passes no stun/ion option, so stun/ion reach the damage authority only when the weapon data names that type; the shield treatment of stun and ion is whatever `ActorEngine.applyDamage` does for that type (test D1-5 asserts attack-path/chat-path parity).

**Evidence.** `tests/amend-43-attack-path-damage-type.test.mjs` (9 cases; D1-1 to D1-4, D1-6, D1-7 failed before the change). OFFLINE VERIFIED, LIVE VALIDATION PENDING. No FOUNDRY_TESTED claim.
**AMEND-43 widening: D1, a missing damage type must not silently bypass an active shield (owner directive 2026-12-30, Doc).** Every attack entry point carries (or lacks) its damage type into ONE mitigation route, `classifyPersonalShieldDamage` in `scripts/engine/combat/damage-component-mitigation.js`. That function treated the normalizer's no-type key (`normal`, the alias of `untyped`; it is not one of the canonical damage types) as a declared non-energy type, so an untyped hit silently bypassed an active personal shield. It now treats a component with no usable type (no type, the no-type key alone or beside name/group strings the normalizer passed through, or a legacy bare number) as not separable: automatic application stops through the existing refusal route (`damage-refusal.js`: adjudicationRequired, nothing mitigated, nothing written, honest refused result, original roll kept). With no active shield untyped damage applies as before. Protected files touched: `scripts/engine/combat/damage-component-mitigation.js` (already carried an AMEND-28 exception; re-hashed and re-chained: `previousSha256` e0b69748c24064c8c76a6fd780078dcf49813f7c5fcc6bbbd5a71ee217aed3a9, previousApprovalRef AMEND-28, approvalRef now AMEND-43, the one exception-list widening beyond CombatEngine.js) and `scripts/engine/combat/CombatEngine.js` (re-hashed; the adjudicated refusal result carries `damageTypeResolved`, no behaviour change). Unprotected: `scripts/chat/chat-commands.js` (`/damage` reports a refusal instead of staying silent), `scripts/utils/weapon-damage-type-declared.js` (notice wording). No other protected file is changed: the other routes already reach the mitigation route and read its refusal (table: `damage-type-entry-points.md`). The underlying rules question (what an untyped hit does against a shield after GM adjudication) is registered as SHIELD-UNTYPED-HIT-001, `DEFERRED_RULES_REVIEW`, no recommendation; only refuse-to-settle is implemented. Evidence: `tests/d1-missing-damage-type-entry-points.test.mjs` (16 cases, one per production entry point; 9 failed before the change), `tests/amend-43-attack-path-damage-type.test.mjs` D1-6 and `tests/fc083-shield-mitigation.test.mjs` N-normal / U1 (assertions changed from "untyped bypasses" to "untyped refuses"). OFFLINE VERIFIED, LIVE VALIDATION PENDING.

## Certification amendment P5C-RATCHET-AMEND-40 — a two-handed Strength term is never settled for an unsized wielder (FC-028/FC-144 part 3, PENDING FINAL REVIEW)

**Authority.** Doc's 2026-12-30 ruling (section 5): any automated effect that needs an unresolved size must refuse or go to the GM. Stacked on AMEND-36; built as a separate amendment at the coordinator's direction.

**Protected files changed (nine).** `scripts/engine/combat/combat-stat-rules.js`, `scripts/engine/combat/combat-roll-math.js`, `scripts/combat/rolls/damage.js`, `scripts/combat/rolls/attacks.js`, `scripts/combat/rolls/enhanced-rolls.js`, `scripts/combat/utils/combat-utils.js`, `scripts/combat/systems/enhanced-combat-system.js`, `scripts/engine/combat/ui/CombatUIAdapter.js`, `scripts/combat/rolls/loadout-preview.js`.

**Evidence.** `tests/droid-size-amend-40-two-handed-strength.test.mjs` and `tests/droid-size-amend-40-callers.test.mjs` (OFFLINE VERIFIED, LIVE VALIDATION PENDING). FC-028 and FC-144 stay PARTIALLY_FIXED. Full detail: `docs/audits/proposed-p5c-ratchet-amendment-40.md`.
