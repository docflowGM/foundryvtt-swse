# P5C-RATCHET-AMEND-39 (DRAFT, document only): attacks against an incomplete Reflex Defense caused by an unresolved shield class

Status: DRAFT. No protected code written. Authority needed: Doc's approval to build, then the usual label, code-owner review and merge approval.
Origin: Doc's final review of PR 1347 (2026-12-30), step 5: "Halt automatic resolution of attacks or damage where the unresolved classification affects the outcome."
Evidence label: design only. OFFLINE VERIFIED applies to nothing here.

## What 1347 already does (unprotected, built)
An active personal shield whose class is unresolved (a stated class that contradicts its SR band, or a nonstandard SR) stays active. The wearer gets no invented -5 Reflex and no Dex loss. `resolveArmorUsageEffects(actor).unresolvedShieldClass` lists the shield. `projectPersonalShield` projects a `shield-class-unresolved` adjudication, so **damage** mitigation and HP settlement already stop through the existing adjudication path.

## The remaining gap
The wearer's Reflex Defense depends on the required class (a Light-only wearer of a true SR 25 shield takes -5 and loses Dex; a Heavy-proficient wearer does not). While the class is unresolved, the Reflex Defense is a number computed without that consequence, and an attack roll against it can still be resolved as a hit or a miss. That is the same kind of problem AMEND-36 solves for an unsized target: a Reflex Defense that is **incomplete** must not be consumed as an authoritative number.

## Reuse AMEND-36's path; add no second one
AMEND-36 (branch `claude/droid-size-amend-d`) already makes an incomplete Reflex go to the GM with no verdict:
- `defense-calculator.js` marks `derived.defenses.reflex.sizeUnresolved`.
- `attacks.js getTargetDefenseValue`, `roll-config.js` (target picker and preview), `combat-utils.js resolveAttackAgainstTarget`, `CombatEngine.resolveAttack`, the attack card and `weapon-control-effects.js` all read that flag and return `hit: null, adjudicated: true`.

### Proposed change (small, after AMEND-36 lands)
1. `defense-calculator.js` (protected, already amended by 36): when `resolveArmorUsageEffects(actor).unresolvedShieldClass` is non-empty, also mark the Reflex defense `incomplete: true` with `incompleteReasons: ['shield-class-unresolved']`. No number changes.
2. Every reader AMEND-36 already changed tests `reflex.sizeUnresolved === true || reflex.incomplete === true` (one shared predicate, for example `isReflexIncomplete(defense)`, replaces the repeated expression). The guard test AMEND-36 added (a reviewed-consumer registry that fails the build for an unreviewed reader) covers the new predicate.
3. The Size Unresolved notice generalizes to name the reason ("Size Unresolved" or "Shield class unresolved: GM must reconcile").
4. After GM reconciliation (`shieldClassDetermination` recorded), the class resolves, `unresolvedShieldClass` empties and the flag clears. No stored state.

### Why not fold it into AMEND-36 now
Doc may prefer it. It would add one flag, one predicate and one more reason to a PR that is already large and under review. The droid thread owns AMEND-36; this note asks it to decide: (a) fold the predicate into 36 so 39 shrinks to step 1 and the label, or (b) merge 36 first and apply 39 on top.

## Files (all protected unless noted)
- `scripts/actors/derived/defense-calculator.js`
- the AMEND-36 reader files (same list as AMEND-36: `attacks.js`, `combat-utils.js`, `CombatEngine.js`, `enhanced-combat-system.js`, `enhanced-rolls.js`, `weapon-control-effects.js`, `roll-config.js`)
- unprotected: `PanelContextBuilder.js`, `defense-breakdown-tooltip.hbs`, `combat-stats-tooltip.js` (display of the reason)

## Not changed
Damage mitigation and HP settlement (already stopped by 1347), the shield class authority, item data, ActorEngine, TransactionEngine.

## Tests to write failing-first
- An attack against a wearer of an active SR 25 "Light" shield yields no hit or miss, no damage and `adjudicated: true`; the same attack resolves normally after a GM determination.
- A Heavy-proficient and a Light-only wearer behave the same before reconciliation, and differently (-5 and Dex loss for the Light-only wearer) after it.
- A sized, resolved-class target is unchanged.
- The guard test fails for a reader that ignores the new predicate.

## Open
- Whether to merge 1347 before this stop exists (asked of Doc by the coordinator).
- Fold into AMEND-36 or stack on it (droid thread).
