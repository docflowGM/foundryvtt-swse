# PR #1244 — combat amendment source-review notes (no protected edit made)

The already-proposed `docs/audits/proposals/combat-declared-status-attack-consumption.patch` is **not applied** here. The file `scripts/combat/rolls/attacks.js` remains a protected Phase 5C contract. These findings must be addressed before authorizing the amendment.

## Four additional integration questions

1. **Prone and the actual attack branch.** `rollAttack` calls `resolveTargetContext({ ...targetContextOptions, attackerActor: actor }, ...)` without passing `weapon`. The proposed `declaredTargetStatusFor` falls back to `options.weapon` or `ctx.weapon` to determine melee/ranged when there is no `attackType`; without an explicit weapon, a melee attack may be incorrectly classified as ranged. The proposed change should pass the selected weapon into target-context resolution, or pass a canonical attack type reliably.

2. **Cover precedence.** `CombatStatusResolver.getCover` favors an explicit contextual cover type over the target's declared cover flag. The proposed helper passes `ctx.cover ?? options.cover` into that resolver. If a target declares **improved cover** while a caller passes ordinary `cover`, the declared +10 could be lost. Resolve declared cover separately and max-merge with contextual cover contributions instead of overriding.

3. **Cover-suppressed attacks and other bonuses.** `getTargetDefense` currently returns base Reflex immediately when cover is suppressed, dropping observed and contextual bonuses. The proposed helper retains prone, but also retains the existing early return, so unrelated contextual Reflex modifiers remain excluded. Before extending this path, determine whether suppression should remove *only cover* and preserve Dodge, Mobility, Familiar Foe, and other contextual defenses.

4. **Vehicle-domain routing and Total Cover.** The proposed `rollAttack` Total Cover guard only runs when `vehicleDomain.domain === 'character' || !vehicleDomain.ok`. Confirm whether character targets of vehicle weapons should also be protected by declared Total Cover, and how guided projectile follow-ups should behave. Ensure every applicable guard runs before spending actions, ammunition or launch resources.

## Minimum tests before turning off skip guards

- Melee weapon with no explicit `attackType`; defender is prone. Expect `-5` and canonical weapon provenance (not a guessed default).
- Improved Cover flag with ordinary contextual cover: highest cover wins, no stacking.
- Cover suppression with prone plus Dodge/Mobility: only cover removed, other applicable modifiers preserved.
- Total Cover for character-domain and vehicle-domain attacks, including any launched/projectile follow-up: no irreversible costs spent for blocked attacks.
- Defense mode active effects: no second +2/+5 from `combatStatus` if the derived Reflex already includes it.
- Regression on all protected ratchet manifests/contract hashes before activating the previously skipped assertions.

This review is based on the read-only `main` attack module and #1244 proposal. No live Foundry acceptance or changed combat code is claimed.

## Superseding owner decision — advisory-only geometry (2026-12-18)

The owner confirmed that the GM and players decide all spatial questions. No Total Cover early return or automatic line-of-effect prohibition belongs in the attack pipeline. The original proposed pre-spend Total Cover blocker is superseded. Declared numeric cover and prone values may be used for mechanical arithmetic; Total Cover is an advisory state and rolling remains available. See the AMEND-21 contract record and regression tests.
