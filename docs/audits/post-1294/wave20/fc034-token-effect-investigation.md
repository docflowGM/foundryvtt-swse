# FC-034 investigation: combat feature activation and Token#toggleEffect (Agent 15, wave 20)

Evidence labels: source inspection and executed offline test only. No FOUNDRY_TESTED claim.

## Status on main (39fc9f50): OPEN, root-cause hypothesis UNPROVEN (runtime API fact)
No Foundry v13 source is available offline, so "v13 lacks Token#toggleEffect" cannot be confirmed here. What is established:

### Call sites (all in protected `scripts/combat/active-effects-manager.js`, hash-pinned in protected-combat-contracts.json)
| Line | Call | Concern |
|---|---|---|
| 54 | `token.toggleEffect(icon, { active: true })` in `_applyTokenStatus` | Token-level icon toggle. Deprecated/removed-risk since the v12 status-effect rework (statuses are ActiveEffects with `statuses`; the supported path is `actor.toggleStatusEffect(id)`). |
| 60-62 | `token.document.texture?.effects ?? token.document.effects`; `token.document.update({ effects })` in `_removeTokenStatus` | TokenDocument `effects` array was removed in v12; reading is harmless (empty), but the update writes a field that no longer exists in the schema (ignored or rejected). Same defect family. |
| 229, 303, 355 | `_applyTokenStatus` after `createEmbeddedDocuments` in `applyConditionEffect`, `applyCombatActionEffect`, `applyDestinyEffect` | Every call runs AFTER the real effect is created. |
| 237 | `_removeTokenStatus` in `removeConditionEffects` | Runs on every condition-track update (`updateActor` hook, line ~368). |

### Activation path
Combat feature panel / legacy action bridge -> `combat-feature-active-state-service.js:176` (`applyCombatActionEffect`, with ActionEconomy spend and rollback on throw) ; also `character-like-sheet.js:3120`, `actor-sheet-base.js:1941`.
Consequence if toggleEffect is absent: effect already created (ActorEngine) -> TypeError -> the stance service rolls back the action spend and rethrows -> user sees "failed" while the effect is live; retry removes and recreates (applyCombatActionEffect removes same-key effects first, so no duplicate stacking for stances, contrary to the audit's "second try adds again"; destiny/condition paths likewise replace). Net harm: misleading failure plus refunded action cost while the defensive bonus remains (a free stance).
Note: the icon-only toggle is redundant for the effect itself: the ActiveEffect created on the actor already renders on tokens in v13 (effects with an icon show in the token effect bar; `statuses` set is what links it to status-effect semantics). The SWSE ids are registered via `_registerStatusEffects` (CONFIG.statusEffects) but the created effects carry no `statuses` array.

### Expected v13 behavior (to be confirmed live)
- Token#toggleEffect: present but deprecated (compat shim, console warning) OR removed. Either way not a supported contract; supported alternatives are `actor.toggleStatusEffect(statusId, {active})` or simply relying on the actor ActiveEffect.
- TokenDocument has no writable `effects` field.

## Executable contract
`node tests/pending-defects/wave20/fc034-token-effect-contract.mjs` runs the production manager against a token fake lacking toggleEffect. Result on main: exit 1, `TypeError: token.toggleEffect is not a function` at active-effects-manager.js:54 (from `applyCombatActionEffect` line 303). It proves there is no defensive fallback; it does not prove v13 lacks the method. Kept out of the rolling suite (fails on main by design); a repair PR can promote it to `tests/`.

## Repair design (blocked: protected file)
The fix must touch `scripts/combat/active-effects-manager.js` (protected). Proposed amendment for owner approval:
1. Delete `_applyTokenStatus`/`_removeTokenStatus` bodies' token calls; add `statuses: [statusId]` to `_buildEffect` output so the actor ActiveEffect is the sole token-icon source (no duplicate icon).
2. If a token-level hook is still desired, guard: `if (typeof token.toggleEffect === 'function')`, wrapped in try/catch that logs and never fails the activation. Guard alone is the minimal safe change.
3. Drop the `token.document.update({effects})` write.
Cross-check FC-001/FC-040 family not affected.

## Live verification plan (Foundry v13, GM and player clients, token placed)
1. In console on the world: `Object.hasOwn(Token.prototype,'toggleEffect')`, `typeof Token.prototype.toggleEffect`, and `foundry.documents.TokenDocument.schema.fields.effects` (expect undefined). Record build number.
2. Player owns actor with token; press Fight Defensively in the combat feature panel. Record: notification text, console error/deprecation warning, `actor.effects` count, ActionEconomy state, token effect icon visible.
3. Repeat with no token on canvas (expect success: `getActiveTokens()` empty) to confirm the token loop is the sole failure source.
4. Change condition track (-1 then normal) as GM: confirm `removeConditionEffects` -> `token.document.update({effects})` does not throw or produce a validation warning.
5. Total Defense and a destiny effect: same checks.
6. After any repair: activation says success once, one effect, icon shows once, retry toggles cleanly, action spend not refunded on success.
Pass/fail recorded as FOUNDRY_TESTED only after a human live run.

## Proposed register entry (not written; register not edited by this branch)
FC-034 root cause is a runtime-API fact needing live confirmation; repair needs an amendment to protected `active-effects-manager.js` (owner approval to amend the protected-contract hash). No rules question involved.
