# Sabacc rulesets and implementation status (partial checkpoint)

## Profiles
| Profile id | Status |
| --- | --- |
| `corellian-spike-holopad-wagered` | Existing, preserved legacy house profile (62 cards, zero target, two pots, market house rule, hand cap 5). Characterised by `tools/sabacc-dejarik-rules-smoke-test.mjs`. |
| `corellian-spike-orsl-v1.1` | Implemented (2026-11-29) from the owner-supplied PDF under rulings SAB-RD-009..016; offline-tested, not Foundry-tested. See `docs/games/sabacc-orsl-v1.1-rules-matrix.md`. |
| `traditional-weg-1989` | NOT implemented; registered as unavailable and refused at table creation. The WEG original is unverified (SAB-RD-003). |

## Fixed (applies to every profile)
- SAB-CODE-001: card round closes only when every live (not folded, not bombed-out) seat has acted.
- SAB-CODE-002: first actor is the seat after the dealer; dealer rotates per hand.
- SAB-CODE-004: ante plus sabacc ante is taken atomically; an unaffordable seat folds without partial charge.
- Tests: `tests/sabacc-turn-order.test.mjs`.

## Certification
SOURCE_VERIFIED: none (sources unreachable). IMPLEMENTED/OFFLINE_TESTED: the three defect fixes above only. FOUNDRY_TESTED: none. Deferred items: see `docs/audits/swse-rules-decisions-pending.md` (SAB-RD-001..008).

## Needed from the owner
Page text (or a ruling) for the ORSL v1.1 hand chart/tiebreakers/jackpot and the WEG 1989 special cards, shifts, hand calls, sudden demise and jackpot. With it, phases 1–3 (ruleset registry with immutable-once-started identity, evaluators, ruleset-aware AI, selector UX) can be built and tested with injectable RNG.

## Sabacc AI (handoff `SWSE_Sabacc_AI_Strategy_Upgrade_Claude_Handoff.md`)
Phase 0 delta against the live legacy-profile code, and Phase 1 (P0) status. Variant adapters (Phase 2) are blocked on the rulesets above.

| ID | Status | Evidence |
| --- | --- | --- |
| SAB-AI-001 utility inversion | Fixed (still present before): bounded `handQualityScore`, raw `rank` no longer an ordinary-hand utility | `tests/sabacc-ai-correctness.test.mjs` (fails on the old file at "exact zero must outrank an ordinary +1") |
| SAB-AI-002 tie attribution | Fixed: AI is paid only its own share (1, or 1/n among tied winners) | same test (opponent-only tie 0; 3-way 1/3; 2-way 1/2) |
| SAB-AI-003 card conservation | Fixed: opponents are sampled without replacement from one consumed pool | same test (fair estimate invariant to opponents' private cards and deck order) |
| SAB-AI-004 public market / shift pool | Fixed: market cards leave the unknown pool; `shift-card` samples the remaining pool, not a fresh deck | code review + test above |
| SAB-AI-005 illegal actions / loops | Fixed in two places: AI gates market on `marketEnabled` and affordability; `processAi` no longer ignores `{ok:false}` (one engine-legal fallback, then stops with a warning) | legality test; the engine-side stop path has no integration test yet |
| SAB-AI-006 gmControlled betting | Fixed: betting yields to the GM like the card phase | code review only; no engine integration test yet |
| SAB-AI-011 random Force bonus | Removed | test (identical decision with `forceSensitive` on/off) |
| SAB-AI-007/008/009/010/012/013/014 | Deferred: need the certified variant evaluators (007/008), a betting-EV redesign (009), an owner-approved `houseEdge` policy (010, a fairness/rules decision), seeded RNG plumbing in the shared Monte Carlo service (012), personality redesign (013), view-model confidence relabel (014) | not started |

No hand rankings, payouts, or fairness mechanics were changed. Not Foundry-tested.
