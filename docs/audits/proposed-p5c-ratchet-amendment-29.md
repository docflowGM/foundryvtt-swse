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
