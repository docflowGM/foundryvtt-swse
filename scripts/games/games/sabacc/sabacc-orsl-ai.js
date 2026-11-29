/**
 * Computer player for the ORSL v1.1 profile. Pure: it receives a restricted observation (own hand, the PUBLIC discard pile, hand sizes, pots, credits,
 * betting state), samples hidden opponent hands WITHOUT replacement from the physically unknown cards, evaluates outcomes with the ORSL comparator,
 * and returns an engine action. The engine validates every proposal; this module never reads the live deck order or an opponent's hand and never moves
 * credits. Difficulty sets the sample budget and mistake rate (shared profile), personality only tilts close decisions; bluffing is allowed in every
 * fairness mode (owner ruling). `gmControlled` seats never act here.
 */
import { buildSabaccDeck } from './sabacc-deck.js';
import { compareOrslEvaluations, evaluateOrslHand } from './sabacc-orsl-rules.js';
import { getSabaccRuleset, ORSL_RULESET_ID } from './sabacc-rulesets.js';

const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const PERSONALITY_TILT = Object.freeze({ cautious: -0.05, aggressive: 0.06, reckless: 0.1, methodical: 0, opportunist: 0.03, showboat: 0.05, grinder: -0.03, desperate: 0.08, deceptive: 0.02, forceTouched: 0 });
const BLUFFERS = new Set(['deceptive', 'opportunist', 'showboat', 'reckless']);

/** Builds the restricted observation. Opponents' hands, the deck order and the Junk pile contents are never included. */
export function buildOrslObservation(session, state, seatId) {
  const me = state.players?.[seatId] || {};
  const order = Object.keys(state.players || {});
  const betting = state.betting || null;
  const paid = num(betting?.contributions?.[seatId]);
  const currentBet = num(betting?.currentBet);
  return Object.freeze({
    seatId, phase: state.phase, hand: (me.hand || []).map(c => ({ id: c.id, value: num(c.value), type: c.type })),
    discard: (state.discard || []).map(c => ({ id: c.id, value: num(c.value), type: c.type })), deckCount: (state.deck || []).length,
    opponents: order.filter(id => id !== seatId && !state.players[id]?.folded).map(id => ({ seatId: id, handSize: (state.players[id]?.hand || []).length })),
    handPot: num(state.handPot), sabaccPot: num(state.sabaccPot), credits: num(me.tableCredits),
    betting: betting ? { currentBet, paid, toCall: Math.max(0, currentBet - paid), minBet: num(betting.minBet, 1), minRaise: num(betting.minRaise, 1) } : null,
    cardRound: num(state.cardRound)
  });
}

function unknownPool(obs) {
  const known = [...obs.hand, ...obs.discard];
  const counts = new Map(); for (const c of known) { const k = `${c.type}:${c.value}`; counts.set(k, (counts.get(k) || 0) + 1); }
  return buildSabaccDeck().filter(c => { const k = `${c.type}:${num(c.value)}`; const n = counts.get(k) || 0; if (n > 0) { counts.set(k, n - 1); return false; } return true; });
}
const draw = (pool, rng) => pool.splice(Math.floor(rng() * pool.length), 1)[0];

/** Expected pot share (incl. 1/n ties, and the Sabacc Pot only on an exact-zero win) of `hand` against sampled hidden opponents. */
export function estimateOrslShare(obs, hand, { samples = 40, rng = Math.random, extraKnown = [] } = {}) {
  const base = unknownPool({ ...obs, hand: [...hand, ...extraKnown], discard: obs.discard });
  const mine = evaluateOrslHand(hand); let value = 0, win = 0;
  for (let i = 0; i < Math.max(1, samples); i += 1) {
    const pool = [...base]; let best = 0, tiedWith = 0;
    for (const opp of obs.opponents) {
      const cards = Array.from({ length: Math.min(opp.handSize, pool.length) }, () => draw(pool, rng));
      const cmp = compareOrslEvaluations(evaluateOrslHand(cards), mine);
      if (cmp > 0) { best = 1; break; } if (cmp === 0) tiedWith += 1;
    }
    if (best) continue;
    const share = 1 / (1 + tiedWith);
    win += share; value += share * (obs.handPot + (mine.claimsSabaccPot ? obs.sabaccPot : 0));
  }
  const n = Math.max(1, samples);
  return { win: win / n, value: value / n, evaluation: mine };
}

function budgetOf(profile) { return Math.max(8, Math.min(120, Math.floor(num(profile?.monteCarloSamples, 32) / 2))); }
const mistake = (profile, rng) => num(profile?.mistakeRate) > 0 && rng() < Math.min(0.4, num(profile.mistakeRate));

/** Trading phase: stand, buy (deck / discard) or trade (deck / discard). Only affordable, available actions are considered. */
export function chooseOrslCardAction(obs, profile = {}, rng = Math.random) {
  if (profile.gmControlled) return { type: 'stand', gmControlled: true };
  const prof = getSabaccRuleset(ORSL_RULESET_ID);
  const samples = budgetOf(profile);
  const tilt = PERSONALITY_TILT[profile.personality] || 0;
  const options = [{ type: 'stand', cost: 0, hand: obs.hand }];
  const top = obs.discard[obs.discard.length - 1];
  if (obs.deckCount > 0 && obs.credits >= prof.buyDeckCost) options.push({ type: 'buy-deck', cost: prof.buyDeckCost, hand: null });
  if (top && obs.credits >= prof.buyDiscardCost) options.push({ type: 'buy-discard', cost: prof.buyDiscardCost, hand: [...obs.hand, top] });
  for (const card of obs.hand) {
    if (obs.deckCount > 0) options.push({ type: 'trade-deck', cardId: card.id, cost: 0, hand: null, drop: card });
    if (top) options.push({ type: 'trade-discard', cardId: card.id, cost: 0, hand: [...obs.hand.filter(c => c.id !== card.id), top] });
  }
  const scored = options.map(opt => {
    let value;
    if (opt.hand) value = estimateOrslShare(obs, opt.hand, { samples, rng }).value;
    else { // an unseen card: average over sampled draws from the unknown pool
      const pool = unknownPool(obs); let total = 0; const draws = Math.max(4, Math.floor(samples / 4));
      for (let i = 0; i < draws; i += 1) {
        const c = pool[Math.floor(rng() * pool.length)];
        const next = opt.type === 'buy-deck' ? [...obs.hand, c] : [...obs.hand.filter(x => x.id !== opt.drop.id), c];
        total += estimateOrslShare(obs, next, { samples: Math.max(4, Math.floor(samples / draws)), rng, extraKnown: [] }).value;
      }
      value = total / draws;
    }
    return { opt, ev: value - opt.cost + (opt.type === 'stand' ? 0 : tilt * (obs.handPot + obs.sabaccPot) * 0.1) };
  }).sort((a, b) => b.ev - a.ev);
  let pick = scored[0];
  if (mistake(profile, rng) && scored.length > 1) pick = scored[1 + Math.floor(rng() * Math.min(2, scored.length - 1))];
  const o = pick.opt;
  return { type: o.type, ...(o.cardId ? { cardId: o.cardId } : {}), ai: { engine: 'sabacc-orsl-monte-carlo', samples, reason: `Chooses ${o.type}.` } };
}

/** Betting phase. Never proposes a wager that leaves less than the junk penalty (no all-in); folds ("junks") when it cannot call. */
export function chooseOrslBetting(obs, profile = {}, rng = Math.random) {
  if (profile.gmControlled) return { type: 'check', gmControlled: true };
  const prof = getSabaccRuleset(ORSL_RULESET_ID);
  const b = obs.betting; const penalty = prof.junkPenalty;
  const afford = (outlay) => obs.credits - outlay >= penalty;
  const { win, evaluation } = estimateOrslShare(obs, obs.hand, { samples: budgetOf(profile), rng });
  const tilt = PERSONALITY_TILT[profile.personality] || 0;
  const strength = win + tilt;
  const bluff = BLUFFERS.has(profile.personality) && rng() < 0.12; // fair play: bluffing is allowed in every fairness mode
  const wild = mistake(profile, rng);
  const tag = (type, extra = {}) => ({ type, ...extra, ai: { engine: 'sabacc-orsl-monte-carlo', reason: `Chooses ${type} (est. share ${win.toFixed(2)}).` } });
  if (!b || b.toCall <= 0) {
    const bet = b ? Math.max(b.minBet, 1) : 1;
    if ((strength > 0.55 || bluff) && !wild && afford(bet)) return tag('bet', { amount: bet });
    return tag('check');
  }
  if (!afford(b.toCall)) return tag('fold');                         // cannot call without breaking the reserve: must junk
  const potAfter = obs.handPot + b.toCall; const needed = b.toCall / Math.max(1, potAfter);
  if (strength > 0.7 && !wild && afford(b.toCall + b.minRaise)) return tag('raise', { amount: b.minRaise });
  if (strength > needed || bluff) return tag('call-bet');
  return tag('fold');
}
