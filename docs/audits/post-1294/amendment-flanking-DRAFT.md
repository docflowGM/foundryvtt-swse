# DRAFT protected amendment P5C-RATCHET-AMEND-37: unified flanking authority (id assigned by the coordinator; 36 is reserved for the second droid size repair)

Status: DRAFT. Nothing applied. Scope is the owner's FLANK-1..3 (2026-12-29) plus the flanking addendum. Design and evidence: `flanking-authority-design.md`. Open rules questions FLANK-RQ-001..004 stay `DEFERRED_RULES_REVIEW`; the talents they touch are not activated. Feat and talent work stays paused.

## Scope (in)
1. `resolveFlankingState({attacker, defender, weapon, attackType, declaration, mode})` in `scripts/engine/combat/combat-option-resolver.js` (no new engine). `preview` is read-only; `resolve` is called by the attack engine at roll time.
2. States: `NOT_DECLARED`, `INELIGIBLE(reason)`, `AWAITING_GM_UNAVAILABLE`, `DECLARED_PENDING_GM`, `CONFIRMED` (source `gm-confirmed`), `PREVENTED`, `UNEVALUABLE`. `BENEFIT_NEGATED` exists in the type but is not produced until FLANK-RQ-002 is ruled.
3. Published +2 melee flanking is built here as the typed `FLANKING` (`highestOnly`) contribution, only for `CONFIRMED`. The roll-config checkbox stops adding it itself.
4. Defender prevention: `RULES.CANNOT_BE_FLANKED` gets its first consumer (via the passive adapter) for Uncanny Dodge II and actors carrying the rule (Wanderer Scout Surveyor droid, Watch-Beast need the rule on the actor; see open item 2). A GM confirmation never overrides prevention.
5. Domain gate: character melee attacks only. Vehicle and starship attacks are `INELIGIBLE` (removes today's vehicle path in `attacks.js`).
6. Per attack: the declaration is read for each individual attack, including each attack of a full attack.
7. Confirmation (FLANK-2): player declaration is confirmed only through an authenticated GM path. Today no verified path exists (`VERIFIED_IDENTITY_MECHANISMS` is empty), so the player's declaration yields no +2 and the attack proceeds normally, with the dialog saying why. A declaration by an authenticated GM user is `gm-confirmed`. The resolver exposes a confirmation-provider seam for the WP-41 route; this amendment adds no relay, socket or permission change. The player can withdraw the declaration in the dialog.
8. Pre-roll dialog: replace the bare checkbox with a Flanking section (declare, status line, "why not" line, list of rule contributions from preview). It displays the resolver's preview and computes nothing.
9. Ledger and snapshot: the resolved state and contributions are written to the attack ledger, attack provenance and chat card; the damage roll reads the snapshot and never re-derives flanking.
10. Setting (FLANK-3): published flanking is independent of `flankingEnabled`. The Half Damage Reduction and +1 AC Penalty choices are retired from the selectable UI; saved values and registration are kept and read as "unsupported value, ignored". `plusThree` keeps its meaning only as an optional house-rule override of magnitude, labelled as a house rule.
11. Retire after parity tests: flat `getFlankingBonus`, `_checkFlanking` and the dead `flankingBonus` option (`combat-utils.js`, `enhanced-combat-system.js`). The unreachable `houserule-flanking.js` is not reactivated.

## Scope (out)
Token geometry; any talent or feat record change; Pack Hunter, Dirty Tactics, Deployment Tactics, Channel Aggression, Backstabber, Advantageous Positioning, Ranged Flank, Team Effort, Swift Flank, Watch Your Back, Cantina Brawler behaviour (each waits on its rule question or the pause); defender-side declared "is flanked" fact; starship flanking; the WP-41 transport itself.

## Protected files (manifest entries and hashes to refresh)
`scripts/rolls/roll-config.js`, `scripts/engine/combat/combat-option-resolver.js`, `combat-roll-math.js`, `CombatRules.js`, `scripts/combat/rolls/attacks.js`, `enhanced-rolls.js`, `scripts/engine/combat/full-attack-executor.js`, `combat-executor.js`, `scripts/combat/utils/combat-utils.js`, `scripts/combat/systems/enhanced-combat-system.js`, `scripts/engine/abilities/passive/**`. Attack provenance module if the snapshot needs a new field. `ModifierTypes.js` expected unchanged.
Unprotected: house-rule UI choice retirement (see coordination), `rule-definitions.js`.

## Overlaps to sequence
AMEND-35 (Aid Another attack-side input) and AMEND-29 touch the same attack path and dialog; land them first and rebase. AMEND-31 changes the size check in the unreachable flanking file only. The setting-choice retirement overlaps the wave's 76-settings change; one PR carries it (agreed with the wave thread).

## Failing-first tests
The 15 in design section 6, trimmed to this scope: ordinary confirmed flank; declared with no authenticated path (no +2, attack proceeds); GM-user declaration confirmed; prevention by Uncanny Dodge II and rule-bearing actors, not overridden by GM confirmation; ranged and vehicle ineligible; per-attack declarations in a two-target full attack; no double application across entry points; setting on and off keeps published +2; retired choices ignored; preview equals resolved state. Real registry records only.

## Owner answers (2026-12-30)
1. An authenticated GM declaration counts as confirmation of positioning; no second dialog. The engine still evaluates eligibility independently; confirmation never bypasses Uncanny Dodge II, a published cannot-be-flanked trait, Watch Your Back or other benefit negation, weapon restrictions, size requirements or published exceptions. Source recorded as `gm-confirmed`. A player's declaration stays an unverified request until the authorized path exists (WP-41).
2. The Wanderer droid and Watch-Beast protections are enforced now through the same prevention authority. Split out as P5C-RATCHET-AMEND-38 (PR 1352) so this amendment does not carry them. Item 4 of the scope above is therefore limited to the resolver calling the same reader.

## Governance
Doc's id, scope approval, failing-first tests, manifest hashes, review comment and label from Doc, separate merge approval. Not folded into amendments 27-35.
