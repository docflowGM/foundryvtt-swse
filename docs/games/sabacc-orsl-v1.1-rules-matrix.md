# Sabacc — Corellian Spike, Outer Rim Sabacc League v1.1: rules matrix (SOURCE_VERIFIED from the owner-supplied PDF)

Source: `SabaccCorellianSpikeRules_v1.1.pdf` (owner upload, 2026-11-29), pages 1-5. Licence CC BY-SA 2.0 (Ender Smith). Profile id approved by the owner: `corellian-spike-orsl-v1.1` (SAB-RD-001). This document transcribes what is printed; anything the print does not settle is listed in "Not settled by the print" and is NOT to be implemented until the owner rules.

## Printed rules used by the ORSL profile (p.2, "ORSL Rules")
| Topic | Printed rule |
| --- | --- |
| Deck (p.1) | 62 cards: three each of +1..+10, three each of -1..-10, two Sylops (value 0). |
| Ante | Every player puts 20 in the Pot and 10 in the Sabacc Pot (any amounts may be agreed; the Pot ante should be double the Sabacc ante). Pot goes to the winner of the hand; the Sabacc Pot rides until a player wins with a hand equal to exactly zero. |
| Deal | Shuffle, deal 2 facedown to each player; remaining deck facedown; top card faceup beside the deck = discard pile. |
| Structure | A hand is three rounds; each round has Trading, Betting and Spike phases. |
| Trading (one action each, starting left of the dealer) | Buy from the Deck: pay 10 into the Pot, draw the top card. Buy from the Discard: pay 20 into the Pot, take the top discard (if the discard pile is empty, discard the top of the deck). Trade from the Deck (free): discard one hand card, draw the top card. Trade from the Discard (free): take the top discard, discard one hand card. Stand: do nothing this phase. |
| Betting (starting left of the dealer) | Current bet starts at zero each Betting Phase. Check (if no one has raised); Raise (pay more than enough to match the current bet); Call (match the current bet); Junk Your Hand = fold: hand goes to the Junk pile and the player pays a 10 penalty into the pot; a player who cannot call must junk. The phase ends when every player has matched the bet or junked. If only one player remains, they immediately win the hand. |
| Spike | The dealer rolls the Spike Dice. On doubles every player discards their hand and is dealt a new hand of the same size; otherwise hands are kept. |
| Winning | After 3 rounds, the best hand wins (p.5). |

## Winning-hand chart (p.5), in the order printed (left column top to bottom, then right column)
Pure Sabacc (0,0) exact; Full Sabacc (-10,-10,0,+10,+10) exact; Fleet (zero, four of a kind and a Sylop, lowest X wins); Dual Power Coupling (zero, two pairs and a Sylop, lowest X then lowest Y); Idiots' Array (Sylop,+2,+3, exact; cannot win the Sabacc Pot); Prime Sabacc (-10,0,+10 exact); Yee-Haa/Power Coupling (zero, a pair and a Sylop, lowest X); Rhylet (zero, positive three of a kind and a negative pair, or inverse, lowest X); Straight Rhoon (zero, run of five, lowest V); Straight Staves (+7,-8,-9,+10, exact or inverse); Squadron (zero with four of a kind); Gee Whiz/Wizard (+1,+2,+3,+4,-10, exact or inverse); Straight Khyron (zero, run of four, lowest W); Straight Trill (+1,+2,-3, exact or inverse); Rule of Two/Twice Paired Sabacc (zero, two pairs, lowest X then lowest Y); Sabacc/Paired Sabacc (zero with one pair, lowest X).

General ranking printed under the chart: 1 Sabacc (zero); 2 Sabacc with most cards; 3 Sabacc with highest + sum; 4 Sabacc with highest + card; 5 Nulrhek (closest to zero); 6 Nulrhek with positive sum; 7 Nulrhek with most cards; 8 Nulrhek with highest + num.; 9 Nulrhek with highest + card; 10 Single blind card draw (Nulrhek wins the Pot).

## Not settled by the print (each is a rules decision; recommended ruling: none)
| ID | Open point |
| --- | --- |
| SAB-RD-009 | Does the printed order of the named hands mean descending rank? The chart is titled "Winning Hands" and prints no explicit ranking sentence. The owner adopted "the complete hand hierarchy on page 5"; this reading must be confirmed. (The legacy house evaluator orders Squadron/Straight Khyron/Rule of Two/Yee-Haa differently from the print.) |
| SAB-RD-010 | Tiebreak inside a named hand where the chart prints none (Squadron, Straight Staves, Gee Whiz, Straight Trill, "exact hand or inverse" pairs, Pure/Full/Prime Sabacc between equal hands): fall to the general ranking 2-10, or split? |
| SAB-RD-011 | Meaning of the general-ranking items "highest + sum", "highest + card", "highest + num." and "positive sum" (which cards and which sums), and how items 3/4 and 8/9 differ. |
| SAB-RD-012 | Procedure for "single blind card draw" (who draws, from where, how the higher card is judged, repeats on a further tie) and how the Pot and Sabacc Pot are shared on an unresolved tie. |
| SAB-RD-013 | Where discarded cards go: are cards discarded by a Spike doubles redeal placed on the discard pile (so the top becomes buyable), set out of play, or shuffled in? Where do folded hands and the Junk pile sit relative to the deck? |
| SAB-RD-014 | Whether the Sabacc Pot is claimed by Idiots' Array's exclusion only, or whether any non-zero named hand is also excluded (the print says only that Idiots' Array cannot win it; the Sabacc Pot "rides until a player wins with a hand equal to exactly Zero"). |
| SAB-RD-015 | The ORSL page-2 rules are one of four rule sets in the PDF (BSO p.1, ORSL p.2, Three-En's p.3 with the same chart, Yarith Bespin p.4 with a Spike Card and an Option Phase). Confirm only the ORSL page-2 set is the profile. |
| SAB-RD-016 | Deck exhaustion and bankroll limits follow the approved SAB-RD-008 (stop the affected hand safely); how an all-in or short-stack call is handled is not stated beyond "if you are unable to call the bet, you must junk your hand". |

## Implementation notes and engineering readings (2026-11-29)
Owner rulings SAB-RD-009..016 are approved (register: "Resolution record - SAB-RD-009..016"). The profile is `corellian-spike-orsl-v1.1`, implemented in `sabacc-orsl-rules.js` (pure evaluator and settlement), `sabacc-rulesets.js` (registry) and the ORSL branches of `sabacc-engine.js`. Readings made while implementing that the owner has NOT ruled on; each is flagged for confirmation:

| ID | Reading used | Why it needed one |
| --- | --- | --- |
| SAB-RD-017 | `Buy from the Discard` with an empty discard pile is refused (the action is simply unavailable). | The print says "if the discard pile is empty, discard the top card from the deck", which is ambiguous (likely "draw"). Nothing is invented; the refusal mutates nothing. |
| SAB-RD-018 | Dual Power Coupling "lowest X, then lowest Y": X is the smaller (inner) pair magnitude, Y the larger. | The chart labels the outer cards Y and the inner X without stating which is larger. |
| SAB-RD-019 | Hands drawn on the chart without "..." (Fleet, Full Sabacc, Prime Sabacc, Idiots' Array, Straight Rhoon/Khyron/Staves/Trill, Gee Whiz) must be exactly the printed cards; hands drawn with "..." (Yee-Haa, Squadron, Rule of Two, Sabacc) may hold extra cards. | The print shows the extra-card dots only on some hands. |
| SAB-RD-020 | Spike Dice are two six-sided dice and doubles trigger the redeal (unchanged from the legacy profile). | The ORSL pages do not give the dice composition (p.4 shows a spike symbol only for the Yarith Bespin rules). |
| SAB-RD-021 | The composer defaults to the legacy Holopad profile; ORSL is an explicit choice. | Changing the default would silently change what existing flows create. |
| Computer player | `sabacc-orsl-ai.js`: samples hidden opponent hands without replacement from the unknown pool (never the live deck order or opponents' hands), evaluates with the ORSL comparator, uses the PUBLIC discard card, respects costs, the junk-penalty reserve and no all-in, may bluff in every fairness mode, and yields when GM-controlled. It is myopic (it does not plan the later rounds or Spike redeals) and is covered by `tests/sabacc-orsl-ai.test.mjs`. |

## Certification state
- SOURCE_VERIFIED: pp.1-5 as transcribed above.
- MECHANIC_SPECIFIED: owner rulings SAB-RD-009..016 plus the readings above (017-021 unconfirmed).
- IMPLEMENTED and OFFLINE_TESTED: `tests/sabacc-orsl-rules.test.mjs` (every named hand, printed order, tiebreaks, general ranking incl. the house rule, blind draw, settlement, Sabacc Pot eligibility) and `tests/sabacc-orsl-engine.test.mjs` (antes, discard/junk piles, buy/trade actions, junk penalty, no all-in, doubles redeal, void-and-refund, credit and card conservation).
- FOUNDRY_TESTED: no. The composer selector, action buttons and discard/junk display are untested in a browser.
- The legacy profile `corellian-spike-holopad-wagered` is unchanged and frozen. `traditional-weg-1989` is registered as not implemented and is refused at table creation.
