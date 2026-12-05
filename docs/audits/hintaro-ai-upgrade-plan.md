# Hintaro AI upgrade — plan (2026-11-29; owner instruction: "make a suggested plan to upgrade using what I posted and then execute")

Source: the owner-supplied "SWSE Hintaro AI — Assessment and Improvement Plan" plus the Hintaro rules audit. Prerequisite (done): canonical dice faces and exact ranking (HIN-RD-001/002/003, commits 4e0dfac8f / f70088c51).

## Guardrails (what this plan does NOT change)
- Game rules, dice, ranking, pot/carry/split, ante and wager policy (HIN-RD-004/005: no all-in, current minimums) are untouched. The AI only chooses among actions the engine already allows.
- `HintaroEngine` stays the single authority for state, credits and turn order. The AI consumes a frozen observation and returns an INTENT; it never mutates state or credits.
- No hidden information: the observation contains the seat's own dice, other seats' public dice, credits, pot and betting state. It never contains the special die (rolled only at resolution), the random generator, or any future result.
- Force-touched is flavor only (HIN-RD-006): no information advantage.
- `gmControlled` is not decided here (it shares the open Pazaak question). The AI simply does not act for such a seat in ANY phase (it already stopped at rerolls; betting now matches).
- AI strength is an engineering parameter, not a rule. Weights are tunable constants, labelled as such.

## Phases (each: failing-first test, code, focused verification, commit)
1. **Defects first.** Unaffordable AI call no longer stalls the table (Drop, or Check when nothing to call, with a GM-only `ai-fallback` event); GM-controlled seats are skipped in the betting phase too.
2. **Extract** the embedded AI into `scripts/games/games/hintaro/hintaro-ai.js`: pure, deterministic, injectable randomness, no state mutation; engine calls it.
3. **Probability engine.** Exact enumeration over the printed faces (own die x opponents' possible rerolls x the shared special die, the same special face applied to every player in each scenario), seeded Monte Carlo only above a scenario budget. Outputs P(win), P(tie), expected share, P(carry).
4. **Rerolls** chosen by expected pot share (not average rank), against a tier-dependent opponent model.
5. **Pot-aware betting:** call/drop by expected value against pot odds; deliberate Bet and Raise sizing within the engine's minimums and the seat's credits; bankroll caution at Pro/Grandmaster.
6. **Difficulty = decision quality; personality = preference.** Easy keeps simple heuristics and bounded mistakes; Medium adds pot odds; Hard adds an opponent reroll model and raises; Pro adds bankroll risk; Grandmaster uses exact enumeration and no noise. Ten personalities adjust risk margin, raise bias, bluff rate and bankroll caution within bounds; none may fold a clearly winning spot on Hard+.
7. **Bluffing** (Deceptive/Aggressive/Showboat/Reckless): small bounded frequency, seeded, only when affordable and only as a minimum bet.
8. **Verification:** deterministic regression tests (unaffordable call, raise selection, reroll choice, ties/carry, shared cancellation, GM-controlled, fairness/no-hidden-info), a seeded AI-vs-AI benchmark report by difficulty, and a whole-round engine integration run.
9. **Record:** journal and register; list of what remains (Foundry validation, tuning against live play, Hintaro-specific opponent profile adapter, GM interface for controlled seats).
