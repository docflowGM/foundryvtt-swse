/**
 * Pazaak AI trust boundary (spec Phase C). Pure: no Foundry globals, no session or credit access.
 *
 * `buildPazaakObservation` copies ONLY what a player may legally know into a deeply frozen snapshot: the acting seat's own board and hand, the
 * opponent's PUBLIC board and flags (never their side-hand identities, only its size), set and match standing, and a card-count belief derived from
 * the cards visible on both boards. The shuffled draw pile (`state.mainDeck`), its order and the opponent's hand identities never enter the
 * snapshot, so strategy code cannot read them whatever its fairness flag says.
 *
 * `legalPazaakCandidates` enumerates the actions the existing rules allow by running the production `applyPazaakSideCard` on clones.
 */
import { applyPazaakSideCard, scorePazaakPlayer } from './pazaak-rules.js';
import { PAZAAK_SETS_TO_WIN, PAZAAK_TABLE_LIMIT, PAZAAK_TARGET } from './pazaak-deck.js';

export const PAZAAK_AI_OBSERVATION_VERSION = 1;

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}

const publicCard = (card = {}) => ({
  instanceId: String(card.instanceId ?? ''), catalogId: String(card.catalogId ?? ''), source: String(card.source ?? ''), type: String(card.type ?? ''),
  value: Number(card.value) || 0, baseValue: Number(card.baseValue ?? card.value) || 0, tiebreaker: Boolean(card.tiebreaker)
});
const ownHandCard = (card = {}) => ({
  instanceId: String(card.instanceId ?? ''), catalogId: String(card.catalogId ?? card.id ?? ''), type: String(card.type ?? ''),
  value: Number(card.value) || 0, values: Array.isArray(card.values) ? card.values.map(Number) : []
});

/** Remaining main-deck copies by value, inferred ONLY from main-deck cards visible on the boards this set (fresh 40-card deck: four of each 1-10). */
export function publicMainCardCounts(boards = []) {
  const counts = {}; for (let v = 1; v <= 10; v += 1) counts[v] = 4;
  for (const board of boards) for (const card of board || []) {
    if (card.source !== 'main') continue;
    const v = Number(card.catalogId?.startsWith?.('main-') ? card.catalogId.slice(5) : card.baseValue);
    if (counts[v] > 0) counts[v] -= 1;
  }
  return counts;
}

export function buildPazaakObservation(session, state, seatId) {
  const players = state?.players ?? {};
  const me = players[seatId];
  if (!me) return null;
  const oppId = Object.keys(players).find(id => id !== seatId);
  const opp = oppId ? players[oppId] : null;
  const myBoard = (me.tableCards || []).map(publicCard);
  const oppBoard = (opp?.tableCards || []).map(publicCard);
  return deepFreeze({
    schemaVersion: PAZAAK_AI_OBSERVATION_VERSION,
    sessionId: session?.id ?? null,
    currentSet: Number(state?.setNumber) || 0,
    setsToWin: PAZAAK_SETS_TO_WIN, target: PAZAAK_TARGET, tableLimit: PAZAAK_TABLE_LIMIT,
    self: {
      seatId, board: myBoard, score: scorePazaakPlayer({ tableCards: myBoard }), stood: Boolean(me.stood), bust: Boolean(me.bust), filledTable: Boolean(me.filledTable),
      setsWon: Number(me.setsWon) || 0, sideCardPlayedThisTurn: Boolean(me.sideCardPlayedThisTurn), tiebreakerUsed: Boolean(me.tiebreakerUsed),
      hand: (me.hand || []).map(ownHandCard)
    },
    opponent: opp ? {
      seatId: oppId, board: oppBoard, score: scorePazaakPlayer({ tableCards: oppBoard }), stood: Boolean(opp.stood), bust: Boolean(opp.bust), filledTable: Boolean(opp.filledTable),
      setsWon: Number(opp.setsWon) || 0, handCount: (opp.hand || []).length, tiebreakerUsed: Boolean(opp.tiebreakerUsed),
      // Public set history: the opponent's finished totals in earlier sets (not busts, not an automatic 20). Their lowest is an upper bound on how low they stand.
      settledScores: (Array.isArray(state?.setHistory) ? state.setHistory : []).flatMap(h => (h.scores || []).filter(x => x.seatId === oppId && !x.bust && Number(x.score) < PAZAAK_TARGET).map(x => Number(x.score)))
    } : null,
    mainCounts: publicMainCardCounts([myBoard, oppBoard])
  });
}

const choicesFor = (card) => (card.type === 'plusMinus' || card.type === 'tiebreaker') ? [{ sign: 'plus' }, { sign: 'minus' }]
  : card.type === 'plusMinusRange' ? [{ sign: 'plus', value: 1 }, { sign: 'minus', value: 1 }, { sign: 'plus', value: 2 }, { sign: 'minus', value: 2 }]
    : [{}];

/** A mutable rules-shaped player for the production rule functions, built from the observation (never from live state). */
export function playerFromObservation(side, hand = []) {
  return { seatId: side.seatId, tableCards: side.board.map(c => ({ ...c })), hand: hand.map(c => ({ ...c })), stood: side.stood, bust: side.bust, filledTable: side.filledTable,
    sideCardPlayedThisTurn: side.sideCardPlayedThisTurn, tiebreakerUsed: side.tiebreakerUsed, setsWon: side.setsWon };
}

/**
 * Legal actions for the acting seat. Terminal seats (stood, bust, filled table) have none. At most one side card per turn, so after one has been played
 * only Stand / End Turn remain. Side-card variants come from the production rules (`applyPazaakSideCard`); each carries the resulting score.
 */
export function legalPazaakCandidates(obs) {
  const self = obs?.self;
  if (!self || self.stood || self.bust || self.filledTable) return [];
  const out = [];
  const base = playerFromObservation(self, self.hand);
  if (self.score <= PAZAAK_TARGET) out.push({ type: 'stand', score: self.score });
  out.push({ type: 'end-turn', score: self.score });
  if (!self.sideCardPlayedThisTurn) {
    for (const card of self.hand) for (const choice of choicesFor(card)) {
      const res = applyPazaakSideCard(base, card.instanceId, choice);
      if (!res.ok) continue;
      out.push({ type: 'play-side-card', cardInstanceId: card.instanceId, choice, cardType: card.type, score: scorePazaakPlayer(res.player), resulting: res.player });
    }
  }
  return out;
}
