# FC-085 investigation: Second Wind refused whenever the character is in a fight (WP-26)

Status on main 39fc9f50: **OPEN, reproduced offline** (executed test, see section 6). Docs-only; no production file changed. Evidence labels: source inspection and executed offline test. No FOUNDRY_TESTED claim.

## 1. Exact refusal

`scripts/engine/combat/SecondWindRules.js`, `SecondWindRules.canUseSecondWind`, lines 83-93:

```js
if (options.validateCombat !== false) {
  const inCombat = game.combat?.combatants.some(c => c.actor?.id === actor.id);
  if (inCombat) {
    const combatant = game.combat.combatants.find(...);
    ... if (actionCost === 'swift' && swiftActions > 0 && !combatant?.resources?.swift) {
      return { allowed: false, reason: 'Cannot use Second Wind: no swift action available' };
```

`Combatant#resources` is a Foundry combatant-resource field that nothing in the system populates (grep: the only reader is this line). So for any actor that is a combatant the default path (`actionCost` swift, `swiftActions` 1) always refuses. The sheet button (`character-like-sheet.js:5726`), the combat feature resource (`combat-feature-handlers.js:381`) and `combat-action-bar.js:313` all go through `ActorEngine.applySecondWind` -> `applySecondWindImpl` (`damage-condition-orchestration.js:352`) -> this guard. Only `jedi-prestige-talent-actions.js:254` bypasses it (`validateCombat:false`).

Action state really lives in the V2 tracker: actor flag `foundryvtt-swse/actionEconomy`, read by `ActionEconomyPersistence.getTurnState(actor, combatId)` (`turnState.remaining.swift`), spent by `ActionEconomyConsumption.spend(actor, 'swift', metadata)`.

Secondary finding (same root, matters for the fix): `applySecondWindImpl` never spends a swift action either, so even a corrected check would let Second Wind be used repeatedly with no action cost. The check and the spend must be repaired together or "swift action required" is only half enforced. (FC-086 separately breaks persisting the spend from the sheet; the spend should use the engine's existing path, not a new one.)

## 2. Protected?

Yes. `data/audits/phase-5c-ratchet/protected-combat-contracts.json` lists `scripts/engine/combat/SecondWindRules.js` and `SecondWindEngine.js` in protectedFiles (also covered by glob `scripts/engine/combat/**`), as are `action-economy-consumption/persistence/hooks/settings.js`. `damage-condition-orchestration.js` is under `scripts/governance/actor-engine/**` (protected). Any fix therefore needs a protected-contract amendment; there is no unprotected site that can fix it (callers only forward to ActorEngine). Precedent: ECG-006 amended this same file (owner approval 2026-12-05).

## 3. Rules evidence (Core Rulebook_djvu.txt only; paraphrased)

- Second Wind, p.146 (txt ~l.13961): at one-half max HP or less you may catch a second wind **as a swift action**; heals the greater of one-quarter max HP (rounded down) or Constitution score; once per day; feats/talents may allow more per day but never more than once per encounter. Only heroic characters (Extra Second Wind exception for nonheroic).
- Actions summary, "Catch a Second Wind" (txt ~l.14656): restates swift action, once per day, heroic only.
- Extra Second Wind feat, p.85 (txt ~l.8342): one additional use per day, still once per encounter.

Established: the action cost is a swift action. Nothing in the Core text needs interpretation for "does the character need a swift action available". The ECG-006 ruling already governs use counts and heroic status.

Not addressed by this fix and not interpreted: feats/talents that change Second Wind's action cost (rider registry; FC-085 "still to verify"). The existing `getActionCost` already honours rule-supplied costs; the amendment keeps that behavior unchanged.

No new DEFERRED_RULES_REVIEW entry is required for the core fix. One optional entry is proposed below for the out-of-turn question, because the text read does not speak to it.

## 4. V2 authority

- Rule/eligibility: `SecondWindRules` (pure calculator; protected). Action state authority: `ActionEconomyPersistence` / `ActionEconomyConsumption` (protected, already the single tracker used by weapon attacks). Orchestration: `applySecondWindImpl` via ActorEngine. No new engine; reuse these.

## 5. Minimal amendment proposal (needs owner approval; protected files)

1. `SecondWindRules.canUseSecondWind`: replace `combatant.resources.swift` with the tracker: `const ts = ActionEconomyPersistence.getTurnState(actor, game.combat.id); const swiftLeft = Number(ts?.remaining?.swift ?? 0)`; refuse when `actionCost==='swift' && swiftActions>0 && swiftLeft < swiftActions`. Keep `validateCombat:false` and the "no combatant -> no check" behavior. Respect the existing action-policy enforcement mode (loose/no enforcement) the same way `ActionEconomyConsumption.spend` does: simplest is to make the check advisory-by-policy by delegating (item 2) rather than hard-refusing in the rules class.
2. Preferred shape (smaller surface, no policy duplication): drop the swift read from `SecondWindRules` entirely and, in `applySecondWindImpl`, after eligibility and before healing, call `ActionEconomyConsumption.spend(actor, 'swift', { actionName: 'Second Wind', source: 'second-wind' }, options)`; abort with `{success:false, reason}` when `!allowed`, and `rollback()` if the later HP update throws. `spend` is already a no-op outside combat / for free actions and already applies policy. This fixes check and spend in one place.
3. Amendment records: protected-contract amendment entry for the files touched (`SecondWindRules.js` and/or `damage-condition-orchestration.js`), rehash in the manifest.

Out of scope: FC-086 (sheet self-reference in saved data) must be fixed for the spend to persist from the sheet; track as dependency (WS-1).

## 6. Failing-first test plan

Executable (pending, outside tests/): `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs`. Executed offline on main: A (fresh turn, swift 1) FAIL allowed=false; B (swift 0) PASS (right answer, wrong reason); C (validateCombat:false) PASS. Exit 1.

To add with the fix (rolling-suite behavioral, executing `ActorEngine.applySecondWind`):
- T1 in combat, swift remaining: succeeds, heals max(floor(max/4), Con), swift remaining becomes 0, uses decremented once.
- T2 same turn second attempt: refused (no swift; also once per encounter).
- T3 not in combat: succeeds, no tracker write.
- T4 HP above half: refused regardless of swift (unchanged); heroic/nonheroic per ECG-006 unchanged (re-run ecg-006 spec).
- T5 spend fails/policy denies: no HP/uses change; HP update throws: swift rolled back.
- T6 `validateCombat:false` path (Force Revive) unchanged, spends nothing.
- T7 rule-supplied non-swift cost (rider registry config) not blocked by swift check.
- Regression: run ecg-006 spec and second-wind rider tests.

## 7. Proposed register entry (optional; not appended, per brief)

- Rules domain: combat/action economy. Feature: Second Wind timing. Source: Core Rulebook p.146 and Actions summary. Confirmed: costs a swift action, heroic, once per day/encounter. Unresolved: whether it may be used outside the character's own turn (swift actions are normally own-turn) and how the tracker should treat that; Core text read says nothing. Options: none source-supported. Recommended ruling: none. Impact: with the fix, out-of-turn use would follow whatever the tracker allows for swift actions. Status DEFERRED_RULES_REVIEW; authority: project owner.

## 8. Protected-boundary check

Files changed by this investigation: this doc and the pending test only (both unprotected). Production files untouched.

## Owner ruling (Doc, 2026-12-29)
Second Wind is a swift action; in combat a swift action is taken on the character's own turn, so it may not normally be used off-turn. Outside initiative it is an ordinary swift action when requirements are met. Published HP threshold, healing, daily/encounter limits and exceptions are preserved. No off-turn reaction unless a published feature expressly permits one. The open question above is therefore SETTLED. Protected implementation still needs its own approval.
