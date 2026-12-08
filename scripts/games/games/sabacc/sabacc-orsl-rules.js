/**
 * Corellian Spike - Outer Rim Sabacc League v1.1 (profile `corellian-spike-orsl-v1.1`): pure hand evaluation and showdown settlement.
 *
 * Source: SabaccCorellianSpikeRules_v1.1.pdf p.5 (winning hands) and p.2 (ORSL Rules). The source and every owner ruling used here are in
 * docs/games/sabacc-orsl-v1.1-rules-matrix.md and docs/audits/swse-rules-decisions-pending.md (SAB-RD-009..016). Where the print is silent
 * the code follows the owner-approved interpretation and says so in a comment:
 *   - SAB-RD-009  named hands rank in printed order (left column top to bottom, then right column top to bottom), above the general ranking.
 *   - SAB-RD-010  printed tiebreak first, then the general ranking, then the blind draw.
 *   - SAB-RD-011  "highest + sum" = sum of positive cards; "highest + card" = highest positive card; "positive sum" = a positive total beats
 *                 a negative one at equal distance; "highest + num." = number of positive cards (HOUSE RULE, not source-certified).
 *   - SAB-RD-012  blind draw procedure.   - SAB-RD-014  Sabacc Pot only for an exact-zero winning hand.
 * No hand ranking, payout or draw logic is shared with the legacy house evaluator (sabacc-rules.js).
 */

export const ORSL_RULESET_ID = 'corellian-spike-orsl-v1.1';

// SAB-RD-009: printed order, rank 16 (best) .. 1.
export const ORSL_NAMED_HANDS = Object.freeze([
  'pure-sabacc', 'full-sabacc', 'fleet', 'dual-power-coupling', 'idiots-array', 'prime-sabacc', 'yee-haa', 'rhylet', 'straight-rhoon',
  'straight-staves', 'squadron', 'gee-whiz', 'straight-khyron', 'straight-trill', 'rule-of-two', 'sabacc-paired'
]);
const LABELS = Object.freeze({
  'pure-sabacc': 'Pure Sabacc', 'full-sabacc': 'Full Sabacc', fleet: 'Fleet', 'dual-power-coupling': 'Dual Power Coupling', 'idiots-array': "Idiots' Array",
  'prime-sabacc': 'Prime Sabacc', 'yee-haa': 'Yee-Haa', rhylet: 'Rhylet', 'straight-rhoon': 'Straight Rhoon', 'straight-staves': 'Straight Staves',
  squadron: 'Squadron', 'gee-whiz': 'Gee Whiz', 'straight-khyron': 'Straight Khyron', 'straight-trill': 'Straight Trill', 'rule-of-two': 'Rule of Two',
  'sabacc-paired': 'Sabacc (Paired)'
});

const valueOf = (card) => Number(card?.value ?? 0) || 0;
const isSylop = (card) => card?.type === 'sylop';
const sum = (list) => list.reduce((a, b) => a + b, 0);
const sortedAsc = (list) => [...list].sort((a, b) => a - b);

function profileOf(cards) {
  const hand = (Array.isArray(cards) ? cards : []).filter(Boolean);
  const values = hand.map(valueOf);
  const sylops = hand.filter(isSylop).length;
  const plain = hand.filter((c) => !isSylop(c)).map(valueOf);
  const pos = plain.filter((v) => v > 0), neg = plain.filter((v) => v < 0);
  const mags = new Map();
  for (const v of plain) { const m = mags.get(Math.abs(v)) || { pos: 0, neg: 0 }; if (v > 0) m.pos += 1; else m.neg += 1; mags.set(Math.abs(v), m); }
  const pairMags = [];
  for (const [mag, m] of mags) for (let i = 0; i < Math.min(m.pos, m.neg); i += 1) pairMags.push(mag);
  return { hand, values, total: sum(values), count: hand.length, sylops, plain, pos, neg, mags, pairMags: sortedAsc(pairMags) };
}
const sameMultiset = (a, b) => a.length === b.length && sortedAsc(a).every((v, i) => v === sortedAsc(b)[i]);
const consecutiveRun = (p, length) => {
  const absSorted = sortedAsc(p.plain.map(Math.abs));
  return p.count === length && p.sylops === 0 && absSorted.every((v, i) => i === 0 || v === absSorted[i - 1] + 1) ? absSorted[0] : null;
};
const exactOrInverse = (p, target) => p.sylops === 0 && (sameMultiset(p.plain, target) || sameMultiset(p.plain, target.map((v) => -v)));

/** Returns { id, tiebreak: number[] } (tiebreak: LOWER is better, printed "lowest X wins") for the first named hand, in printed order, else null. */
export function classifyOrslNamedHand(cards) {
  const p = profileOf(cards);
  const zero = p.total === 0;
  if (p.count === 2 && p.sylops === 2) return { id: 'pure-sabacc', tiebreak: [] };
  if (p.count === 5 && p.sylops === 1 && sameMultiset(p.plain, [-10, -10, 10, 10])) return { id: 'full-sabacc', tiebreak: [] };
  if (zero && p.count === 5 && p.sylops === 1) {
    const m = [...p.mags.entries()];
    if (m.length === 1 && m[0][1].pos === 2 && m[0][1].neg === 2) return { id: 'fleet', tiebreak: [m[0][0]] };
    if (m.length === 2 && m.every(([, v]) => v.pos === 1 && v.neg === 1)) return { id: 'dual-power-coupling', tiebreak: sortedAsc(m.map(([mag]) => mag)) }; // X = inner (smaller), Y = outer: interpretation of the unlabelled chart ordering
  }
  if (p.count === 3 && p.sylops === 1 && sameMultiset(p.plain, [2, 3])) return { id: 'idiots-array', tiebreak: [] };
  if (p.count === 3 && p.sylops === 1 && sameMultiset(p.plain, [-10, 10])) return { id: 'prime-sabacc', tiebreak: [] };
  if (zero && p.sylops >= 1 && p.pairMags.length >= 1) return { id: 'yee-haa', tiebreak: [p.pairMags[0]] };
  if (zero && p.count === 5 && p.sylops === 0) {
    const counts = new Map(); for (const v of p.plain) counts.set(v, (counts.get(v) || 0) + 1);
    const trip = [...counts.entries()].find(([, c]) => c === 3), pair = [...counts.entries()].find(([, c]) => c === 2);
    if (trip && pair && Math.sign(trip[0]) !== Math.sign(pair[0])) return { id: 'rhylet', tiebreak: [Math.abs(trip[0])] };
  }
  if (zero) { const v = consecutiveRun(p, 5); if (v !== null) return { id: 'straight-rhoon', tiebreak: [v] }; }
  if (exactOrInverse(p, [7, -8, -9, 10])) return { id: 'straight-staves', tiebreak: [] };
  if (zero && p.count >= 4) {
    const four = [...p.mags.entries()].find(([, v]) => v.pos + v.neg >= 4);
    if (four) return { id: 'squadron', tiebreak: [] }; // no printed tiebreak: general ranking (SAB-RD-010)
  }
  if (exactOrInverse(p, [1, 2, 3, 4, -10])) return { id: 'gee-whiz', tiebreak: [] };
  if (zero) { const v = consecutiveRun(p, 4); if (v !== null) return { id: 'straight-khyron', tiebreak: [v] }; }
  if (exactOrInverse(p, [1, 2, -3])) return { id: 'straight-trill', tiebreak: [] };
  if (zero && p.pairMags.length >= 2) return { id: 'rule-of-two', tiebreak: p.pairMags.slice(0, 2) };
  if (zero && p.pairMags.length >= 1) return { id: 'sabacc-paired', tiebreak: [p.pairMags[0]] };
  return null;
}

/** General ranking vector (higher is better), items 1-9 of the printed list under the owner's SAB-RD-011 definitions. */
function generalVector(p) {
  const posSum = sum(p.pos), highPos = p.pos.length ? Math.max(...p.pos) : 0;
  if (p.total === 0) return [2, p.count, posSum, highPos];               // 1 Sabacc, 2 most cards, 3 highest + sum, 4 highest + card
  return [1, -Math.abs(p.total), p.total > 0 ? 1 : 0, p.count, p.pos.length, highPos]; // 5 closest to zero, 6 positive sum, 7 most cards, 8 highest + num. (house rule), 9 highest + card
}

export function evaluateOrslHand(cards) {
  const p = profileOf(cards);
  const named = p.count >= 2 ? classifyOrslNamedHand(cards) : null;
  const namedRank = named ? ORSL_NAMED_HANDS.length - ORSL_NAMED_HANDS.indexOf(named.id) : 0;
  const general = generalVector(p);
  const total = p.total;
  return {
    rulesetId: ORSL_RULESET_ID, total, distance: Math.abs(total), cardCount: p.count,
    handType: named?.id || (total === 0 ? 'sabacc' : 'nulrhek'),
    label: named ? LABELS[named.id] : (total === 0 ? 'Sabacc' : `Nulrhek ${total > 0 ? '+' : ''}${total}`),
    named: Boolean(named), namedRank, tiebreak: named?.tiebreak || [],
    general,
    // SAB-RD-014: the Sabacc Pot needs an exact-zero total; Idiots' Array totals +5 and is therefore ineligible.
    claimsSabaccPot: total === 0
  };
}

function cmpArray(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) { const x = a[i] ?? 0, y = b[i] ?? 0; if (x !== y) return x > y ? 1 : -1; }
  return 0;
}
/** >0 when `a` beats `b`, <0 when `b` beats `a`, 0 when they remain tied after every printed and approved criterion (-> blind draw). */
export function compareOrslEvaluations(a, b) {
  if (a.namedRank !== b.namedRank) return a.namedRank > b.namedRank ? 1 : -1;
  if (a.named) {
    const lowest = cmpArray(b.tiebreak, a.tiebreak); // "lowest X wins": the lower value is better
    if (lowest !== 0) return lowest;
  }
  return cmpArray(a.general, b.general);
}

/** Highest signed card wins. `deck` is consumed from the top. Repeats among the tied seats while cards remain. */
export function resolveBlindDraw(seatIds = [], deck = []) {
  let contenders = [...seatIds];
  const drawn = [];
  const remaining = [...deck];
  while (contenders.length > 1 && remaining.length >= contenders.length) {
    const round = contenders.map((seatId) => ({ seatId, card: remaining.shift() }));
    drawn.push(round);
    const best = Math.max(...round.map((r) => valueOf(r.card)));
    contenders = round.filter((r) => valueOf(r.card) === best).map((r) => r.seatId);
  }
  return { winners: contenders, drawn, remaining, exhausted: contenders.length > 1 };
}

/** Splits `amount` equally among `seatIds`; odd credits go one each in dealer-relative order (SAB-RD-012). */
export function splitPotByOrder(amount, seatIds, dealerRelativeOrder = seatIds) {
  const ordered = dealerRelativeOrder.filter((id) => seatIds.includes(id));
  const n = ordered.length || 1;
  const base = Math.floor(amount / n), odd = amount - base * n;
  return Object.fromEntries(ordered.map((id, i) => [id, base + (i < odd ? 1 : 0)]));
}

/**
 * Showdown: entries [{ seatId, cards }] of players still in the hand. Returns the winner(s), the blind draws taken, and the pot shares.
 * `deck` is the remaining physical deck (card conservation: blind-draw cards leave it). Pure; the engine applies the shares.
 */
export function settleOrslShowdown({ entries = [], pot = 0, sabaccPot = 0, deck = [], dealerRelativeOrder = null } = {}) {
  const evaluated = entries.map((e) => ({ seatId: e.seatId, evaluation: evaluateOrslHand(e.cards), cards: e.cards }));
  if (!evaluated.length) return { winners: [], potShares: {}, sabaccShares: {}, sabaccCarried: sabaccPot, drawn: [], deck: [...deck] };
  const best = evaluated.reduce((top, e) => (compareOrslEvaluations(e.evaluation, top.evaluation) > 0 ? e : top), evaluated[0]);
  let contenders = evaluated.filter((e) => compareOrslEvaluations(e.evaluation, best.evaluation) === 0).map((e) => e.seatId);
  let drawn = [], remaining = [...deck], blind = false;
  if (contenders.length > 1) {
    blind = true;
    const res = resolveBlindDraw(contenders, deck); contenders = res.winners; drawn = res.drawn; remaining = res.remaining;
  }
  const order = dealerRelativeOrder || entries.map((e) => e.seatId);
  const potShares = splitPotByOrder(pot, contenders, order);
  const winEval = best.evaluation;
  const claims = winEval.claimsSabaccPot;
  const sabaccShares = claims ? splitPotByOrder(sabaccPot, contenders, order) : {};
  return { winners: contenders, blindDraw: blind, drawn, potShares, sabaccShares, sabaccCarried: claims ? 0 : sabaccPot, winningHand: winEval, deck: remaining };
}
