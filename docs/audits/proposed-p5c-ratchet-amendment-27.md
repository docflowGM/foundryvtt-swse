# P5C-RATCHET-AMEND-27: FC-085 Second Wind swift action and own-turn rule

Owner-approved 2026-12-29 (code-owner review and governance label are applied separately by the owner). Evidence: OFFLINE VERIFIED, LIVE VALIDATION PENDING. Source draft: `amendment-FC-085-second-wind-DRAFT.md` (Wave 20).

## Defect
`SecondWindRules.canUseSecondWind` refused every in-combat Second Wind because it read `combatant.resources.swift`, which nothing sets. `applySecondWindImpl` never spent an action. Only Force Revive (`validateCombat:false`) worked in combat.

## Approved files (exactly two)
| File | Old hash | New hash |
|---|---|---|
| `scripts/engine/combat/SecondWindRules.js` | `ed274c7afe231c4a77b627efc8cd06842fa0d370efa9af6b784180d1b3b17c28` (baseline, no earlier exception) | `e9a4fdfc843e2fa5c8dfdea176ccf45d7951ee97b9fff26e7855f1e7da82e11e` |
| `scripts/governance/actor-engine/damage-condition-orchestration.js` | `fe0288695d9240ccfab10c9e6c1ea33c8ccbd20fb385370e71e23aac9267d0e7` (AMEND-10) | `b7493aa9ec837df37821a758c6787b7663780224db0bcd81493d1647f5e46032` |

Manifest entries: `P5C-RATCHET-AMEND-27`, `previousApprovalRef` `baseline` / `P5C-RATCHET-AMEND-10`. Id 27 was unclaimed on origin when checked. Governance edits are limited to the two exception entries, the amendment record section, and the `APPROVED_AMENDMENTS` list in `tests/phase-5c-ratchet-protected-contracts.test.mjs` (expected to conflict trivially with PR 1333 / AMEND-26 and be resolved by keeping both).

## Behavior
- In a started combat where the actor is a combatant and the Second Wind cost is swift: refused unless the actor's own combatant has the current turn (SW-1), in NONE, LOOSE and STRICT alike. No automatic exception; no GM house-rule override (not authorized).
- Started combat with no current combatant: refused (SW-2). Combat not started: outside initiative.
- The actual combatant is identified including unlinked tokens: a token actor matches only its own token's combatant (`tokenId`), not a sibling token of the same base actor (SW-3).
- `applySecondWindImpl` spends the rule-supplied cost through `ActionEconomyConsumption.spend` before any write (SW-4). No remaining action is refused in every mode (the old contract, previewed with `ActionEngine.previewConsume`); a refused spend changes neither HP nor uses; if the HP/uses write throws, the spend's own rollback runs and the thrown error carries `secondWindActionRefunded` / `secondWindRollbackStatus`. `validateCombat:false` spends nothing and skips the own-turn check.
- Out of combat and not-started combat: unchanged. HP threshold, healing, daily/encounter limits, eligibility and riders: unchanged.

## Tests (OFFLINE VERIFIED)
- New `tests/fc085-second-wind-swift-action.test.mjs`: 11 tests against the real `ActorEngine.applySecondWind`. On main: 3 pass, 8 fail; after: 11 pass.
- Updated `tests/feat-b4-second-wind-family.test.mjs`: it pinned the fake `combatant.resources.swift`; the in-combat fixture now supplies the V2 tracker flag and the current combatant. Assertions unchanged.
- Updated `tests/phase-5c-ratchet-protected-contracts.test.mjs`: AMEND-27 added to the approved list.

## Limits and deferred
- FC-086 (sheet self-reference in saved data) can still block the tracker write persisting from the sheet button; not addressed here.
- A free-cost Second Wind (Fast Surge) is not held to the own-turn rule: register entry SW-FREE-OFFTURN-001 (`DEFERRED_RULES_REVIEW`). GM house-rule override: SW-GMOVERRIDE-001 (`DEFERRED_RULES_REVIEW`).
- Not touched: action-economy-*.js, SecondWindEngine.js, ActorEngine core, calculators. No live Foundry validation.

## Addendum 2026-12-29: free-cost Second Wind
Fast Surge ("On your turn ... as a free action instead of as a swift action") keeps the own-turn requirement. The check in `SecondWindRules.canUseSecondWind` now covers swift and free costs; free spends nothing. Seize the Moment and the Feeorin trait are not implemented anywhere today and are logged as SW-EXCEPTIONS-FOLLOWUP-001; they are not broken by this change. SecondWindRules.js hash updated in the manifest; new test covers own turn, other turn, no current turn and validateCombat:false.
