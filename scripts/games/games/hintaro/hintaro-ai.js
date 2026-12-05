/**
 * Hintaro AI (pure, deterministic given its random source, never mutates state).
 *
 * Contract (docs/audits/hintaro-ai-upgrade-plan.md):
 *  - HintaroEngine stays the only authority for state, credits and turn order. This module consumes a frozen OBSERVATION and returns an
 *    INTENT; the engine validates and applies it.
 *  - Fair information only: the seat's own dice, every other seat's public dice, credits, the pot and the betting state. The special die
 *    is rolled only at resolution and is never in the observation; no random generator or future result is ever read.
 *  - Difficulty = decision QUALITY, personality = PREFERENCE (risk, raises, bluffing). Every number below is an engineering parameter, not a
 *    game rule.
 *  - Rules, dice, ranking, pot/carry/split, ante and wager policy are untouched: legal actions are derived from the engine's own limits.
 */
import { HINTARO_RULES_VERSION, evaluateHintaroRoll, getHintaroDieFaces, getHintaroRegularDieFaces } from './hintaro-rules.js';

export const HINTARO_AI_VERSION = 1;

/** Difficulty tiers (decision quality). budget = maximum scenarios enumerated before falling back to seeded sampling. */
export const HINTARO_AI_TIERS = Object.freeze({
  easy:        Object.freeze({ id: 'easy',        model: 'rank',  opponents: 'ignore',      raises: false, bankroll: 0,   budget: 0,     mistakeRate: 0.15, bluffScale: 0 }),
  medium:      Object.freeze({ id: 'medium',      model: 'share', opponents: 'keep',        raises: false, bankroll: 0,   budget: 1500,  mistakeRate: 0.05, bluffScale: 0.5 }),
  hard:        Object.freeze({ id: 'hard',        model: 'share', opponents: 'best-reroll', raises: true,  bankroll: 0.5, budget: 6000,  mistakeRate: 0,    bluffScale: 1 }),
  pro:         Object.freeze({ id: 'pro',         model: 'share', opponents: 'best-reroll', raises: true,  bankroll: 1,   budget: 20000, mistakeRate: 0,    bluffScale: 1 }),
  grandmaster: Object.freeze({ id: 'grandmaster', model: 'share', opponents: 'best-reroll', raises: true,  bankroll: 1,   budget: 60000, mistakeRate: 0,    bluffScale: 1 })
});

/** Personality preferences. margin: extra expected value (as a fraction of the stake) required to continue; raise: raise propensity;
 *  bluff: bluff frequency; caution: bankroll caution multiplier. Bounded; none changes legality or the information the AI may use. */
export const HINTARO_AI_PERSONALITIES = Object.freeze({
  cautious:     Object.freeze({ margin: 0.15,  raise: 0.0, bluff: 0,    caution: 1.4 }),
  aggressive:   Object.freeze({ margin: -0.05, raise: 0.6, bluff: 0.06, caution: 0.7 }),
  reckless:     Object.freeze({ margin: -0.12, raise: 0.5, bluff: 0.10, caution: 0.3 }),
  methodical:   Object.freeze({ margin: 0,     raise: 0.2, bluff: 0,    caution: 1 }),
  opportunist:  Object.freeze({ margin: -0.02, raise: 0.4, bluff: 0.04, caution: 1 }),
  showboat:     Object.freeze({ margin: -0.04, raise: 0.7, bluff: 0.05, caution: 0.8 }),
  grinder:      Object.freeze({ margin: 0.08,  raise: 0.1, bluff: 0,    caution: 1.3 }),
  desperate:    Object.freeze({ margin: -0.10, raise: 0.5, bluff: 0.07, caution: 0.2 }),
  deceptive:    Object.freeze({ margin: 0,     raise: 0.3, bluff: 0.12, caution: 1 }),
  forceTouched: Object.freeze({ margin: 0,     raise: 0.2, bluff: 0,    caution: 1 }) // flavor only: no information advantage (HIN-RD-006)
});

const CARRY_WEIGHT = 0.15;   // reroll utility: a carried pot is slightly better than a loss
const REROLL_EDGE = 0.004;   // a reroll must beat keeping by this much expected share
const BOLD_EASY = new Set(['aggressive', 'reckless', 'showboat', 'desperate']);
const CAUTIOUS_EASY = new Set(['cautious', 'grinder', 'methodical']);

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); for (const key of Object.keys(value)) deepFreeze(value[key]); }
  return value;
}
const num = (value, fallback = 0) => { const n = Number(value); return Number.isFinite(n) ? n : fallback; };
const diceOf = (player) => (Array.isArray(player?.dice) && player.dice.length ? player.dice.map(die => [...die]) : [(player?.symbols ?? []).slice(0, 2), (player?.symbols ?? []).slice(2, 4)]);

/** Frozen, whitelisted view of the table for one seat. There is deliberately no field for the special die or any random state. */
export function buildHintaroObservation(session, state, seatId) {
  const players = state?.players ?? {};
  const me = players[seatId] ?? {};
  const betting = state?.betting ?? null;
  const paid = num(betting?.contributions?.[seatId]);
  const currentBet = num(betting?.currentBet);
  const pub = (id) => ({ seatId: id, dice: diceOf(players[id]), tableCredits: num(players[id]?.tableCredits), rerolled: Boolean(players[id]?.rerolled), kept: Boolean(players[id]?.kept) });
  return deepFreeze({
    version: HINTARO_AI_VERSION,
    phase: state?.phase ?? '',
    // The round's stamped rules version (HIN-RD-008): a saved pre-ruling round is estimated with the dice it was actually dealt under.
    rulesVersion: Number(state?.rulesVersion) >= 2 ? Number(state.rulesVersion) : 1,
    round: num(state?.round),
    ante: num(state?.ante, 10),
    pot: num(state?.pot),
    isHintaron: state?.hintaronSeatId === seatId,
    betting: betting ? { currentBet, minBet: num(betting.minBet, 1), minRaise: num(betting.minRaise, 1), stage: betting.stage ?? '', paid, toCall: Math.max(0, currentBet - paid) } : null,
    self: { seatId, dice: diceOf(me), tableCredits: num(me.tableCredits), rerolled: Boolean(me.rerolled), kept: Boolean(me.kept) },
    opponents: Object.keys(players).filter(id => id !== seatId && !players[id]?.dropped).map(pub)
  });
}

/** The betting actions open to the seat under the engine's current limits (no all-in: an unaffordable action is simply not offered). */
export function legalHintaroBettingActions(obs) {
  const b = obs?.betting;
  if (!b || obs.phase !== 'betting') return [];
  const credits = obs.self.tableCredits;
  const actions = [];
  if (b.toCall <= 0) {
    actions.push({ type: 'check' });
    if (b.currentBet <= 0 && credits >= b.minBet) actions.push({ type: 'bet', min: b.minBet, max: credits });
    if (b.currentBet > 0 && b.stage !== 'final-meet' && credits >= b.minRaise) actions.push({ type: 'raise', min: b.minRaise, max: credits });
  } else {
    actions.push({ type: 'drop' });
    if (credits >= b.toCall) actions.push({ type: 'call-bet', amount: b.toCall });
    if (b.stage !== 'final-meet' && credits >= b.toCall + b.minRaise) actions.push({ type: 'raise', min: b.minRaise, max: credits - b.toCall });
  }
  return actions;
}


/** Expected rank of a symbol set over every equally likely special-die face (Easy's view: its own roll only). */
export function expectedOwnRank(symbols, version = HINTARO_RULES_VERSION) {
  const special = getHintaroDieFaces(version);
  return special.reduce((total, face) => total + evaluateHintaroRoll(symbols, face, version).rank, 0) / special.length;
}

function bestRerollIndex(dice, version = HINTARO_RULES_VERSION) {
  const regular = getHintaroRegularDieFaces(version);
  const current = expectedOwnRank(dice.flat(), version);
  let best = { index: -1, score: current };
  dice.forEach((_die, index) => {
    const score = regular.reduce((sum, face) => { const copy = dice.map(d => [...d]); copy[index] = face; return sum + expectedOwnRank(copy.flat(), version); }, 0) / regular.length;
    if (score > best.score + 0.1) best = { index, score };
  });
  return best.index;
}

function variantsFor(dice, index, version = HINTARO_RULES_VERSION) {
  if (index < 0) return [dice];
  return getHintaroRegularDieFaces(version).map(face => { const copy = dice.map(d => [...d]); copy[index] = face; return copy; });
}

/**
 * Probability that the seat wins / ties / loses / carries the pot, with `rerollIndex` (or -1 to keep) applied to its own dice.
 * Every scenario applies the SAME special-die face to every player (the shared cancellation). Opponents either keep their dice
 * ('keep') or reroll the one die that improves them most, as the AI itself would ('best-reroll'). Enumerated exactly when the scenario
 * count is within `budget`, otherwise sampled with the supplied random source.
 */
export function evaluateHintaroPosition(obs, { rerollIndex = -1, opponents = 'keep', rng = Math.random, budget = 4000 } = {}) {
  const version = obs.rulesVersion ?? HINTARO_RULES_VERSION;
  const special = getHintaroDieFaces(version);
  const selfVariants = variantsFor(obs.self.dice, rerollIndex, version);
  const oppVariants = obs.opponents.map(opp => {
    if (opponents !== 'best-reroll' || opp.rerolled || opp.kept) return [opp.dice];
    return variantsFor(opp.dice, bestRerollIndex(opp.dice, version), version);
  });
  const total = selfVariants.length * oppVariants.reduce((n, v) => n * v.length, 1) * special.length;
  let win = 0, tie = 0, loss = 0, carry = 0, share = 0, count = 0;
  const score = (selfDice, oppDice, face) => {
    const mine = evaluateHintaroRoll(selfDice.flat(), face, version).rank;
    const ranks = oppDice.map(d => evaluateHintaroRoll(d.flat(), face, version).rank);
    const top = Math.max(mine, ...ranks, 0);
    count += 1;
    if (top === 0) { carry += 1; return; }
    if (mine !== top) { loss += 1; return; }
    const k = 1 + ranks.filter(r => r === top).length;
    share += 1 / k;
    if (k === 1) win += 1; else tie += 1;
  };
  const exact = total <= Math.max(1, budget);
  if (exact) {
    const walk = (i, picked) => {
      if (i === oppVariants.length) { for (const s of selfVariants) for (const f of special) score(s, picked, f); return; }
      for (const v of oppVariants[i]) walk(i + 1, [...picked, v]);
    };
    walk(0, []);
  } else {
    const pick = (list) => list[Math.min(list.length - 1, Math.floor(num(rng(), 0) * list.length))];
    for (let n = 0; n < Math.max(1, budget); n += 1) score(pick(selfVariants), oppVariants.map(pick), pick(special));
  }
  return { pWin: win / count, pTie: tie / count, pLoss: loss / count, pCarry: carry / count, share: share / count, scenarios: count, exact };
}

const tierOf = (profile) => HINTARO_AI_TIERS[String(profile?.difficulty ?? 'medium').toLowerCase()] ?? HINTARO_AI_TIERS.medium;
const personalityOf = (profile) => HINTARO_AI_PERSONALITIES[profile?.personality] ?? HINTARO_AI_PERSONALITIES.methodical;
const YIELD = Object.freeze({ type: 'yield-to-gm' });
// The shared AI profile (game-ai-profile-service) owns the per-difficulty mistake rate; fall back to the tier default if absent.
const mistakeRateOf = (profile, tier) => { const n = Number(profile?.mistakeRate); return Number.isFinite(n) ? Math.min(0.45, Math.max(0, n)) : tier.mistakeRate; };
const WEAK_SPOT = 0.5; // Medium and up may only make a mistake when their estimated share is below this, so a strong hand is never thrown away

/** Choose keep or reroll of one die. Returns { type: 'keep-roll' } | { type: 'reroll-die', dieIndex } | { type: 'yield-to-gm' }. */
export function chooseHintaroReroll(obs, profile, rng = Math.random) {
  if (profile?.gmControlled) return YIELD;
  const tier = tierOf(profile);
  const dice = obs.self.dice;
  const options = [{ index: -1 }, ...dice.map((_d, index) => ({ index }))];
  const mistakeRate = mistakeRateOf(profile, tier);
  const mistake = () => { const pick = options[Math.min(options.length - 1, Math.floor(num(rng(), 0) * options.length))]; return pick.index < 0 ? { type: 'keep-roll', reason: 'mistake' } : { type: 'reroll-die', dieIndex: pick.index, reason: 'mistake' }; };
  if (tier.model === 'rank') { // Easy: its own expected rank only
    if (mistakeRate > 0 && num(rng(), 1) < mistakeRate) return mistake();
    const index = bestRerollIndex(dice, obs.rulesVersion ?? HINTARO_RULES_VERSION);
    return index < 0 ? { type: 'keep-roll', reason: 'rank' } : { type: 'reroll-die', dieIndex: index, reason: 'rank' };
  }
  let best = { index: -1, value: -Infinity, est: null };
  for (const option of options) {
    const est = evaluateHintaroPosition(obs, { rerollIndex: option.index, opponents: tier.opponents, rng, budget: tier.budget });
    const value = est.share + CARRY_WEIGHT * est.pCarry + (option.index < 0 ? REROLL_EDGE : 0); // ties keep the dice
    if (value > best.value) best = { index: option.index, value, est };
  }
  if (mistakeRate > 0 && best.est.share < WEAK_SPOT && num(rng(), 1) < mistakeRate) return mistake();
  return best.index < 0 ? { type: 'keep-roll', reason: 'share', share: best.est.share } : { type: 'reroll-die', dieIndex: best.index, reason: 'share', share: best.est.share };
}

/** Choose a betting action. Returns { type, amount?, reason, ... } with type in check|bet|call-bet|raise|drop, or yield-to-gm / none. */
export function chooseHintaroBetting(obs, profile, rng = Math.random) {
  if (profile?.gmControlled) return YIELD;
  const legal = legalHintaroBettingActions(obs);
  if (!legal.length) return { type: 'none' };
  const has = (type) => legal.find(a => a.type === type);
  const tier = tierOf(profile);
  const pers = personalityOf(profile);
  const b = obs.betting; const credits = obs.self.tableCredits; const toCall = b.toCall;
  const fallback = () => (toCall > 0 ? (has('drop') ?? has('call-bet')) : has('check'));

  if (tier.model === 'rank') { // Easy: simple roll-strength heuristics (no pot odds, no raises)
    const rank = evaluateHintaroRoll(obs.self.dice.flat(), null, obs.rulesVersion ?? HINTARO_RULES_VERSION).rank;
    const bold = BOLD_EASY.has(profile?.personality); const cautious = CAUTIOUS_EASY.has(profile?.personality);
    const easyMistake = mistakeRateOf(profile, tier);
    if (easyMistake > 0 && num(rng(), 1) < easyMistake) {
      const choices = legal.filter(a => ['check', 'call-bet', 'drop'].includes(a.type));
      const pick = choices[Math.min(choices.length - 1, Math.floor(num(rng(), 0) * choices.length))];
      return { type: pick.type, reason: 'mistake' };
    }
    if (toCall > 0) {
      if (!has('call-bet')) return { type: 'drop', reason: 'cannot-afford' };
      const weak = rank <= 0 && (toCall > obs.ante && !bold || (cautious && toCall >= Math.max(obs.ante, credits / 4)));
      return { type: weak ? 'drop' : 'call-bet', reason: 'rank' };
    }
    if (has('bet') && rank >= (cautious ? 4 : 3)) return { type: 'bet', amount: b.minBet, reason: 'rank' };
    return { type: 'check', reason: 'rank' };
  }

  // Medium and up: expected value against pot odds. Rerolling is free and happens after wagering, so the seat's value is the best of
  // keeping or rerolling either die (an optimistic but sound estimate).
  const estimates = [-1, ...obs.self.dice.map((_d, i) => i)].map(index => evaluateHintaroPosition(obs, { rerollIndex: index, opponents: tier.opponents, rng, budget: tier.budget }));
  const best = estimates.reduce((a, e) => (e.share + CARRY_WEIGHT * e.pCarry > a.share + CARRY_WEIGHT * a.pCarry ? e : a));
  const share = best.share; const pCarry = best.pCarry;
  const opponentsIn = obs.opponents.length;
  const desperate = profile?.personality === 'desperate' && credits < obs.ante * 3 ? 1 : 0;
  const stakeShare = credits > 0 ? Math.min(1, Math.max(toCall, b.minBet) / credits) : 1;
  // required margin: personality + bankroll caution (stake as a fraction of credits, scaled by tier) - desperation
  const margin = pers.margin + tier.bankroll * pers.caution * 0.25 * stakeShare - desperate * 0.05;
  const potNow = obs.pot;
  const evCall = share * (potNow + toCall) + pCarry * toCall - toCall;
  const evBet = (amount) => share * (potNow + amount * (opponentsIn + 1)) + pCarry * amount - amount;
  const info = { share, pWin: best.pWin, pTie: best.pTie, pCarry, exact: best.exact };
  const shareMistake = mistakeRateOf(profile, tier);
  if (shareMistake > 0 && share < WEAK_SPOT && num(rng(), 1) < shareMistake) {
    const choices = legal.filter(a => ['check', 'call-bet', 'drop'].includes(a.type));
    const pick = choices[Math.min(choices.length - 1, Math.floor(num(rng(), 0) * choices.length))];
    return { type: pick.type, reason: 'mistake', ...info };
  }

  const wantsRaise = () => {
    if (!tier.raises || !has('raise')) return null;
    if (share < 0.6 || num(rng(), 1) >= Math.min(1, pers.raise * (0.5 + share))) return null;
    const raiseBy = Math.min(has('raise').max, b.minRaise * (share >= 0.8 ? 2 : 1));
    const cap = Math.max(b.minRaise, Math.floor(credits * 0.4 / Math.max(0.5, tier.bankroll * pers.caution)));
    return Math.max(b.minRaise, Math.min(raiseBy, cap));
  };

  if (toCall > 0) {
    if (!has('call-bet')) return { type: 'drop', reason: 'cannot-afford', ...info };
    if (evCall < margin * toCall) return { type: 'drop', reason: 'pot-odds', ev: evCall, ...info };
    const raiseBy = wantsRaise();
    if (raiseBy) return { type: 'raise', amount: raiseBy, reason: 'value-raise', ev: evCall, ...info };
    return { type: 'call-bet', reason: 'pot-odds', ev: evCall, ...info };
  }
  // nothing to call
  if (has('raise') && !has('bet')) { const raiseBy = wantsRaise(); if (raiseBy) return { type: 'raise', amount: raiseBy, reason: 'value-raise', ...info }; }
  if (has('bet')) {
    let amount = b.minBet;
    if (tier.raises && share >= 0.75) amount = Math.max(b.minBet, Math.min(has('bet').max, b.minBet * 3, Math.floor(credits * 0.3 / Math.max(0.5, tier.bankroll * pers.caution))));
    const ev = evBet(amount);
    if (ev > 0 && ev >= margin * amount) return { type: 'bet', amount, reason: 'value-bet', ev, ...info };
    const bluffRate = pers.bluff * tier.bluffScale * (1 + desperate);
    if (bluffRate > 0 && b.minBet <= credits * 0.1 && num(rng(), 1) < bluffRate) return { type: 'bet', amount: b.minBet, reason: 'bluff', ev, ...info };
  }
  return { ...(fallback() ?? { type: 'check' }), reason: 'no-edge', ...info };
}
