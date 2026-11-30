/**
 * Pazaak AI decision policy (spec Phase D). Pure and deterministic for a given observation + rng: no Foundry globals, no wall-clock budgets
 * (the budget is a rollout COUNT, so a slow machine cannot change a decision).
 *
 * It sees only a redacted observation (pazaak-ai-observation.js). It estimates each legal action by simulating the rest of the set from the PUBLIC card
 * counts (draws without replacement, common random numbers across candidates), resolves outcomes with the production `comparePazaakSet`, then adjusts for
 * the opportunity cost of spending a match-long side card and a small, bounded personality preference.
 *
 * The opponent's continuation uses a stand-threshold MODEL and assumes they play no side cards (their hand is hidden). That model and every weight here
 * are engineering parameters, not Pazaak rules; the engine stays the only rules authority.
 */
import { applyPazaakSideCard, comparePazaakSet, hasFilledPazaakTable, scorePazaakPlayer } from './pazaak-rules.js';
import { legalPazaakCandidates, playerFromObservation } from './pazaak-ai-observation.js';
import { PAZAAK_TABLE_LIMIT, PAZAAK_TARGET } from './pazaak-deck.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Rollout budget per difficulty (a count, never time) and the opponent model's stand threshold. Easy keeps the legacy heuristic (rollouts 0). */
export const PAZAAK_POLICY_TIERS = Object.freeze({
  easy: { rollouts: 0, oppStandAt: 15, cardCostScale: 1 },
  medium: { rollouts: 24, oppStandAt: 16, cardCostScale: 1 },
  hard: { rollouts: 64, oppStandAt: 17, cardCostScale: 1 },
  pro: { rollouts: 128, oppStandAt: 17, cardCostScale: 1 },
  grandmaster: { rollouts: 256, oppStandAt: 17, cardCostScale: 1 }
});

/** Prior over the opponent's stand threshold. Earlier sets of this match narrow it: they never stand below what they finished on (settledScores). */
const OPP_THRESHOLD_PRIOR = Object.freeze([17, 18, 18, 19, 19]);
function opponentThresholds(obs) {
  const lowest = (obs.opponent?.settledScores || []).reduce((m, v) => Math.min(m, v), 99);
  const allowed = OPP_THRESHOLD_PRIOR.filter(t => t <= lowest);
  return allowed.length ? allowed : [OPP_THRESHOLD_PRIOR[0]];
}

/** A fallible tier only 'slips' to its second-best action when that action is nearly as good: a human-plausible misjudgement, never a throw-away (ending a turn on 19). */
const MISTAKE_MARGIN = 0.12;
const SELF_STAND_AT = 18; // the continuation policy the AI assumes for ITSELF after the evaluated action
const BASE_CARD_COST = Object.freeze({ plus: 0.04, minus: 0.04, plusMinus: 0.06, plusMinusRange: 0.09, tiebreaker: 0.10, double: 0.12, flip: 0.08 });

const mainCard = (v) => ({ instanceId: `sim${v}`, catalogId: `main-${v}`, source: 'main', type: 'main', value: v, baseValue: v });

function drawValue(counts, rng) {
  let total = 0; for (let v = 1; v <= 10; v += 1) total += counts[v];
  if (total <= 0) return 0;
  let r = Math.floor(rng() * total);
  for (let v = 1; v <= 10; v += 1) { if (r < counts[v]) { counts[v] -= 1; return v; } r -= counts[v]; }
  return 0;
}

function outcomeFor(self, opp) {
  const r = comparePazaakSet([self, opp]);
  if (r.winnerSeatId === self.seatId) return 1;
  if (r.winnerSeatId === opp.seatId) return -1;
  return 0;
}

function repairWithHand(p) {
  let best = null;
  for (const card of p.hand || []) {
    const choices = (card.type === 'plusMinus' || card.type === 'tiebreaker') ? [{ sign: 'plus' }, { sign: 'minus' }]
      : card.type === 'plusMinusRange' ? [{ sign: 'plus', value: 1 }, { sign: 'minus', value: 1 }, { sign: 'plus', value: 2 }, { sign: 'minus', value: 2 }] : [{}];
    for (const choice of choices) {
      const res = applyPazaakSideCard(p, card.instanceId, choice);
      if (!res.ok) continue;
      const s = scorePazaakPlayer(res.player);
      if (s <= PAZAAK_TARGET && (!best || s > best.s)) best = { s, player: res.player };
    }
  }
  return best;
}

/** Best single hand card that lifts the total into [floor, 20] (smallest sufficient total); null when none does. */
function liftWithHand(p, floor) {
  let best = null;
  const cur = scorePazaakPlayer(p);
  for (const card of p.hand || []) {
    const choices = (card.type === 'plusMinus' || card.type === 'tiebreaker') ? [{ sign: 'plus' }, { sign: 'minus' }]
      : card.type === 'plusMinusRange' ? [{ sign: 'plus', value: 1 }, { sign: 'plus', value: 2 }] : [{}];
    for (const choice of choices) {
      const res = applyPazaakSideCard(p, card.instanceId, choice);
      if (!res.ok) continue;
      const s = scorePazaakPlayer(res.player);
      if (s >= floor && s <= PAZAAK_TARGET && s > cur && (!best || s > best.s)) best = { s, player: res.player };
    }
  }
  return best;
}

function takeTurn(p, other, counts, rng, isSelf, oppStandAt) {
  if (p.stood || p.bust) return;
  if (p.tableCards.length < PAZAAK_TABLE_LIMIT) { const v = drawValue(counts, rng); if (v) p.tableCards.push(mainCard(v)); }
  if (scorePazaakPlayer(p) > PAZAAK_TARGET && isSelf) { const fix = repairWithHand(p); if (fix) { p.tableCards = fix.player.tableCards; p.hand = fix.player.hand; p.tiebreakerUsed = fix.player.tiebreakerUsed; } }
  const score = scorePazaakPlayer(p);
  if (score > PAZAAK_TARGET) { p.bust = true; return; }
  if (hasFilledPazaakTable(p) || score === PAZAAK_TARGET) { p.stood = true; return; }
  if (isSelf) {
    // continuation mirrors the opponent model: with cards in hand, a middling total can be lifted to 18+ (keeps the evaluation symmetric)
    if (score < SELF_STAND_AT && score >= SELF_STAND_AT - 5 && (p.hand || []).length) {
      const lift = liftWithHand(p, SELF_STAND_AT);
      if (lift) { p.tableCards = lift.player.tableCards; p.hand = lift.player.hand; p.tiebreakerUsed = lift.player.tiebreakerUsed; }
    }
    const oppScore = scorePazaakPlayer(other);
    const now = scorePazaakPlayer(p);
    if (other.stood && !other.bust) { if (now > oppScore || (now === oppScore && now >= 17)) p.stood = true; }
    else if (now >= SELF_STAND_AT) p.stood = true;
  } else {
    // The opponent's hand identities are hidden, but its CARD COUNT is public: with cards left it may nudge a middling total upward (a
    // generic +1..+4 model, no hidden-state peek). Without this the rollouts systematically underrate an opponent who still holds cards.
    if (p.handLeft > 0 && score < oppStandAt + 1 && score >= oppStandAt - 4 && rng() < 0.55) {
      const bump = Math.min(PAZAAK_TARGET - score, 1 + Math.floor(rng() * 4));
      if (bump > 0) { p.tableCards.push({ instanceId: 'simbump', catalogId: 'side-bump', source: 'side', type: 'plus', value: bump, baseValue: bump }); p.handLeft -= 1; }
    }
    if (scorePazaakPlayer(p) >= oppStandAt) p.stood = true;
  }
}

/** One simulated finish of the set from `start` (self/opp are rules-shaped players, `counts` the remaining public distribution). Returns -1, 0 or 1. */
function rollout(start, rng, oppStandAt, selfActsFirst) {
  const self = { ...start.self, tableCards: start.self.tableCards.map(c => ({ ...c })), hand: start.self.hand.map(c => ({ ...c })) };
  const opp = { ...start.opp, tableCards: start.opp.tableCards.map(c => ({ ...c })), handLeft: start.opp.handLeft || 0 };
  const counts = { ...start.counts };
  let selfTurn = selfActsFirst;
  for (let guard = 0; guard < 40 && !((self.stood || self.bust) && (opp.stood || opp.bust)); guard += 1) {
    if (selfTurn) takeTurn(self, opp, counts, rng, true, oppStandAt); else takeTurn(opp, self, counts, rng, false, oppStandAt);
    // a player who is already finished simply passes the turn; the other keeps acting
    selfTurn = (self.stood || self.bust) ? false : (opp.stood || opp.bust) ? true : !selfTurn;
  }
  return outcomeFor(self, opp);
}

function evaluateTerminal(kind, selfPlayer, obs, seeds, oppStandAt) {
  const opp = { seatId: obs.opponent.seatId, tableCards: obs.opponent.board.map(c => ({ ...c })), stood: obs.opponent.stood, bust: obs.opponent.bust, filledTable: obs.opponent.filledTable, tiebreakerUsed: obs.opponent.tiebreakerUsed, handLeft: obs.opponent.handCount || 0 };
  const score = scorePazaakPlayer(selfPlayer);
  if (kind === 'end-turn' && score > PAZAAK_TARGET) return -1;
  if (kind === 'stand' && score > PAZAAK_TARGET) return -1;
  const me = { ...selfPlayer, stood: kind === 'stand', bust: false };
  if (opp.stood || opp.bust) {
    if (kind === 'stand') return outcomeFor(me, opp);            // fully public: exact
  }
  let total = 0;
  const thresholds = opponentThresholds(obs);
  for (let i = 0; i < seeds.length; i += 1) {
    const rng = mulberry32(seeds[i]);
    // each rollout samples an opponent threshold from the (history-narrowed) prior, identically for every candidate (common random numbers)
    const threshold = thresholds[seeds[i] % thresholds.length];
    total += rollout({ self: me, opp, counts: obs.mainCounts }, rng, threshold, false); // after Stand or End Turn the opponent acts next
  }
  return total / seeds.length;
}

function cardCost(card, obs, profile) {
  const pressure = (obs.self.setsWon >= obs.setsToWin - 1 || (obs.opponent?.setsWon ?? 0) >= obs.setsToWin - 1) ? 0.25 : 1; // match point: spend freely
  const conserve = Math.max(0, (profile.conserveCards ?? 0.5) + (profile.conserveMod ?? 0) * 0.18);
  const ownSetsLeft = obs.setsToWin - obs.self.setsWon;
  return (BASE_CARD_COST[card.cardType] ?? 0.06) * pressure * (1 + conserve) * (ownSetsLeft >= 2 ? 1 : 0.7);
}

/**
 * @returns {{ action: object, diagnostics: object } | null}  null when no legal action exists (terminal seat).
 * `profile`: { difficulty, conserveCards, conserveMod, riskMod, exactTwentyBias, mistakeRate }.
 */
export function choosePazaakAction(obs, profile = {}, { rng = Math.random } = {}) {
  const candidates = legalPazaakCandidates(obs);
  if (!candidates.length || !obs.opponent) return null;
  const tier = PAZAAK_POLICY_TIERS[profile.difficulty] || PAZAAK_POLICY_TIERS.medium;
  const seeds = Array.from({ length: Math.max(1, tier.rollouts), }, () => Math.floor(rng() * 4294967296)); // common random numbers for every candidate
  const mistakeRate = Number(profile.mistakeRate) || 0;
  const strong = ['hard', 'pro', 'grandmaster'].includes(profile.difficulty);
  const self = playerFromObservation(obs.self, obs.self.hand);

  // 1) Lexicographic guards: an exact twenty or a stand that already wins is taken outright (never traded away for style or a mistake on Hard+).
  const standCand = candidates.find(c => c.type === 'stand');
  if (standCand) {
    if (obs.self.score === PAZAAK_TARGET) return { action: { type: 'stand', exactTwenty: true, ...(obs.self.sideCardPlayedThisTurn ? { afterSideCard: true } : {}) }, diagnostics: { engine: 'pazaak-policy', reasonCode: 'EXACT_TWENTY', rollouts: 0 } };
    if ((obs.opponent.stood || obs.opponent.bust) && evaluateTerminal('stand', self, obs, [1], tier.oppStandAt) === 1) {
      return { action: { type: 'stand', guaranteedWin: true, ...(obs.self.sideCardPlayedThisTurn ? { afterSideCard: true } : {}) }, diagnostics: { engine: 'pazaak-policy', reasonCode: 'STAND_LOCKS_WIN', rollouts: 0 } };
    }
  }

  const scored = candidates.map(c => {
    let u;
    if (c.type === 'play-side-card') {
      const after = c.resulting;
      u = Math.max(evaluateTerminal('stand', after, obs, seeds, tier.oppStandAt), evaluateTerminal('end-turn', after, obs, seeds, tier.oppStandAt));
      const repairing = obs.self.score > PAZAAK_TARGET;
      u -= cardCost(c, obs, profile) * (tier.cardCostScale ?? 1) * (repairing ? 0.2 : 1);
      if (c.score === PAZAAK_TARGET) u += (profile.exactTwentyBias || 0) * 0.02;
    } else {
      u = evaluateTerminal(c.type, self, obs, seeds, tier.oppStandAt);
      // bounded style: a risk-seeking persona leans to continue, a cautious one to stand (never more than +/-0.03)
      u += (c.type === 'end-turn' ? 1 : -1) * Math.max(-3, Math.min(3, profile.riskMod || 0)) * 0.01;
    }
    return { c, u };
  }).sort((a, b) => b.u - a.u || (a.c.type === 'stand' ? -1 : 1));

  let pick = scored[0];
  if (!strong && mistakeRate > 0 && rng() < mistakeRate && scored.length > 1 && scored[0].u - scored[1].u <= MISTAKE_MARGIN) pick = scored[1]; // a competent-but-fallible choice, not a random blunder
  const c = pick.c;
  const action = c.type === 'play-side-card' ? { type: 'play-side-card', cardInstanceId: c.cardInstanceId, choice: c.choice, ...(obs.self.score > PAZAAK_TARGET ? { repairBustRisk: true } : {}) }
    : c.type === 'stand' ? { type: 'stand', ...(obs.self.sideCardPlayedThisTurn ? { afterSideCard: true } : {}) }
      : { type: 'end-turn', ...(obs.self.score > PAZAAK_TARGET ? { forcedBust: true } : {}), ...(obs.self.sideCardPlayedThisTurn ? { actionSpent: true } : {}) };
  return { action, diagnostics: { engine: 'pazaak-policy', reasonCode: 'BEST_EXPECTED_SET_VALUE', rollouts: seeds.length, chosenUtility: Number(pick.u.toFixed(4)),
    ranked: scored.slice(0, 4).map(s => ({ type: s.c.type, card: s.c.cardInstanceId ?? null, u: Number(s.u.toFixed(4)) })) } };
}
