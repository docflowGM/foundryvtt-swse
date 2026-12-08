# Foundry acceptance package (disposable test world)

Status: **procedure only; nothing in this document has been run.** No live Foundry was available to the workstream that wrote it, so every "expected" value below is a static inference or a hypothesis to be confirmed, not a result. Results go in the "Result" column or in `post-merge-foundry-acceptance-register.md`; they are never edited into the expectation.

Companion documents: `hp-recompute-registration-matrix.md` (evidence and design), `h1-functional-recovery-findings.md` (what each check protects), `post-merge-foundry-acceptance-register.md` (per-finding checks from earlier slices), `h1-owner-decision-docket.md` (what a result unlocks).

## 0. Ground rules for every section

1. **Disposable world only.** Create a new world from the current branch build (`refactor/coordinated-backlog-completion`) with this system. Never run against a production world, a world with real player data, or one with other modules active. Disable all other modules.
2. **Back up first.** Copy the world folder before the run. Every check below creates only throwaway actors named `ZZ-ACC-*`; deleting them (and restoring the backup if in doubt) is the rollback.
3. **Two clients for the multi-client checks:** a GM browser session and a player session with an owned `ZZ-ACC-*` character. One client alone cannot show duplicate or missing writes.
4. **Instrumentation is read-only and removable.** Use only the probes given here. Every temporary `Hooks.on` is removed in the same section (`Hooks.off`). Do not paste scripts that write to actors except the explicit edit steps.
5. **Do not activate dormant systems.** No check enables the HP hook registrar, the house-rule hub, `GovernanceIntegration`, the rolls namespace or any hotfix that is not already registered. A check that needs one of those is a *post-implementation* check, marked as such.
6. **Record**: Foundry version, system version/commit, browser, date, tester. Console errors seen during a section go in its Notes.

Probe helpers (paste once per session, console only, no writes):

```js
// read-only snapshot of the fields the HP checks watch
globalThis.accSnap = (a) => ({
  level: a.system.level,
  con: a.system.attributes?.con?.base ?? a.system.abilities?.con?.base,
  hpMax: a.system.hp?.max, hpValue: a.system.hp?.value, hpBonus: a.system.hp?.bonus,
  ledger: foundry.utils.deepClone(a.system.progression?.hpLedger ?? null),
  lastHpGain: a.system.progression?.lastHpGain ?? null
});
// count actor updates that carry HP-relevant paths, for duplicate-update detection (removed with accStop())
globalThis.accLog = [];
globalThis.accHookId = Hooks.on('updateActor', (actor, change, options, userId) => {
  if (!actor.name.startsWith('ZZ-ACC-')) return;
  accLog.push({ t: Date.now(), actor: actor.name, userId, me: game.user.id, change: foundry.utils.flattenObject(change), guardKey: options?.meta?.guardKey ?? null });
});
globalThis.accStop = () => { Hooks.off('updateActor', accHookId); return accLog; };
```

## 1. Boot and registration baseline (do this first; also covers H5/bootstrap)

| # | Step | Expected (inference) | Result |
| --- | --- | --- | --- |
| B1 | Load the world as GM with the console open. Record every error/warn line before the first user action. | No red errors from `foundryvtt-swse`; hotfix registrars (`runtime-bugfix-hotfixes-init.js`: runtime-bugfix, progression-ledger reconciliation, weapon-branch hooks, attack-dialog corrections, combat UI behavior, progression language, follower materialization/repair/parity/orphan/entitlement, combat feature panel renderer and action router, legacy action bridge) register once each. | |
| B2 | `Hooks.events.updateActor?.length`, `Hooks.events.createItem?.length`, `Hooks.events.updateItem?.length`, `Hooks.events.deleteItem?.length`. Record. | Baseline counts only. | |
| B3 | Is the HP listener registered? `Hooks.events.updateActor.some(h => String(h.fn).includes('HPRecompute') || String(h.fn).includes('recomputeHP'))`, and the same over `createItem`/`updateItem`/`deleteItem`. | **Expected false** (static finding: `HPRecomputeHooks.initialize()` is only called from the never-called `GovernanceIntegration.initialize()`). | |
| B4 | `typeof game.swse?.rolls`, `typeof window.SWSE?.MentorSelectorWindow`, `typeof game.swse?.ActorEngine?.applyDelta` | `undefined`, `undefined`, `undefined` (dormant globals absent; `applyDelta` retired under D-1). | |
| B5 | Settings: open Configure Settings, note each system setting appears exactly once (theme picker, dark-side max multiplier, store approval, suite reselection). | One of each (F-INF-003). | |
| B6 | `Document.prototype.getFlag === foundry.abstract.Document.prototype.getFlag` and no `__swseFlagScopeCompatibilityInstalled` marker. | true / absent (F-PAT-005). | |
| B7 | Open a character, droid, vehicle, NPC and follower sheet in the fresh world. | All render; no template-not-found errors. | |
| B8 | Open the progression shell (new character) and close it. | Opens/closes; rail-resizer hydrates (`prog-rail-resizer`, inline template import) without errors. | |

If B3 is **true**, stop the HP section and report: the premise of the HP matrix is wrong and the design needs revisiting before anything is implemented.

## 2. HP recomputation (highest priority)

Purpose: decide, with evidence, whether max HP is recomputed at all on CON, `hp.bonus`, Toughness/class-item and direct level changes; whether the in-flight guard skips engine-routed edits; and whether a duplicate or missing update occurs. Design context: matrix §4 and §7.

**Setup (HP-0).** Create `ZZ-ACC-HP` through the progression shell (chargen) and level it to **3** through the level-up shell, so it has class history and an `hpLedger`. Create `ZZ-ACC-HPN` as an NPC with a statblock HP and no class history. Run `accSnap(game.actors.getName('ZZ-ACC-HP'))` and record it as the **baseline**. Start the probe (`accLog` is live from the paste above).

| # | Step | Expected (inference, to confirm) | What the result decides |
| --- | --- | --- | --- |
| HP-1 | Registration probe = B3. | not registered | If registered, redo analysis. |
| HP-2 | Sheet path, CON. On `ZZ-ACC-HP`'s sheet raise CON by 2 (an even step changes the modifier by +1). Wait 2 s. `accSnap`. | `hpMax` **unchanged** (no recompute); `accLog` shows one update (the edit), no `hp-recompute` guardKey entry. | Confirms "no automatic recompute on CON". |
| HP-3 | Direct (non-ActorEngine) update, CON. `await game.actors.getName('ZZ-ACC-HP').update({'system.attributes.con.base': <value + 2 again>})`. Wait 2 s. `accSnap`. | Also unchanged while the listener is unregistered. | Baseline for HP-9. |
| HP-4 | Toughness. Add **Toughness** (feat) from the feats compendium to `ZZ-ACC-HP` by dragging it onto the sheet; `accSnap`; then delete the item; `accSnap`. | `hpMax` unchanged both times (no hooks). Also inspect the new item's `system.abilityMeta` and record whether rules were normalized by any other path. | Confirms the Toughness/class-item gap; the `abilityMeta` note tells whether other paths normalize feats (relevant to Phase 5C, not to HP). |
| HP-5 | `hp.bonus`. Set `system.hp.bonus` to 5 through the sheet field if exposed, else `update`; `accSnap`; reset to the baseline value. | `hpMax` unchanged. | Confirms the `hp.bonus` gap. |
| HP-6 | Level-up. Level `ZZ-ACC-HP` from 3 to 4 through the level-up shell. `accSnap`; compare `hpMax - baseline.hpMax` with `lastHpGain`. | Increase **equals** the recorded gain exactly (finalizer writes max and ledger itself; no extra CON/feat delta). | Confirms the finalizer path is independent of the hooks. |
| HP-7 | Reset path. Use the sheet's character reset on a *duplicate* of the actor (`ZZ-ACC-HP-copy`), not the original. | `hpMax` recomputed through the explicit `recomputeHP` call. | Confirms the explicit callers still work. |
| HP-8 | Sheet max-HP input. Type a new value into the max-HP field on `ZZ-ACC-HP`. | The typed value is **not written**; the explicit `recomputeHP` call applies only verified deltas (matrix §3). | Confirms the guarded input semantics. |
| HP-9 | In-flight guard probe (compare HP-2 vs HP-3). Only meaningful **after** a candidate registrar exists (post-implementation): with the HP-only hooks registered, repeat HP-2 (engine path) and HP-3 (direct path) and compare `hpMax` changes. | If HP-3 recomputes and HP-2 does not, the in-flight skip is confirmed (static inference: the `updateActor` hook fires inside `ActorEngine.updateActor`'s awaited update, before the in-flight mark clears, and the skip has no retry). | Decides whether the isolated design needs a deferred retry (matrix §7). |
| HP-10 | Candidate HP-only registrar (**post-implementation only**). Repeat HP-2, HP-4, HP-5 and HP-6; then add a bare **Grab Back** feat to a throwaway actor and inspect `system.abilityMeta`. | Exactly **one** recompute per change (ledger updated, `hpMax` +delta once, `accLog` shows one `hp-recompute` guardKey write); **no** feat-rule normalization patches on item create (`abilityMeta` unchanged by the hook). | Gate for merging the HP-only registrar. |

**Additional required checks (duplicate updates and guards):**

| # | Step | Expected | Decides |
| --- | --- | --- | --- |
| HP-11 | After each edit above, count `accLog` entries with the same changed path inside 2 s. | One entry per user edit pre-implementation; post-implementation at most one extra entry carrying `guardKey: 'hp-recompute'`. A second `hp-recompute` write for one edit is a **duplicate-application defect**. | Idempotence in the live system (characterization test pins it offline). |
| HP-12 | Repeat the same sheet edit twice (set CON to the same value; add and re-add the same item). | Second application writes nothing (`action: unchanged`; no second `hpMax` change). | Idempotence. |
| HP-13 | No-class-history actor: edit CON and add Toughness on `ZZ-ACC-HPN`. | `hpMax` **preserved** (planner returns `preserve`). | Statblock NPCs are never rebuilt from nothing. |
| HP-14 | Finalizer interaction (post-implementation): level `ZZ-ACC-HP` 4→5 with the registrar on. | `hpMax` increases by exactly `lastHpGain`; the hook's recompute finds `unchanged`. | No finalizer double count. |

**Multi-client checks (GM + player):**

| # | Step | Expected | Decides |
| --- | --- | --- | --- |
| HP-15 | Player client edits CON on the owned `ZZ-ACC-HP`; GM client observes. (Post-implementation.) | Exactly one recompute, performed by the **originating** client (`userId === me` on the `hp-recompute` write); the GM client does not also write. | Originating-client gate holds with ownership. |
| HP-16 | GM edits the same actor's `hp.bonus` while the player has the sheet open. (Post-implementation.) | One recompute; both clients converge on the same `hpMax` after one second; ledger has one new entry. | No cross-client divergence. |
| HP-17 | Both clients edit CON within 1 s of each other. | Final `hpMax` equals `base + delta(final CON)`; no double-applied delta (ledger consistent with the final CON). | Race behaviour; if it fails, escalate before registering. |

**Cleanup:** `accStop()`; delete `ZZ-ACC-*`; restore the backup if anything was edited outside these steps.

**Interpreting the outcome**

| Evidence | Next authorized step |
| --- | --- |
| HP-2/3/4/5 unchanged and HP-6 exact | Hooks are absent as inferred. Implement the HP-only registrar (matrix §7), including a deferred retry only if HP-9 confirms the in-flight skip. |
| HP-2/3/4/5 already recompute | The matrix is wrong: some other registrar is live. Find it (B3) before writing code. |
| HP-6 shows extra delta | Finalizer/ledger mismatch; fix the plan, not the hook. |
| HP-10 shows normalization patches | Registrar is still coupled to feat normalization; do not merge (Phase 5C boundary). |

## 3. House-rule hub activation (read-only verification of the *dormant* state)

Purpose: show that house-rule settings are read live but the mechanics hub is inert, before any integrate-or-retire decision (D-07). **Do not call `HouseruleMechanics.initialize()`.**

| # | Step | Expected | Decides |
| --- | --- | --- | --- |
| HR-1 | Configure Settings → house rules; record the keys and values. Settings menus: record which menu entries exist. | Settings present (registered by `houserule-settings.js` / `settings/house-rules.js`); no grouped `HouserulesConfig` form. | Confirms the config chain is unwired. |
| HR-2 | Flanking: set the flanking house rule on, place two tokens flanking a target, make an attack from each. Record whether any flanking bonus appears in the roll dialog. | No bonus from `houserule-flanking.js` (hub inert); record any bonus that does appear and its source in the dialog breakdown. | Whether flanking is implemented elsewhere (live path) or not at all. |
| HR-3 | Healing skill rule: toggle the healing house rule, use first aid / treat injury on a throwaway actor. | Record whether the rule changes anything. | Same. |
| HR-4 | Skill-training house rule: toggle, open a character's skills. | Record whether anything changes. | Same. |
| HR-5 | Manifest truthfulness: list manifest keys with `wired: true` and for each of the above rules write what the live system actually did. | The 28 untrue `wired` keys are those with no observed effect. | Evidence for D-07; no code change. |

## 4. Upgrade Workshop

| # | Step | Expected | Decides |
| --- | --- | --- | --- |
| UW-1 | Open a character's gear tab with at least one weapon and one armor. Click each **Upgrade Workshop** control (`open-upgrade-workshop`, both in the panel header and the item row). | Opens the customization workbench through `item-customization-router#openItemCustomization`; the item-scoped control opens the same workbench with that item focused. No error. | The binding restored this session works. |
| UW-2 | Close without changing anything. | No actor or item update (watch `accLog` and `Hooks` for `updateItem`). | Opening is read-only. |
| UW-3 | Make one upgrade install on a throwaway weapon, then remove it. | Slot/credit rules go through the workflow and TransactionEngine; credits move once; one ledger record. | Mutation authority intact (acceptance-register customization rows apply). |

## 5. Inventory row rendering

| # | Step | Expected | Decides |
| --- | --- | --- | --- |
| IR-1 | Open the inventory tab with a weapon, armor and gear item. | Row renders; **no "⋯" (`toggle-row-actions`) button**; visible actions remain: equip, toggle-activated, configure, edit, sell, delete. | Inert control removal did not hide management actions. |
| IR-2 | Click each action once on a throwaway item (equip/unequip, edit opens the item sheet, sell opens the sell flow without completing, delete with confirmation cancelled). | Each responds; none logs an unbound-action warning. | No other inert controls on the row. |
| IR-3 | Narrow the sheet (phone/tablet width) and reopen. | Row remains usable; actions not clipped. | Layout after removing the CSS for the button. |

## 6. Legacy macro globals (read-only presence probes)

| # | Probe | Expected | Decides |
| --- | --- | --- | --- |
| MG-1 | `game.swse.rolls` | `undefined` | D-18 policy evidence: confirms no live macro dependency exists in a fresh world. |
| MG-2 | `window.SWSE?.MentorSelectorWindow`, `window.SWSE_UPKEEP`, `window.GovernanceIntegration` | first two `undefined`; `GovernanceIntegration` is exposed but must not have been initialised (`Hooks.events` unchanged vs B2). | Confirms dormant hubs stay dormant. |
| MG-3 | Slash commands: type `/damage`, `/heal`, `/sethp`, `/xp` in chat as GM. | Not recognized (chat commands unregistered). | D-18 evidence. |
| MG-4 | Ask table owners/GMs of **real** worlds (outside this test world) whether any hotbar macro calls `game.swse.rolls`, `SWSE.MentorSelectorWindow`, squad/minion global actions. | Answer recorded in the docket. | The macro-global check required before any retirement (P13) or integration (P10). |

## 7. Grapple integration

Context: `grapple-runtime-patches.js` wholesale-replaces eight `SWSEGrappling` methods (`_hasFeat`, `grappleCheck`, `getAvailableAdvancedManeuvers`, `_validateAdvancedManeuver`, `_opposedGrappleForManeuver`, `crushPinnedOpponent`, `_advancedManeuverButtons`, `_createGrappleCheckMessage`). The fold into `grappling-system.js` is deferred until this smoke test passes. Phase 5C owns the feat rules; this section only records behavior.

| # | Step | Expected | Decides |
| --- | --- | --- | --- |
| GR-1 | Two combatants in a combat. Attacker starts a grapple check. | Opposed check dialog and chat card show dice, flavor and the right speaker (F-CMB-009). | Baseline of the patched methods. |
| GR-2 | Attacker without grapple-related feats: list available advanced maneuvers. | Only maneuvers allowed without feats. | `getAvailableAdvancedManeuvers` baseline. |
| GR-3 | Attacker with a feat that unlocks an advanced maneuver (use one present in the pack; record which): list and validate it. | Maneuver offered and accepted; an unmet prerequisite is rejected with a message. | `_hasFeat`/`_validateAdvancedManeuver`. |
| GR-4 | Pin a target, then use crush. | Damage applied through DamageEngine; HP changes once; card shown. | `crushPinnedOpponent` and the HP-application path. |
| GR-5 | Reload the world mid-grapple. | State consistent; no duplicate cards. | Persistence. |
| GR-6 | Record every console error. | None. | Gate for the fold. |

A pass unblocks the fold (move the bodies into `combat/systems/grappling-system.js` and delete the originals). A fail yields a bug report against the current patched behavior.

## 8. Remaining hotfix and bootstrap acceptance

Consolidates the open items from the handoff ("audited and left: runtime-dependent"). Each is a read-only observation or a short throwaway scenario.

| # | Item | Step | Expected |
| --- | --- | --- | --- |
| HF-1 | `progression-ledger-reconciliation-hotfix` (F-CLS-002) | Load a world whose character has a stale progression ledger (create one by editing `system.progression` on a throwaway actor, then reload). | Reconciliation runs once at boot and corrects it; no error; record before/after. |
| HF-2 | `armor-hydration-defense-hotfix` | Equip armor on a throwaway character; compare defense totals with the sheet and tooltip. | Totals agree; tooltip shows derived totals (F-UIS-005). |
| HF-3 | `weapon-branch-coherence-hotfix` / weapon-branch write hooks | Change a weapon's branch/category on a throwaway weapon. | One coherent write; no loop. |
| HF-4 | Follower hotfixes (materialization, repair, parity, orphan transfer, repeatable entitlement) | Create a follower, dismiss and rehire it, transfer ownership orphan case, grant a repeatable entitlement twice. | Follower slots written once per action; no duplicate follower; see register rows F-NPC-001/002. |
| HF-5 | Combat UI behavior and attack-dialog corrections hotfixes | Open an attack dialog for a ranged weapon with autofire and a melee weapon; confirm rider options and corrections apply once. | Matches the middleware-chain expectations in the register (Rapid Shot/Power Attack/autofire). |
| HF-6 | Boot order (H5) | Reload with the console open ten times; note any ordering-dependent warnings (e.g. ActorEngine resolved late, F-ACT-001). | Identical on every reload. |
| HF-7 | Cosmetic services (`energy-shield-visual-service`, `cursor-authority`) | These are **not registered**; verify no aura or cursor override appears on canvas. | Absent. (A "ship" decision is D-18/P10.) |
| HF-8 | Hardening/compat guards | While exercising the sections above, record any console error about flag scope, invalid effect type, or sheet `_sheet = null`. | None expected; any occurrence is evidence for registering the corresponding guard (P10). |
| HF-9 | Per-finding rows | Run the rows of `post-merge-foundry-acceptance-register.md` that apply to this build (store, holonet, pazaak, force prompts, credits). | Record in the register. |

## 9. Reporting template

```
Foundry <version>, system commit <sha>, tester <name>, date <YYYY-MM-DD>
Section / step: <id>
Observed: <value or behavior>
Matches expectation: yes | no | n/a
Console errors: <none | text>
Notes / screenshots: <path>
```

A section is complete only when every step has an observed value. A "no" is a result, not a failure of the procedure: it is the evidence the next slice needs.
