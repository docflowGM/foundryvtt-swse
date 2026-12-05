# Pazaak AI — policy benchmark, fairness audit and live-validation checklist

Status: **OFFLINE_TESTED. Not FOUNDRY_TESTED.** Owner approved Phases C–F on 2026-11-30 ("I approve the batch").

## What shipped
- `pazaak-ai-observation.js` — frozen, redacted observation: own hand, both public boards, set/match standing, public card counts, opponent's finished-set scores. It has no field for `state.mainDeck` order or opponent hand identities (sentinel test proves redaction).
- `pazaak-ai-policy.js` — legal candidates from the production rules; Monte-Carlo rollouts with common random numbers; set outcomes decided by `comparePazaakSet`; side-card opportunity cost; bounded personality preference; guards for an exact twenty and for a stand that already locks the set. Rollout COUNT budgets (not wall-clock): medium 24, hard 64, pro 128, grandmaster 256 — decisions are reproducible for a given seed.
- `pazaak-ai.js` facade: Medium+ use the policy when the caller supplies table state; Easy and state-less callers keep the legacy threshold heuristic.

## Measured results (offline harness, production rules, seeded, sides swapped every match)
`node tools/pazaak-ai-benchmark.mjs 200 3` — A's win rate over 200 matches, 95% interval:

| Pairing | A wins | Result |
|---|---|---|
| Medium policy vs Medium legacy | 55.0% ± 6.9 | policy ahead, marginal at n=200 |
| Hard policy vs Hard legacy | 59.0% ± 6.8 | |
| Grandmaster policy vs Grandmaster legacy | 80.0% ± 5.5 | |
| Medium policy vs Easy | 60.5% ± 6.8 | |
| Hard policy vs Medium policy | 57.5% ± 6.9 | tiers ordered |
| Grandmaster policy vs Hard policy | 55.5% ± 6.9 | tiers ordered |
| Grandmaster policy vs Easy | 68.5% ± 6.4 | |

Honest notes: the Medium result is only just outside noise. The legacy AI is a strong baseline because it plays side cards sensibly. Findings that mattered during calibration: (1) a fallible tier that slips to *any* second-best action throws away sets (ending a turn on 19) — fixed by a near-equal margin (`MISTAKE_MARGIN`), worth about +20 points for Medium; (2) rollouts that ignore the opponent's remaining hand underrate it — fixed with a generic bump model using only the public card count.

## Fairness audit
- No hidden-information access: observation test. The former Force-sensitive next-card peek stays removed (PZ-RD-008). `cheating` fairness mode therefore gets **no** extra information from the policy; it still carries legacy flags only.
- `houseEdge` previously raised the legacy stand threshold; the policy path has no house-edge adjustment. Whether "house edge" should mean anything for the new policy is a product decision, not a rules guess — left unchanged and not invented.
- `gmControlled` seats still return `{ type: 'end-turn', gmControlled: true }` before any policy work.

## Foundry live-validation checklist (not done)
1. A Medium/Hard/Grandmaster AI seat takes turns without freezing the client (Grandmaster = 256 rollouts per decision; measure on a slow machine).
2. Thinking delay still paces turns; no double-act after a side card.
3. GM-controlled seat is never acted for.
4. Reload mid-set: next AI decision is valid from persisted state.
5. Sampled hand logs show no stand on a bust and no side card after a stand.

## Rollout / rollback
Rollback = `git revert` the policy commit; the facade falls back to the legacy path for any caller (it is already the Easy path). No data or settings migration is involved.
