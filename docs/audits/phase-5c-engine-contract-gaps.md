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
