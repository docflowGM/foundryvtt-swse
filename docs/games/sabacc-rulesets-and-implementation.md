# Sabacc rulesets and implementation status (partial checkpoint)

## Profiles
| Profile id | Status |
| --- | --- |
| `corellian-spike-holopad-wagered` | Existing, preserved legacy house profile (62 cards, zero target, two pots, market house rule, hand cap 5). Characterised by `tools/sabacc-dejarik-rules-smoke-test.mjs`. |
| `corellian-spike-orsl-v1.1` | NOT implemented. Blocked: ORSL v1.1 source text not obtainable (SAB-RD-002/004/005/006/008). |
| `traditional-weg-1989` | NOT implemented. Blocked: WEG 1989 source text not obtainable (SAB-RD-003). |

## Fixed (applies to every profile)
- SAB-CODE-001: card round closes only when every live (not folded, not bombed-out) seat has acted.
- SAB-CODE-002: first actor is the seat after the dealer; dealer rotates per hand.
- SAB-CODE-004: ante plus sabacc ante is taken atomically; an unaffordable seat folds without partial charge.
- Tests: `tests/sabacc-turn-order.test.mjs`.

## Certification
SOURCE_VERIFIED: none (sources unreachable). IMPLEMENTED/OFFLINE_TESTED: the three defect fixes above only. FOUNDRY_TESTED: none. Deferred items: see `docs/audits/swse-rules-decisions-pending.md` (SAB-RD-001..008).

## Needed from the owner
Page text (or a ruling) for the ORSL v1.1 hand chart/tiebreakers/jackpot and the WEG 1989 special cards, shifts, hand calls, sudden demise and jackpot. With it, phases 1–3 (ruleset registry with immutable-once-started identity, evaluators, ruleset-aware AI, selector UX) can be built and tested with injectable RNG.
