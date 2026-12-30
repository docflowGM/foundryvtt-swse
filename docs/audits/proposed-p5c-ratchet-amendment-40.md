# Proposed P5C-RATCHET-AMEND-40: a two-handed Strength term is never settled for an unsized wielder (FC-028 / FC-144, part 3)

Status: OFFLINE VERIFIED, LIVE VALIDATION PENDING. Stacked on AMEND-36 (PR 1360). Needs Doc's own final protected review. FC-028 and FC-144 stay PARTIALLY_FIXED.

## Why
Core Rulebook, Damage: a melee weapon wielded two-handed adds double the Strength bonus, except a light weapon. Whether a weapon is light is relative to the wielder's size. AMEND-36 stopped inventing a size for the light test (an unsized wielder got "not light"), which left a gap: an unsized wielder two-handing a weapon silently doubled positive Strength. Doc's 2026-12-30 ruling (section 5): an automated effect that needs the unresolved size refuses or goes to the GM.

## Behavior
- Applies only when ALL hold: the wielder has no recorded size, Strength is positive, the attack is melee two-handed (canonical hands path, or the two-handed fallback), doubling is not forgone, and the weapon's light status actually changes across the size ladder.
- Then the damage ability term is `NaN` (never a finished-looking number), `getDamageAbilityResolution().unresolved` names the question (single +N or doubled +2N), `resolveDamageComposition` carries `abilityUnresolved`, and:
  - `rollDamage` / the loadout preview refuse via the existing `composeWeaponDamage` refusal: nothing is rolled, a GM warning states "GM adjudicates" and the question;
  - the attack-and-damage path in `attacks.js` keeps the attack and returns `adjudicated: true`, `damage: null`, `gmDecides`.
- Unchanged: sized wielders; Strength penalties and zero; legacy weapons (status does not depend on size); forgone doubling; one-handed use; every other damage term.
- Consumers: `resolveDamageBonus(...).total` (deprecated combat-utils wrapper) becomes NaN for an unsettled term, which fails loudly instead of understating. The only other caller of the ability term is `resolveDamageComposition`.
- Known presentation limit: the autofire/burst path in `enhanced-rolls.js` reads a refused damage roll as `?.total ?? 0` (existing behavior for every refusal); the GM warning is what tells the table damage was not rolled.

## Protected files (four)
`combat-stat-rules.js` (resolution API + the two stops), `combat-roll-math.js` (carries `abilityUnresolved`), `damage.js` (refusal), `attacks.js` (adjudicated outcome). Each has an AMEND-40 exception chained to its previous hash and approval (AMEND-36, AMEND-36, AMEND-01, AMEND-04 respectively).

## Tests
`tests/droid-size-amend-40-two-handed-strength.test.mjs` (5; all failing before the change): both paths, resolves-normally cases, composition flag, `rollDamage` refusal with nothing rolled.

## Open / not done
- Scale question DROID-SIZE-SCALE-001 stays deferred. Reflex/threshold/grapple handling is AMEND-36.
- `combat-roll-math.js` is also touched by PRs 1352, 1353 and 1362: this PR lands after them and needs a refresh then.
