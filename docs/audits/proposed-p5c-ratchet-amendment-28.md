# P5C-RATCHET-AMEND-28: FC-083 personal energy shields and droid shield generator threshold

Status: owner-approved 2026-12-29 (code-owner review and governance label are applied separately by the owner). Stacked on AMEND-27 (branch `claude/wave20r3-amend27`). Evidence: OFFLINE VERIFIED, LIVE VALIDATION PENDING. Not FOUNDRY_TESTED.

## Rulings implemented (owner, 2026-12-29)
- SH-1: a personal shield loses 5 SR only when qualifying damage EXCEEDS current SR (compared before mitigation); floor 0; DR after SR. 10/10 -> 0 passes SR 10; 15/10 -> 5, SR 5; 8/10 -> 0, SR 10; 20/15 -> 5, SR 10; 30/5 -> 25, SR 0.
- SH-2: the droid shield generator is a separate exception: loses 5 SR at damage EQUAL TO OR GREATER than current SR; the energy-only filter does not apply to it. Vehicle shields, shieldbuster (10) and other exceptions untouched.
- SH-3: declared type through `normalizeDamageTypeKey` (via `uniqueDamageTypes`): energy, sonic (and the normalizer's blaster/laser/lightsaber -> energy) qualify. `expandDamageTypeAliases` is NOT used. Mixed or unclassified damage never gets an invented partial formula.
- SH-4: published classes 5-10 light, 15-20 medium, 25+ heavy; no class is inferred for a nonstandard SR; wrong proficiency while active: -5 Reflex and no Dex bonus (shield still functions).
- SH-5: swift action + one charge, outside initiative allowed, lasts until the encounter ends, once per encounter; no timer.
- SH-6: several SR sources are flagged, not stacked; unresolved mitigation stops automatic application.
- SH-7: HP and item-SR are separate writes; failure is surfaced and retained; further automation on that actor is blocked until reconciled.

## Protected files (five) and hashes
| File | Previous approval | New sha256 |
|---|---|---|
| `scripts/actors/derived/derived-calculator.js` | AMEND-24 | `c351badd891adc383832155b74008f3ac6b486cc2df95793e456686ff8661841` |
| `scripts/engine/combat/resolvers/shield-mitigation-resolver.js` | baseline | `97476bcc43e3a37cabd3fdeec2b97cfcdf1b300874b1885d64c167e9a85d57c9` |
| `scripts/engine/combat/damage-mitigation-manager.js` | baseline | `40c817cc8abc34f1e48092ad3d02251e4ad5936c63904c9ea57e1db48419471f` |
| `scripts/engine/combat/damage-component-mitigation.js` | baseline | `e0b69748c24064c8c76a6fd780078dcf49813f7c5fcc6bbbd5a71ee217aed3a9` |
| `scripts/governance/actor-engine/damage-condition-orchestration.js` | AMEND-27 (Second Wind code untouched) | `efa67952271b07d0c627fda834cd2a99f900ecb4dedaf78ae47e1cdc8b1ee624` |

## APIs and ownership
- Shield ITEM owns max SR, class, charges, activation, current SR (`system.shieldRating`, `armorProficiencyRequired`, `charges`, `activated`, `currentSR`). Actor effective SR is the READ-ONLY projection `system.derived.shield` (`kind:'personal-item'`, `itemId`, `stored:false`); no editable actor SR; no parallel engine.
- `scripts/engine/effects/armor-usage-resolver.js` (existing unprotected module, pure additions; hosts the projection because a new `scripts/items` module imported by DerivedCalculator adds an upward actor-core to equipment layer edge that the architecture ratchet refuses): `projectPersonalShield`, `isPersonalShieldActive` (single predicate: energy shield, worn, activated, encounter marker open), `currentEncounterKey`, `isEncounterMarkerOpen`, `getUnresolvedShieldOperation`.
- New `scripts/items/personal-shield-reconciliation.js`: `reconcilePersonalShieldOperation(actor, {action:'apply-recorded-sr'|'keep-item-sr'})`, GM only, through ActorEngine.
- Mitigation layer: `classifyPersonalShieldDamage` (in damage-component-mitigation.js, computes the split; the resolver stays import-free and treats a personal shield with no split as unresolved).
- Resolver: result gains `shieldKind`, `qualifyingDamage`, `bypassedDamage`, and `adjudication`/`blocked` when unresolved. Existing keys keep meaning.
- Manager/component path: `buildAdjudicationOutcome` (all stages 0, `adjudicationRequired:true`, `shield.adjudication`), so no HP, threshold or condition effect derives from an unresolved hit.
- Orchestration: `applyDamageImpl` returns `{applied:0, adjudicationRequired:true}` with no write on adjudication; returns `{blocked:true, reason:'unresolved-shield-operation'}` while an operation record exists; for a personal shield the HP write carries `flags.foundryvtt-swse.shieldOperation`, then `engine.updateOwnedItems` writes `system.currentSR`, then the record is cleared. Result gains `shieldSettlement` and `settled`. Not atomic, not exactly-once.
- Droid generator: stored `system.shields` on a droid is tagged `kind:'droid-generator'` (threshold `>=`). Other stored shields keep `>`.

## Unprotected files changed
`InventoryEngine.js` (once-per-encounter gate, marker flag `flags.foundryvtt-swse.shieldActivation` written in the activation patch, `endEncounter`), `armor-data-resolver.js` (published-band class, `classSource`), `armor-talent-actions.js` (shared active predicate). Beyond the draft's list, flagged for review: `scripts/engine/effects/armor-usage-resolver.js` (removes the silent `light` fallback for unestablished classes; adds `classAdjudicationRequired`) and `scripts/infrastructure/hooks/combat-hooks.js` (the existing deleteCombat handler calls `InventoryEngine.endEncounter`). The marker is an item flag, not `system.activation`, so no template.json change is needed.

## Tests (production authorities; ActorEngine write gateway stubbed only)
`tests/fc083-shield-activation-and-state.test.mjs` (12), `fc083-shield-mitigation.test.mjs` (38), `fc083-shield-proficiency-droid-combinations.test.mjs` (24), `fc083-shield-encounter-and-settlement.test.mjs` (12), plus the updated `energy-shield-defense-and-activation-authority.test.mjs` (second activation now refused in the same encounter; allowed after `endEncounter`; charges not replenished). The G3 test that pinned `>` for the droid generator is replaced by `>=` regressions.

## Supported
Item-owned SR projection; swift activation, once per encounter (combat or narrative); SH-1 table; DR after SR; floor 0; energy/sonic only; per-component separable mixed damage; shieldbuster; lightsaber (SR yes, DR ignored); published proficiency penalties only while active; generator `>=`.

## GM adjudication points (nothing absorbed or applied automatically)
Several SR sources (SHIELD-RQ-003); damage with no declared type or one component mixing energy and non-energy; nonstandard SR class; an unresolved interrupted HP/item-SR operation; ending a narrative encounter (GM action, no UI yet).

## Not implemented (DEFERRED_RULES_REVIEW)
Stacking, recharge and charge restoration (RQ-004), equipment bonus (RQ-005), Shield Expert, Field Detection. Register: SHIELD-IMPL-001..004.

## Limitations and rollback
HP and item SR are separate documents (L1); live multi-client behavior and Foundry deletion-syntax handling (`-=`) are unverified. Rollback: revert the implementation commit; the only new persisted data are the optional item flag and actor flag, both ignored by earlier code.
