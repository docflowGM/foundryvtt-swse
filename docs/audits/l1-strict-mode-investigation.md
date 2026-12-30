# L1 — strict-mode enforcement: source investigation (2026-12-28)

**Status: read-only source investigation. No code changed. Nothing here is FOUNDRY_TESTED.** The live half of L1 (behavior at `localhost` versus a network address) still needs a Foundry session; the checklist is at the end. Verified against main `88d59372`.

## 1. What decides "strict"

`MutationInterceptor.initialize` (`scripts/governance/mutation/MutationInterceptor.js:113-122`) sets the level once per browser session:

```
strict  if window.location.hostname is 'localhost' or '127.0.0.1'
        OR game.settings.get('foundryvtt-swse','dev-strict-enforcement') === true
normal  otherwise
```

- The `dev-strict-enforcement` setting is `scope: 'world'`, default `false` (`scripts/core/settings.js:666`), so it is a GM-visible world switch.
- The hostname test is **per client**. A GM who hosts on their own computer and opens `http://localhost:30000` is strict. Players who join through the network address are `normal` in the same world at the same moment. **The same operation can succeed on one client and throw on another.**

## 2. Everything strict mode changes (complete list by source search)

`getEnforcementLevel()` has three production consumers, plus the initializer:

| Where | Strict behavior | Normal behavior |
|---|---|---|
| `actor-engine.js:2563-2580` `_enforceStrictSemanticBoundaries` (called at 453) | throws `[MUTATION BOUNDARY VIOLATION]` for an update classified `full-system-replacement` or `broad-domain-key-replacement` from an unclassified caller | returns without effect (findings are still collected) |
| `derived-recalc.js:139` | throws `[INTEGRITY SKIP REJECTED]` if `_skipIntegrityCheck` is set | skip allowed |
| `derived-recalc.js:215` (derived-path write guard) | throws `[SSOT VIOLATION]` for a direct write to `system.derived.*` outside the derived cycle | warns only |
| `MutationInterceptor.js:140` | throws if `Actor.prototype.update` is found wrapped | logs an error only |

`snapshot-service.js` and `snapshot-manager.js` contain **no** strict-mode branch. `requireExact` is an option the caller passes, not an environment switch.

## 3. What this means for the audit findings

1. **FC-143 (Reset).** Only the first row matters: a broad replacement from an unclassified caller throws in strict mode and merely warns in normal mode. Group A's qualification is therefore correct in source: on a network address the delete-first reset may complete (and leave skills unchanged or inconsistent) instead of failing. Which of the two happens is a **live question**; delete-before-confirmable-write ordering is a defect in both.
2. **FC-070/037/100/135 (rollback).** The audit's explanation that localhost "refuses the restore" rests on the same strict throw (a whole-actor snapshot carries `system.derived.*` and other calculated values, so a restore payload trips rows 1 or 3). That chain is **source-plausible but not traced to a specific throw site**; I did not run the restore. The claim that non-strict hosts "restore credits but report failure" depends on the exactness check re-stamping derived values, which is also untraced. Both need L1.
3. **Per-client divergence is itself a design input.** Any multi-client transaction design (WP-23) that hands an operation from one GM client to another (executor change) can change enforcement mid-transaction. A design that passes only when run on the strict client, or only on the normal client, is wrong. See the WP-23 draft, requirement R-7.
4. Strict mode must not be relaxed to make a rollback pass (Group A, TE.5). Nothing in this investigation changes that.

## 4. What is not established

- Whether any real player or GM is hurt today: depends on who hosts and from which address. Not measurable from source.
- Whether Foundry's own server-side update trimming changes the payload the guards see (FC-084).
- Whether a hosted server behind a reverse proxy with a `localhost` hostname exists in practice. Unknown.

## 5. Live checklist (needs Doc's Foundry session; I cannot run Foundry)

For each item run once at `http://localhost:<port>` and once at the machine's network address, same world, same actor, and record: thrown error text, final credits, final item list, final `system.skills`.

1. FC-143: press Reset on a leveled character (only until WP-13's containment is confirmed to hide the entry points; otherwise call the engine from the console). Record whether items survive.
2. FC-070: a Store purchase whose second leg fails (stub by buying into an actor with a refused item write). Record whether credits are restored and what the result object says (`rolledBack`, `indeterminate`, `compensated`).
3. FC-135/FC-100: a refund path that uses `restoreSnapshotExact` with `requireExact: true`. Record `exact` and `failedStep`.
4. Console check on each client: `MutationInterceptor.getEnforcementLevel()` returns `strict` or `normal` as expected; toggle the `dev-strict-enforcement` setting and confirm it takes effect only after reload.
5. Two clients at once (GM at localhost, second GM or player at the network address): run the same job-reward or credit operation from each and confirm the level differs per client.
