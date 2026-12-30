# WP-23 slice 1: live test instructions (disposable actors only)

**Status: OFFLINE_TESTED only. Nothing here has run in Foundry.** Slice 1 adds the settlement slot chain behind a GM test gate. Credit and XP behavior everywhere else is unchanged. Use only dedicated test actors with known balances, in a disposable world.

## Do these first, before enabling the gate anywhere
1. **PX-1 (two GMs, GM and GM2):** both create the same settlement document id at the same moment. Exactly one must succeed and the other must be refused. Until this passes live, "exactly once" across clients is an assumption, not evidence. The built-in self-test only shows that one client sees a duplicate refused.
2. **Player read check:** the settlement journals that hold balances are created with ownership NONE. As a player, confirm you cannot see them (Journal sidebar, `game.journal` in the console, or reading `game.journal.get(id)`). Record exactly what a player can read.

**The gate must stay OFF in any world that has players until both checks pass.** Test only in a disposable world with test actors.

**Executor fence:** the real lease fence (reusing `equipment-executor-lease.js`, hidden world setting `wp23-settlement-lease`) is part of slice 1. A second tab or GM is refused while another holds the lease (about 30 seconds), and a superseded executor stops before its actor write. This narrows the stale-writer window; it is not exactly-once by itself (no compare-and-swap). Exactly-once across clients rests on the duplicate-id refusal, which PX-1 must prove.

## Enable (GM)
Settings > System Settings > "Settlement chain (WP-23 test gate)" = on (world setting, restricted). Off by default; off means every `executeSettlementOperation` call is refused and nothing changes.

## Operations (GM console)
```js
const TE = (await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js')).TransactionEngine;
const A = game.actors.getName('ZZ-X');
// add: DELTA (positive or negative). Same operationId = retry (no second change).
await TE.executeSettlementOperation({ operationId:'t-1', actorId:A.id, pool:'credits', kind:'DELTA', amount:1000 });
// correction: removes up to the balance, records requested/applied/shortfall, never negative
await TE.executeSettlementOperation({ operationId:'c-1', actorId:A.id, pool:'credits', kind:'CORRECTION', amount:-600, reason:'test' });
// absolute set: rejected if the value changed since you read it (pass what you saw)
const seq = A.flags['foundryvtt-swse']?.chain?.credits?.seq ?? 0;
await TE.executeSettlementOperation({ operationId:'s-1', actorId:A.id, pool:'credits', kind:'SET', target:1500, expected:{ seq, balance:A.system.credits } });
```
Pools: `credits`, `xp`. The result has `status` (APPLIED, DUPLICATE, REJECTED, ID_REUSED, STALE_EXECUTOR, INDETERMINATE, REFUSED), `requested`, `applied`, `shortfall`, `slot`. An unknown failure returns INDETERMINATE with `retrySafe: true`: retrying the same operationId is safe.

## What to record (three-outcome classification)
PX-1/PX-5/PX-6/PX-7 from `/mnt/project-files/post-1294/wp23-probe-additions.md`: record each as EXCLUSION WORKS, FAILURE DETECTED AND RECOVERED or CORRECTNESS UNPROVEN. The built-in self-test only proves THIS client sees a duplicate-id create refused; cross-client arbitration needs the two-GM probe. A manual repair is never proof of prevention.

## Inspect
Slots and operation records are GM-only JournalEntries named "SWSE settlement slot" / "SWSE settlement op" (flag `foundryvtt-swse.settlement`). Actor cache: `actor.flags['foundryvtt-swse'].chain.<pool>` = `{ seq, operationId }`. Repair the cache from the chain: `await TE.healSettlementPool(actorId,'credits')` (reports `drift` for an out-of-chain write and never overwrites it).

## Reset a test actor
1. Delete the journal entries named "SWSE settlement ..." (GM).
2. `await A.unsetFlag('foundryvtt-swse','chain')`.
3. Set credits and XP back through the sheet GM edit or a fresh test actor. Do not reuse an operationId after step 1 expecting a retry result.

## Leftover probe record
The gate self-test leaves ONE permanent journal entry named `SWSE settlement probe` (fixed id, ownership NONE) and never deletes it. This is expected, not a failure. To reset a disposable world, delete the world or remove that entry manually with the GM Journal sidebar after turning the gate off; the next self-test recreates it.
