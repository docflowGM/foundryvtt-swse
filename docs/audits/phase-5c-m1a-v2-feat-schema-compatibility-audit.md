# Phase 5C-M1A — V2 Feat-to-Engine Schema Compatibility Audit

Status: investigation only. No production feat mechanic, hook, engine or pack record was changed. Evidence artifacts:
`data/audits/architecture-census/implementation/feat-v2-contract-crosswalk.json` (475 effect rows), the corrected
`feat-mechanical-matrix.json` (353 feats), `tests/feat-v2-contract-probes.test.mjs` (executed probes), and
`tests/helpers/feat-v2-probes.mjs` (probe helper; not importable from `scripts/`).

Evidence levels used below: **RUNTIME_PROBED** = the real resolver was executed against the shipped pack record;
**STATIC** = source inspection of readers only (never sufficient for certification); **PRIOR_PIN** = pinned by
`tests/feat-mechanical-authority-trace.test.mjs`. Nothing here is MECHANICALLY_CERTIFIED.

## 1. Correction to the M0 matrix (owner finding confirmed)

`abilityMeta.modifiers` is **not** read by `ModifierEngine._getBaseFeatModifiers` (that reads `system.skillBonuses`,
`defenseModifiers`, `initiativeBonus`). Its readers are routed by `executionModel/subType`:

| Subtype (feats) | Reader chain | Gate |
| --- | --- | --- |
| PASSIVE/MODIFIER (12 feats; e.g. Dodge, Martial Arts I–III, Mobility, Thick Skin, Skill Focus) | `AbilityExecutionCoordinator` → `PassiveAdapter.handleModifier` → `actor._passiveModifiers` → `ModifierEngine._getPassiveModifiers` → `getAllModifiers` | Contract validator: no `grants`, `trigger`, `formula`; needs `modifiers[]`. Scope metadata honored by `isModifierAllowedInContext`. |
| PASSIVE/STATE, target `attack`/`attack.bonus` | `CombatOptionResolver.collectModifierRollBonuses` | **attack counts only when predicate `attack.weapon-matches-selected-choice` is present**; other predicates (`attack.with-ranged`, `range.within-point-blank`) are evaluated but an attack target without the selected-choice predicate is skipped. |
| PASSIVE/STATE, target `damage*` | `collectModifierRollBonuses` → typed damage pool (`computeTypedDamageModifierPool`) | predicates via `modifierAppliesToWeaponRoll` |
| PASSIVE/STATE, `defense.*` | `DefenseCalculator._getStateModifiers` | STATE only; `isModifierAllowedInContext` |
| PASSIVE/STATE, `skill.*` | `DerivedCalculator._getPassiveStateSkillModifiers` | STATE only |
| PASSIVE/STATE legacy attack loop in `resolveAttackBonus` | dormant | needs `allowLegacyStateAttackBonus === true`; **no shipped feat sets it** (probe-pinned) |
| `computePassiveStateDamageBonus` (`combat-utils.js`) | dormant | `void`-referenced, never called (probe-pinned) |

The matrix generator now assigns these owners by subtype/target family; the matrix and its tests were regenerated.

## 2. V2 contract inventory (accepted input shapes)

- **ATTACK_OPTION rule** (`CombatOptionResolver`): `option`/`id`, `label`, `type` (toggle/slider), `min`, `max`, `attackPenalty*`,
  `damageBonus*`, `extraDice`, `requires*` weapon/attack-type gates, `selectedChoice`. Dedupe by option id, first rule wins;
  `hydrateOption` clamps sliders to `min(BAB, rule.max ?? 5)`. Typed contributions go to `attackContributions` / `damageContributions`
  and are stack-resolved with ModifierEngine intent modifiers in `combat-roll-math`. Target-specific effects must go through
  `damage-packet-rules` (`workflowContext.targetedArea`), which has no producer today.
- **abilityMeta.modifiers**: `target`, `value`, `type`, `predicates[]`, `enabled`, plus scope metadata
  (`mechanicsMode`, `applicationScope`, `staticSheetPolicy`, `requiresRuntimeContext`, `requiresSelectedChoice`,
  `predicateRequirements`) which only the ModifierEngine/Defense/Skill paths evaluate; `collectModifierRollBonuses` ignores them.
- **RAGE_* rules** (`RageEngine`): `RAGE_USES_BONUS` summed over every matching rule; `getRageActionMode` first match wins;
  duration `Con+5`.
- **Weapon rules** (`collectWeaponRuleModifiers`): `WEAPON_DAMAGE_DIE_STEP`, `WEAPON_DAMAGE_DIE_SIZE_STEP`, `WEAPON_DAMAGE_DICE_REROLL`, etc.
- **Name-keyed handlers** (not schema readers): `ScopedCombatFeatResolver` (Point-Blank Shot, Weapon Focus, Weapon Specialization),
  `multi-attack.js` (Dual Weapon Mastery penalties).
- Remaining carriers (skillUseRules, reactionRules, actionRules, resourceRules, …) are read by their domain resolvers; the per-carrier
  reader lists are in the crosswalk (`owners`, `consumerFunction`).

## 3. Crosswalk result (475 effects)

| Class | Effects | Meaning |
| --- | ---: | --- |
| ALIGNED | 184 | designated contract reads every mechanical field (STATIC unless noted) |
| ADAPTER_REQUIRED | 62 | a reader exists but ignores declared mechanical field(s) |
| CONTRACT_EXTENSION_REQUIRED | 187 | no reader found; M1B must decide per domain whether an existing contract can host it (adapter) or a new contract is justified — not decided here |
| DUPLICATE_OR_REDUNDANT | 11 | two live declarations/applicators for one mechanic |
| MANUAL_OR_ADVISORY | 31 | descriptive / GM-adjudicated by design |

Evidence: 470 STATIC, 5 RUNTIME_PROBED. Display/provenance fields (`label`, `description`, `conditionSummary`, `metadataPhase`, `metadataNotes`,
`status`, `priority`, `enabled`) are excluded from "unread mechanical field" counts; scope metadata is reported separately.

## 4. Priority traces

| Feat | Finding | Class | Evidence |
| --- | --- | --- | --- |
| Point-Blank Shot | Attack +1 once. **Damage +2 within point-blank, print +1**: `collectModifierRollBonuses` typed pool and `ScopedCombatFeatResolver` both apply; the resolver's `hasDataDrivenAttackModifier` guard is checked for attack only, not damage. New defect (not in M0). | DUPLICATE_OR_REDUNDANT | RUNTIME_PROBED |
| Weapon Focus | Attack path exists (selected-choice predicate; scoped resolver is suppressed when data-driven attack modifier exists, so no double count by construction). **Probe inconclusive**: shipped record with a non-canonical test weapon produced delta 0; needs a canonical weapon identity fixture. Not asserted. | ALIGNED (STATIC) | probe inconclusive |
| Dodge | PASSIVE/MODIFIER `defense.reflex +1 untyped` registers via PassiveAdapter → ModifierEngine. Defense aggregation not probed. | ALIGNED | registration RUNTIME_PROBED |
| Martial Arts I–III | `defense.reflex +1 dodge` registers via the same path; Martial Arts II die step is a separate `UNARMED_DAMAGE_STEP` effect. Note M0's M-A-I "unconfirmed STATE gate" worry is resolved: MODIFIER does not use the STATE gate. | ALIGNED | registration RUNTIME_PROBED |
| Power Attack | Cap 5 in pack and in resolver clamp; print cap is BAB (owner-approved). Hook `max: 99` is a second declaration. | ADAPTER_REQUIRED (clamp reads `rule.max`; contract supports it, data is wrong) | PRIOR_PIN |
| Targeted Area | Resolver +5 is roll-wide; per-target path in `damage-packet-rules` has no producer. | CONTRACT_EXTENSION_REQUIRED (selection producer) | PRIOR_PIN |
| Burst Fire / Improved Charge | Declarations match print; field readers present; mechanics not re-executed in M1A. | ALIGNED | STATIC |
| Extra Rage | Two `RAGE_USES_BONUS` rules (pack + hook) → 3 uses vs print 2; `getRageUsesPerDay` sums every rule. | DUPLICATE_OR_REDUNDANT | PRIOR_PIN |
| Controlled Rage | First-rule-wins `getRageActionMode`; end-timing is `AUD-RQ-FEA-004`. | DEFERRED_RULES_REVIEW | PRIOR_PIN |

Observations that are **not** adjudicated (rules owner decides): Dodge is declared `untyped`, Martial Arts `dodge`; Mobility is declared as an
unconditional `defense.reflex +5 untyped` modifier although its printed benefit is situational — whether print or declaration governs
requires the project owner and a page check; none of this is changed here.

## 5. Schema-change specification (proposal; nothing implemented)

| # | Canonical field → generated field | Consuming function | Behavior change | Regression test |
| --- | --- | --- | --- | --- |
| S1 | Point-Blank Shot: add canonical `declarations.damage` ownership so the pack record is the single applicator; generated record unchanged | `ScopedCombatFeatResolver.explicitFeatBonus` (extend `hasDataDrivenAttackModifier(item,'damage')` guard to the PBS damage branch) | damage +2 → +1 | flip the probe pin in `feat-v2-contract-probes.test.mjs` to 1 |
| S2 | Extra Rage: single `RAGE_USES_BONUS` rule with `id`; hook guard keyed on `id`/option not `source` | `RageEngine.getRageUsesPerDay` (dedupe by rule id within one item instance) | 3 → 2 uses per selection (owner-approved ruling) | authority-trace pin |
| S3 | Power Attack: pack `max` → BAB sentinel (`"max": "BAB"`) | `CombatOptionResolver.hydrateOption`, `DEFAULT_ATTACK_OPTIONS` | cap 5 → BAB (owner-approved) | slider-max pin |
| S4 | Targeted Area: new `workflowContext.targetedArea` producer fed by a selected-target control | `damage-packet-rules.applyTargetedAreaPreEvasion`, chat bridge | +5 roll-wide → +5 one eligible pre-Evasion target | per-target damage packet test |
| S5 | Scope metadata (`mechanicsMode`, `applicationScope`, …) | `collectModifierRollBonuses` | none until a shared predicate evaluator is chosen | defer; M1B decision |
| S6 | Generator: emit `mechanics{schemaVersion,status,declarations[]}` per M1 spec | `tools/build-feat-production.mjs` | none at runtime | generator determinism test |

Each S-item keeps the existing canonical corpus (`data/canonical/feats.json`), the deterministic generator and the 353 identities; no
second registry or calculation engine is introduced.

## 6. Prioritized migration plan

1. M1B-1 Point-Blank Shot damage single-applicator (S1) — smallest, runtime-confirmed.
2. M1B-2 Extra Rage dedupe (S2) and Power Attack cap (S3) — owner-approved.
3. M1B-3 Targeted Area producer (S4) — needs owner decision on the selection-control placement.
4. M1B-4 Controlled Rage timing — blocked on AUD-RQ-FEA-004.
5. M1B-5 Review the 187 CONTRACT_EXTENSION_REQUIRED effects domain by domain (adapter vs. new contract), starting with the 45 unread-carrier feats.
6. M1B-6 Inventory probes for Weapon Focus (canonical weapon fixture), defense aggregation for Dodge/Martial Arts/Mobility, Burst Fire, Improved Charge.

## 7. Open items for the owner

- Authorize M1B-1…3 (S1–S3) as the first implementation package?
- Mobility and Dodge typing (see §4 observations): confirm print vs declaration before any change.
- Whether to commit and push the M1A artifacts (kept local until authorized).
