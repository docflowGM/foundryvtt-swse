# Proposed P5C-RATCHET-AMEND-40: a two-handed Strength term is never settled for an unsized wielder (FC-028 / FC-144, part 3)

Status: OFFLINE VERIFIED, LIVE VALIDATION PENDING. Stacked on AMEND-36 (PR 1360). Needs Doc's own final protected review. FC-028 and FC-144 stay PARTIALLY_FIXED.

## Why
Core Rulebook, Damage: a melee weapon wielded two-handed adds double the Strength bonus, except a light weapon. Whether a weapon is light is relative to the wielder's size. AMEND-36 stopped inventing a size for the light test (an unsized wielder got "not light"), which left a gap: an unsized wielder two-handing a weapon silently doubled positive Strength. Doc's 2026-12-30 ruling (section 5): an automated effect that needs the unresolved size refuses or goes to the GM.

## Behavior
- Applies only when ALL hold: the wielder has no recorded size, Strength is positive, the attack is melee two-handed (canonical hands path, or the two-handed fallback), doubling is not forgone, and the weapon's light status actually changes across the size ladder.
- Then the damage ability term is an explicit unresolved result, never a number and never NaN: `resolveDamageBonus` returns `total: null` with `unresolved` naming the question (single +N or doubled +2N); `getDamageAbilityContribution` and the deprecated `computeDamageBonus` throw `SIZE_UNRESOLVED`; `buildDamageFormula` refuses an unresolved composition (its `|| 0` would otherwise read it as zero); `resolveDamageComposition` carries `abilityUnresolved`; and:
  - `rollDamage` / the loadout preview refuse via the existing `composeWeaponDamage` refusal: nothing is rolled, a GM warning states "GM adjudicates" and the question;
  - the attack-and-damage path in `attacks.js` keeps the attack and returns `adjudicated: true`, `damage: null`, `gmDecides`.
- Unchanged: sized wielders; Strength penalties and zero; legacy weapons (status does not depend on size); forgone doubling; one-handed use; every other damage term.
- Consumers (all handled, with tests): `computeDamageBonus` callers (`enhanced-combat-system.js` attack and damage, `CombatUIAdapter.rollDamageUI`) refuse with a GM warning and build no formula; the weapon tooltip shows Size Unresolved with a null total; the loadout preview reports UNRESOLVED with "Size Unresolved: ..." (it used to call a refusal "no ordinary damage", status ESTABLISHED); the sheet reads that preview, so it inherits it.
- Autofire/burst (`enhanced-rolls.js`): any refused damage roll is shown as "Damage not rolled: the GM decides" (it used to read as `0` and show "HIT, Full Damage (0)"), with no half-damage or Evasion math. The attack and ammunition stand.

## Protected files (nine)
`combat-stat-rules.js` (resolution API + the two stops), `combat-roll-math.js` (explicit result, builder refusal), `damage.js` (refusal), `attacks.js` (adjudicated outcome), `enhanced-rolls.js` (refused roll on autofire/burst), `combat-utils.js` (wrapper throws), `enhanced-combat-system.js` (two callers), `CombatUIAdapter.js` (one caller), `loadout-preview.js` (UNRESOLVED status). Each has an AMEND-40 exception chained to its previous hash and approval.

## Tests
`tests/droid-size-amend-40-two-handed-strength.test.mjs` (5) and `tests/droid-size-amend-40-callers.test.mjs` (7), all failing before: both paths, resolves-normally cases, composition flag, `rollDamage` refusal, resolver/wrapper/builder, tooltip, caller guard, loadout preview and a refused autofire roll through the production `rollAutofire`.

## Open / not done
- Scale question DROID-SIZE-SCALE-001 stays deferred. Reflex/threshold/grapple handling is AMEND-36.
- `combat-roll-math.js` is also touched by PRs 1352, 1353 and 1362: this PR lands after them and needs a refresh then.
