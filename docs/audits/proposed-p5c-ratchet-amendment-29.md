# P5C-RATCHET-AMEND-29: combat workflow outcome-status contract

Status: owner-approved 2026-12-29 (code-owner review and governance label are applied separately by the owner). Evidence: OFFLINE VERIFIED, LIVE VALIDATION PENDING.
Source draft: `amendment-combat-tab-remainder-DRAFT.md` section 3.2 (FC-005 / FC-033 remainder), approval ask 1 only.

## Protected scope (exactly two files)

| File | Change |
|---|---|
| `scripts/engine/combat/workflow/combat-workflow-result.js` | The five statuses (`resolved`, `adjudicated`, `manual`, `refused`, `cancelled`) with `success` and `effectApplied`. `ok()` stays as an alias of `resolved`; `failed()` reports `refused`. |
| `scripts/engine/combat/workflow/combat-workflow-registry.js` | `execute()` classifies each handler return into one status (see below). The workflow registry remains the only authority; no parallel engine. |

Manifest: two exception entries, approvalRef `P5C-RATCHET-AMEND-29`, `previousApprovalRef: baseline`.

## Classification of handler returns (reviewed individually, a truthy return is not assumed to be completion)

| Handler return | Status |
|---|---|
| a declared outcome from a handler (factory-built) | preserved as declared |
| `null`, `undefined`, `false` | `refused` (`no-effect`), never `success:true` |
| `{ success:false }`, `{ ok:false }` | `refused` with the handler's reason |
| `{ skipped:true }` (reload with tracking off, already full) | `refused` with the handler's reason |
| `{ cancelled:true }` | `cancelled` |
| anything else in `manual` / `reference` mode | `manual` |
| anything else | `resolved` |
| thrown error, no handler, record not executable | `refused` |

`success` is true for resolved, adjudicated and manual (the workflow ran as designed). `effectApplied` is true only for `resolved`.

## Unprotected consumers

- `scripts/ui/combat/combat-outcome-presenter.js` (new): honest user text per status; idempotent; a refusal the handler already announced is not repeated.
- `scripts/sheets/v2/character-like-sheet.js`: the outer runner returns and presents the status envelope (it used to return `payload ?? result` or `null`). Cancel points return `cancelled`; economy-denied, ammunition, reload and unsupported refusals return `refused` (already notified). `_announceManualCombatAction` returns a `manual` outcome (or `adjudicated` when `gmDecides` is supplied) and the chat card states that no effect, damage, healing or item change was applied automatically, or lists the GM decisions.
- `scripts/apps/combat-action-browser.js` (Token HUD): returns the outcome and presents it; a bare `null` from a runner is shown as refused.
- Sheet click handlers and `combat-ui.js` call the runner, which presents the status. The hotbar macros (`use-item-from-hotbar.js`, `item-macro.js`) run item attacks, not combat-action records, and are unchanged.

## Not in this amendment

Coup de Grace, Aid Another (adapter stays unregistered), D9 ship firing, vehicle feedback (FC-030), Second Wind, ship-action HUD resolution (FC-005 ship keys still return silently from the HUD lookup), declared-identity data for the 27 refused records. Each is a separate amendment. No action cost or rule was invented; no new `DEFERRED_RULES_REVIEW` entry arose.

## Tests

`tests/combat-workflow-outcome-status.test.mjs` (17 tests, production registry, result, sheet runner, manual card, presenter and HUD browser; fails on main, passes here). Existing related suites unchanged and passing.

## Legacy return review (every changed return, 37 sites; each was read individually)
Old return was `null` unless noted. A status reflects what the code path actually did: "refused" = nothing performed because a rule, resource or missing handler blocked it; "cancelled" = the player backed out of a dialog.

| Handler | Old return | New status | Reason |
|---|---|---|---|
| combat-action-browser `_executeAction` | null | refused | no-combat-action-runner |
| combat-action-browser `_executeAction` | bare runner return | outcome as presented; bare/none = refused | no-effect |
| `_executeFullAttackCombatWorkflow` (grapple confirm) | null | refused when the grapple state blocks it, cancelled when the player declines the confirmation | grapple-state-blocks-action / user-cancelled |
| `_runCanonicalCombatAction` (grapple confirm) | null | same split as above | grapple-state-blocks-action / user-cancelled |
| `_executeManualCombatWorkflow` | null | refused | action-economy-denied |
| `_executeReloadCombatWorkflow` | `{skipped}` | refused | ammo-tracking-disabled |
| `_executeReloadCombatWorkflow` | null | refused | no-reloadable-weapon |
| `_executeReloadCombatWorkflow` | null | refused | weapon-has-no-tracked-ammunition |
| `_executeReloadCombatWorkflow` | `{skipped}` | refused | already-full |
| `_executeReloadCombatWorkflow` (mode dialog closed) | null | cancelled | user-cancelled |
| `_executeReloadCombatWorkflow` | null | refused | second-crew-reload-failed |
| `_executeReloadCombatWorkflow` | null | refused | action-economy-denied |
| `_executeReloadCombatWorkflow` | null | refused | reload-failed |
| `_executeSkillActionCombatWorkflow` (modifier dialog closed) | null | cancelled | user-cancelled |
| `_executeSkillActionCombatWorkflow` | null | refused | action-economy-denied |
| `_runCanonicalCombatAction` (action not unlocked) | null | refused | action-not-unlocked |
| `_runCanonicalCombatAction` x3 (economy denied) | null | refused | action-economy-denied |
| `_runCanonicalCombatAction` x2 (no registered handler) | null | refused | no-automated-handler |
| `_runCanonicalCombatAction` x2 (modifier dialog closed) | null | cancelled | user-cancelled |
| `_runCanonicalCombatAction` (ammunition) | null | refused | insufficient-ammunition |
| `_runCanonicalCombatAction` (fallthrough) | null | refused | execution-unavailable |
| Consular, Sentinel, Jedi prestige, Sith, Force adept, Lightsaber (x2), Armor, Force talent, Guardian Spirit, Aim action handlers (11 sites) | null | refused | action-economy-denied |

Registry classification of bare payloads (`combat-workflow-registry.js`): null/undefined/false and `{success:false}` / `{ok:false}` / `{skipped:true}` are refused. `{cancelled:true}` is `cancelled` ONLY with an explicit `userCancelled:true` or reason `user-cancelled`; a bare `{cancelled:true}` (the roll path's pre-roll hook veto, for example a weapon that must be reloaded first) or one with another reason (stance-not-activated) is `refused` with the reason kept, because nobody cancelled anything. Review fix 2026-12-29, tests 12-13 in `tests/combat-workflow-outcome-status.test.mjs`.
