# WP-23 settlement chain: complete Foundry v13 checklist and reset steps (everything on main through PR 1367)

**Status: OFFLINE_TESTED only. Nothing below has run in Foundry.** Do not label anything FOUNDRY_TESTED or RESOLVED_LIVE until you have run it and recorded the result. PX-1 and PX-7 stay DESIGNED/SIMULATED until you record them.

**Safety rules (same as before).** Disposable world only. Test actors with known balances only (name them `ZZ-X`, `ZZ-Y`, `ZZ-Z`) and one disposable job. Players needed: GM, GM2 (a second GM account in another browser) and one Player account. The gate setting `Settlement chain (WP-23 test gate)` is **OFF** in parts A, and from part H on it is ON; it goes **OFF** again at the end. Never turn it on in a world with real players until parts B and C pass. Player-originated requests are not supported yet (they wait for WP-41), so do not test player contributions or player requests.

Order: A (gate off, nothing changed) first, then B and C (the two must-pass checks), then D onward with the gate on.

## A. Gate OFF: ordinary behavior is unchanged (run this first, and again at the very end)
Gate off, on `ZZ-X` (start 600 credits, XP 0) and a fresh disposable job with a credit and XP reward and `ZZ-X` and `ZZ-Y` as participants:
1. GM adjusts `ZZ-X` credits by hand through the sheet GM credit edit (e.g. +100, then -50). Expected: balance changes as it did before WP-23; no journal entries named "SWSE settlement ..." appear.
2. Job board > Settlement: pay the job credits to `ZZ-X` and `ZZ-Y`, then pay the XP. Expected: both are paid as before, a receipt/settled marker appears when done, no settlement journals appear.
3. Try to pay the same job again. Expected: the old one-payout-per-job limit still applies (second payout refused or deduplicated exactly as before).
4. Run `TE.executeSettlementOperation(...)` from the console (snippet in E). Expected: REFUSED (gate off), nothing changes.
5. Party Fund (if enabled): a player contribution and a GM deposit work exactly as before.
6. Job board > Settlement > Legacy tab: no "Recorded settlement state" block is shown (nothing recorded yet).
Note (PR 1385): with the switch off, job rewards (credits, XP, items) only run from the **active GM** client (`game.users.activeGM`); any other GM gets a refusal naming the active GM. Run steps 2 and 3 from that GM. Any other difference from before is a **regression**; stop and report it.

## B. PX-1: does the server refuse a second create of the same id? (GM + GM2, same moment)
Both GMs paste this at the same time (count down together; agree the run number first):
```js
const A = await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js');
const C = await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/slot-chain.js');
const id = await C.docId('px1-manual', 'run-1');           // change run-1 for each repeat
const r = await A.foundryDocStore().create(id, { schema: 1, type: 'probe', at: Date.now() });
console.log('PX-1', game.user.name, r);
```
Expected: exactly ONE console shows `{created:true}`, the other `{created:false}`. Repeat 5 times with run-2..run-5. If BOTH ever show `created:true`, or either throws: **FAILURE**, stop; the gate must never be enabled. Record: EXCLUSION WORKS / FAILURE / CORRECTNESS UNPROVEN. Cleanup: delete the "SWSE settlement probe" entries you made (Journal sidebar, GM).

## C. Can a player read the settlement journals? (Player account; a record exists after step 1)
```js
const hits = game.journal.contents.filter(j => j.flags?.['foundryvtt-swse']?.settlement);
console.log('visible settlement journals:', hits.length, hits.map(j => j.name));
```
Expected: `0`. Also check the Journal sidebar shows nothing named "SWSE settlement ...". Any non-zero count: **confidentiality FAILURE**; do not enable the gate in a world with players (needs a WP-41 fix first). Record exactly what the player sees.

## D. Enable the gate and run the built-in self-test (GM)
Turn the setting on. Expected: the first operation below succeeds (the self-test creates one permanent "SWSE settlement probe" entry and never deletes it; that leftover is normal).

## E. Single-GM chain operations on `ZZ-X` (start at 600 credits; GM console, snippets in `docs/audits/wp23-slice1-live-test.md`)
| Step | Expected |
|---|---|
| DELTA +400, id `t-1` | APPLIED, credits 1000 |
| same call again (`t-1`) | DUPLICATE, credits still 1000 |
| CORRECTION -1500, id `c-1` | APPLIED, applied -1000, shortfall 500, credits 0, never negative |
| same `c-1` again | DUPLICATE, no change |
| DELTA +100 afterwards, id `t-2` | credits 100 (shortfall NOT collected) |
| SET to 500 with the balance you saw, id `s-1` | APPLIED |
| SET again with a stale `expected` | REJECTED, balance unchanged |
| refresh the browser, repeat `t-2` | DUPLICATE (identity survives reload) |

## F. Two GMs at once (GM + GM2, same moment): PX-7
`ZZ-X` at 600 credits. Each GM runs a CORRECTION of -600 with a different id (`px7-a` on GM, `px7-b` on GM2). Expected: combined applied = -600, final balance 0, combined shortfall 600, both records exist, neither lost; replaying either deducts nothing; both clients end up showing the same balance. Record the three-outcome classification (EXCLUSION WORKS, FAILURE DETECTED AND RECOVERED, CORRECTNESS UNPROVEN). A manual repair is never proof of prevention.

## G. Second tab / lease (GM)
Open a second tab as the same GM and run any operation within 30 seconds of one in the first tab. Expected: the second is **REFUSED** (lease held by another executor); after about 30 seconds it works. This is the fence narrowing the window, not the exactly-once proof (that is step 1).


## H. Credit and XP routing with the gate ON (slice 2). Gate on, fresh `ZZ-X` at 600 credits, XP 0
| Step | Expected |
|---|---|
| Sheet GM credit edit +400 (or `TE.executeCreditAdjustment({ actor, amount: 400, transactionContext: 'gm-credit-adjustment', reason: 'test', idempotencyKey: 'h-1' })`) | credits 1000, a chain slot exists for `ZZ-X` credits |
| Repeat with the same `idempotencyKey: 'h-1'` | no second change (duplicate) |
| Sheet GM credit edit -1500 | credits 0, never negative; the shortfall is reported, not collected later |
| `await (await import('/systems/foundryvtt-swse/scripts/engine/progression/xp-engine.js')).applyXP(actor, 300, { idempotencyKey: 'h-xp-1' })` | XP 300; repeat returns duplicate, still 300 |
| Edit credits by hand in the sheet with the gate ON | goes through the chain (a new slot), never a direct write |
| Turn the gate on with the self-test or lease failing (e.g. second tab holding the lease) and try an edit | REFUSED; no fallback to the old path, balance unchanged |

## I. Job payouts per recipient (slice 3a). Gate on, fresh disposable job (credits and XP reward, participants `ZZ-X`, `ZZ-Y`, `ZZ-Z`)
1. Pay credits to all three. Expected: one chain entry per recipient; each balance rises by its share; a receipt appears only after every line settled.
2. Pay the same job credits again (same occurrence). Expected: nothing is paid twice; a repeat only pays lines that are missing.
3. Make one recipient fail (e.g. delete `ZZ-Z`'s actor before paying, or use an actor you cannot update) and pay. Expected: the other lines are paid, the failed line is reported per line, no receipt yet; fix the cause and retry the same occurrence: only the missing line pays.
4. Pay the XP reward the same way; XP chain entries per recipient, level never changes automatically.
5. Confirm the actor snapshot rollback did not undo any chained credit/XP (it is skipped for chained lines on purpose).

## J. Party Fund (slice 3b). Gate on, Party Fund enabled
1. Pay a job credit reward with a Party Fund cut. Expected: the fund share is a chain entry (a "SWSE settlement slot" for `party-fund`); the displayed Party Fund balance setting matches the derived balance; the hidden `wp23-party-fund-cache` shows `{seq, balance, operationId}`.
2. Repeat the same payout occurrence. Expected: the fund is not credited twice.
3. As GM try a legacy charge, payment or plain deposit, and as the Player try a contribution. Expected: all **refused whole** with a clear message; no credits leave the player's sheet and the fund balance does not move.
4. Drift: set the displayed balance setting by hand to a wrong value, then pay another fund share. Expected: the slot records DRIFT, builds on the real balance and does not overwrite the setting silently. Fix by hand with the gate OFF, per `docs/audits/wp23-slice1-live-test.md`.

## K. GM job actions (slice 3c) and the job view. Gate on, on the job from I (all paid)
Run from the GM console (the thread id is the job's thread; `requestId` must be new each time):
```js
const S = (await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js')).HolonetMessengerService;
const threadId = '<job thread id>';
const gm = game.user.id;
// supplemental award to someone outside the original package (needs a reason and a new request id)
await S._gmThreadAction({ threadId, action:'job-supplemental-award', recipientId:'actor:<ZZ-W id>', status:'credits', amount:500, memo:'late joiner', requestId:'k-s-1', requesterId:gm });
// correction (removal) linked to the job
await S._gmThreadAction({ threadId, action:'job-correction', recipientId:'actor:<ZZ-X id>', status:'credits', amount:2000, memo:'test', requestId:'k-c-1', requesterId:gm });
// legacy reconcile: only for a job settled BEFORE the gate (gate-off payout from part A)
await S._gmThreadAction({ threadId:'<legacy job thread id>', action:'job-legacy-reconcile', status:'credits', recipientIds:['actor:<ZZ-X id>'], memo:'evidence text', requesterId:gm });
```
| Step | Expected |
|---|---|
| Supplemental award | the recipient is credited once; a system message names the GM and reason; repeating the same `requestId` pays nothing |
| Correction larger than the balance | applies what the balance allows, records requested/applied/shortfall; shortfall is not collected later |
| Correction on an XP reward | XP drops (not below 0); **level does not change**; the message states the level is NOT changed |
| XP correction that leaves XP below the current level's threshold | the Recorded settlement state shows a warning line ("... below the N XP threshold of their current level. Their level was not changed."); level, class items and feats unchanged |
| Repeat the same correction `requestId` | no second deduction |
| Reconcile a legacy-settled job | records who was actually paid; **nothing is paid or repeated** |
| Same actions as the Player (via the router) | refused |
| Job board > Settlement > Legacy tab, "Recorded settlement state" | shows, from the persisted records: "Correction applied", "Partially applied with shortfall" (with requested/applied/shortfall) and "Awaiting GM reconciliation" (e.g. after stopping a correction mid-way), plus supplemental and reconciliation lines; reload the sheet and the same state shows (it reads the journal, not local state) |
| Gate OFF, then run a correction or supplemental | refused with "needs the settlement test gate"; nothing changes |

## Finish and reset
1. Turn the gate **OFF**, then repeat all of **part A** once more.
2. Delete all journal entries named "SWSE settlement ..." (including the permanent **"SWSE settlement probe"**, which the self-test leaves behind on purpose; it is not a failure). The next gate-on self-test recreates it.
3. On each test actor: `await A.unsetFlag('foundryvtt-swse','chain')`, then set credits/XP back by hand. Also clear the Party Fund cache: `await game.settings.set('foundryvtt-swse','wp23-party-fund-cache', null)` and set the displayed Party Fund balance back by hand.
4. Clear the hidden lease: `await game.settings.set('foundryvtt-swse','wp23-settlement-lease', null)`.
5. Do not reuse an operation id or `requestId` after step 2 expecting a retry result.
Simplest reset: delete the whole disposable world.

## Record
For each part write one of: PASS / FAIL / NOT RUN, with what you saw. PX-1 and PX-7: EXCLUSION WORKS, FAILURE DETECTED AND RECOVERED, or CORRECTNESS UNPROVEN (a manual repair is never proof of prevention). Anything that fails goes back as a finding; nothing here changes a rule.

## Not covered (do not test yet)
Player-originated contributions or requests (WP-41), automatic reconciliation of historical payouts (GM-started only).

## Phase 1 live checks (targeted undo and pending marker; gate `wp23-settlement-chain` must be ON)

Offline-tested only. None of this is FOUNDRY_TESTED. Use a disposable actor.

1. **Failed purchase on a localhost-hosted world.** Make a store purchase fail after the credits are charged (for example, a GM-forced failure, or a purchase with an invalid item). Expected: credits come back, the purchase record is gone, no half-added item remains, result says "rolled back", and the actor has no `pendingSettlements` flag.
2. **Unrelated change survives.** During a purchase, add an unrelated item from another client. If the purchase then fails, the unrelated item must still be there.
3. **Conflict is not overwritten.** If credits are edited by someone else between the charge and the undo, the undo must refuse, say a GM must review, and leave the other edit alone. The `pendingSettlements` flag stays.
4. **Lost client.** Close the purchasing client mid-purchase. After reload, the actor shows a `pendingSettlements.<id>` record (`flags.foundryvtt-swse.pendingSettlements`). Nothing is repaired automatically.
5. **Gate off.** With the setting OFF, none of the above applies and behavior is as before.

Not covered by phase 1: NPC "Undo Last Level-Up" (FC-100) and droid/ship system removal refunds (FC-135) use the progression and droid snapshot services, which this change does not touch.
