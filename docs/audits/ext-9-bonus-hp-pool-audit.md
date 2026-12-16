# EXT-9 — Bonus HP pool: contract and verification of existing grants (2026-12-14)

Status: OFFLINE_VERIFIED at most; LIVE_TEST_PENDING. No bonus-HP feat or talent is certified or migrated by this change.

## Authorities (owner ruling)
`system.hp.temp` is the damage-absorbing pool. `system.hp.bonus` is a maximum-HP accounting input. Nothing in the new service writes `hp.bonus`; the unconditional damage write that erased it is removed (PR with AMEND-10 part 1).

## What was added
`scripts/engine/HP/bonus-hp-pool.js` owns grant provenance, not a second pool:
- `grantBonusHp(engine, actor, { amount, source:{identity}, combatId, executionId })`: non-stacking (pool = greatest value, never the sum); idempotent per (executionId, source identity); pool and ledger written in one ActorEngine update.
- `endEncounterBonusHp(engine, actor, combatId)`: explicit, idempotent end-of-encounter contract; removes only entries scoped to that combat. Unattributed (manual or legacy-writer) bonus HP and other encounters' grants are never erased, and a missing combat id erases nothing. Wired into the existing combat-end handler (`handleCombatEnd`, responsible GM only); the same function is the contract for any other "encounter completed" trigger.
- Lazy reconciliation, so damage code is unchanged: a pool lower than the last written value means damage consumed it (every grant's remaining value drops by that amount, so a shadowed smaller grant cannot revive); a higher pool is kept as an unattributed `manual` entry.

## Existing grants verified (not migrated)
| Talent | Code | Finding |
|---|---|---|
| Vital Encouragement (Guardian Spirit) | `guardian-spirit-actions.js` writes `hp.temp = max(current, amount)`; the card says it expires at encounter end | **No expiry code exists**; the bonus HP stay until consumed or manually changed. Candidate for `grantBonusHp` with the combat id. |
| Consular's Vitality | `consular-talent-actions.js` writes `hp.temp = max(...)` on the ally and creates an effect flagged `expiresBeginningOfSourceNextTurn` | The flag is on the effect; no reader clears `hp.temp` when it expires (not found in this audit). Duration differs from the encounter scope, so migration needs its own expiry kind (not added: the printed duration is the talent owner's to confirm). |
| Esoteric Technique (Force Adept) | `force-adept-talent-actions.js applyTemporaryHp`: `max(before, amount)` | "Until the end of the encounter" is stated on the card; no expiry found. |
| Power of Hatred | `sith-talent-actions.js`: `max(current, level)`; `deleteCombat` restores `previousTempHp` when the pool is still at or below the applied value | Own cleanup works but restores a stored prior value rather than the consumed remainder; it would be superseded by ledger expiry on migration. |
All four are treated as unattributed bonus HP by the ledger and behave exactly as before. Migrating them to the pool is feat/talent-side work and was not done here.

## Not decided / not claimed
Fortifying Recovery timing stays under AUD-RQ-FEA-016. Pitiless Warrior and other "reduce a target to 0 HP" grants still need their kill/drop trigger. No bonus-HP feat is marked implemented because the shared pool exists.


## Concurrency (review fix, 2026-12-15)
`grantBonusHp` and `endEncounterBonusHp` are read-modify-write on one ledger, so they now run through a per-actor promise queue (the same pattern as the ActorEngine point ledgers). Two simultaneous grants keep both receipts; a grant racing an encounter end keeps the new grant. In-process only: damage to `hp.temp` is not serialized (it is reconciled lazily) and there is no cross-client exactly-once guarantee. Covered by `tests/ext9b-bonus-hp-concurrency.test.mjs` (delayed mutating write mock; fails on the unserialized code).
