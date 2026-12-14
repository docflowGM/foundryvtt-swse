# EXT-8 — attack-mode audit and contract notes (2026-12-14)

Status: OFFLINE_VERIFIED at most; LIVE_TEST_PENDING. Static findings are marked **static** (read from code, not reproduced at runtime).

## Attack modes audited
| Mode | Force Point handling today | Provenance written | Reroll consumer |
|---|---|---|---|
| Single attack (`rollAttack`, attacks.js) | `fpTx` committed at the last readiness point; die result is `fpTx.result` | Yes: `attackProvenance` on the message flags and result; `forcePoint.includedInTotal: false` | `resolveAttackRerollButton` |
| Autofire / Burst Fire (`SWSERoll.rollAutofire`, enhanced-rolls.js) | die added to `totalBonus`, so it is in the total | Yes, `includedInTotal: true` | `resolveAttackRerollButton` |
| Full attack via `full-attack-executor.js` (each attack through `rollAttack`) | the sequence's Force Point is committed by the first `rollAttack` that receives it; later attacks do not carry it | Per attack from `rollAttack`: only the attack that committed it records `committed: true` | `resolveFullAttackRerollButton` (entry provenance; `forcePointReused` revision guard) |
| `SWSERoll.rollFullAttack` (enhanced-rolls.js, separate formula path) | die added to every attack's `totalBonus` (**static**) | No (not changed); a rule that requires provenance fails closed on these messages | n/a |
| `rollAttackAndDamageWithNarration` | none; recorded elsewhere as having no live callers | No (dead path) | n/a |

## Findings for the owner (not fixed here)
1. **Single-attack Force Point die is not in the roll total (static).** `rollAttack` rolls `1d20 + atkBonus` where `atkBonus` comes from `computeFinalAttackComposition`; the committed `fpTx.result` is only passed to commit/rollback and the diagnostics, never added. The Force Point is spent and announced, but the die appears not to reach the attack total on this path (autofire and the legacy full-attack path do add it). This is a calculation question on a protected path and changes attack totals, so it is reported, not changed. EXT-8 records `includedInTotal: false` for this path so a reuse reroll applies the die exactly once either way.
2. `SWSERoll.rollFullAttack` adds the single Force Point die to every attack of the sequence (**static**), although the prompt says it is spent once for the whole full attack. Reported, not changed.

## Contract implemented
- `attackProvenance` (version 1): attacker actor id and uuid, attack execution id, weapon descriptor (`owned`, `vehicle`, `virtual-unarmed`, or `null`), and `forcePoint { committed, bonus, includedInTotal }`. Only a Force Point the same `rollAttack` call committed is recorded; an uncommitted, rolled-back or non-numeric result is recorded as not used. The transaction object is never serialized.
- One fail-closed weapon resolver for every consumer; it never reads a dataset.
- Rerolls that declare `requires: ['attackUsedForcePoint']` or `reusesForcePoint: true` take eligibility, weapon, Force Point result and the original total from verified message/entry data. A reuse reroll spends no second Force Point and applies the original die once to the selected result; a full-attack row can reuse it at most once.
- Rules without those fields behave exactly as before. No feat is migrated; Instinctive Attack stays a separate feat-side integration.
