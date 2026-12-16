# Phase 5C — Engine contract gaps (append-only register)

Owner directive (2026-12-04, immutable V2 combat contract ratchet §7): when a published feat needs behavior an existing V2 contract cannot
express, the feat workstream documents the gap and **stops that mechanic** until the owner approves the smallest extension to the owning
domain (coordinated with the general architectural workstream). No sentinels, hidden flags, invented predicates or arbitrary constants.
Status of every open entry: `ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED`. Resolutions are appended below the original entry, never
overwritten. Rules questions stay in `swse-rules-decisions-pending.md`; this register is for engine-contract capability only.

## ECG-002 — Point-Blank Shot: typed attack contribution has no sanctioned reader (registered 2026-12-04)
- **Feat / source:** Point-Blank Shot, Core Rulebook (feat entry): +1 attack and +1 damage with ranged attacks against targets within point-blank range.
- **Owning contract:** roll-path modifier reader `collectModifierRollBonuses` (`combat-option-resolver.js`, protected).
- **What the contract can express:** a roll-path attack modifier (`attack` / `attack.bonus`) is applied only when it carries the predicate
  `attack.weapon-matches-selected-choice` (Weapon Focus shape). PBS's attack modifier is not a selected-choice bonus, so the reader skips it. The
  only other reader, the PASSIVE/STATE attack loop in `resolveAttackBonus`, is retired (requires `allowLegacyStateAttackBonus`, set by no shipped
  feat); reviving it is forbidden by ratchet §6.6. Adding the selected-choice predicate would be an invented predicate.
- **Current execution:** the attack +1 is applied once, by the name-keyed `ScopedCombatFeatResolver` branch (feat-side). Result is correct; the
  representation is not typed. The damage +1 is typed and applied by the pool (M1B-1).
- **Smallest proposed extension (for approval, not implemented):** let `collectModifierRollBonuses` read roll-path attack modifiers whose predicates
  are all evaluated by `modifierAppliesToWeaponRoll` (not only the selected-choice shape), emitting them as typed `attackContributions`, after which
  the PBS name-keyed attack fallback is gated exactly like its damage branch. Risk: 102 shipped attack modifiers lack the selected-choice predicate
  (validator report); each would start applying, so this needs a per-feat duplicate-application audit first.
- **Status:** `ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED`. PBS attack stays name-keyed until then; PBS is not certified for attack.

## ECG-001 — Power Attack: attack-option slider bounded by base attack bonus (registered 2026-12-04)
- **Feat / source:** Power Attack, Saga Edition Core Rulebook p.87 (OCR in `reference/sourcebooks`; printed-page confirmation owed). Approved
  ruling (M1 spec §0): the penalty you choose may not exceed your base attack bonus; two-handed scaling, duration and the no-bonus-damage-versus-
  objects/vehicles clause are kept.
- **Owning contract:** `CombatOptionResolver` `ATTACK_OPTION` slider (`combat-option-resolver.js` `hydrateOption`), a protected file.
- **What the contract can express:** a slider maximum is `min(BAB, Number(max ?? maximum ?? 5))`, and when no `max` is declared the resolver
  default `DEFAULT_ATTACK_OPTIONS.powerAttack.max = 5` is merged in. A finite `max` is therefore always a fixed cap.
- **Why no feat-side projection is faithful:** "up to BAB" with no fixed cap needs either (a) a non-numeric `max` (for example `"BAB"`), which
  only works because `Number("BAB")` is `NaN` and the resolver falls back to BAB on a non-finite value — an undocumented sentinel, rejected
  by the ratchet validator; (b) an arbitrary large constant (`99`, as the orphan hook uses), forbidden; or (c) `max: 20` as the highest BAB,
  which is a rules assumption about level caps that the feat workstream may not make. Removing `max` from the pack row does not help: the
  resolver default of 5 is merged in.
- **Existing consumers checked:** `core-attack-option-runtime-patches.js` applies the two-handed and object/vehicle clauses as middleware (baseline
  debt, frozen); it does not touch the slider bound. No other reader understands a BAB bound (`maxBound` is read by nothing).
- **Smallest proposed extension (for approval, not implemented):** in `hydrateOption`, accept a declared numeric-free bound
  `maxBound: "baseAttackBonus"` (sole allowed value) meaning `max = BAB`, and drop the published value 5 from `DEFAULT_ATTACK_OPTIONS.powerAttack`
  so the cap comes only from the feat declaration. Melee Defense keeps its declared `max: 5` (≤ BAB). Regression tests: BAB 12 → 12; BAB 3 → 3;
  Melee Defense BAB 12 → 5; unknown `maxBound` value rejected; no slider anywhere gains an implicit 5. Compatibility: Power Blast (`max 99`) is
  unaffected; the change touches one protected function and one default, so it needs a ratchet baseline update by the general workstream.
- **Executable evidence:** `tests/feat-m1b-power-attack-contract-gap.test.mjs` runs the real resolver: shipped record BAB 12 → 5; no declared max → 5;
  `max: "BAB"` → 12 only via the NaN fallback; `max: 99` → 12; `maxBound` ignored → 5. Layer B rejects the sentinel and `maxBound`.
- **Current behavior (unchanged):** BAB 12 character is offered a slider capped at 5. **Status:** `ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED`.

## Resolution record — ECG-001 (owner ruling 2026-12-04; original entry above preserved unchanged)
- **Ruling: APPROVED.** The smallest targeted CombatOptionResolver extension supporting a BAB-dependent maximum, through an explicit, validated
  contract such as `maxBound: "baseAttackBonus"`, interpreted directly by the consumer. No NaN sentinels, undocumented fallbacks or arbitrary
  numeric maximums.
- **Ownership:** the general architectural workstream implements the protected change. The feat workstream supplies the failure-first specification
  (`tests/contract-gap-specs/ecg-001-power-attack-max-bound.spec.mjs`, run outside the rolling suite until the change lands) covering Power Attack,
  Melee Defense, the other attack-option sliders and every affected default.
- **Baseline:** the ratchet baseline advances only after that correction passes, through the reviewed baseline-update path.
- **Feat-side follow-up once available:** declare `maxBound` on the canonical Power Attack record, add `maxBound` to Layer B through the resolver's own
  read-set, certify the declaration, flip `tests/feat-m1b-power-attack-contract-gap.test.mjs` and authority-trace pin #4.
- **Status:** APPROVED — AWAITING GENERAL-WORKSTREAM IMPLEMENTATION. Power Attack remains NOT implemented (cap 5 at BAB ≥ 5).

## Resolution record — ECG-002 (owner ruling 2026-12-04; original entry above preserved unchanged)
- **Ruling: APPROVED IN PRINCIPLE, IMPLEMENTATION GATED.** The canonical typed attack contribution should become authoritative for Point-Blank Shot.
  Do not broadly enable previously unread attack modifiers without a complete effect-level audit; then propose the smallest safe consumer change through
  the general architectural workstream using the existing predicate and modifier machinery, with coverage of the affected declarations and proof of no
  duplicate bonuses. The name-keyed PBS attack path may remain only while it is the sole correct execution path.
- **Audit (complete, evidence only):** `docs/audits/feat-ecg002-attack-modifier-audit.md` (tool + JSON + pin test). Scope: all 131 shipped modifiers on
  `attack`/`attack.bonus` without the selected-choice predicate, across every pack, because the roll path reads every actor item. 128 are `enabled:false`
  and 2 carry predicates `modifierAppliesToWeaponRoll` does not evaluate; all 130 stay skipped under the proposed extension. Exactly one would start
  applying, Point-Blank Shot, and the real resolver shows it would duplicate the name-keyed +1. This corrects the earlier "102 might begin applying".
- **Smallest safe consumer change (proposal for the general workstream):** in `collectModifierRollBonuses`, read an enabled, non-zero roll-path attack
  modifier whose predicates are all evaluated by `modifierAppliesToWeaponRoll` (unknown predicates keep the existing default of false), emitting it as a
  typed `attackContributions` entry (so it stacks through the existing pass in `resolveAttackBonus`) rather than as the flat `attackBonus`. In the same
  change (or immediately after, before release) the feat workstream gates the PBS name-keyed attack branch exactly like its damage branch. Proof
  obligations: the audit pin (one WOULD_APPLY row) still holds; PBS attack delta stays +1 within point-blank, 0 outside, 0 for melee; Layer C goldens
  unchanged; Weapon Focus (selected-choice) unchanged.
- **Status:** AUDIT COMPLETE — AWAITING GENERAL-WORKSTREAM CONSUMER CHANGE. PBS attack is mechanically correct (+1, single applicator) through the
  historical name-keyed path; typed-authority convergence is NOT achieved.

## Related owner rulings recorded 2026-12-04
- **RageEngine:** protect its public mechanical contract and resource invariants once the Extra Rage correction (M1B-2a) is accepted: one
  contribution per legitimate selection, no duplicate within an instance, no new Rage calculator. Until acceptance it stays in
  `outOfScopeAuthorities`; adding it to the protected inventory is a reviewed baseline update, not a feat-branch edit.
- **Ratchet governance:** CODEOWNERS recommendations plus required-review protections; enforcement must not depend exclusively on branch names;
  protected-baseline changes require explicit review by the general architectural authority; goldens must distinguish correct invariants from
  preserved existing behavior, and an approved, source-backed correction may update a golden with failure-first evidence.

## Status — implementation correctness vs. architectural convergence (tracked separately)
| Package | Mechanical correctness (offline) | Architectural convergence | Blocker |
| --- | --- | --- | --- |
| M1B-1 PBS damage | IMPLEMENTED, OFFLINE_TESTED (+1, single applicator) | CONVERGED (typed damage pool is sole applicator for data-driven records) | — |
| M1B-1 PBS attack | CORRECT (+1 via historical name-keyed path) | NOT CONVERGED | ECG-002 |
| M1B-2a Extra Rage | IMPLEMENTED, OFFLINE_TESTED (+1 per selection) | CONVERGED (declared RAGE_USES_BONUS read by RageEngine); FOUNDRY_TEST_REQUIRED for hook timing | — |
| M1B-2b Power Attack | **NOT IMPLEMENTED** (slider capped at 5 for BAB > 5) | NOT CONVERGED | ECG-001 |

## ECG-001 specification delivered (2026-12-04)
- `tests/contract-gap-specs/ecg-001-power-attack-max-bound.spec.mjs`: failure-first spec for the general workstream. It covers Power Attack
  with `maxBound` (BAB 1–20, BAB 0 disabled, value clamping), the Power Attack default (no implicit 5), unknown bound values (never widen),
  unaffected sliders (Melee Defense declared/default 5, Power Blast) and the feat-side Layer B follow-up.
- `tests/feat-ecg001-spec-is-failure-first.test.mjs` (rolling suite) pins that the spec fails today, exactly at "Power Attack maxBound:
  BAB 12 => 12".
- Observation only (no ruling requested or implied): Power Blast ships `max: 99`, the arbitrary-constant form Layer B rejects for new
  certifications. It is outside ECG-001, and the spec pins its current behavior. Its printed cap has not been assessed in this workstream.

## ECG-003 — "species" bonus type has no ModifierType (Thick Skin; Scion of Dorin)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (raised 2026-12-04, M1C). No data or engine change made.
- **Feature / source:** Thick Skin, Rebellion Era Campaign Guide p.36. The certified shape in `data/canonical/feats.json` is "+2 species bonus
  to Fortitude Defense" (Trandoshan prerequisite). Scion of Dorin also ships a `type: "species"` Fortitude modifier (+5); it was not
  source-reviewed in this batch.
- **Confirmed behavior (offline, real engines):** Thick Skin gives exactly +2 Fortitude, once, through PassiveAdapter → ModifierEngine →
  DefenseCalculator (`tests/feat-m1c-passive-defense-family.test.mjs`). The value and target match the printed rule.
- **Gap:** `ModifierType` (protected `ModifierTypes.js`) has no `species` member; `species` exists only as a `ModifierSource`. Thick Skin
  therefore ships `untyped` (stacks with everything). Scion of Dorin ships the non-vocabulary `species`, which `getStackingRule` treats as the
  `'stack'` fallback, so it behaves the same. Layer B already rejects Scion of Dorin's declaration ("not a ModifierType").
- **Why blocked:** typing the bonus faithfully needs a new ModifierType and a stacking rule. Both are protected V2 contract changes, and the
  stacking semantics of species bonuses are a rules question this workstream may not settle.
- **Options (no recommendation):** (a) leave both untyped/stacking (current behavior); (b) add `ModifierType.SPECIES` with a stacking rule the
  owner specifies, then retype both records feat-side.
- **Impact:** Thick Skin is not added to the certified registry; it is mechanically correct in value but not certified for bonus type.
  Behavior differs only when an actor has two species-typed bonuses to the same defense.
- **Decision authority:** project owner. **Resolution:** _pending_.

## ECG-004 — Attack options have no exclusivity / non-stacking contract (Rapid Shot, Deadeye, Burst Fire, Rapid Strike, Mighty Swing)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (raised 2026-12-04, M1C). Its rules meaning is AUD-RQ-FEA-005 (DEFERRED_RULES_REVIEW).
- **Evidence:** `CombatOptionResolver` sums every selected option's `attackModifier`, `damageDiceStepBonus` and `damageExtraWeaponDice`. Its
  attack-option read-set has no field for exclusion or for highest-only extra damage. Probes: Rapid Shot + Deadeye gives +2d6, and Rapid
  Shot + Burst Fire gives -7 and +3d6. Print says the extra damage does not stack.
- **Why blocked:** any declaration would need a field the resolver does not read (Layer B rejects it), and the intended semantics need a
  rules ruling first.
- **Impact:** the individual options are correct and pinned. Combined use is not certified. No change made.
- ECG-004 owner note (2026-12-04): preliminary preference for non-stacking extra damage over mutual exclusion; not yet a ruling (see
  AUD-RQ-FEA-005). ECG-003 owner note: verify the published bonus-type and stacking semantics before any ModifierTypes change.

## Resolution record — ECG-004 (owner ruling 2026-12-05; original entry preserved)
- Rules meaning settled by AUD-RQ-FEA-005: in a non-stacking group, the greatest applicable extra-weapon-dice contribution applies. Penalties,
  ammunition, aim, action costs and weapon-mode eligibility are unchanged; the feats are not made mutually exclusive.
- **Owner:** the general architectural workstream implements an approved CombatOptionResolver contract extension (e.g. a declared non-stacking
  group key read by the resolver). The feat workstream then declares the group on the canonical records.
- **Spec:** `tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs` (failure-first, outside the rolling runner) and its guard
  `tests/feat-ecg004-spec-is-failure-first.test.mjs`.
- **Status:** APPROVED — AWAITING GENERAL-WORKSTREAM IMPLEMENTATION.

## Resolution record — ECG-003 (owner ruling 2026-12-05; original entry preserved)
- **Approved direction:** preserve the printed `species` bonus descriptor by adding `species` as a typed modifier category (distinct from
  `ModifierSource.SPECIES`). It goes through the general architectural workstream, subject to verifying how the canonical stacking authority
  represents "same-descriptor bonuses do not stack" (dodge and qualifying circumstance bonuses excepted). The feat workstream does not touch
  ModifierTypes or ModifierEngine.
- **Sources confirmed by the owner:** Thick Skin (Rebellion Era Campaign Guide p.36): +2 species bonus to Fortitude, unconditional. Scion of Dorin
  (p.35): +5 species bonus to Fortitude **against natural hazards only**. It must not be a permanent +5 Fortitude.
- **Before integration:** audit every species-bonus consumer for double application or wrong stacking. Evidence:
  `docs/audits/feat-ecg003-species-bonus-consumers.md`.
- **Status:** APPROVED IN PRINCIPLE — AWAITING GENERAL-WORKSTREAM IMPLEMENTATION.

## ECG-005 — Same-choice duplicates of a repeatable choice feat stack in calculation (Weapon Focus)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED for the protected consumer change (the rule itself was ruled 2026-12-05).
  Execution/lifecycle defect; the Weapon Focus certification is limited to validly acquired, non-duplicate selections.
- **Rule (owner ruling 2026-12-05, Core Rulebook p.89):** Weapon Focus repeats only for different weapons or groups, and the benefits do
  not stack. Acquisition legality and calculation correctness are separate duties: a benefit that cannot be acquired twice must not be
  applied twice when duplicate records reach the engine.
- **Evidence (offline, real resolver + production middleware):**
  - Two Weapon Focus (Pistols) records give +2. A data-driven record plus a legacy copy of the same choice also gives +2.
  - Different selections are independent (correct).
  - Acquisition rejects the duplicate (`FeatChoiceResolver.isDuplicateChoice`), but a GM grant, an import or unexpected item state bypasses it.
- **Feat-side investigation (no sanctioned path):**
  - `collectModifierRollBonuses` (protected) runs per item and adds a flat `attackBonus`. The fields it reads are enabled, predicates,
    value, target, description, type and priority; none can deduplicate across items, and an untyped attack bonus is not routed through
    typed stacking.
  - Correcting it from the feat side would need one of three things, none of them allowed:
    - **A new middleware registration:** forbidden by the ratchet.
    - **Feat-specific arithmetic in an existing feat middleware (subtracting the excess):** forbidden; it is a feat-specific branch in combat math.
    - **A normalization hook that disables duplicate items' modifiers:** this mutates actor data instead of fixing the contribution boundary, and it misses records that already exist.
  - Changing global untyped stacking is excluded by the ruling.
- **Proposed smallest consumer change (general workstream):** at the roll-path modifier reader, deduplicate contributions carrying
  `attack.weapon-matches-selected-choice` by (canonical feat identity, canonical selected-choice key). The legacy
  `ScopedCombatFeatResolver` Weapon Focus branch takes part in the same dedupe, so a data-driven record and a legacy copy of the same choice
  give +1. Untyped stacking elsewhere is unchanged.
- **Spec:** `tests/contract-gap-specs/ecg-005-weapon-focus-same-choice-non-stacking.spec.mjs` (failure-first) and its guard
  `tests/feat-ecg005-spec-is-failure-first.test.mjs`.
- **Audit candidates (not probed in this batch):** Skill Focus is the other repeatable choice feat with a numeric benefit (+5). It is read by a
  different consumer (its shipped modifier has no target) and needs the same same-choice check before certification.
- **Decision authority:** project owner (protected change). **Resolution:** _pending_.

## ECG-006 — Second Wind max-use calculation has no nonheroic input (Extra Second Wind) (registered 2026-12-05)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (protected `scripts/engine/combat/SecondWindRules.js`). Technical defect against an
  established printed rule; no rules adjudication requested.
- **Rule (Saga Edition Core Rulebook p.85, canonicalRulesShape):**
  - +1 Second Wind per day per selection, and the once-per-encounter limit is kept.
  - "A nonheroic character taking this feat for the first time gains one second wind per day."
  - Repeatable; each selection adds another daily Second Wind.
- **Evidence (offline, real resolver):**
  - `MetaResourceFeatResolver.getSecondWindRules` returns `extraUseMultiplier` 1 per copy.
  - `SecondWindRules.calculateMaxUses(conMod, fortClassBonus, featRules, hasToughAsNails)` returns base + base × multiplier. It has no
    heroic or nonheroic input.
  - Heroic results are correct: 1 / 2 / 3 uses for 0 / 1 / 2 copies; the encounter cap is retained; with the Tough as Nails talent the
    result is 3.
  - A nonheroic actor with one copy gets 2 uses; the printed rule gives 1. `canUseSecondWind` does let that actor use Second Wind once it
    has the feat, which is correct.
- **Why not feat-side:** the fix needs two things, and neither is allowed:
  - **A heroic/nonheroic classification in the resolver.** `SecondWindRules.canUseSecondWind` already owns that classification, so this
    would create a parallel predicate.
  - **A new rule field meaning "the first selection grants eligibility only".** That would be a schema extension: a new contract.
- **Proposed smallest change (general workstream):** let `calculateMaxUses` (or its three callers, through `readInputs`) know whether the
  actor is nonheroic. For a nonheroic actor, the first `EXTRA_DAILY_USE_MULTIPLIER` selection grants one daily use and does not add one.
  All three callers must agree: damage-condition-orchestration apply, damage-condition-orchestration reset, and the progression mannequin.
- **Spec:** `tests/contract-gap-specs/ecg-006-extra-second-wind-nonheroic.spec.mjs` (failure-first; the expected values are the contract and
  the call shape may follow the chosen fix site) plus its guard `tests/feat-ecg006-spec-is-failure-first.test.mjs`. The current behavior is
  pinned in `tests/feat-m1c-resource-family.test.mjs`.
- **Decision authority:** project owner (protected change). **Resolution:** _pending_.

## Resource family (M1C, 2026-12-05) — feat-side fixes and observations (not engine-contract gaps)
- **Duplicate non-repeatable records:** Force Boon and Toughness are not repeatable. Progression blocks a second pick with "Already owned"
  (`FeatEngine.repeatables`), but a duplicate record still doubled the benefit: +6 Force Points, and +2 HP per level.
  - The feat-side resolvers are NOT protected: `MetaResourceFeatResolver.getForcePointMaxBonus` / `getHitPointMaxBonus` and
    `ForcePointFeatRules.getForcePointMaxBonus`. They now count one contribution per feat identity. This applies the owner's
    review-3 principle.
  - A rolling test asserts that every pack carrier of a deduplicated rule type is non-repeatable.
  - Runtime effect: an actor that already holds duplicate Toughness records gets a negative ledger delta on its next `ActorEngine.recomputeHP`.
- **Extra Second Wind acquisition:** the feat is printed repeatable, but `FeatEngine.repeatables` omitted it, so the progression feat step
  blocked a second selection as "Already owned". It is now added to the list, an established-rule fix.
- **Strong in the Force context gate (observation):** the printed rule limits d8 Force Point dice to adjusting an attack roll, skill check or
  ability check. The die-size path is not context-gated:
  - `MetaResourceFeatResolver.getForcePointDieSize` ignores the context.
  - The pack record carries no `appliesTo`.
  - Both resolvers have a name fallback.
  - The default `rollForcePoint` reason is `'boost'`, so adding a gate is not a safe drop-in: it would turn the common path to d6.
  - No caller that rolls Force Point dice for a non-qualifying adjustment was identified statically. The behavior is pinned and the
    certification is scoped. Follow-up: an owner-visible decision on which spend reasons qualify is needed before a gate can be added.

## Resolution record — ECG-006 (owner ruling 2026-12-05; original entry above preserved unchanged)
- **Ruling:** confirmed rules defect (Core Rulebook pp.85 and 146). A heroic character normally has one Second Wind per day; a nonheroic
  character normally has none. The first Extra Second Wind selection gives a nonheroic character one use per day, and each further legal
  selection adds one. The once-per-encounter limit is kept unless a separate rule explicitly changes it.

  | Extra Second Wind selections | Heroic | Nonheroic |
  | ---------------------------- | ------ | --------- |
  | 0                            | 1      | 0         |
  | 1                            | 2      | 1         |
  | 2                            | 3      | 2         |
  | 3                            | 4      | 3         |

- **Approval:** APPROVED for a narrowly scoped correction by the **general architectural workstream**, which owns `SecondWindRules` and its
  protected integration contracts. Heroic behavior is preserved.
- **Requirements:**
  1. Extend the existing Second Wind calculation with canonical heroic/nonheroic status.
  2. Keep `calculateMaxUses`, `canUseSecondWind`, apply, reset and the progression preview consistent, derived from the same canonical
     heroic-level information.
  3. Do not decide heroic status from actor type alone: account for actual heroic levels and mixed heroic/nonheroic progression.
  4. Keep the printed once-per-encounter rule.
  5. Verify the optional web-enhancement mode separately. The ordinary feat's per-selection benefit must not be scaled by the alternate
     base-use calculation.
  6. Use the failure-first spec, expanded to the zero-feat nonheroic baseline and the relevant callers.
  7. Advance the combat ratchet baseline only through the separately approved general-workstream procedure.
- **Owner's two named limitations of the current `calculateMaxUses`:**
  - It receives no heroic/nonheroic status.
  - It enforces a minimum of one use, even for an actor that is not eligible.
- **Spec expanded (feat workstream, 2026-12-05):** `tests/contract-gap-specs/ecg-006-extra-second-wind-nonheroic.spec.mjs` now covers:
  - the full table above;
  - mixed heroic/nonheroic progression on an `npc` actor (treated as heroic);
  - a `character` actor with no heroic levels (treated as nonheroic);
  - agreement between `canUseSecondWind` and the daily maximum;
  - the encounter cap;
  - web-enhancement heroic: base + 1 per selection.
- **Unmet expectations today:**
  - Nonheroic actors get 1 / 2 / 3 / 4 uses for 0–3 selections.
  - A `character` actor with no heroic levels is treated as heroic, so `canUseSecondWind` allows its zero-selection Second Wind.
  - Under the web-enhancement mode, one selection doubles the base (base 4 gives 8 instead of 5).
  - Already satisfied: heroic counts, the mixed-progression profile, and `canUseSecondWind` for `npc` nonheroic actors.
  - The guard `tests/feat-ecg006-spec-is-failure-first.test.mjs` pins the first unmet expectation (the nonheroic zero baseline).
- **Status:** APPROVED — implementation pending (general workstream). Certification of Extra Second Wind stays PARTIAL (heroic, RAW base) until it lands.

## Resource-family identity hardening (feat workstream, 2026-12-05, per owner review)
- The non-repeatable dedupe in `MetaResourceFeatResolver` and `ForcePointFeatRules` now keys on the **canonical feat identityKey** through
  the existing identity authority `scripts/utils/canonical-ability-identity.js` (new `canonicalFeatIdentity` and `distinctFeatInstances`).
  No parallel identity registry was added.
- Same-name feats from different publications stay distinct.
- An item with no canonical identity (legacy or homebrew) falls back to its base name and is dropped when a canonical instance with the same
  slug is present.
- Covered in `tests/feat-m1c-resource-family.test.mjs`:
  - a canonical record plus a legacy copy, in either order;
  - two legacy copies;
  - a synthetic second-publication identity;
  - Force Boon: a canonical record plus a legacy copy.

## Skill family (batch 1, 2026-12-05) — feat-side fixes and observations (not engine-contract gaps)

Authority: `SkillFeatResolver` (`scripts/engine/skills/skill-feat-resolver.js`, not protected). The protected skill roll
(`scripts/rolls/skills.js` lines 249/294) adds `getSkillCheckBonuses().total` to the check and offers `buildRerollChatOptions` buttons.
Layer B now parses four skill contracts from those readers (`skill.checkBonus`, `skill.reroll`, `skill.rerollUpgrade`, `skill.teamBonus`).

Feat-side corrections (Lane B, no protected file touched):
- **Team feats (13, Galaxy at War): unchanged; only the static +3 is certified (PARTIAL).** The skill roll prompts for an ally count
  (`TeamFeatRuntime.promptForTeamFeatAllyCounts`), but nothing turns that count into a bonus. The wrapper that would sum the scaled bonus
  (`patchSkillCheckBonuses`) is never registered, and the shipped records carry no `TEAM_FEAT_SKILL_BONUS` rule; their data says "nearby-ally
  scaling is manual/table-managed". **Blocked (Lane C), two coupled reasons:**
  (a) adding the rule to the 13 pack records grows the owner-frozen AUD-RQ-FEA-003 pack-vs-hook population from 93 to 106, because
  `team-feat-normalization-hooks.js` is an orphan hook holding a different shape, and three tests pin that population as "may only go down
  by owner ruling";
  (b) folding the bonus into `SkillFeatResolver` creates a static import cycle (`team-feat-runtime-patches.js` imports the resolver), which
  the architecture gate rejects (limit 0).
  Owner decision needed on (a); (b) is then an engineering choice (move the team helpers, or register the existing wrapper).
- **Veteran Spacer.** +2 on every Use Computer check (its "context" field is read by nothing) became +5, gated to the Astrogate application.
- **Keep-better feats (Perfect Intuition, Perfect Swimmer, Flawless Pilot, Hunter's Instincts, Forest Stalker).** Each granted a free reroll
  on every check; the printed benefit only improves a reroll the character already has. `skillRerollOutcomeUpgrades` previously had no
  reader. It is now read by `getSkillRerollOptions`, and the free `skillRerolls` were removed.
- **Instinctive Perception.** Also granted a free Perception reroll; removed. Its temporary-Force-Point rider still has no consumer
  (convergence ledger next action).

Observation, not registered as a gap: skill feat bonuses are summed untyped by the protected skill roll, so typed stacking (competence,
circumstance) is not applied between skill sources. No certified batch-1 feat currently overlaps another source of the same type on the same
skill, so no certified result is wrong today. The species-type case is already ECG-003. If a future batch certifies two same-type sources
on one skill, register a gap then.

## ECG-007 — Attack options cannot add "full heroic level instead of half" to damage (Advantageous Attack) (registered 2026-12-05)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (protected `scripts/engine/combat/combat-option-resolver.js`). Technical gap
  against an established printed rule; no rules adjudication requested.
- **Rule (The Force Unleashed Campaign Guide, Advantageous Attack; pack source text):** "When you make a successful attack against an enemy
  who has not yet acted in combat, you add your full Heroic Level to damage rolls. Normal: Typically you add only one-half your Heroic
  Level to damage rolls."
- **Evidence (offline, real resolver):**
  - The shipped option added `attackModifierFormula: "heroicLevel"` to the ATTACK roll when the target is slower. Wrong roll, wrong
    condition, invented benefit. Batch 2a removed it (Lane B), so the feat is currently inert.
  - The `damageModifierFormula` values the resolver handles are `value`, `halfLevel`, `halfLevelMinusOne`, `level`/`heroicLevel` (all
    `actorLevel()`, which is total character level), and `context.*`. None yields heroicLevel - floor(heroicLevel/2), and none reads
    heroic level from the authority the damage path uses (`level-split.js` `getHeroicLevel` / `getHalfHeroicLevel`).
- **Why not feat-side:** composing two options (+level, -half) is impossible because passive values are fixed at +1, and the level basis
  would still be total character level. A new formula is a contract extension.
- **Proposed smallest change (general workstream):** one formula (for example `heroicLevelOverHalf`) in the resolver's damage formula
  branch, computed from `getHeroicLevel` / `getHalfHeroicLevel` and contributing nothing where `getHalfLevelDamageBonus` contributes nothing
  (vehicle weapons, excluded damage). Then the feat workstream re-declares Advantageous Attack with `requiresContextFlags:
  ["targetHasNotActed"]`.
- **Spec:** `tests/contract-gap-specs/ecg-007-full-heroic-level-damage.spec.mjs` (failure-first: heroic 6 => +3, heroic 5 => +3, nothing
  when the target has acted, no attack bonus) and its guard `tests/feat-ecg007-spec-is-failure-first.test.mjs`.
- **Decision authority:** project owner (protected change). **Resolution:** _pending_.

## Attack-option family, batch 2a (2026-12-05) — feat-side fixes and observations (not engine-contract gaps)

Authority: `CombatOptionResolver` (protected) plus the seven registered feat middlewares that wrap it, executed offline in
`tests/feat-b2a-attack-options.test.mjs`. The attack-dialog combat-corrections hotfix also wraps the resolver but needs a DOM, so every
registry entry carries a live-Foundry requirement. Weapon-kind gates were exercised with canonical registry weapons.

Lane B corrections (canonical data only):
- **Cunning Attack:** gate changed from flat-footed only to the denied-Dexterity gate, which includes flat-footed (printed "or").
- **Prime Shot:** added the printed "Short Range or closer" gate.
- **Zero Range:** excluded Heavy and Vehicle Weapons (printed). Adjacency stays a declared toggle gated to Point-Blank Range, because no
  producer emits an "adjacent" range band.
- **Swarm:** removed an invented +8 cap.
- **Advantageous Attack:** removed the invented attack bonus (ECG-007).
Prime Shot and Zero Range are in the AUD-RQ-FEA-003 population as runtime-consumer conflicts (the hook rule type is not consumed), not as
owner questions. The edits implement the printed text with consumed fields; the population stays at 93 and its classification is unchanged.

Observations:
- **On-hit target effects.** `CombatTargetEffectAdapter` executes only condition-track shifts; every other `targetEffectsOnHit` type
  (forced movement, conditions, defense penalties, concealment, follow-up attacks) is surfaced as a manual note by design. Options whose
  benefit is such an effect are reviewed in batch 2b as manual target effects, not certified as automated.
- **Precise Shot.** The no-penalty behavior comes from a feat-name check in protected `combat-roll-math.js` (`shootingIntoMeleePenalty`).
  The option's `suppresses` flag is unread. It is correct offline, but the authority is name-keyed; converging it needs a protected change.
- **Pistoleer.** The hold-out clause is split between the registered pistoleer middleware (text match on the weapon name) and an option
  whose weapon text never matches canonical identities. The results are inconsistent; it is set aside for a dedicated pass.
- **Anointed Hunter.** No effect even with a thrown canonical weapon (vibrodagger with the thrown quality): the ranged + "thrown" weapon
  gate does not recognize a thrown melee weapon. Not certified; next action recorded.

## Resolution record — ECG-007 (owner ruling 2026-12-05; original entry above preserved unchanged)
- **Decision:** APPROVED for the general workstream (protected `combat-option-resolver.js` / damage path). The feat workstream does not
  implement it; it restores the Advantageous Attack declaration after the contract lands.
- **Ruling:** extra damage = `heroicLevel - floor(heroicLevel / 2)`. It replaces the normal half with the full heroic level; it is never added
  on top of the full level. Heroic level comes from the canonical authority (`scripts/actors/derived/level-split.js`); nonheroic levels never
  count. "Has not yet acted" comes from authoritative combat-turn state (round and turn order), not from initiative values. Existing
  exclusions are preserved (no contribution where `getHalfLevelDamageBonus` contributes none, e.g. vehicle weapons).
- **Supersedes, in the original proposal:** the suggested `requiresContextFlags: ["targetHasNotActed"]` re-declaration. A caller-supplied
  flag is not combat-turn state; the spec now asserts that such a flag cannot override it.
- **Spec expanded (feat workstream, 2026-12-05):** `tests/contract-gap-specs/ecg-007-full-heroic-level-damage.spec.mjs` now covers heroic 1/5/6;
  heroic 5 + nonheroic 4 (=> +3, never total level 9); target already acted this round; round 2; turn order versus a contradictory initiative
  value; a caller flag that cannot override turn state; the vehicle-weapon exclusion; and no attack-roll bonus. Its fixtures pass today. It
  still fails first at "heroic 6, target has not acted => +3 damage" (guard: `tests/feat-ecg007-spec-is-failure-first.test.mjs`).
- **Engineering observation for the implementer (not a rules question):** two divergent "has acted" computations exist today.
  - `class-target-observation.js` `targetHasActed` uses round plus `combat.turns` order.
  - `damage-timing-rider-adapter.js` `hasActedThisEncounter` falls back to comparing `combatant.initiative` with `combat.turn`.
  The ruling requires turn-order state; consolidating on one authority is the general workstream's call.
- **The spec does not assert:** behavior with no active combat (the printed text says "in combat").
- **Implementing commit:** _pending (general workstream)_.

## Team Feats — owner-approved scaling (AUD-RQ-FEA-003/EXP-1, 2026-12-05; supersedes the batch-1 static +3 note, which is preserved above)
- **Before:** each of the 13 Galaxy at War team feats shipped a static `skillCheckBonuses` +3. It was certified PARTIAL in B1, and the +1 per
  ally / +7 maximum scaling was blocked by the frozen AUD-RQ-FEA-003 population.
- **After:**
  - Each record carries exactly one `TEAM_FEAT_SKILL_BONUS` rule: base 3, +1 per matching ally within 12 squares, maximum 7, competence. The
    static +3 is deleted, so there is no double +3.
  - The rule is read at check time by `SkillFeatResolver.getSkillCheckBonuses -> buildTeamFeatBonuses`, the existing skill-roll authority.
    No wrapper is installed.
  - `team-feat-runtime-patches.js` delegates to the resolver (one import direction, no cycle) and its ally-count prompt writes counts under
    `SkillFeatResolver.teamFeatCountKeys`.
  - The ally count is **player-declared** (`allyCountSource: 'player-declared'`); positional 12-square / ally-has-feat verification is not
    automated.
- **Population:** the 93-record baseline is preserved. The 13 are recorded as expansion EXP-1, making 106, and the counts and identities are
  pinned in `tests/helpers/feat-normalization-population.mjs`.
- **Layer B:** contract `skill.teamBonus` (carrier `rules`, type `TEAM_FEAT_SKILL_BONUS`); its read-set is parsed from the resolver's team
  methods.
- **Registry:** the 13 B1 entries were re-pointed from `skill.checkBonus` to `skill.teamBonus` and stay PARTIAL. Remaining scope: the
  player-declared count, ECG-008, and the secondary clause.
- **Secondary clauses (`teamworkRules`):** each was traced individually to its V2 authority; none is counted complete. All are
  deterministic, so none is MANUAL_BY_RULE (owner correction 2026-12-05).
  - ENGINE_CONTRACT_GAP:
    - Aid Another overrides (Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists) and Medical Team's extra healing:
      ECG-011.
    - Wary Sentries (Take 10 when threatened/rushed) and Covert Operatives (Stealth movement penalty): ECG-010.
    - Unified Squadron (Avoid Collision): ECG-012.
    - Mounted Regiment (mount Reflex reaction): ECG-013.
  - AUTOMATABLE_NOT_IMPLEMENTED: the four movement clauses (Ascension Specialists, Aquatic Specialists, Unhindered Approach, Nimble Team).
    No protected change is needed, but no movement consumer exists.

## ECG-008 — Skill roll sums feat competence bonuses with Skill Focus untyped (Team Feats) (registered 2026-12-05)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (protected `scripts/rolls/skills.js`; also protected `derived-calculator.js`,
  which owns the Skill Focus row). The owner has already ruled the behavior ("enforce normal competence-bonus stacking with Skill Focus"), so
  no rules adjudication is requested.
- **Rules evidence:**
  - Team feats: +3 competence, +1 per ally, maximum +7 (Galaxy at War).
  - Skill Focus: +5 competence (Saga Edition Core Rulebook p.88; `data/canonical/feats.json`).
  - Competence bonuses do not stack: `ModifierTypes` competence is `highestOnly`.
- **Gap:**
  - `skills.js` adds `SkillFeatResolver.getSkillCheckBonuses().total` untyped on top of `derivedSkill.total`.
  - That derived total already contains Skill Focus as an untyped `focus` breakdown row.
  - So Skill Focus +5 and Wary Sentries +3 give +8, where the highest competence (+5) should apply; with four allies, +7 and +5 give +12
    instead of +7.
  - Not feat-side: neither the resolver nor the pack can see the derived Skill Focus contribution, and suppressing the team bonus in the
    resolver would duplicate Skill Focus detection.
- **Proposed smallest change (general workstream):** the skill roll resolves typed feat skill bonuses against the derived breakdown, treating
  Skill Focus as competence and keeping only the highest competence. The resolver already returns `type` on every bonus.
- **Spec:** `tests/contract-gap-specs/ecg-008-team-competence-vs-skill-focus.spec.mjs`. It drives the real `rollSkill` offline, take 10, with
  the derived row as DerivedCalculator emits it.
  - Fixtures pass: base 18, Skill Focus alone 23, team alone 21.
  - It fails first at "Skill Focus +5 and team +3 (no allies) => only +5 competence applies" (26 vs 23).
  - Guard: `tests/feat-ecg008-spec-is-failure-first.test.mjs`.
- **Decision authority:** project owner (protected change). **Resolution:** _pending_.

## ECG-009 — No attack-option context for "target within or adjacent to your fighting space" (Zero Range) (registered 2026-12-05)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. This is a context contract: protected `attacks.js` must produce the fact and
  protected `combat-option-resolver.js` must gate on it. The owner ruled that Point-Blank Range is insufficient.
- **Rule (Legacy Era Campaign Guide p.37):** "When firing a ranged weapon at a target within or adjacent to your fighting space, gain +1 on
  the attack roll and +1 die of damage on a hit."
- **Investigation (existing fields):**
  - `attacks.js` accepts `rollOptions.adjacent` / `rollOptions.distance === 'adjacent'`. It uses them for weapon conditional damage, through
    `combat-roll-math` `context.adjacent`, and for the passive-defense question.
  - No producer sets them for an ordinary attack: the attack dialog does not ask, and no token-geometry authority computes adjacency.
  - `CombatOptionResolver` has no gate reading them.
  - No range band named `adjacent` or `same-space` is ever produced. Zero Range's `requiresRangeBand: ["adjacent","same-space","point-blank"]`
    therefore passes on Point-Blank alone. This is the batch-2a state, kept PARTIAL by the owner.
  - `requiresContextFlags: ["adjacent"]` would read `context.adjacent`, but it would be inert without a producer. It also does not express
    "within your fighting space". So no feat-side change is made.
- **Required contract:**
  1. A producer of "target within or adjacent to the attacker's fighting space" for the attack context. It may be player/GM-stated or
     positional, and those two sources stay distinguishable.
  2. A resolver gate that reads it.
  The field name and the representation of "within" are the general workstream's call.
- **Spec:** `tests/contract-gap-specs/ecg-009-attack-option-adjacency-context.spec.mjs`.
  - It fails first at "Point-Blank Range without adjacency => no Zero Range bonus".
  - It also asserts: stated not adjacent => nothing; adjacent => +1 attack and +1 die.
  - Heavy/vehicle exclusions are asserted with canonical weapons in `feat-b2a-attack-options`.
  - Guard: `tests/feat-ecg009-spec-is-failure-first.test.mjs`.
- **Decision authority:** project owner (protected change). **Resolution:** _pending_.

## ECG-004 addendum — Zero Range non-stacking (owner review 2026-12-05; ECG-004 entry and resolution above preserved)
- **Exact printed relationship:** it comes from Zero Range's own text (Legacy Era Campaign Guide p.37): "Does not stack with the extra
  damage from Burst Fire or Rapid Shot."
  - Only those two pairings are added to the spec: Zero Range + Rapid Shot => +1 die (not +2), with both attack modifiers kept; Zero Range +
    Burst Fire => +2 dice (not +3).
  - Rapid Shot and Burst Fire print nothing about Zero Range.
  - Zero Range + Deadeye is not printed and is not asserted.
- **Heavy, vehicle and starship-combat exclusions:** preserved. Heavy and vehicle are tested; starship combat is not certified.
- **Spec:** `tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs` (still fails first at its original expectation).

## Team-feat secondary clauses — engine gaps (registered 2026-12-05, owner correction: deterministic rules are not "manual")
Each clause is a separate effect from the team feat's primary skill bonus. The bonus stays PARTIALLY_CERTIFIED (player-declared ally count;
ECG-008). No protected file was changed. These gaps have no failure-first spec yet: there is no execution surface to assert against, and
inventing one would be designing the contract. Specs follow the contract the general workstream proposes.

### ECG-010 — The skill roll models no situational state for Take 10 eligibility or Stealth movement penalties (Wary Sentries, Covert Operatives)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (protected `scripts/rolls/skills.js`, `scripts/rolls/roll-config.js`).
- **Rules:**
  - Wary Sentries (Galaxy at War): you may Take 10 on Perception even when threatened or rushed.
  - Covert Operatives (Galaxy at War): reduce Stealth penalties for moving more than your speed or twice your speed by 2.
- **Evidence:**
  - `roll-config.js` `getTake10State` offers Take 10 on every non-attack, non-Force roll. Its note only says "available when the character
    is not threatened or distracted".
  - `skills.js` accepts `take10` unconditionally.
  - `SkillFeatRuleResolver` collects `skill-take-10-override` rules into `take10Overrides`, but nothing reads them.
  - The skill roll has no Stealth movement input, so the base penalty these feats modify is never applied.
- **Required contract:** the skill roll must receive the situational state (threatened/rushed; Stealth movement band), apply the base
  restriction or penalty, and honor typed overrides. The feat workstream then declares the two clauses against that contract.
- **Decision authority:** project owner. **Resolution:** _pending_.

### ECG-011 — Aid Another has no execution path (Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists, Medical Team)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (protected `scripts/engine/combat/aid-another-action-adapter.js`).
- **Rules (Galaxy at War):** when you aid an ally who also has the feat, Aid Another grants +4 instead of +2 on the named skill. Medical Team
  instead adds +4 extra hit points restored on an aided Treat Injury check.
- **Evidence:** `runCombatAction` for Aid Another only posts a card: a static "+2", the `ruleData` JSON, and a list of rider labels from
  `collectAidAnotherRiders`. There is no aid roll, no DC 10 check, no bonus delivered to the ally's next check, and no healing link. So the
  base +2 is not automated either, and a feat-side rider would be display-only.
- **Required contract:** an Aid Another resolution that rolls the aid check, delivers the (overridable) bonus to the aided ally's check, and
  reads typed riders. Medical Team additionally needs the aided Treat Injury healing amount.
- **Decision authority:** project owner. **Resolution:** _pending_.

### ECG-012 — No Avoid Collision resolution (Unified Squadron)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (protected `scripts/engine/combat/subsystems/vehicle/vehicle-collisions.js`).
- **Rule (Galaxy at War):** you automatically succeed on Avoid Collision checks against vehicles piloted by allies who also have the feat.
- **Evidence:** Avoid Collision exists only as an `extra-skill-use-registry` listing (`pilot.avoid-collision`, reaction). `VehicleCollisions`
  implements ramming and collision damage only, so there is no avoid-collision check to auto-succeed.
- **Required contract:** an Avoid Collision resolution that identifies the other vehicle's pilot and accepts an automatic-success rider.
- **Decision authority:** project owner. **Resolution:** _pending_.

### ECG-013 — No mounted state or mount-attacked reaction (Mounted Regiment)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (protected DefenseCalculator / attack path).
- **Rule (Galaxy at War):** once per round, as a reaction when your mount is attacked, make a Ride check. If it exceeds the mount's Reflex
  Defense, use the check result as the mount's Reflex Defense.
- **Evidence:** no V2 authority owns rider/mount state. The Bonded Mount talent action states its mounted benefits "remain GM/player
  adjudicated until the mount/rider UI owns mounted state". No reaction trigger exists for an attack against another creature, and the
  defense substitution belongs to the protected defense path.
- **Required contract:** mounted state, a mount-attacked reaction trigger, and a defense-substitution input. This is cross-workstream (also
  needed by talents such as Bonded Mount).
- **Decision authority:** project owner. **Resolution:** _pending_.

## Resolution records — ECG-008 to ECG-013 (owner decisions 2026-12-05; original entries above preserved unchanged)
- **ECG-008 — APPROVED** (general skill architecture). Only the highest applicable competence contribution applies (Skill Focus and team
  feats). Preserve the derived calculation and other legitimate sources; no parallel skill engine; no special-casing of the 13 feat names.
  - **Skill refactor addendum (same day):** this is a mandatory acceptance requirement for the upcoming V2 Skill Engine (see
    `docs/audits/phase-5c-skill-feat-compatibility-contract.md`). A patch to the legacy `skills.js` is not required before the refactor.
  - The 13 team feats stay PARTIALLY_CERTIFIED until it lands.
- **ECG-009 — APPROVED** (general combat architecture). Narrow attack-context contract for whether the target occupies or is adjacent to the
  attacker's fighting space:
  - reuse existing attack-context and positioning authorities;
  - keep player/GM-declared input distinct from verified token geometry;
  - Point-Blank Range alone never activates Zero Range;
  - keep its weapon restrictions and the ECG-004 non-stacking relationships.
- **ECG-010 — DESIGN APPROVED; implementation needs contract review.** Base Take 10 restrictions and Stealth movement penalties must work
  without the feats; source-backed failure-first cases and a minimal V2 contract proposal come first; no feat-specific skill calculations.
  - **Under the skill refactor:** a V2 Skill Engine requirement (compatibility contract, capabilities 5 and 6).
- **ECG-011 — DESIGN APPROVED; implementation needs contract review.** The base Aid Another action must resolve correctly before the
  team-feat riders can be certified: eligibility, success, bonus, target association, and expiration or consumption. Medical Team's
  healing rider stays distinct from ordinary check bonuses. Minimal architecture and tests come before any protected implementation.
  - **Under the skill refactor:** the skill-check part is a V2 Skill Engine requirement (capability 7); the action part stays with the
    action architecture.
- **ECG-012 — DEFERRED to vehicle architecture.** No special collision system in the feat workstream. Vehicle architecture must first own an
  Avoid Collision workflow that identifies the relevant pilots.
- **ECG-013 — DEFERRED to mounted-combat architecture.** Mounted state, attack-triggered reactions and defense substitution need cross-domain
  ownership. No talent changes and no separate mounted-combat authority in Phase 5C.
- **Implementing commits:** _pending (owning workstreams)_.

## ECG-014 — Feat on-hit effects cannot reach the on-hit execution surfaces (attack-option batch 2b) (registered 2026-12-05)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Protected files: `attacks.js`, `combat-target-effect-adapter.js`,
  `combat-option-resolver.js`. One shared gap, not per-feat handlers. No feat-specific branch is proposed.
- **Investigation (real resolver and adapter, `tests/helpers/feat-v2-probes.mjs`):**
  - `CombatOptionResolver.collectAttackModifiers` collects feat `targetEffectsOnHit` correctly. The attack-roll parts of these options
    execute today: for example the Staggering Attack −2 / −5 attack penalty.
  - `attacks.js` passes those effects to `CombatTargetEffectAdapter`. `buildPlans` executes only condition-track shift types. Every other
    type becomes `unsupported-target-effect … Resolve manually until a dedicated handler exists`. **None of the 18 batch-2b on-hit effects is
    a condition-track shift, so none executes.** A chat note is display, not execution.
  - The canonical special-mechanics families that DO execute are fed only from the weapon (`attacks.js`:
    `prepareCanonicalSpecialMechanics(weapon, …)`):
    - `status-effect` → `outcome-effects` → `ActorEngine.createActiveEffects`, with EffectIntent turn-owned expiry (vocabulary: skill-penalty,
      speed-set, conditions);
    - `threshold-adjustment` → damage options `thresholdAdjustment` → `ThresholdEngine.evaluateThreshold`;
    - `grab-grapple` → the grapple state machine.
  - Hook-side duplicates (`AREA_DAMAGE_RIDER`, `AUTOFIRE_TARGET_DEFENSE_RIDER`, `GRENADE_DAMAGE_RIDER`, `UNARMED_HIT_RIDER`,
    `SPECIAL_UNARMED_ATTACK_ACTION`, `RANGED_DAMAGE_RIDER`):
    - readers are attached to `CombatOptionResolver` / `game.swse.feats` by `area-explosives-runtime-patches.js` and
      `droid-combat-runtime-patches.js`, but **no call site invokes them** (repo-wide grep, 2026-12-05);
    - `RANGED_DAMAGE_RIDER` has no reader at all;
    - the semantic reconciliation's `BOTH_CONSUMED` label for these feats therefore means "a reader exists", not "executes";
    - not changed: AUD-RQ-FEA-003 forbids overwriting either representation.
- **Parts:**
  - **A — routing to an existing executing family** (spec exists):
    - Staggering Attack (Galaxy at War p.26) target skill penalty → `status-effect` skill-penalty;
    - Teräs Käsi Training (GaW p.28) DT −5 for this attack → `threshold-adjustment`;
    - Stava Training (GaW p.27) free Grab after a successful unarmed charge → `grab-grapple` initiate.
  - **B — timed target/relational modifiers missing from every vocabulary.** Feats:
    - Mechanical Martial Arts (Scavenger's Guide p.24): −5 melee attack and damage;
    - Opportunistic Trickery and Improved Opportunistic Trickery (Galaxy of Intrigue p.28): Reflex −2 / −5;
    - Blaster Barrage (Force Unleashed CG p.32): allies +2 circumstance on autofire against the target;
    - Flash and Clear (Clone Wars CG p.29): attacker gains concealment against the target;
    - Wrruushi Training (GaW p.28): target loses equipment bonus to Fortitude until encounter end.

    - Wrruushi Training `hitRiderRules` (GaW p.28): once per round on a successful unarmed attack, the attacker gains bonus HP equal to
      the Constitution modifier until encounter end (attacker-owned on-hit rider; no reader).

    These need new effect vocabulary, including target-relative effects owned by a third party (ally or attacker) and attacker-owned riders.
  - **C — forced movement from an attack result.** Feats:
    - Bantha Herder (GaW p.22): compare to Will, push 1 square;
    - Forceful Blast (GaW p.23): compare to Fortitude, push 1 square;
    - Staggering Attack (Scum and Villainy p.24): forgo extra dice, 2 squares per die.

    No forced-movement executor exists in the attack pipeline.
  - **D — attack-chained actions.** Feats:
    - Echani Training (KOTOR CG p.33): free-action unarmed attack vs Fortitude to knock prone, with size modifiers;
    - Halt (Unknown Regions p.26): same roll vs Grapple to halt movement and knock prone, and loss of remaining actions if it also exceeds DT;
    - (Improved) Opportunistic Trickery: the AoO is **sacrificed**, not rolled. The current `targetEffectsOnHit` carrier is the wrong trigger,
      recorded in the review and not changed (no consumer either way).

    These need an action/reaction chaining contract. Prone has no single setter even for weapons (`status-condition` is DEFER).
  - **E — damage-outcome and attack-resolution mutations.** Feats:
    - Destructive Force (GaW p.22): 1 die to adjacent targets when an object or vehicle is destroyed with damage at or above DT;
    - Slammer (Scavenger's Guide p.25): persistent condition on exceeding DT, removable by 8 hours rest or DC 20 Treat Injury;
    - Flood of Fire (Clone Wars CG p.29): area targets lose dodge/deflection to Reflex against this attack.

    The weapon `attack-resolution` family offers only an alternate defense.
- **Spec:** `tests/contract-gap-specs/ecg-014-feat-on-hit-effect-routing.spec.mjs`, covering part A only.
  - It fails first at "Staggering Attack skill penalty is executable, not a manual note".
  - It then asserts the Teräs Käsi `thresholdAdjustment` of −5.
  - Guard: `tests/feat-ecg014-spec-is-failure-first.test.mjs`.
  - Parts B–E get specs once the general workstream defines their vocabulary. Writing one now would be designing the contract.
- **Rules questions raised while classifying (register):**
  - AUD-RQ-FEA-006: Staggering Attack (S&V) and Sneak Attack extra dice.
  - AUD-RQ-FEA-007: Opportunistic Trickery "for the following round" duration.
  - Both block implementation only.
- **Decision authority:** project owner (protected change). **Resolution:** _pending_.

## ECG-015 — Grab/Grapple size category has no feat input (Stava Training) (registered 2026-12-05)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Protected: `scripts/engine/combat/combat-stat-rules.js`
  (`getGrappleSizeModifier`, the only grapple arithmetic), `scripts/actors/derived/derived-calculator.js`, `grappling-system.js`.
- **Rule (Stava Training, Galaxy at War p.27, paraphrased from Phase 4-B research):** count as one size category larger for Grab target-size
  limits and, if able to make grapple attacks, for the grapple size modifier.
- **Investigation:**
  - Canonical declaration `rules[GRAPPLE_SIZE_CATEGORY_BONUS] {value: 1}`. Repo-wide grep finds no reader.
  - `getGrappleSizeModifier(actorOrSize)` reads only the actor's own size. No modifier input exists, and the Grab size-limit check has none.
  - Stava is the only feat declaring this (grep of every `abilityMeta` carrier, 2026-12-05).
- **Required contract:** an effective-size-for-grapple input (the size category used for Grab limits and the grapple size modifier), fed by
  declared effects. The general workstream owns the name.
- **Spec:** none yet. There is no input to assert against, and inventing one would be designing the contract. The declaration is portable as
  is.
- **Not declared (recorded):** Teräs Käsi Training's printed Special (with Teräs Käsi Basics, one size larger for unarmed damage) has no
  canonical declaration. Batch 2c reviews it with the unread fields.
- **Decision authority:** project owner (protected change). **Resolution:** _pending_.

## Owner policy — Hybrid Tabletop Adjudication (2026-12-05) and reassessment of ECG-007 to ECG-015 (original entries above preserved unchanged)
- **Policy:** players and GMs establish situational facts; V2 authorities execute their mechanical consequences. Categories: AUTO /
  DECLARED_CONTEXT / MANUAL_RESOLUTION. The full text is in `CLAUDE.md`.
  - Retain a gap only where the engine cannot execute an agreed numerical or state-changing consequence the project intends to support.
  - Never retain one solely because Foundry cannot verify a circumstance the table can declare.
- **Ledger:** `MANUAL_BY_RULE` (unused) is renamed `MANUAL_RESOLUTION`. It now requires a note, the accepted `workflow` and `authorizedBy`
  (the owner policy or decision), so a defect cannot be silently relabelled. There is an optional per-effect `adjudication` annotation.
- **Applied directly:** only reclassifications the owner named, or that follow from the gap-retention rule with no missing numeric
  consequence. Everything else is listed under "Proposed, awaiting owner designation" and is unchanged.

| Gap | Before | Reassessment | Result |
| --- | --- | --- | --- |
| ECG-007 Advantageous Attack | Formula missing; "has not acted" must come from combat-turn state | Owner: an explicit target-has-not-acted declaration is acceptable; tracker verification is optional. The **formula** (`heroicLevel − floor(heroicLevel/2)` from `level-split.js`) is still a numeric consequence the resolver cannot compute | **Retained, narrowed to the formula.** Context becomes DECLARED_CONTEXT (tracker = optional suggestion). The spec's assertion "a caller flag cannot override turn state" and the no-combat case are **not changed**: they encode the earlier ruling and conflict with the policy → question **HP-Q1** |
| ECG-008 competence stacking | Untyped sum | Pure math | **Retained, unchanged** |
| ECG-009 Zero Range adjacency | Needed a producer of the within/adjacent fact plus a resolver gate | Owner: a declared within-or-adjacent condition is acceptable; geometry is optional. Canvas-free today: the attack dialog's **Range Band** select is player-chosen (`roll-config.js`, "Custom / GM" included), and selecting the Zero Range option is the declaration. Both are needed (probe: no band ⇒ nothing; Point-Blank band + option ⇒ +1 attack, +1 die; Short ⇒ nothing) | **Withdrawn (resolved by policy).** Zero Range = DECLARED_CONTEXT. The ECG-009 spec and guard are retired: their premise "option selected but not adjacent" contradicts the declaration model. ECG-004 non-stacking still applies; starship-combat exclusion still not certified |
| Team-feat ally count (EXP-1) | PARTIAL: count player-declared | Owner: player-declared qualifying-ally count is an acceptable primary input | **Declared count accepted.** Registry scopes reworded; still PARTIAL only for ECG-008 |
| ECG-010 Wary Sentries (Take 10) | Base threatened/rushed restriction not modeled | The skill dialog always offers Take 10; threatened/rushed is a table-declared circumstance; nothing numeric is missing | **Take 10 part withdrawn.** Wary Sentries secondary clause = MANUAL_RESOLUTION. A declared threatened/rushed input is an optional V2 Skill Engine enhancement (R-6) |
| ECG-010 Covert Operatives (Stealth movement) | Base Stealth movement penalty not applied | Movement can be declared, but the base penalty and the −2 reduction are numeric consequences | **Retained, narrowed** to "declared movement band → base penalty → typed reduction" (V2 Skill Engine R-6). Whether the project intends to support it is **HP-Q2** |
| ECG-011 Aid Another riders | No aid lifecycle | No automated cross-actor lifecycle needed. A declared "aided by an ally (with the same team feat)" input on the aided check suffices. The +2/+4 amount and Medical Team's +4 HP are numeric | **Retained, narrowed** to the declared aid input and typed amount (V2 Skill Engine R-11). Design approval and contract review requirement unchanged |
| ECG-012 Unified Squadron | No Avoid Collision resolution | Owner: GM-confirmed eligibility and manual collision resolution are acceptable | **Withdrawn.** MANUAL_RESOLUTION. Recording the success in Foundry is optional |
| ECG-013 Mounted Regiment | No mounted state or reaction trigger | Owner: player/GM-triggered reaction with a supplied Ride check is acceptable | **Withdrawn.** MANUAL_RESOLUTION. A declared target-defense override in the attack path is an optional enhancement |
| ECG-014 A routing (Staggering, Teräs Käsi, Stava grab) | Feats cannot reach executing families | Numeric/state consequences already supported for weapons | **Retained** |
| ECG-014 B timed modifiers | No vocabulary | State-changing consequences (target modifiers, ally bonus, concealment, equipment-bonus removal, bonus HP) | **Retained** |
| ECG-014 C forced movement (Bantha Herder, Forceful Blast) | No executor | Owner: the GM/player determines the destination; no token movement required | **Withdrawn for movement.** MANUAL_RESOLUTION (subject to part F). Staggering Attack (S&V) stays on AUD-RQ-FEA-006: forgoing extra dice is a damage-math consequence |
| ECG-014 D chained actions / E outcome mutations | — | Echani follow-up, Halt, Opportunistic Trickery sacrifice and Destructive Force adjacency are table-resolvable. Slammer persistent CT and Flood of Fire defense mutation are numeric/state | **D and Destructive Force: proposed MANUAL_RESOLUTION (HP-D1), unchanged until designated. Slammer and Flood of Fire: retained.** Halt also awaits source verification |
| **ECG-014 F (new)** manual-resolution instructions | — | For MANUAL_RESOLUTION on-hit effects the adapter prints `unsupported target effect type "<type>". Resolve manually until a dedicated handler exists`. That is not a clear player/GM instruction and labels intentional manual mechanics as defects (policy: "required action is clear", "no false claim") | **New retained requirement** (protected `combat-target-effect-adapter.js`): render the declared effect `description` as the table instruction for manual effects. Until then those effects are accepted workflows with this limitation |
| ECG-015 grapple size | No feat input | Grapple size modifier is numeric. The Grab size limit can be table-declared | **Retained** for the grapple modifier |

- **Open owner questions (architecture, not SWSE rules):**
  - **HP-Q1 — precedence when verified state and a declaration disagree** (ECG-007 is the first case). Options: (a) verified state wins over
    a player declaration while a GM confirmation wins over both; (b) verified state only prefills the declaration and the submitted
    declaration is final; (c) verified state wins whenever present. The policy text ("optional suggestions … GM authority") is compatible
    with (a) and (b). It conflicts with the earlier ECG-007 ruling line kept in its spec. No recommendation is made.
  - **HP-Q2 — Stealth movement penalties:** should the V2 Skill Engine support them through a declared movement band (ECG-010 retained), or
    should they be designated MANUAL_RESOLUTION (ECG-010 withdrawn)?
- **Proposed, awaiting owner designation (HP-D1):** MANUAL_RESOLUTION for Echani Training's follow-up attack, Halt (after source
  verification), the Opportunistic Trickery sacrifice step (its Reflex penalty stays part B), and Destructive Force's adjacent damage (table
  identifies adjacent targets and rolls one die). These remain ENGINE_CONTRACT_GAP in the ledger until designated.
- **Specs:** ECG-009 spec and guard deleted (requirement withdrawn by the owner). ECG-007, ECG-008, ECG-014 and the ECG-004 spec are unchanged.

## Resolution records — HP-Q1, HP-Q2, HP-D1 (owner decisions 2026-12-07; policy section and entries above preserved unchanged)
- **HP-Q1 — Option B approved.**
  - Combat-tracker state is advisory and may prefill. The submitted player/GM declaration is authoritative for the resolution, subject to GM
    override. A declaration is never rejected for disagreeing with inferred turn state. Provenance is preserved.
  - `tests/contract-gap-specs/ecg-007-full-heroic-level-damage.spec.mjs` is rewritten accordingly:
    - the numeric rows are kept (heroic 1/5/6; heroic 5 + nonheroic 4; vehicle exclusion; no attack bonus);
    - eligibility comes by declaration with no combat;
    - the declaration overrides the tracker in both directions;
    - a GM-confirmed declaration decides;
    - prefill applies when nothing is submitted (turn order, not initiative);
    - an agreeing tracker plus declaration gives +3 once, never +6.
  - It still fails first at "heroic 6, target has not acted (declared) => +3 damage" (guard updated). ECG-007 stays retained for the formula.
- **HP-Q2 — declared movement band.** The V2 Skill Engine accepts a declared Stealth movement circumstance and applies the published penalty
  and qualifying feat adjustments (Covert Operatives). No canvas or token verification. Recorded in the Skill Engine Refactor Integration
  TODO; nothing implemented in the legacy resolver. ECG-010 stays a Skill Engine requirement for this part only.
- **HP-D1 — manual resolution approved** for Echani Training's follow-up unarmed attack, Halt (AoO interruption and secondary effects;
  owner-verified Unknown Regions p.26), Opportunistic Trickery and Improved Opportunistic Trickery (sacrificed AoO and the timed Reflex
  penalty), and Destructive Force's adjacent damage.
  - **Instructions verified (2026-12-07):** each canonical description matches the printed rule and carries every clause the owner listed.
    - Echani: once per encounter, vs Fortitude, at most one size larger, Large/Huge/Gargantuan/Colossal +5/+10/+20/+50, stable +5.
    - Halt: Weapon Focus weapon, up to one size larger, same die roll vs Grapple, halt and prone, actions kept unless DT is exceeded, damage
      applies normally, Charge ended.
    - Opportunistic Trickery / Improved: sacrificed AoO, once per turn, −2 "for the following round" / −5 until end of the target's next
      turn.
    - Destructive Force: object or vehicle, damage ≥ DT and reduced to 0 HP, 1 die of the attack's damage type, all adjacent targets
      including allies.
  - **Machine-declaration discrepancies (recorded; not overwritten):**
    - Echani `FOLLOW_UP_ATTACK` lacks the size limit and the size/stability Fortitude bonuses (pack-vs-hook, AUD-RQ-FEA-003).
    - Halt's option lacks the size limit and the Charge clause (AUD-RQ-FEA-003).
    - Opportunistic Trickery and Improved model the sacrificed AoO as an on-hit effect and omit once-per-turn. They have no hook; the
      correct carrier is an AoO-substitution declaration, a correction requirement for the portable-declaration pass.
    - Destructive Force's effect says "1 weapon die" where the print says "1 die of damage (of the same type)". Manual play follows the
      printed text.
    - Forceful Blast's pack option omits the Fortitude comparison and size limit (already recorded).
  - **ECG-014 part F** (clear manual instructions on the attack card instead of the generic note) stays a presentation requirement, deferred
    to the UI refactor per the owner. Manual resolution is the execution method; the canonical description is the authoritative instruction.
- **ECG-014 part C remainder:** for Staggering Attack (S&V), removing the forgone feat dice from damage is a numeric consequence (declared
  number of dice forgone). The movement itself is manual.
- **Owner question EXP-2 (open; not self-approved):** should Staggering Attack (S&V, `c9c4130a55761330`) receive a typed machine declaration
  (forgone feat-granted dice; 2 squares per die; no AoO)?
  - Adding one moves a second "Staggering Attack" identity into the AUD-RQ-FEA-003 differing population. The orphan hook
    `weapon-armor-rider-normalization-hooks.js` stamps by name, so 93 would become 94.
  - The census guard (`tests/helpers/feat-normalization-population.mjs`) admits that only through an owner-authorized expansion naming the
    identity.
  - Until then the ruling lives in the canonical Benefit text, with regression coverage, and the ledger effect stays `manual:benefit`.

## ECG-016 — Attack options: attacker-side defense modifiers are never applied; usage limits are never enforced (batch 2c) (registered 2026-12-07)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Protected files: `combat-option-resolver.js`, `attacks.js`. One shared
  contract, not per-feat handlers.
- **Part A — attacker's own timed defense modifier.**
  - `CombatOptionResolver._collectAttackModifiersBase` spreads each selected option's `defenseModifier` into
    `collectAttackModifiers().defenseModifiers`. Repo-wide grep on 2026-12-07 found no reader of that array: no ActiveEffect, no
    `ModifierEngine` input, no `DefenseCalculator` input. The modifier is forwarded, never applied.
  - Feats affected (printed values):
    - Melee Defense (Core p.86): +N dodge Reflex until the start of your next turn.
    - Sniper Shot (KOTOR CG p.35): −5 Reflex until the beginning of your next turn.
    - Tool Frenzy (Scavenger's Guide p.25): −2 Reflex until the end of your next turn.
    - Rebel Military Training (Rebellion Era CG p.30): +2 dodge Reflex until the start of your next turn.
  - **Charging Fire (Core p.82)** declares −2 Reflex, but the printed text calls it the normal Charge penalty ("as with a normal Charge").
    When part A lands, the general Charge authority must own that penalty, or the feat's restatement must be marked as such, so it is
    never applied twice (hybrid policy: no duplicate application).
  - These are deterministic numbers (dodge typing included), so the gap is retained under the hybrid policy. Existing executing family
    for comparison: `status-effect` → `ActorEngine.createActiveEffects` with EffectIntent turn-owned expiry. Its vocabulary has no defense
    modifier.
  - Evidence: `tests/feat-b2c-attack-option-fields.test.mjs` asserts the forwarding (not execution).
- **Part B — usage limits (`oncePer`) on attack options.**
  - The resolver never reads `oncePer`; the option stays selectable on every attack. Elsewhere, reactions enforce encounter limits in
    `reaction-rule-adapter.js`, and `ability-combat-action-resolver.js` only displays "Once per X".
  - Feats affected:
    - Flèche (Galaxy of Intrigue p.27): once per encounter.
    - K'thri Training (GaW p.27): once per round; its half-damage miss is once per encounter.
    - Teräs Käsi Training (GaW p.28): once per round.
    - Wrruushi Training (GaW p.28): once per encounter; the bonus HP is once per round.
    - K'tara Training (GaW p.27): the mute strike is once per encounter; the flat-footed die is on one unarmed attack per turn
      (undeclared).
  - Layer B rejects these declarations because `oncePer` is not read. Their executing numeric parts are therefore recorded with test
    evidence in the review and not registry-certified. The ratchet is not loosened.
- **Owner question HP-Q3 (open).** The hybrid policy says to keep enforcing "resource costs" and not to build "substantial … timing …
  infrastructure". Should attack-option usage limits be:
  - AUTO-enforced (per-encounter or per-round use state), or
  - player/GM-tracked (MANUAL_RESOLUTION, with the limit shown on the option)?

  No recommendation is made.

## ECG-017 — Slider attack options apply the unclamped submitted value (registered 2026-12-07)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Protected file: `combat-option-resolver.js`.
- **Defect:**
  - `hydrateOption` computes `max = min(BAB, declared max)` and a clamped `value` (the ECG-001 spec asserts these).
  - `_collectAttackModifiersBase` applies `selectedValue(options, id)`, the raw submitted number.
  - The attack dialog renders `<input type="number" max=…>`, and an HTML `max` does not constrain a submitted value.
- **Measured** (real resolver, 2026-12-07):
  - Melee Defense at BAB 2 with 5 selected → attack −5 and Reflex +5 forwarded (print: may not exceed BAB → −2 / +2).
  - BAB 12 with 9 selected → −9 (print cap 5).
  - Power Attack at BAB 2 with 5 selected → −5 attack.
- **Rules authority:** printed caps (Core p.87 Power Attack, p.86 Melee Defense). No ruling needed; this is a technical defect against
  established behavior. The fix belongs to the protected-file owner.
- **Specification:** `tests/contract-gap-specs/ecg-017-slider-selection-clamp.spec.mjs`. It fails first at "Melee Defense BAB 2, select
  5 => -2 (clamped to BAB)". The guard is `tests/feat-ecg017-spec-is-failure-first.test.mjs`.

## Owner proposal HP-D2 — manual resolution for attack-chained follow-ups (batch 2c; awaiting owner designation, not self-approved)
- Proposed MANUAL_RESOLUTION, following the HP-D1 pattern:
  - **Crossfire** (Force Unleashed CG p.33): on a miss against a target with soft cover, roll the same weapon and bonus against the
    soft-cover provider, once per round.
  - **Grazing Shot** (Galaxy of Intrigue p.27): a second roll against a target within 6 squares; on a hit, split one damage roll equally;
    on a miss, no damage to either target.
  - **Wicked Strike** (Scum and Villainy p.25, errata): after Rapid Strike damage, once per turn, a second attack at −2 against another
    target within reach for half the original damage.
- Each instruction is complete in the canonical record (`CANONICAL_TEXT_MATCHES_RULE` / `CANONICAL_ERRATA_APPLIED`).
- The numeric consequences are table arithmetic on rolled values: the half or split damage. They stay ECG-014 part D until the owner
  decides.
- Area extents use the same pattern but are recorded under the existing hybrid policy (geometry): Artillery Shot +2 squares, Spray Shot
  1 square, Strafe 1×4 line and the jetpack special. The area hooks are themselves flagged `advisoryOnly` / `canvasAutomation`, and their
  readers have no call site.

## ECG-018 — Attack dialog cannot declare context flags; declared `suppresses` flags and attack-margin inputs have no reader (batch 2c) (registered 2026-12-07)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Protected files: `roll-config.js`, `combat-option-resolver.js`,
  `combat-roll-math.js`.
- **Part A — no declaration surface for `requiresContextFlags`** (hybrid policy: "allow situational conditions to be declared").
  - `CombatOptionResolver.getAttackOptionsWithState` builds the dialog's option list with a discovery probe. The probe forces only
    aim / charge / autofire / point-blank true and never satisfies `requiresContextFlags`, so an option gated on a context flag is
    neither discovered nor selectable.
  - The attack dialog (`roll-config.js`) has no input that sets `contextFlags` or any of these flag keys (grep 2026-12-07). Firing into
    melee likewise has no input: `combat-roll-math.js` reads `context.firingIntoMelee`, but nothing in the dialog supplies it.
  - Offline, the resolver math is correct when a caller supplies the flag (tests pass the flag directly); live, the option is
    unreachable.
  - Feats gated on a context flag (16):
    - Justice Seeker, Separatist Military Training, Anointed Hunter, Flood of Fire, Crossfire, Deadly Sniper, Trench Warrior and Aiming
      Accuracy;
    - Steadying Position, Autofire Assault, Hobbling Strike, Momentum Strike, Pistoleer, Bowcaster Marksman, Prime Shot and Cornered.
  - **Effect on earlier certifications (recorded, not silently reclassified):** seven B2a registry entries certify offline math whose
    declared fact cannot currently be entered live. They are Aiming Accuracy, Cornered, Justice Seeker, Prime Shot, Separatist Military
    Training, Trench Warrior and Bowcaster Marksman. Their offline status stands. Each now carries ECG-018 and a scope note, and their
    live Foundry tests will fail until part A lands. Presentation belongs to the UI refactor; the declaration contract (which flags,
    provenance) belongs to the protected-file owner.
- **Part B — declared `suppresses` flags are unread except cover.** `CombatEngine` reads only `suppresses.coverBonus` / `suppresses.cover`.
  - **Precise Shot** (Core p.87) executes through the name-keyed `actorHasFeatNamed(actor, 'Precise Shot')` in
    `combat-roll-math.js#shootingIntoMeleePenalty`, not through its declared `suppresses: ["firingIntoMeleePenalty"]`. Correct behavior,
    not converged; the same class as ECG-002 (Point-Blank Shot).
  - **Sniper** (Core p.88) executes through `sniper-runtime-patches.js` attack-modifier middleware, keyed by name or by a hook-stamped
    `IGNORE_SOFT_COVER` rule: +cover bonus to attack when soft cover is in context. It is not executed through its declared
    `suppresses: ["softCoverFromCreature"]`. The soft-cover context has no dialog input either (part A).
  - Sniper's design is an offset. `CombatEngine` adds `options.coverBonus` to the defense, and the middleware adds the same amount to the
    attack, so the net is zero only when both see the same cover bonus. With a bare `softCover` flag and no `coverBonus`, the middleware
    defaults to +5 and no defense bonus is added, a net +5 gain. Today this is unreachable live because soft cover cannot be declared;
    it is a correction requirement for whoever lands part A (ignore the cover rather than offset it, or guarantee a single source).
    Offline evidence: `tests/feat-b2c-attack-option-fields.test.mjs`.
  - **Charging Fire** `suppresses: ["chargeAttackBonus"]` is unread. The behavior is correct because the dialog applies the Charge +2 to
    melee only.
- **Part C — attack-result inputs and typed option bonuses.**
  - **Heavy Hitter** (Unknown Regions p.26) declares `damageModifierFormula: "context.attackMarginDividedBy5"`. No code supplies
    `attackMarginDividedBy5` (grep 2026-12-07), so the +1 damage per 5 points over Reflex never applies. Its on-hit attack and speed
    suppression is ECG-014 part B.
  - **Anointed Hunter** (Clone Wars CG p.28) prints a **competence** +1. Attack-option contributions enter the attack total untyped
    (breakdown type "attack"), so competence stacking is not enforced against another competence attack bonus. This is the same
    observation recorded for Prime Shot and Bowcaster Marksman in B2a.
- No recommendation is made on presentation; the numeric consequences are deterministic, so the gap is retained.

## Governance blocker — protected baseline vs. the moved base branch (recorded 2026-12-07; not self-resolved)
- PR #1191 CI runs on the merge ref (head + `refactor/coordinated-backlog-completion`). The base gained two commits that change protected
  files:
  - `699d62436` modifies `scripts/rolls/skills.js` ("Commands: bind /swse roll skill through the canonical pre-roll dialog");
  - `1cf96ed1c` removes `scripts/engine/combat/subsystems/vehicle/index.js` ("D-13(A) slice 1: retire 8 verified-dead legacy modules").
- `tests/phase-5c-ratchet-protected-contracts.test.mjs` therefore reports PROTECTED_FILE_MODIFIED / PROTECTED_FILE_REMOVED on the merge
  ref, first seen on head `d9ed7fead` (merge `ccf7c7c`). The branch itself modifies no protected file; the local head-only run passes.
- The manifest `data/audits/phase-5c-ratchet/protected-combat-contracts.json` is a governance file that cannot change inside the feat
  workstream. Re-baselining onto the new base (or approving these two upstream changes) is an owner decision. Nothing was re-baselined,
  excepted or weakened here.
- **HP-D2 addendum (2026-12-07).** Knife Trick (Scum and Villainy p.23, errata) is also proposed for MANUAL_RESOLUTION: it threatens
  squares while holding a successfully concealed weapon, and draws that weapon for the attack of opportunity. These are action and threat
  permissions with no numeric consequence; currently AUTOMATABLE_NOT_IMPLEMENTED.
- **Pistoleer duplicate application corrected (2026-12-07).** The hold-out opening shot measured +4 because the declared ATTACK_OPTION
  `pistoleerHoldOut` (+2, resolver) and the registered pistoleer middleware (+2) both applied. The fix is a guard in the non-protected
  `scripts/engine/feats/pistoleer-runtime-patches.js`: the middleware skips its bonus when the declaration is present. The frozen middleware
  registration is unchanged, and legacy copies without the declaration keep the middleware +2. Test: `tests/feat-b2c-attack-option-fields.test.mjs`.

## ECG-019 — Typed weapon rules: flag-only outputs have no executor; identity-keyed penalties; latent duplicate steps (batch 3a) (registered 2026-12-07)
- **Scope.** Batch 3a reviewed the typed weapon rules on `abilityMeta.rules` that `CombatOptionResolver.collectWeaponRuleModifiers` reads,
  plus carriers with no reader: Riflemaster, Disabler, Primitive Warrior, Mighty Throw, Long Haft Strike, Wookiee Grip, and Dual Weapon
  Mastery I/II/III. The die-step, die-size-step and ability-to-attack cases execute through the resolver and `combat-roll-math`, and are
  certified (`weapon.rule` contract, `tests/feat-b3a-weapon-rules.test.mjs`).
- **Part A — Accurate has no central executor.** `EffectiveWeaponQualityResolver.apply` stamps the Accurate quality, but no shared
  reader turns it into its effect (no short-range penalty). The Riflemaster and Pistoleer middlewares each carry a private copy of that
  arithmetic (`applyAccurateShortRangeBonus`). The droid-combat middleware stamps Accurate for Disabler's Ion Rifle but has no copy, so
  nothing changes (tested). Adding a third copy feat-side would be a parallel implementation, so it was not done. Requirement: one reader
  of the effective quality set in the attack path (protected `combat-roll-math.js` or the resolver), after which the two private copies
  retire.
- **Part B — `braceAutofireAllowed` has no reader** (Riflemaster's Blaster Carbine branch). The resolver case and the middleware both set
  the flag; no autofire or brace code reads it.
- **Part C — size/grip overrides do not reach the wielding authority.** Riflemaster's Light Repeating Blaster treated as Medium publishes
  `effectiveWeaponSize`, which only `dual-wield-combat-shape-resolver.js` reads; `items/weapon-runtime/wielding-size.js` reads weapon
  records only. Wookiee Grip's `WEAPON_HANDLING_OVERRIDE` (a two-handed weapon in one hand, −2 attack) has no reader at all; the pack
  declaration also omits the −2.
- **Part D — identity-keyed multi-attack penalty.** Dual Weapon Mastery I/II/III are correct (−5/−2/0, proficiency-gated; weapon 5D-F
  tests). `scripts/combat/multi-attack.js` selects the penalty by feat slug through `CapabilityRegistry`; the hook's
  `DUAL_WEAPON_MASTERY_PENALTY` and the pack's `multiAttackRules` are unread. This is correct but not converged, the same class as ECG-002.
- **Part E — duplicate weapon-rule representations.** On live actors Riflemaster carries the pack `WEAPON_DAMAGE_DIE_SIZE_STEP` and a
  hook-appended copy, and both apply (`damageDieStepIncreases` 2). The canonical Heavy Blaster Rifle (3d10) still rolls d12 only because
  the die ladder caps there, so there is no visible defect today; a d8 weapon in the same scope would also end at d12. Disabler's hook
  `WEAPON_DAMAGE_DIE_SIZE_SET` writes `damageDieSizeSet`, which nothing reads, so the Ion Pistol steps exactly once. Neither duplicate was
  removed: the hook vs pack representations are AUD-RQ-FEA-003 material, and editing the hooks would change the census reconciliation
  this workstream may not self-approve. Disposition belongs to the portable-declaration pass.
- **Not gaps (recorded for completeness).**
  - Disabler's Ion Grenade burst radius 3 is MANUAL_RESOLUTION under the hybrid policy (area geometry).
  - Mighty Throw's range extension is DECLARED_CONTEXT: the range band is player-selected in the attack dialog. Both follow the policy's
    gap-retention rule; neither is a new owner designation.
  - Long Haft Strike's double-weapon mode executes through the weapon relation `UNLOCKS_DOUBLE_WEAPON_MODE` (weapon workstream, canonical
    identity). Its unread feat declaration is DATA_MIGRATION_REQUIRED.
- No recommendation is made on design. Parts A–D are deterministic consequences, so the gap is retained.

## Resolution records — batches 2c and 3a owner review (owner decisions 2026-12-07; all entries above preserved unchanged)

### HP-Q3 — attack-option usage limits are player/GM-tracked
- **Decision:** once-per-turn, once-per-round and once-per-encounter limits are player/GM-tracked. Preserve the limits accurately in data and
  instructions. Do not claim enforcement. Numeric effects and genuine resource expenditures must still be applied correctly.
- **Effect on ECG-016 part B:** the enforcement requirement is withdrawn. Part B is retained only as a record that the resolver does not
  enforce `oncePer`. That is now the intended behavior, not a gap. Part A (attacker-side defense modifiers) is unchanged and still open.
- **Implementation (feat workstream, Layer B validator — feat-owned tooling, not a protected engine file):**
  - `oncePer` is accepted on an `ATTACK_OPTION` when it names a known period (`turn`, `round`, `encounter`, `day`).
  - A registry entry whose selected declaration carries `oncePer` must cite HP-Q3 in its scope. This keeps an unenforced limit from being
    presented as enforced.
  - `actionCost` and `resource` are still rejected. HP-Q3 covers usage limits, not action costs or resource expenditure.
- **Certified under HP-Q3 (PARTIAL, registry `B3a-owner (HP-Q3)`):** Flèche, K'tara Training (mute strike) and Wrruushi Training
  (Fortitude strike), for their executing numeric parts.
  - K'tara's flat-footed scope now cites HP-Q3.
  - K'thri Training stays uncertified: its declaration carries `actionCost: "swift"`.
- **Possible owner question HP-Q4 (not self-approved, no recommendation):** may a declared action cost be accepted on the same
  player/GM-tracked basis? The hybrid policy says resource costs keep being enforced, so this is not inferred from HP-Q3.

### HP-D2 — manual resolution for attack-chained follow-ups
- **Decision:** manual resolution is approved for Crossfire, Grazing Shot, Wicked Strike and Knife Trick. Follow-up attacks use normal
  mechanics: attack penalties, damage division, conditions and limits.
- **Implementation:**
  - Crossfire, Grazing Shot and Wicked Strike are MANUAL_RESOLUTION in the review, each with a workflow from its canonical text and
    `authorizedBy` citing this record.
  - Their limits are player/GM-tracked under HP-Q3.
  - ECG-014 part D (`followupAttack` has no reader) is kept as the reference for any future automation.
- **Knife Trick is not certified.** The owner requires its complete text to be verified against the printed source (Scum and Villainy
  p.23) before its workflow is certified. The printed page is not in the repository or the local research (searched 2026-12-07). The
  review keeps its prior status, carries a draft instruction marked NOT certified, and names the verification as the next action.

### Baseline reconciliation — authorization recorded; not executed by this workstream
- **Decision:** a narrowly scoped protected-baseline reconciliation is approved for exactly two base commits:
  - `699d62436` (`scripts/rolls/skills.js`);
  - `1cf96ed1c` (removal of `scripts/engine/combat/subsystems/vehicle/index.js`).
- **Who performs it:** the general architectural authority, through the documented governance process. "The feat workstream must not
  silently re-baseline itself."
- **Constraints:** preserve the original baseline evidence. No global waivers, no test weakening, no blanket exceptions and no
  golden-outcome changes.
- **Feat workstream action:** none. The protected manifest and `tests/phase-5c-ratchet-protected-contracts.test.mjs` are untouched. That
  test keeps failing on exactly these two files until the architecture owner reconciles the baseline.
- **PR #1191** stays unmerged until exact-head and merge-context CI are green.

### ECG-017 and ECG-019 — priority
- **ECG-017:** stays a high-priority protected engine fix. Clamp at the application boundary and test the applied numbers. The
  failure-first spec `tests/contract-gap-specs/ecg-017-slider-selection-clamp.spec.mjs` is unchanged. The fix belongs to the
  protected-file owner.
- **ECG-019:** preserve single application even when a die cap hides duplicates. Do not certify Riflemaster's die step until the duplicate
  is addressed. See the part E correction note below.

### Correction note — ECG-019 part E (2026-12-07; the part E text above is preserved unchanged)
- **The part E statement was wrong.** It said that on live actors Riflemaster carries both the pack and a hook-appended
  `WEAPON_DAMAGE_DIE_SIZE_STEP`, with both applied.
- **The measurement error:** the batch 3a evidence appended the hook's rules to the pack rules. The Riflemaster hook **replaces** the
  rules array instead; Pistoleer and Sniper do the same, while Disabler and Droid Combat append.
- **What each real actor state carries:**
  - Pack state (feat embedded at actor creation; no hook fires): the pack step only.
  - Hook-normalized state: the hook step only.
  - Either way, exactly one die-size step.
- **Evidence now:**
  - `tests/helpers/feat-live-simulation.mjs` is the single production simulation, shared by the census ledger and the tests. It applies
    the hook's update, so append and replace are both modeled.
  - `tests/feat-b3a-weapon-rules.test.mjs` asserts one step in both states. A d8 weapon in scope rolls `3d10 + 3`, not d12, so a die cap
    cannot hide a duplicate.
  - The census ledger (`feat-mechanical-matrix.mjs`) is now replace-aware: `packRulesReplacedLive` and hook-written keys.
- **What remains is dual representation, not double application:**
  - The hook entry is DATA_MIGRATION_REQUIRED.
  - Disabler's `damageDieSizeSet` has no reader, so the Ion Pistol steps once, as part E said.
- **Owner confirmation requested:** whether this closes the ECG-019 single-application condition for Riflemaster's die step. It is not
  self-approved. The registry entry for the pack-state step is unchanged from batch 3a.

### Correction note — Pistoleer hook-normalized state (2026-12-07)
- **Defect (technical, against the printed value):** the batch 2c fix (+4 → +2) covered only the pack state. On a hook-normalized actor,
  the pistoleer hook also stamped an ungated hold-out `WEAPON_ATTACK_BONUS` (+2).
  - Result before the fix: +2 against a target that had already acted, and +4 against one that had not with the option declared.
  - Printed value: +2 against a target that has not yet acted, otherwise 0.
- **Fix:** `scripts/engine/feats/pistoleer-normalization-hooks.js`. This is a feat-owned module, not protected, and its middleware
  registration is unchanged.
  - The hook no longer stamps the ungated rule. The opening shot is executed by the middleware and the declared option, as in the pack
    state.
  - An item that still carries the stale rule is rewritten when the hook next runs.
- **Census effect:** disclosed, not silent.
  - The population is unchanged (106; Pistoleer was already a member).
  - Pistoleer's hook rule count goes 3 → 2; the semantic classes go BOTH_CONSUMED 27 → 26 and RULE_COUNT_ONLY 14 → 15.
  - The reports were regenerated; the guard and its counts are unchanged.
- **Tests:** `tests/feat-b3a-weapon-rules.test.mjs` covers both states, including the stale-rule rewrite.

## ECG-020 — Grapple feats: printed outcomes that the grapple authority does not execute; declarations unread (batch 3b) (registered 2026-12-07)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Protected files: `scripts/combat/systems/grappling-system.js`,
  `scripts/engine/combat/grapple-state-engine.js`.
- **How it executes today:** Pin, Trip, Throw and Crush are maneuvers of the protected grapple authority (`SWSEGrappling`). They are gated
  by feat identity (`swseActorHasFeatExact`, `_hasFeat`). The pack `GRAPPLE_RIDER` declarations have no reader, and neither do the
  hook's `grappleRules` `UNLOCK_GRAPPLE_MANEUVER` entries for these four feats: correct gating, not converged (the ECG-002 class).
- **Measured** on the real maneuvers (`tests/feat-b3b-grapple-riders.test.mjs`, harness `tests/helpers/grapple-maneuver-harness.mjs`):
  - Pin: pinned state applied; Dex loss to Reflex applied by `DefenseCalculator`.
  - Trip: Prone applied.
  - Throw: one bludgeoning damage application, and the grapple is released.
  - Crush: one damage application against a Pinned target, refused otherwise.
- **Part A — Trip does not end the grapple.** Core p.88: the opponent "falls Prone in its space and is no longer considered Grappled".
  `tripGrappledOpponent` sets Prone and never calls `GrappleStateEngine.clearPair`.
- **Part B — Throw does not knock the target prone.** Core p.88: the opponent "falls Prone in any unoccupied space you desire up to 1
  square beyond your reach". `throwGrappledOpponent` applies damage and releases the grapple, but never sets Prone. The landing square is
  a table determination (hybrid policy) and is not part of this gap.
- **Part C — the Pin duration is not expired.** Core p.87: Pinned "until the start of your next turn". The pinned state is created with
  `duration: {}`, and no turn-start expiry exists, so it lasts until an escape or release. The turn-owned expiry family (EffectIntent)
  exists but is not reached. The duration is printed, so this is a deterministic consequence.
- **Part D — Crush ignores claw damage.** Core p.83: "your Unarmed damage or claw damage, whichever is greater".
  `_rollAndApplyGrappleDamage` uses the virtual unarmed weapon only, with no comparison against a natural claw. Throw's "Unarmed attack
  damage" has no claw clause.
- **Not gaps:**
  - "You cannot use the Pin and Trip feats during the same round" (Pin/Trip Special) is a usage limit, player/GM-tracked under HP-Q3.
  - Crush is offered whenever the target is Pinned rather than only "immediately" after a successful Pin. That is a timing limit tracked
    the same way. Both are recorded in the review notes.
- **Rules question, not decided here:** whether grapple damage ("equal to your Unarmed damage") includes one-half heroic level. The engine
  rolls the unarmed die plus Strength only. See AUD-RQ-FEA-010.
- **Specification:** `tests/contract-gap-specs/ecg-020-grapple-feat-outcomes.spec.mjs` covers parts A and B. It fails first at
  "Trip => defender no longer Grappled". The guard is `tests/feat-ecg020-spec-is-failure-first.test.mjs`. Parts C and D need a design
  decision (expiry owner, natural-weapon source) and have no spec yet.

## Owner proposal HP-D3 — manual resolution for more attack-chained follow-ups and AoO capacity (batch 3b; awaiting owner designation, not self-approved)
- Proposed MANUAL_RESOLUTION on the HP-D2 pattern. Each instruction is complete in the canonical record
  (`CANONICAL_TEXT_MATCHES_RULE` / `CANONICAL_ERRATA_APPLIED`).
  - **Cleave** (Core p.83): on reducing an opponent to 0 HP, one immediate extra melee attack against another opponent within reach, with
    the same weapon and attack bonus, once per round. Today `core-combat-reaction-runtime-patches.js` posts a "Cleave Available" chat
    prompt when a target drops; the pack `EXTRA_ATTACK` declaration is unread.
  - **Collateral Damage** (Scum and Villainy p.21, errata): after Rapid Shot damage from a single non-area attack, once per turn on your
    turn, a second attack at −2 against a second target within 2 squares of the first; on a hit, half the original damage. This is the
    ranged twin of Wicked Strike, which HP-D2 covers.
- **Combat Reflexes** (Core p.83) is recorded in the review as MANUAL_RESOLUTION under HP-Q3 and the hybrid policy, not under this
  proposal:
  - additional Attacks of Opportunity per round equal to the Dexterity modifier (a per-round count);
  - Attacks of Opportunity while flat-footed (a table-declared permission).
  - The system's AoO action is already manual/guided, and the capacity helpers in the feat patch have no call site (grep 2026-12-07).
  - Owner correction is welcome if HP-Q3 was not meant to cover AoO capacity.
- No recommendation is made.

## Owner policy — Rules coverage, not automation (2026-12-07): reassessment of open gaps (all entries above preserved unchanged)
- **Policy:** `CLAUDE.md`, section "Rules coverage, not automation". Gaps must not be created solely for:
  - table-adjudicable positioning or line of sight;
  - player-trackable timing or once-per limits;
  - additional attacks resolvable through normal attack procedures;
  - GM-determined movement or target selection;
  - narrative circumstances.

  Calculation and state defects remain gaps.
- **Reassessment:**

| Gap / part | Reason it was retained | Under this policy | Result |
| --- | --- | --- | --- |
| ECG-014 part D (attack-chained follow-ups: `followupAttack` unread) | No executor for chained attacks | Additional attacks resolvable through normal attack procedures | **Withdrawn as a blocker.** Each chained follow-up is certified per effect as MANUAL_RESOLUTION once it meets the five standards. Recorded so far: Crossfire, Grazing Shot, Wicked Strike (HP-D2), Echani (HP-D1), Cleave and Collateral Damage |
| HP-D3 proposal (Cleave, Collateral Damage) | Awaited owner designation | Covered by the policy's "additional attacks" clause | **Resolved by policy.** Both are MANUAL_RESOLUTION with recorded standards evidence |
| ECG-020 part C (Pin "until the start of your next turn" not expired) | Printed duration, no expiry | Encounter timing the table can track | **Reclassified as table-tracked timing.** The GM releases the Pinned state at the start of the pinner's next turn. Not a blocker. Note: while the state persists, its Dex loss to Reflex keeps applying, so the release must be performed |
| ECG-020 parts A, B (Trip leaves the grapple standing; Throw never sets Prone) | The automated maneuver produces a state that contradicts the printed result | State-change defects in an automated path (also a "conflicting code" failure) | **Retained.** Failure-first spec unchanged |
| ECG-020 part D (Crush ignores claw damage) | Numeric | Calculation defect | **Retained** |
| ECG-016 part A (attacker-side defense modifiers forwarded, never applied) | Numeric | "A penalty that never applies" | **Retained** |
| ECG-017, ECG-019 | Numeric / single application | Calculation defects | **Retained** (owner priority unchanged) |
| ECG-018 part A (no dialog input for context flags) | Inaccessible declaration control | Interface need for the UI refactor; owner: inaccessible live controls are never complete | **Retained as an interface need.** Documented, not implemented |
| ECG-008, ECG-011 (typed stacking, aid amounts) | Numeric | Calculation | **Retained** |

- **Not changed by this reassessment:**
  - No protected file was modified.
  - No failure-first spec was weakened or removed.
  - The census guard and the ratchet are unchanged.

## Resolution records — Phase 5C Rules Coverage Review (owner decisions 2026-12-07; all entries above preserved unchanged)
- **HP-Q4 (K'thri Training):** declared action costs are player/GM-tracked.
  - `tools/phase-5c-ratchet/feat-contract-validator.mjs` accepts `actionCost` when it names a standard action type
    (free/swift/move/standard/fullRound/reaction).
  - The registry entry must cite HP-Q4, as for HP-Q3 with `oncePer`.
  - Resource expenditures remain unsupported.
- **ECG-014 (K'thri half damage on a miss):** withdrawn as a blocker for K'thri Training under the rules-coverage policy.
  - The half-damage procedure is a table calculation on a normal damage roll, and no code computes a different number.
  - ECG-014's other parts are unchanged.
- **ECG-019 part E (Riflemaster):** the single-application tests are accepted by the owner, so the duplicate-application defect is closed
  for the tested states.
  - The dual representation remains DATA_MIGRATION_REQUIRED (cleanup; no emergency migration).
  - Parts A/B/C are unchanged.
- **HP-D3:** Combat Reflexes AoO capacity is now confirmed by the owner under HP-Q3. HP-D3 was already resolved by policy.

## ECG-020 part E — Grapple damage omits one-half heroic level (owner ruling AUD-RQ-FEA-010) (registered 2026-12-07)
- **Authority:** `SWSEGrappling._rollAndApplyGrappleDamage` (`scripts/combat/systems/grappling-system.js`, protected). It rolls the
  virtual unarmed die + Strength modifier.
- **Ruled behavior (owner, 2026-12-07; explicit interpretation of the Core Rulebook):**
  - Crush and Throw deal ordinary unarmed attack damage, including one-half heroic level once, from the canonical heroic-level authority
    and the existing unarmed damage calculation.
  - Crush's claw comparison (part D) and Throw's consequences (part B) stay separate.
- **Failure-first spec:** `tests/contract-gap-specs/ecg-020e-grapple-damage-half-level.spec.mjs`. It fails today with formula "1d4 + 2"
  where Strength 2 + half heroic level 4 is expected. The guard is `tests/feat-ecg020-spec-is-failure-first.test.mjs`.
- **Owner:** general architectural workstream. **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED for the protected change.

## ECG-021 — Second Wind feat choices with no input or executor (batch 4a) (registered 2026-12-07)
- **Authority:** `applySecondWindImpl` (`scripts/governance/actor-engine/damage-condition-orchestration.js`), called by
  `ActorEngine.applySecondWind` from `character-like-sheet.js`, `combat-action-bar.js` and `combat-feature-handlers.js`.
- **Part A — Impetuous Move (Scum and Villainy p.23).**
  - The printed choice is half the normal healing plus an immediate half-speed move that does not provoke.
  - `applySecondWindImpl` halves the healing only when `options.impetuousMove === true` (tested). No production caller can pass that
    selection, so a player who chooses Impetuous Move is healed in full.
  - This is a numeric consequence with no input, so it is not table-adjudicable.
  - Needed: a Second Wind choice input carried to the call. Owner: UI refactor, or the general workstream.
- **Part B — Regenerative Healing (Rebellion Era Campaign Guide p.34).**
  - The certified rules shape: once per day, no immediate HP; instead 5 HP at the end of each of your turns until full HP or the end of the
    encounter.
  - `applySecondWindImpl` still applies the full immediate healing and records `delayedSecondWindHealing`, which nothing consumes. Neither
    clause executes.
  - The unregistered `scripts/engine/feats/second-wind-rider-runtime-patches.js` would implement both parts by REPLACING
    `ActorEngine.applySecondWind` and `SecondWindRules.calculateHealingAmount` at runtime. That is monkey-patching, so it cannot be
    registered as is.
  - Owner source verification is needed for the printed text: is the delayed healing optional? The canonical description is summary-only.
- **Not part of this gap:** the movement in part A and Resurgence's bonus move action are table-tracked once their inputs and rulings exist.
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED.

## ECG-021 part B — update: owner source verification and failure-first spec (2026-12-07; the ECG-021 entry above is preserved unchanged)
- **Owner verification:** Rebellion Era Campaign Guide p.35 (PDF p.36). The delayed healing is OPTIONAL and once per day. Taking it
  replaces the immediate healing with 5 HP at the end of each turn until full HP or the end of the encounter. It must never grant both.
- **Spec:** `tests/contract-gap-specs/ecg-021-regenerative-healing-choice.spec.mjs` uses the real ActorEngine and the selection key
  `options.regenerativeHealing === true`. It asserts:
  - not chosen: full immediate healing and no delayed schedule;
  - chosen: no immediate healing, and a schedule of 5 per turn that runs until full HP or the end of the encounter;
  - a second choice the same day: normal healing.
- **Guard:** `tests/feat-ecg021-spec-is-failure-first.test.mjs` pins the current failure ("not chosen: no delayed-healing schedule is
  recorded").
- **Not required:** per-turn delivery and its end may stay player/GM-tracked once the choice replaces the immediate healing correctly.
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED (unchanged).

## ECG-022 — Galactic Alliance Military Training: the protection triggers on non-attack damage (batch 4b) (registered 2026-12-07)
- **Authority:** `DamageResolutionEngine.resolveDamage` (`scripts/engine/combat/damage-resolution-engine.js`, protected), in the
  `preventFirstThresholdExceedance` branch.
- **Part A:**
  - **Printed rule (Legacy Era Campaign Guide p.36):** the first time in an encounter that an ATTACK exceeds the character's damage
    threshold, the character does not move down the condition track.
  - **Defect:** the branch sets the shift to 0 and spends the once-per-encounter flag on ANY damage over the threshold, without consulting
    the engine's own `isAttackContext(options)` (used by the neighbouring Stay Up and Quick Comeback branches). Non-attack damage (for
    example, a hazard) can therefore consume the protection before the first attack.
  - **Needed:** gate the branch on the attack context. This is a one-line change in a protected file, so the general workstream owns it.
- **Not part of this gap:** an "encounter" is a started combat. Outside the tracker, the protection is applied by the player or GM.
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED.

## ECG-023 — Legacy weapon items: the text fallback over-matches identity-keyed feat gates (Phase 1 equipment audit) (registered 2026-12-07)
- **Authority:** `weaponMatchesText` / `weaponMatchesGroup` in `scripts/engine/combat/weapon-target-gate-classifiers.js` (protected). For a
  weapon with a canonical identity, both use the selected form's structured descriptor, and that matching is exact (probe and
  `tests/feat-phase1-equipment-compatibility.test.mjs`). For a legacy embedded item with no canonical identity, they fall back to
  substring matching on the item's name and text.
- **Defect (legacy items only):**
  - A legacy "Heavy Blaster Pistol" satisfies Pistoleer's `blaster pistol` gate, so it is treated as accurate. That benefit belongs to the
    blaster pistol only.
  - A legacy "Heavy Blaster Rifle" satisfies Riflemaster's `blaster-rifle` gate.
  - A legacy "Heavy Ion Pistol" satisfies Disabler's `ion-pistol` step.
  - A legacy grenade whose text lacks "thrown" fails Anointed Hunter's `thrown` gate. (Canonical grenades carry the thrown descriptor.)
- **Pinned:** the Pistoleer case is pinned as a known defect in `tests/feat-phase1-equipment-compatibility.test.mjs`.
- **Not part of this gap:** canonical weapons, which are correct. Feat statuses are unchanged (Pistoleer, Riflemaster, Disabler, Sport
  Hunter and Anointed Hunter are PARTIAL already).
- **Remedy options (for the general workstream; not chosen here):**
  - stamp canonical identities on legacy embedded items through the existing weapon-reference migration; or
  - make the legacy fallback token-exact.
  - No name-keyed feat exception and no new resolver.
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED.

## ECG-024 — Attack options cannot express armor or "wielding only" equipment conditions (Phase 1 equipment audit) (registered 2026-12-07)
- **Authority:** `optionAllowedForWeapon` in `scripts/engine/combat/combat-option-resolver.js` (protected). It gates on the attacking
  weapon and the attack context only.
- **Evidence:**
  - No predicate reads the actor's armor. The V2 armor authority exists (`resolveArmorUsageEffects(actor).bodyArmor.armorType`, which reads
    `resolveArmorData` and `isArmorItemEquipped` and covers legacy equip shapes; tested for no, light, medium and heavy armor and for carried
    armor that is not equipped).
  - No predicate reads the other wielded items (the `engine/equipment` state and grip readers).
  - The only armor declarations — `armorRequirement` in the unregistered `unarmed-style-feat-normalization-hooks.js`, and Wrruushi's
    `armorLimit` — have no reader (grep 2026-12-07).
- **Affected reviewed feats:**
  - armor: K'thri (light or no armor; accepted as table-tracked — see the report), Stava and Wrruushi (light or no armor);
  - "wielding only": Flurry (only light weapons or lightsabers; the gate checks the attacking weapon only, an INTEGRATION_DEFECT for that
    clause) and Sniper Shot (only proficient weapons);
  - grip: Wookiee Grip (two-handed weapon in one hand) and Power Attack (two-handed doubling, ECG-001).
- **Needed (general workstream):** an option predicate that consumes the existing armor authority and equipment-state readers. No new
  equipment authority and no temporary resolver.
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED.

## Owner proposal HP-Q5 — "proficient with the weapon used" as a table-checked use condition (Phase 1; awaiting owner designation, not self-approved)
- **Evidence:** many reviewed attack options print "proficient with the weapon used" as a use condition:
  - Critical Strike, Rapid Shot, Rapid Strike, Triple Crit, Droid Hunter, Aiming Accuracy, Bantha Herder, Flood of Fire, Forceful Blast,
    Staggering Attack, Artillery Shot and Sniper Shot.
  - The attack-option authority does not gate on proficiency. The attack authority still applies the non-proficiency penalty to the roll.
  - `weapon-runtime/proficiency-resolver.js` could answer the question, but no option predicate consumes it.
- **Question:** may this condition be player/GM-checked (like the HP-Q3 usage limits), with the option's summary stating it? Or is a gate
  required before these feats can complete?
- **Impact:** none of the affected feats is COMPLETE today, so no status changes either way.
- **Status:** awaiting owner designation.

## ECG-025 — Conditional and timed defense bonuses with no applier (Combat + Skills feat batch 5a) (registered 2026-12-09)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Same root as ECG-016 part A (no defense-modifier vocabulary for a timed
  self effect), reached by actions and movement instead of attack options.
- **Part A — timed self defense bonuses after an action or movement (declared context).**
  - `defense-avoidance-runtime-patches.js` builds the riders: `resolveFightDefensivelyRiders` (Fight Defensively) and
    `resolveMovingTargetRiders` (3+ squares moved). They are installed on `CombatOptionResolver`, but no caller exists (grep 2026-12-09), so
    no defense changes.
  - Feats affected (printed values):
    - Wary Defender (Clone Wars CG p.32): +2 competence to Fortitude and Will when you Fight Defensively, until the beginning of your next turn.
    - Resolute Stance (Galaxy of Intrigue p.28): +2 morale to Will when you Fight Defensively; +5 morale to Will until the start of your
      next turn if you make no attacks until your next turn.
    - Moving Target (Rebellion Era CG p.29): +1 dodge to Reflex until the start of your next turn if you end your turn 3+ squares from where
      you started.
  - The trigger (Fight Defensively, distance moved, "no attacks") is table-declarable under the hybrid policy. The bonuses are deterministic
    typed numbers, so the gap is retained.
- **Part B — a bonus against a specific incoming check, at an automated comparison.**
  - Unwavering Resolve (Clone Wars CG p.32): +5 insight to Will against Deception and Persuasion checks.
  - `SithLordTemptationService` (protected) compares a Persuasion check against the target's Will automatically and omits this bonus.
  - Every other Deception or Persuasion check against Will is compared at the table (Skill Use `dcText`), where the bonus is applied
    manually.
- **Not part of this gap:** Unstoppable Force. Its +5 insight now feeds `conditionalDefenseBonuses`, which the Force executor already uses
  for a Force power against a defense (`tests/feat-unstoppable-force-defense.test.mjs`).
- **Needed (general workstream):** one timed defense-modifier contract (EffectIntent or ModifierEngine input, with expiry) shared with
  ECG-016 part A. The Temptation comparison reads the target's conditional bonuses. No per-feat handlers.

## ECG-025 part B — resolution record (2026-12-11, branch `claude/phase5c-ecg025b-check-defenses`; the ECG-025 entry above is preserved unchanged)
- **Status:** IMPLEMENTED_OFFLINE_TESTED, pending owner review of draft PR (amendment P5C-RATCHET-AMEND-05). Not FOUNDRY_TESTED.
- **Fixed:** Unwavering Resolve's +5 insight to Will against Deception/Persuasion is read by one shared reader
  (`scripts/engine/feats/check-specific-defense.js`) and applied at `SithLordTemptationService.activate`, the only automated
  Persuasion-vs-Will comparison. Typed stacking uses `ModifierUtils.resolveStacking`; the feat is not repeatable; the static sheet Will is unchanged.
- **Hybrid:** a comparison made at the table passes the check kind with source `player-declared` or `gm-confirmed`; the declaring UI is a future UI item.
  Other Deception/Persuasion checks against Will remain table-compared (Skill Use `dcText`); they are not automated comparisons.
- **Not changed:** parts A and C, Unstoppable Force (own consumer, `conditionalDefenseBonuses` in force-power-maintenance).

## ECG-025 part C — Attacker-specific and movement-provoked dodge bonuses are never evaluated at attack time (Combat + Skills feat batch 5b) (registered 2026-12-09; the ECG-025 entry above is preserved unchanged)
- **Status:** ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED. Every file on the path is protected (`rolls/attacks.js`, `passive-state.js`,
  `ModifierEngine.js`, `defense-calculator.js`), so the fix needs a Phase 5C amendment. The current owner authorization covers only the
  Skill Engine changes.
- **Feats affected (printed values):**
  - Dodge (Core p.84): during your turn, designate an opponent; +1 dodge to Reflex against that opponent's attacks; a new opponent can be
    chosen on any action.
  - Mobility (Core p.86): +5 dodge to Reflex against attacks of opportunity provoked by moving into or out of a threatened area.
  - Both lose dodge bonuses whenever the defender loses its Dexterity bonus to Reflex. Dodge bonuses stack.
  - Slippery Maneuver (Scum and Villainy p.24): Dodge applies against two opponents. It depends on Dodge.
- **What exists:**
  - `passive-state.js` defines the predicates `defense.designated-dodge-target` (true when the defense context names the attacker as the
    designated opponent) and `movement.opportunity-attack-from-movement` (an attack of opportunity that movement provoked). Both fail
    closed without context.
  - The pack modifiers carry those predicates with `staticSheetPolicy: exclude`, so the static Reflex is correctly unaffected.
- **What is missing:**
  - The target-side defense used for hit determination (`resolveTargetContext` / `getTargetDefense` in `attacks.js`) adds cover, the held
    weapon's passive adjustment and Familiar Foe's attacker-named bonus. It never evaluates the defender's conditional passive Reflex
    modifiers, so neither predicate is ever asked. No defender-side record of the designated opponent exists either. Familiar Foe's
    observer record (`class-target-observation.js`) is the existing pattern.
  - Typing defect, recorded and not fixed here because nothing reads the modifier: both pack modifiers are `type: untyped`. The printed
    text says dodge, and `DefenseCalculator`'s flat-footed total strips only dodge-typed Reflex.
- **Hybrid policy:** designation, and "this attack of opportunity was provoked by movement", are table-declarable. The +1 and +5 are
  deterministic typed numbers, so the gap is retained.
- **Needed (general workstream):**
  - the attack-time Reflex reads the defender's conditional passive Reflex modifiers through `PassiveState` with the declared context
    (attacker, designated opponent, AoO-from-movement);
  - a defender-side designation record (Familiar Foe pattern);
  - the pack modifiers retyped to `dodge`.
  - No per-feat handlers.

## ECG-026 — Timed effects that write skill keys no skill reader consumes (Skill Engine interaction review, 2026-12-09)
- **Status:** ENGINE_CONTRACT_GAP (partly fixed). Pre-existing on `main`: neither the former roll path nor `DerivedCalculator` read these
  keys.
- **Root cause:**
  - The canonical skill schema is `{trained, miscMod, focused, selectedAbility}`. The skill total reads the ability, `miscMod`, species
    passive bonuses and ModifierEngine modifiers.
  - A raw ActiveEffect change to `system.skills.<skill>.bonus` or `system.skills.<skill>.species` is folded into actor data by Foundry and
    then never read. The chat card still announces the bonus or penalty: false automation.
- **Fixed in this batch:**
  - The −5 Use the Force penalty of Consular's Vitality, Visionary Attack, Visionary Defense and Grenade Defense is now one EffectIntent
    builder (`useTheForcePenaltyEffect`, `consular-talent-actions.js`). ModifierEngine collects it into the skill ledger as a typed penalty.
  - Evidence: `tests/talent-use-the-force-penalty-applies.test.mjs` (failure-first; cumulative −10 for Visionary Attack and Defense).
- **Remaining writers (not changed; each needs a ruling or another gap first):**
  - Skilled Advisor (`consular-talent-actions.js`): `system.skills.<chosen>.bonus` +5/+10 for one round. The printed text grants the bonus
    "on their next Skill Check", which raises the question of whether it is any skill and consumed on use. See AUD-RQ-SKL-002.
  - Shapeshift (species, `species-activated-ability-engine.js`): `system.skills.deception.species` +10. The printed bonus applies to Deception checks
    "made to disguise appearance" only (a Skill Use context, not the skill total) and is a species bonus (ECG-003: no species
    ModifierType).
  - Energy Surge (species, Aleena): `system.skills.{acrobatics,initiative,pilot,ride,stealth}.species` +2. Species bonus typing again
    (ECG-003).
  - Metamorph (feat): `system.skills.stealth.species` ±5. See AUD-RQ-FEA-014 (size-change semantics) and the Metamorph entry in the feat
    review.
- **Needed:** each remaining writer moves to an EffectIntent once its ruling or typing is settled. No reader of the raw keys is added,
  because that would be a parallel bucket.

## ECG-008 implementation record (2026-12-09; the ECG-008 entry and its resolution record above are preserved unchanged)
- **Landed in the V2 Skill Engine.** `DerivedCalculator` types the Skill Focus contribution `competence` (Core p.88, printed). The skill
  ledger stacks the static contributions and the roll-time team-feat bonuses together over the shared authority, where competence is
  highest-only.
  - Skill Focus +5 with Wary Sentries +3 gives +5.
  - With four declared allies, the team bonus is +7 and replaces Skill Focus.
  - There is no special-casing of the 13 feat names.
- **Evidence:** `tests/skill-engine-ecg008-competence-stacking.test.mjs` (real DerivedCalculator and real `rollSkill`; failure-first). The
  contract-gap spec and `tests/feat-ecg008-spec-is-failure-first.test.mjs` are retired as their own header directs.
- **Protected change:** certification amendment P5C-RATCHET-AMEND-02 (`docs/audits/phase-5c-immutable-combat-contract-ratchet.md`).
- **Team feats:** the ECG-008 clause is lifted from the 13 team-feat reviews. Feats that also cite ECG-010 or ECG-011 keep those.
- **Registry note:** the 13 certified registry entries keep their "PARTIAL … ECG-008" scope text. The registry is append-only (an entry on
  the PR base cannot change), so that text stays as historical evidence. The current status is in the convergence review.

## ECG-025 part C implementation record (2026-12-11; the ECG-025 part C entry above is preserved unchanged)
- **Status:** IMPLEMENTED in code, OFFLINE_TESTED, pending the protected amendment `P5C-RATCHET-AMEND-07` review and live Foundry testing. No feat is certified by it.
- **Landed:** `DefenseCalculator.getContextualReflexBonus` (PassiveState predicates, typed stacking, Dex-denial strips dodge); `resolveTargetContext`/`getTargetDefense` add it at hit determination; defender-side record in `scripts/engine/combat/dodge-designation.js` (capacity 2 with Slippery Maneuver); Dodge and Mobility modifiers retyped `dodge` in the canonical corpus.
- **Declared inputs:** designation (`designateDodgeOpponents`), `movementProvoked` on the attack options with `attackOfOpportunity`, denied-Dex flags (`deniedDexBonus`, `targetFlatFooted`, derived flags). UI to declare them is an interface need for the UI refactor.
- **Evidence:** `tests/ecg025c-designated-dodge-and-aoo.test.mjs` (failure-first). Open rules question: AUD-RQ-FEA-018.
## Resolution record — ECG-011 / ECG-010 progress (feat workstream 1, 2026-12-09; entries above preserved unchanged)
- **ECG-011 (skill bonus part): implemented offline, certification pending.** `SkillFeatResolver.buildAidAnotherBonuses` (unprotected) applies a declared
  `aidedByAlly` input as one untyped +2, or +4 for Technical Experts, Slicer Team, Tireless Squad and Wilderness Specialists on their skill. Test:
  `tests/skill-team-aid-another.test.mjs`. Certifying the four effects needs a new contract type in the protected feat-contract validator: a
  governance amendment for the owner. Medical Team's +4 hit points has no executor (no Treat Injury healing authority): owner decision needed.
  Interface need for the UI refactor: an "aided by an ally" input on the skill roll prompt.
- **ECG-010 (Covert Operatives): blocked by a source gap**, AUD-RQ-SKL-005 (the first Stealth movement penalty value is not legible offline).

## Proposed designation, awaiting owner — team-feat movement clauses (feat workstream 1, 2026-12-09; nothing above changed)
- **Feats / clauses (Galaxy at War):** Ascension Specialists (climb at half speed as a move action, full speed as a full-round action), Aquatic Specialists
  (the same for swimming), Unhindered Approach (+1 square of jump distance), Nimble Team (Tumble 1 extra square).
- **Evidence:** no V2 consumer exists for skill movement rates or skill distances (`SKILL_MOVEMENT_RATE`, `SKILL_DISTANCE_BONUS`,
  `TUMBLE_EXTRA_DISTANCE` are read by no module; skill-uses Jump/Tumble take distance as a parameter). Squares moved is a table fact.
- **Proposal (not self-designated):** MANUAL_RESOLUTION under the owner policy of 2026-12-07 (special movement and distance the table adjudicates),
  with the printed text as the workflow. Building a movement authority only for four clauses is not proposed. If the owner designates it, the
  five standards are met with the evidence already recorded (no handler reads the declarations).
- **Status:** awaiting owner designation. The four feats stay PARTIAL meanwhile; their competence scaling is certified.

## ECG-027 — Skill Force Point die upgrades have no certification contract type (feat workstream 1, 2026-12-09; nothing above changed)
- **Feats:** Sharp Senses (Perception), Master Tracker (Survival), Nature Specialist (Knowledge [Life Sciences]), Imperceptible Liar (Deception).
  Certified shape for each: whenever you spend a Force Point to add to that skill check, increase the die type by two steps (d6 to d10, d8 to d12).
- **Runtime evidence (offline):** the rule `SKILL_FORCE_POINT_DIE_UPGRADE` in `abilityMeta.rules` is read by `SkillFeatResolver.getForcePointDieUpgrade`
  (largest step applies, skill-gated). `scripts/rolls/skills.js` passes the steps to RollCore, which forwards them to the Force Point spend
  coordinator, whose `ForcePointsService.upgradeDieSize` applies them. Test: `tests/skill-force-point-die-upgrade.test.mjs`.
- **Why they are not counted complete:** the executable registry only certifies effects whose contract type exists in the protected feat-contract
  validator, and it has no `skill.forcePointDie` type. A new contract type is a governance amendment for the owner.
- **Proposed amendment (not applied):** add `skill.forcePointDie` (carrier `rules`, rule type `SKILL_FORCE_POINT_DIE_UPGRADE`, fields `skillKeys`,
  `dieUpgradeSteps`, `requiresContext`) read from `getForcePointDieUpgrade`, then append four declarations.
- **Status:** ENGINE_CONTRACT_GAP (certification only); the four feats stay pending review meanwhile. Live Foundry still needs a Force Point spend on a
  Perception check to show a d10.

## Resolution record — skill reroll outcome upgrades now reach species rerolls; PARTIAL scope text awaits an amendment (feat workstream 1, 2026-12-09; entries above preserved unchanged)
- **Defect corrected:** Flawless Pilot, Forest Stalker, Hunter's Instincts, Perfect Intuition and Perfect Swimmer ("whenever you reroll <skill>, always keep
  the better result", even if several reroll abilities apply) upgraded only rerolls offered through `SkillFeatResolver`. A species-granted must-accept skill
  reroll (`SpeciesRerollHandler.offerReroll`) ignored them. It now asks `SkillFeatResolver.getRerollOutcomeUpgradeSource` and keeps the better result.
  Other providers were checked: implant rerolls are already keep-better, talent rerolls go through the resolver, Force Adept and Jedi prestige talent rolls
  already pass `keepBetterSource`, and weapon-modification rerolls are attack rerolls. Test: `tests/species-reroll-outcome-upgrade.test.mjs`.
- **Not counted complete:** the five certified declarations (B1, append-only) still carry the scope text "rerolls granted by other systems are not upgraded
  yet". That text is now out of date, but rewriting a certified entry is refused by the protected-contract check, and a second entry for the same selector is a
  duplicate. **Proposed amendment (not applied):** a forward-amendment mechanism that lets a later entry supersede a certified scope text without erasing it
  (as `P5C-RATCHET-AMEND-02` did for other data), then the five feats certify as complete. They stay PARTIAL meanwhile.

## Interface need — declared skill circumstance for numeric bonuses (feat workstream 1, 2026-12-09; nothing above changed)
- **Evidence:** Master of Disguise (Galaxy of Intrigue p.28) gives +5 insight to Deception checks that create a deceptive appearance or a forged document. Only
  Deceptive Appearance is a registered Skill Use; a forgery check is an ordinary Deception roll, so the bonus never reaches it. The rush clause (-2 instead of
  the normal -10) modifies a -10 that no engine applies, so it is table-resolved.
- **Proposal (documented, not built):** the roll prompt already collects declared circumstances for rerolls and substitutions; offering the same declaration
  for a skill-check bonus (here "creating a forged document") would let the existing resolver apply the +5. Not implemented: it is a UI/declaration change.
  The feat stays PARTIAL meanwhile; the description now matches the certified text.

## ECG-028 — Best-of-two-abilities defense feats have no certification contract type (feat workstream 1, 2026-12-09; nothing above changed)
- **Feats (Galaxy at War):** Force of Personality (Will: Wisdom or Charisma, p.23), Predictive Defense (Reflex: Dexterity or Intelligence, p.25),
  Resilient Strength (Fortitude: Strength or Constitution, p.25). Certified shape for each: use either modifier to determine that defense.
- **Runtime evidence (offline):** `DefenseCalculator` reads `abilityMeta.defenseAbilityRules` (`USE_BETTER_ABILITY`) and uses the better modifier once, for
  that defense only. Test: `tests/defense-best-ability-feats.test.mjs` (real pack records and the real calculator: +4 when the alternate ability is better,
  no loss when the default is better, never summed, other defenses unchanged, nothing without the feat).
- **Why not complete:** the executable registry has no `defense.betterAbility` contract type in the protected feat-contract validator.
- **Proposed amendment (not applied):** add `defense.betterAbility` (carrier `defenseAbilityRules`, type `USE_BETTER_ABILITY`, fields `defense`, `abilities`),
  read from `collectDefenseAbilityRule`, then append three declarations.
- **Status:** ENGINE_CONTRACT_GAP (certification only). Live Foundry still needs the defense shown on the sheet with a higher Charisma than Wisdom.

## ECG-025 part D — Contextual defense modifiers (Bothan Will, Warrior Heritage) have no production context supplier (registered 2026-12-09; ECG-025 and its parts are preserved unchanged)

- **Evidence:** `DefenseCalculator.calculate` reads contextual PASSIVE/STATE defense modifiers only when a non-empty `context` is passed. The only production
  caller (`derived-calculator.js`) passes none, and nothing at attack resolution calls it with an attack context. The numbers are correct when a context is
  supplied (`tests/bothan-will-defense.test.mjs`), but no live total includes them. Scion of Dorin has the same limitation.
- **Corrected data (no rules question):** Bothan Will (Rebellion Era Campaign Guide p.31, certified) is +2 circumstance Will Defense until the start of your next
  turn. The pack carried a migrated legacy +1 untyped modifier and the `MODIFIER` subtype, which the contextual reader ignores. It is now +2 circumstance, `STATE`.
- **Note for the integration:** Warrior Heritage's predicate (`weapon.atlatl-or-cesta-equipped`) reads `context.weapon` as well as the actor's readied weapons.
  In a defense context `weapon` would be the attacker's weapon, so the integration must not supply the attacker's weapon under that key.
- **Bothan Will duration:** "until the start of your next turn" after a failed attack or skill check against Will is a timed effect (the Instinctive Defense
  EffectIntent pattern) that needs a trigger (a declared or detected failed attack). The trigger is part of the ECG-025 amendment.
- **Status:** ENGINE_CONTRACT_GAP; Bothan Will and Warrior Heritage stay PARTIAL/pending.

## Inborn Resilience — subtype correction and live-acceptance item (2026-12-09; no new gap)

- **Defect corrected:** the feat was typed `STATE` but declares only choice-driven targets (`targetFromSelectedChoice`, no `target`). The passive contract
  validator throws on that shape, the ability coordinator logs a warning and skips the feat, so the feat never applied. It is now `MODIFIER`, the shape Skill
  Focus uses. `tests/inborn-resilience-defense.test.mjs` runs all six registry options (`data/feat-choice-options.json`, `defense_reallocation`) through the
  real PassiveAdapter, ModifierEngine and DefenseCalculator: -1 to the reduced Defense, +1 to the increased one, the third unchanged. With Zabrak's +1
  species bonus to all Defenses ("Superior Defenses") that is the certified +0 and +2.
- **Not verified offline:** the generic choice UI must store the selected option as an object carrying `decrease` and `increase` in `system.selectedChoice`
  (`FeatChoiceResolver.buildChoicePatch` writes that path). If it stores only the option's value string, the target would not resolve. Live Foundry must
  confirm the stored shape and the sheet totals. The feat stays pending review until then.

## ECG-029 — Armor proficiency grants have no certifiable contract type (Combat + Skills feat batch 6) (registered 2026-12-10)

- **Feats:** Armor Proficiency (Light), (Medium), (Heavy) — `proficiencyGrants` carrier (type `ARMOR_PROFICIENCY`).
- **Evidence (offline, `tests/armor-proficiency-feats.test.mjs`):** the real pack records, run through the UNLOCK grant ledger and the real
  `resolveArmorUsageEffects` / `DerivedCalculator` / `DefenseCalculator`, give: no Armor Check Penalty on skill checks or attack rolls for armor of the
  granted category (listed penalty applies once without the feat); a lower category does not cover a higher one; the armor's Fortitude equipment bonus
  counts only for a proficient wearer.
- **Why not complete:** the executable registry has no contract type for proficiency grants in the protected feat-contract validator.
- **Proposed amendment (not applied):** add `proficiency.armor` (carrier `proficiencyGrants`, type `ARMOR_PROFICIENCY`, field `armorCategory`) read from
  `collectActorArmorProficiencies`, then append three declarations citing this test.
- **Status:** ENGINE_CONTRACT_GAP (certification only). Live Foundry still needs a sheet comparison with and without the feat.

## ECG-030 — Quick Draw: the live carrier is a createItem normalizer, and there is no action-speed contract type (Combat + Skills feat batch 6) (registered 2026-12-10)

- **Feat:** Quick Draw (Core Rulebook p.87): draw or holster a weapon as a swift action instead of a move action.
- **Evidence (offline, `tests/quick-draw-shipped-record.test.mjs`):** the shipped record changes no cost by itself (its `actionRules` DRAW_OR_HOLSTER_AS_SWIFT
  has no reader). The registered `createItem` hook (`attack-options-feat-normalization-hooks.js`) writes one `ACTION_SPEED_MUTATION` rule once, and the real
  `resolveActionCost` then prices draw and holster as swift (base move). Coordinator pricing is covered by `weapon-readiness-production-path` and
  `equipment-e4c1-wp4/wp5`.
- **Why not complete:** (1) the executable registry has no contract type for action-speed mutations in the protected feat-contract validator; (2) the
  certifiable carrier would be the pack declaration, which today is inert while a runtime hook supplies the real rule. Aligning them (declare the real rule in
  the pack and retire the hook) is a canonical-data change that should follow the amendment, with parity tests.
- **Proposed amendment (not applied):** add `action.speedMutation` (carrier `attackOptionRules`, type `ACTION_SPEED_MUTATION`, fields `actionId`,
  `baseActionCost`, `mutatedActionCost`) read from `resolveActionCost`, then declare Quick Draw.
- **Status:** ENGINE_CONTRACT_GAP (certification only). Live Foundry still needs a real draw in combat.

## ECG-031 — Double Attack / Triple Attack: working planner, no multi-attack contract type (Combat + Skills feat batch 6) (registered 2026-12-10)

- **Feats:** Double Attack (Core Rulebook p.84), Triple Attack (p.89). Owner ruling F-CMB-007: Double = two attacks at -5 (full-round); Triple = three attacks
  at -10, requires Double for the same weapon group.
- **Evidence (offline, `tests/double-triple-attack-shipped-records.test.mjs`):** the shipped pack records, with their canonical identity flag and a stored
  weapon-group choice, run through the real `buildFullAttackSequence`: 2 attacks at -5 and 3 at -10, the feat covers only its chosen group, Triple needs Double
  for the same group, and a second Double Attack selection covers another group. Planner coverage with hand-built feats is in
  `tests/multiattack-single-sequence-authority.test.mjs`.
- **Why not complete:** (1) the protected feat-contract validator has no multi-attack contract type; (2) the pack `combatActions` card is a manual note whose
  `combatActionCardNotes` text is stale (says sequencing is not automated); (3) the canonical record flags that the prerequisite line omits "proficient with
  the chosen weapon" (`PREREQUISITE_LINE_ERROR`); that prerequisite reconciliation is not done.
- **Proposed amendment (not applied):** add `attack.multiAttackPackage` (carrier `combatActions`, ids `double-attack-full-attack` / `triple-attack-full-attack`)
  read from `actorEntitledToMultiAttackPackage` and `buildFullAttackSequence`, then declare both feats.
- **Status:** ENGINE_CONTRACT_GAP (certification) plus two data corrections pending. Live Foundry still needs a real Double/Triple Full Attack.

## ECG-032 — Instinctive Attack: the reroll is a separate Force Point spend with no Force Point die (Combat + Skills feat batch 6) (registered 2026-12-10)

- **Feat:** Instinctive Attack (Unknown Regions p.27). Printed: prerequisite "Proficient in weapon used, living character (not a droid)"; Benefit: "When you use a
  Force Point when making an attack, you can reroll the attack and take the better result. Apply the results of the die from the Force Point to the better
  result." The certified record has no rules shape (printed text read from `reference/sourcebooks/Unknown Regions_djvu.txt`, which the owner directive allows when
  the record is incomplete).
- **Current behavior (code reading, `meta-resource-feat-resolver.js` `getAttackRerollRules` / `resolveFullAttackRerollButton`, the single-attack equivalent):**
  1. the feat adds a reroll option whose cost is `forcePoint`: the reroll spends a SEPARATE Force Point (`ActorEngine.spendForcePoints`) at button time, not the one
     used on the attack;
  2. the better of the two totals is kept, but no Force Point die is applied to it;
  3. no weapon-proficiency check and no droid exclusion are applied when the option is offered (the rule carries no `requires...` fields).
- **Why it is not fixed here:** the Force Point die and spend on an attack live in the protected attack roll flow (`scripts/combat/rolls/enhanced-rolls.js`). A correct
  implementation offers the reroll only when the attack used a Force Point, spends nothing extra, rerolls the d20, keeps the better result and adds the existing
  Force Point die once. That needs the protected flow to expose the Force Point attack state, so it requires an owner-approved amendment. No interpretation is
  chosen here beyond the printed words.
- **Proposed amendment (not applied):** expose "this attack used a Force Point" and its die on the attack result; let the reroll option consume that state; gate on
  proficiency with the weapon used and exclude droids through the existing prerequisite authority. Add a failure-first spec in `tests/contract-gap-specs/` with the guard.
- **Status:** ENGINE_CONTRACT_GAP (a real defect, not only certification). Live Foundry: attack with a Force Point and compare.

## ECG-031 resolution record — Double/Triple Attack data corrections (2026-12-10; the ECG-031 entry above is preserved unchanged)
- **Not changed (held for an owner source ruling):** Triple Attack's structured BAB (+9) disagrees with its printed line (+11). That disagreement is a held
  prerequisite-source question (PRQ-SRC, enforced by `tests/canonical-prerequisite-index.test.mjs`). An earlier attempt in this batch to set it to +11 was reverted:
  choosing a value is a rules decision, not a data correction.
- **Corrected:** the stale `combatActionCardNotes` on both feats (they claimed sequencing is not automated) now describe the Full Attack planner.
- **Still open:** "proficient with the chosen weapon" is a choice-dependent prerequisite that the structured prerequisite format does not express; it stays in the
  description text only. The `attack.multiAttackPackage` contract type is still unapproved (Section B/A of amendment proposal 01), so both feats stay unchanged in status.

## ECG-033 — Bonus Hit Point feats have no grant executor, and two bonus-HP carriers exist (Combat + Skills feat batch 7) (registered 2026-12-10)
- **Feats (certified shapes):** Pitiless Warrior (on reducing a target to 0 HP, 5 + one-half level), Fortifying Recovery (on Recover, 2 x Constitution bonus, min 2; timing is AUD-RQ-FEA-016), Vehicular Surge (vehicle below half HP, once per day, one-quarter max HP) and Wroshyr Rage (on entering rage, 10 + one-half level; its text is summary-only). All: damage removes bonus HP first, leftovers expire at encounter end, bonus HP do not stack.
- **Evidence:** the pack declarations (`resourceRules.bonusHitPoints`, `recoverAction`) are read by no module: no grant trigger consumes them. Damage already absorbs bonus HP, but through two carriers: `DamageResolutionEngine` reads the `bonusHitPoints` modifier domain (written back to `system.hp.bonus`), while talent actions (Vital Encouragement, Consular's Vitality, Power of Hatred) write `system.hp.temp`, which `TempHPResolver` absorbs. Nothing was found that clears either pool at encounter end.
- **Why not implemented:** a grant executor must choose the carrier and the expiry mechanism, and Pitiless Warrior's trigger lives in the damage pipeline (protected). Picking one would add a third path or settle an architecture question for the owner.
- **Proposed (not applied):** treat `system.hp.temp` as the single bonus-HP pool (matching the existing talent actions, max-not-sum for non-stacking), add one shared grant helper through `ActorEngine`, and decide the encounter-end expiry hook. Pitiless Warrior would additionally need a declared "reduced a target to 0 HP" input or a hook in the protected damage path.
- **Status:** ENGINE_CONTRACT_GAP; the four feats stay unchanged. Live Foundry would need a bonus-HP grant visible on the sheet and absorbing damage.

## ECG-029 correction record — the armor-proficiency consumer is the `grants` carrier, not `proficiencyGrants` (2026-12-10; the ECG-029 entry above is preserved unchanged)
- **Finding:** each Armor Proficiency record carries two declarations. `abilityMeta.grants` (`category: PROFICIENCY`, `proficiencyType: armor`) is the canonical v2 contract read by `UnlockAdapter`, which places the category in `_unlockGrants.proficiencies.armor`; `collectActorArmorProficiencies` then reads it (and also, redundantly, the feat name). `abilityMeta.proficiencyGrants` is a legacy duplicate that `UnlockAdapter._normalizeUnlockAbility` converts to a grant only when `grants` is absent, so it is read by nothing here.
- **Consequence for amendment proposal 01 A3:** the contract type should certify the `grants` carrier (selector `{proficiencyType: armor, proficiencies: [<category>]}`), not `proficiencyGrants`; the legacy carrier is then a retirement candidate and the feat-name haystack in `collectActorArmorProficiencies` is a second path to reconcile. Completion needs both effects resolved. The convergence review now lists both effects for the three feats.

## ECG-033 trace record — bonus-HP carriers (2026-12-10; the ECG-033 entry above is preserved unchanged)
Verified facts (read from source; probe described below):
- **`system.hp.temp`** is the working bonus-HP pool. It is read by `TempHPResolver` (absorption after SR/DR), persisted by `damage-condition-orchestration` (`updates['system.hp.temp']`), shown on the sheet (`concept-context`, resource bars) and written by every existing grant (Vital Encouragement, Consular's Vitality, Power of Hatred) through `ActorEngine.updateActor`, non-stacking by `Math.max`.
- **`system.hp.bonus`** is a different concept: a **maximum-HP ledger contribution** (`hp-accounting.js`: "bonus: system.hp.bonus already included" in the stored maximum; `hp-recompute-hooks` recomputes when it changes). It is not a damage-absorbing pool.
- **Modifier domain `bonusHitPoints`**: read only by `DamageResolutionEngine.resolveDamage`; no producer was found (nothing in `scripts/` registers a modifier in that domain). It therefore always yields 0.
- **Latent defect (resolution values verified by a probe; the write follows from reading the orchestration code; not fixed):** `resolveDamage` initializes `bonusHpAfter: 0`, so the field is never `undefined`, and `damage-condition-orchestration` writes `system.hp.bonus = resolution.bonusHpAfter` after every damage application. Probe: an actor with `system.hp.bonus = 5` taking 4 damage resolves with `bonusHpBefore: 0, bonusHpAfter: 0`, so the orchestration's `!== undefined` guard passes and it writes `system.hp.bonus = 0`, which `hp-recompute-hooks` treats as a change to a max-HP contribution. Both files are in the protected-contract set; no fix applied.
- **Expiry:** `handleCombatEnd` (`deleteCombat`) clears Channel Rage, species traits and encounter-use counters but nothing resets `system.hp.temp` at encounter end, so the printed "lost at the end of the encounter" is currently enforced by no one.
- **Implications:** Pitiless Warrior, Fortifying Recovery, Vehicular Surge and Wroshyr Rage have no grant path; existing talent actions already grant into `hp.temp` without expiry; the modifier-domain branch and the unconditional `hp.bonus` write are dead-or-harmful code.
- **Proposed single authority (not applied, needs the protected-file amendment):** (1) `system.hp.temp` is the only bonus-HP pool; (2) one grant helper on `ActorEngine` (`amount`, `source`, max-not-sum, records source and encounter id in a flag); (3) `handleCombatEnd` clears pools whose recorded encounter ended; (4) remove the `bonusHitPoints` modifier branch from `DamageResolutionEngine` and the unconditional `hp.bonus` write from the orchestration; (5) `hp.bonus` stays solely the max-HP ledger input. Pitiless Warrior additionally needs a declared "reduced a target to 0 HP" input or a hook in the damage path. Existing talent actions would migrate to the helper after parity tests.

## ECG-027 / ECG-028 — resolution record (2026-12-10; the entries above are preserved unchanged)
The owner authorized Amendment 01 A1 and A2 (P5C-RATCHET-AMEND-03, separate governance PR). The validator now has `skill.forcePointDie` (ECG-027: Sharp Senses, Master Tracker,
Nature Specialist, Imperceptible Liar) and `defense.betterAbility` (ECG-028: Force of Personality, Predictive Defense, Resilient Strength), each parsed from the live reader. The
seven declarations are certified in `executable-feat-declarations.json` (certifiedIn "AMEND-01 (A1/A2, owner-authorized 2026-12-10)"). Runtime code is unchanged. Live Foundry
validation remains owed. The module-level `collectDefenseAbilityRule`/`resolveDefenseAbility` pair in `defense-calculator.js` has no caller; the live reader is the
`_getDefenseSourceProfile` loop (a protected-file cleanup candidate, not changed).

## ECG-034 — Logic Upgrade: Skill Swap is granted as permanent training; the printed swap state does not exist (F05 skill-use workstream, 2026-12-10)
- **Status:** ENGINE_CONTRACT_GAP. Protected owner: `scripts/actors/derived/derived-calculator.js` (protected). Not changed here.
- **Certified rule (Scavenger's Guide to Droids p.22, canonical record):** choose a skill you are not trained in (not Use the Force); as a
  full-round action swap it for one trained skill; the original trained skill's benefit is lost while swapped; **the swapped-in skill
  remains untrained** (no trained bonus, no trained-only options; roll with half level plus ability).
- **Defect, reproduced against the real `DerivedCalculator.computeAll`:** a droid with Int 10, level 4 and untrained Mechanics totals 2. Add
  the feat with `selectedChoice: 'mechanics'` and the total is **7**. `_getLogicUpgradeSkillSwapTargetSet` feeds `isTrained` in the skill
  loop, so the selected skill counts as trained permanently (+5). That contradicts "remains untrained", and no swap state or
  original-skill suppression exists.
- **Dormant evidence of intent:** the hook-written `DROID_SKILL_SWAP_ACTION` carries `swappedInCountsAsTrained: false`, a full-round action
  cost and `suppressesOriginalTrainedSkillBenefitWhileSwapped: true`, exposed through `droid-combat-action-adapter.js`. Nothing consumes the
  two flags.
- **Blocked effects:** the swap state, suppression of the original skill, and removal of the unconditional trained bonus. What a swap
  actually grants if the skill stays untrained, and its duration, are open in AUD-RQ-SKL-007, so the correction cannot be specified yet.
- **Proposed amendment (not applied):** after the ruling, replace the unconditional `logicUpgradeSkillSwap` training with a declared swap
  state read by the skill loop. Needs the protected-file amendment process; failure-first test is the reproduction above.
- **Corrected in this batch (data only):** the feat's pack text and summary said the skill "counts as trained". They now state the printed rule.
