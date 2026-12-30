# FC-063 job payouts: shortest live test that satisfies Doc's rule (two GMs, PX-7, switch ON)

**Status: nothing here has run. Every expected result is a prediction.** Rule (Doc): `wp23-settlement-chain` stays OFF in any live campaign until PX-7 and the two-GM test pass; only Doc runs them. **Disposable world only.** Tonight's build needs none of this: the switch stays OFF and the legacy guard (PR 1385) protects the game.

**Build:** this runs ONLY on the new build (v5.0.1 or later, with PRs 1314, 1359, 1365 to 1369 and 1385 merged). The currently installed v5.0.0 has none of this code, so the snippets would fail with an import error there. Check first, on a GM console: `await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js').then(m=>typeof m.evaluateGate)` must print `function`; and `game.system.version`.

**People and logins:** GM and GM2 (two browsers, two GM accounts) for this file. To make ONE session with the permissions probes (`short-probe-sheet-P1-P2-P5-P6.md`, which needs GM + Player A + Player B), log in all four at once, run that sheet first (its P1/P2 players), then this file with GM and GM2 while the players stay logged in idle.

**Session shape (one combined session with the permissions probes):** GM session A, GM session B, one player session, all genuinely separate logins. This file needs only A and B; the player stays logged in.

**Honest time:** setup 10 min, test A 5, test B 5, test C 10, test D 5, reset 5: **about 40 minutes** for two people who are both logged in, +10 if the job has to be created from scratch.

## Setup (GM, once)
1. Create two test actors `ZZ-X` and `ZZ-Y` (credits 0, XP 0). Create one job on the GM Job Board with a credit reward of 1000 and both actors as participants; mark it Complete. Note the job title.
2. GM2 reloads (F5) so it sees the actors and the job.
3. Both GMs: Settings > System Settings > "Settlement chain (WP-23 test gate)" = **ON** (world setting; the first operation runs the built-in self-test and leaves one "SWSE settlement probe" entry: normal).
4. Agree a start time. On the GM console: `const T = Date.now() + 40000; T` and paste that **number** into the snippets below on both GMs (replace `<T>`).

## A. Who is the active GM, and does the legacy guard refuse the other GM? (switch OFF, 3 min)
Turn the switch **OFF** on both. Both GMs console: `game.users.activeGM?.name` (same name on both). The OTHER GM clicks Pay on the job (Settlement > Credits > Distribute Credits).
**PASS:** a warning "Job rewards are paid from one GM client at a time. <name> must pay this job from their client; nothing was paid." and ZZ-X credits stay 0. Then the named GM pays: credits 1000 once. **FAIL:** the other GM paid, or both did (credits 2000).
Then turn the switch back **ON** and give the job a fresh start: use a second job with the same setup (credit reward 1000) for test C.

## B. PX-1: does the server refuse a second create of the same id? (5 min, switch ON, GM and GM2 at the same moment)
Both GMs paste (same `<T>`; change `run-1` to run-2 and run-3 for repeats):
```js
(async()=>{const T=<T>;
 const A=await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js');
 const C=await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/slot-chain.js');
 const id=await C.docId('px1-manual','run-1');
 await new Promise(r=>setTimeout(r,Math.max(0,T-Date.now())));
 const r=await A.foundryDocStore().create(id,{schema:1,type:'probe',at:Date.now()});
 console.log('PX1',game.user.name,JSON.stringify(r));})();
```
**PASS:** across the two consoles exactly ONE shows `"created":true` and the other `"created":false`, on all 3 runs. **FAIL:** both `true` (switch must never be enabled), or an error. Record EXCLUSION WORKS / FAILURE / CORRECTNESS UNPROVEN.

## C. PX-7: two GMs apply a shortfall correction at the same moment (5 min, switch ON)
Set `ZZ-X` credits to 600 (sheet GM edit, or console `await game.actors.getName('ZZ-X').update({'system.credits':600})`). Both GMs paste with a new `<T>`:
```js
(async()=>{const T=<T>;
 const TE=(await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js')).TransactionEngine;
 const X=game.actors.getName('ZZ-X'); const id='px7-'+game.user.name.replace(/\W/g,'');
 await new Promise(r=>setTimeout(r,Math.max(0,T-Date.now())));
 const r=await TE.executeSettlementOperation({operationId:id,actorId:X.id,pool:'credits',kind:'CORRECTION',amount:-600,reason:'px7'});
 await new Promise(r=>setTimeout(r,4000));
 console.log('PX7',game.user.name,r.status,'requested',r.requested,'applied',r.applied,'shortfall',r.shortfall,'FINAL',game.actors.getName('ZZ-X').system.credits);})();
```
**PASS:** final credits 0 on BOTH consoles; the two `applied` values add up to **-600** (for example -600 and 0, or -300 and -300) and the two `shortfall` values add up to **600**; no error; one of them may be `REFUSED` (lease held by the other GM, retry it after 35 s with a new `<T>`: that is the fence working, still PASS if the final state is right). **FAIL:** applied adds to -1200, or credits end negative, or the consoles disagree about the final value. Do not repair by hand and call it a pass; record FAILURE DETECTED AND RECOVERED only if the chain's own `healSettlementPool` fixed it.

## D. The real thing: two GMs click Pay on the same job at the same moment (10 min, switch ON)
Both GMs open the second job > Settlement > Credits (leave the default single recipient `ZZ-X`, amount 1000). Both paste with a new `<T>`:
```js
const T=<T>; setTimeout(()=>document.querySelector('form[data-job-distribution-form] button[type=submit]')?.click(), Math.max(0,T-Date.now()));
```
Wait 10 seconds. **PASS:** `ZZ-X` has exactly **1000** more credits on both GMs' views (a "not applied / lease" warning on one side is fine); the job shows the payout once in "Recorded settlement state"; a second click afterwards says it is already settled. **FAIL:** +2000, or a negative balance, or the two GMs see different balances after a reload (F5 both).
Repeat once with XP (job XP reward 300, "XP" tab): `ZZ-X` XP +300 once.

## Reading the results
All of B, C, D PASS (and A PASS) = the evidence Doc's rule asks for; it does NOT make anything FOUNDRY_TESTED beyond what was run, and it needs your word before the switch is enabled in a live campaign. Any FAIL = leave the switch OFF; send me the console lines and the job's "Recorded settlement state" text.

## Reset (always finish with the switch OFF)
**Turn the switch OFF first** (Settings > System Settings > "Settlement chain (WP-23 test gate)" = off) and confirm with `game.settings.get('foundryvtt-swse','wp23-settlement-chain')` printing `false` on both GMs, then continue: Delete the journal entries named "SWSE settlement ..." (including the "probe"). `await game.actors.getName('ZZ-X').unsetFlag('foundryvtt-swse','chain')` and the same for `ZZ-Y`; set credits/XP back by hand. Clear the lease: `await game.settings.set('foundryvtt-swse','wp23-settlement-lease', null)` and `await game.settings.set('foundryvtt-swse','wp23-party-fund-cache', null)`. Simplest: delete the disposable world. Full steps: `wp23-slice1-foundry-checklist.md`.
