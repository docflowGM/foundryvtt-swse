# Hintaro AI — seeded benchmark (offline engineering measurement)

Tool: `node tools/hintaro-ai-benchmark.mjs 2000 1` (rounds per pairing = 2000, seed = 1). Plays whole rounds through the real `HintaroEngine`; the measured seat is driven by `hintaro-ai.js`, the engine's own automated seat plays the baseline profile. Table credits are reset before every round. The figure is the average of (measured seat net − baseline seat net) per round, which is zero-sum: positive means the measured profile wins credits from the baseline. Personality `methodical` throughout; mistake rates are the shared profile's per-difficulty values. This is an engineering measurement with the printed dice (HIN-RD-001/002/003); it is NOT a rules claim, NOT a Foundry test, and the AI's strength is a tunable parameter.

| Measured | vs Easy baseline | vs Medium baseline |
| --- | ---: | ---: |
| Easy | −0.17 ± 0.31 (control) | −3.77 ± 0.53 |
| Medium | +4.99 ± 0.54 | −0.50 ± 0.57 (control) |
| Hard | +4.42 ± 0.53 | +0.20 ± 0.56 |
| Pro | +4.50 ± 0.55 | +0.56 ± 0.58 |
| Grandmaster | +4.53 ± 0.56 | +1.46 ± 0.56 |

Reading it honestly:
- The same-profile rows are the control: they sit within about one standard error of zero, so there is no seat or position bias in the measurement.
- Easy is clearly weaker than everything else, and Medium-and-up beat Easy by about 4.4-5.0 credits per round.
- Against a Medium baseline the ordering is Easy < Medium ≤ Hard ≤ Pro ≤ Grandmaster, but only Easy (−3.77) and Grandmaster (+1.46, about 2.6 standard errors) are clearly separated from Medium; Hard (+0.20) and Pro (+0.56) are positive but inside the noise. The improvement is real but modest, and Hard/Pro are not yet convincingly stronger than Medium. Further tuning (for example opponent fold modelling, which is deliberately not implemented) is future work and should be judged against this table, not assumed.
- Measured with one seed and one personality; thousands more rounds or other seeds would tighten the estimates.
