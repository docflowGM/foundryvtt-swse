import { GameSessionStore } from '../../game-session-store.js';
import { GameNotificationService } from '../../game-notification-service.js';
import { getGameSettingsSnapshot } from '../../game-settings.js';
import { GameCreditEscrowService } from '../../wagers/game-credit-escrow-service.js';
import { GameOpponentProfileService } from '../../game-opponent-profile-service.js';
import { HolonetSocketService } from '/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-socket-service.js';
import { buildSabaccDeck, drawSabaccCard, drawSabaccCards, shuffleSabaccDeck, SABACC_MAX_HAND_SIZE, SABACC_MIN_HAND_SIZE, SABACC_STARTING_HAND_SIZE, SABACC_TARGET } from './sabacc-deck.js';
import { compareSabaccHands, evaluateSabaccHand } from './sabacc-rules.js';
import { SabaccAi, buildSabaccAiProfile } from './sabacc-ai.js';
import { ORSL_RULESET_ID, getSabaccRuleset, validateNewSabaccRuleset, SABACC_LEGACY_RULESET_ID } from './sabacc-rulesets.js';
import { evaluateOrslHand, settleOrslShowdown } from './sabacc-orsl-rules.js';
import { buildOrslObservation, chooseOrslBetting, chooseOrslCardAction } from './sabacc-orsl-ai.js';

const isOrsl = (state = {}) => state?.rulesVariant === ORSL_RULESET_ID;
const orslProfile = () => getSabaccRuleset(ORSL_RULESET_ID);
function clone(value) {
  if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value);
  return JSON.parse(JSON.stringify(value ?? null));
}

function randomId(prefix = 'sab') {
  return `${prefix}_${globalThis.foundry?.utils?.randomID?.(8) || Math.random().toString(36).slice(2, 10)}`;
}

function now() { return Date.now(); }
function currentUserId() { return game?.user?.id ?? null; }
function actorDisplay(actor) { return actor?.name || game?.user?.name || 'Player'; }
function actorImg(actor) { return actor?.img || 'icons/svg/mystery-man.svg'; }
function participantIdForActor(actor) { return game?.user?.isGM ? `gm:${game.user.id}` : `player:${game?.user?.id ?? 'unknown'}`; }
function isAutomatedSeat(seat = {}) { return seat?.type === 'ai' || seat?.type === 'npc' || Boolean(seat?.aiProfile); }
function playableSeats(seats = []) { return (Array.isArray(seats) ? seats : []).filter(seat => !seat.spectator && !['declined', 'cancelled'].includes(seat.status)); }
function seatLabel(session, seatId) { return playableSeats(session.seats).find(seat => seat.seatId === seatId)?.displayName || 'Unknown Seat'; }
function getOrder(session = {}) { return playableSeats(session.seats).map(seat => seat.seatId).filter(Boolean); }
function findSeat(session, seatId) { return playableSeats(session.seats).find(seat => seat.seatId === seatId) ?? null; }
function ensureCardArray(cards) { return Array.isArray(cards) ? cards.filter(Boolean) : []; }
function safeAmount(value, fallback = 0) { const n = Math.floor(Number(value)); return Number.isFinite(n) && n >= 0 ? n : fallback; }
export function normalizeSabaccHandLimit(value = 0) { const n = Math.floor(Number(value)); return Number.isFinite(n) && n > 0 ? Math.min(99, n) : 0; }
export function normalizeSabaccMarketEnabled(value = true) { if (value === false || value === 'false' || value === '0' || value === 0 || value === 'off') return false; return true; }
function activeSabaccSeatIds(session, state) {
  return getOrder(session).filter(seatId => {
    const player = state.players?.[seatId];
    return player && !player.folded && !player.bombedOut;
  });
}
function canResolveSabaccHand(session, state) {
  return activeSabaccSeatIds(session, state).length <= 1;
}
function drawSabaccCardForState(state) {
  state.deck = ensureCardArray(state.deck);
  state.discard = ensureCardArray(state.discard);
  if (!state.deck.length && state.discard.length) {
    state.deck = shuffleSabaccDeck(state.discard);
    state.discard = [];
  }
  if (!state.deck.length) state.deck = buildSabaccDeck();
  const drawn = drawSabaccCard(state.deck);
  state.deck = ensureCardArray(drawn.deck);
  if (!drawn.card) throw new Error('Sabacc deck could not provide a card.');
  return drawn.card;
}
function canDiscardSabaccCard(player = {}) { return ensureCardArray(player.hand).length > SABACC_MIN_HAND_SIZE; }
function canDrawSabaccCard(player = {}) { return ensureCardArray(player.hand).length < SABACC_MAX_HAND_SIZE; }
const SABACC_MARKET_SLOTS = Object.freeze([
  { id: 'pilot', label: 'Pilot', cost: 1 },
  { id: 'wing', label: 'Wing', cost: 2 },
  { id: 'gunner', label: 'Gunner', cost: 3 }
]);

function sessionLogEntry(type, by, data = {}) {
  return { id: randomId('log'), at: now(), type, by: by ?? null, data };
}

function buildPlayerState(seat = {}) {
  return {
    seatId: seat.seatId,
    hand: [],
    called: false,
    folded: false,
    bombedOut: false,
    contribution: 0,
    roundContribution: 0,
    tableCredits: null,
    wins: 0,
    lastAction: isAutomatedSeat(seat) ? 'Dealer droid waits for the shift.' : 'Waiting at the Sabacc table.',
    evaluation: null,
    lastAiDecision: null
  };
}

function buildState(session = {}) {
  const ruleset = getSabaccRuleset(session.metadata?.sabaccVariant) || getSabaccRuleset(SABACC_LEGACY_RULESET_ID);
  const orsl = ruleset.id === ORSL_RULESET_ID;
  const seats = playableSeats(session.seats);
  const players = {};
  for (const seat of seats) players[seat.seatId] = buildPlayerState(seat);
  return {
    engine: 'sabacc',
    version: 2,
    rulesVariant: ruleset.id,
    rulesVariantLabel: ruleset.label,
    marketRuleLabel: orsl ? 'No Holopad market in the ORSL ruleset' : 'Holopad Casino Market — House Rule',
    marketEnabled: orsl ? false : normalizeSabaccMarketEnabled(session.metadata?.sabaccMarketEnabled ?? true),
    handLimit: normalizeSabaccHandLimit(session.metadata?.sabaccHandLimit ?? 0),
    handLimitReached: false,
    jackpotRuleLabel: orsl ? 'The Sabacc Pot rides until a player wins with a hand totalling exactly zero (not Idiots\' Array).' : "Sabacc pot pays only on Idiot's Array or Pure Sabacc.",
    phasePlan: 'Three action rounds per hand: card action → betting → spike dice.',
    junkPile: [],
    phase: 'ready',
    statusLabel: 'READY',
    target: SABACC_TARGET,
    handSize: SABACC_STARTING_HAND_SIZE,
    round: 0,
    dealerSeatId: seats[1]?.seatId || seats[0]?.seatId || null,
    activeSeatId: null,
    deck: [],
    discard: [],
    handPot: 0,
    sabaccPot: 0,
    cardRound: 0,
    market: [],
    shiftRoll: null,
    ante: Number(session.metadata?.sabaccAnte || (orsl ? ruleset.ante : 10)) || (orsl ? ruleset.ante : 10),
    sabaccAnte: Number(session.metadata?.sabaccPotAnte || (orsl ? ruleset.sabaccAnte : 5)) || (orsl ? ruleset.sabaccAnte : 5),
    betting: null,
    players,
    handHistory: [],
    eventLog: [],
    pendingReceipts: [],
    showdown: null,
    winnerSeatId: null,
    message: 'Start a Sabacc hand when the table is ready.'
  };
}

function ensureState(session = {}) {
  const state = session.gameState?.engine === 'sabacc' ? clone(session.gameState) : buildState(session);
  state.players ??= {};
  state.handHistory = Array.isArray(state.handHistory) ? state.handHistory : [];
  state.eventLog = Array.isArray(state.eventLog) ? state.eventLog : [];
  state.pendingReceipts = Array.isArray(state.pendingReceipts) ? state.pendingReceipts : [];
  state.betting ??= null;
  // The ruleset is fixed when the table is created; a stored id is never replaced (pre-split sessions have the legacy id or none).
  state.rulesVariant ||= getSabaccRuleset(session.metadata?.sabaccVariant)?.id || SABACC_LEGACY_RULESET_ID;
  state.rulesVariantLabel ||= getSabaccRuleset(state.rulesVariant)?.label || 'Corellian Spike — Holopad Wagered Variant';
  if (isOrsl(state)) { state.junkPile = ensureCardArray(state.junkPile); state.marketEnabled = false; }
  state.marketRuleLabel ||= 'Holopad Casino Market — House Rule';
  state.marketEnabled = isOrsl(state) ? false : normalizeSabaccMarketEnabled(state.marketEnabled ?? session.metadata?.sabaccMarketEnabled ?? true);
  state.handLimit = normalizeSabaccHandLimit(state.handLimit ?? session.metadata?.sabaccHandLimit ?? 0);
  state.handLimitReached = Boolean(state.handLimit && safeAmount(state.round, 0) >= state.handLimit && ['hand-complete', 'complete'].includes(state.phase));
  state.jackpotRuleLabel ||= "Sabacc pot pays only on Idiot's Array or Pure Sabacc.";
  state.phasePlan ||= 'Three action rounds per hand: card action → betting → spike dice.';
  state.market = state.marketEnabled && Array.isArray(state.market) ? state.market : [];
  state.cardRound = safeAmount(state.cardRound, 0);
  for (const seat of playableSeats(session.seats)) {
    state.players[seat.seatId] ??= buildPlayerState(seat);
    state.players[seat.seatId].seatId = seat.seatId;
    state.players[seat.seatId].roundContribution = safeAmount(state.players[seat.seatId].roundContribution, 0);
    if (state.players[seat.seatId].tableCredits !== null) state.players[seat.seatId].tableCredits = safeAmount(state.players[seat.seatId].tableCredits, 0);
  }
  ensureTableCredits(session, state);
  return state;
}

function activeCardSeatIds(session, state) {
  return getOrder(session).filter(seatId => {
    const player = state.players?.[seatId];
    return player && !player.called && !player.folded && !player.bombedOut;
  });
}

function rollSabaccShiftDice() {
  const first = Math.floor(Math.random() * 6) + 1;
  const second = Math.floor(Math.random() * 6) + 1;
  return { first, second, matched: first === second, label: `${first}/${second}` };
}

function setupMarketForRound(state, round = 1, replaceLastPlayer = true) {
  const targetCount = Math.max(1, Math.min(3, safeAmount(round, 1)));
  const existingCards = ensureCardArray(state.market).map(entry => entry.card).filter(Boolean);
  const cards = existingCards.slice(-Math.max(0, targetCount - 1));
  while (cards.length < targetCount) cards.unshift(drawSabaccCardForState(state));
  state.market = cards.map((card, index) => ({
    ...SABACC_MARKET_SLOTS[index],
    card,
    replaceAfterTake: Boolean(replaceLastPlayer || round < 3)
  }));
  return state.market;
}

function refillMarketSlot(state, slotId, replace = true) {
  state.market = Array.isArray(state.market) ? state.market : [];
  const slotIndex = state.market.findIndex(entry => entry.id === slotId);
  if (slotIndex < 0) return null;
  const [taken] = state.market.splice(slotIndex, 1);
  if (replace) state.market.unshift({ ...SABACC_MARKET_SLOTS[0], card: drawSabaccCardForState(state), replaceAfterTake: true });
  state.market = state.market.slice(0, 3).map((entry, index) => ({ ...SABACC_MARKET_SLOTS[index], card: entry.card, replaceAfterTake: entry.replaceAfterTake }));
  return taken;
}

function applyCorellianSpikeShift(session, state) {
  for (const seatId of activeSabaccSeatIds(session, state)) {
    const player = state.players?.[seatId];
    const hand = ensureCardArray(player?.hand);
    if (!player || !hand.length) continue;
    const replacementCount = hand.length;
    state.discard.push(...hand);
    const drawn = drawSabaccCards(state.deck, replacementCount);
    state.deck = ensureCardArray(drawn.deck);
    player.hand = drawn.cards;
    player.lastAction = `Spike shift: replaced ${replacementCount} card${replacementCount === 1 ? '' : 's'}.`;
  }
  updateEvaluations(state);
}

function rollCorellianSpikeDice(session, state) {
  state.shiftRoll = rollSabaccShiftDice();
  if (state.shiftRoll.matched) {
    applyCorellianSpikeShift(session, state);
    pushEvent(session, state, 'spike-shift', null, `Spike dice match ${state.shiftRoll.label}; every active hand shifts.`, { tone: 'shift' });
  } else {
    pushEvent(session, state, 'shift-dice-safe', null, `Spike dice show ${state.shiftRoll.label}; no shift.`, { tone: 'neutral' });
  }
  return state.shiftRoll;
}

function applySabaccFoldPenalty(session, state, seatId) {
  const player = state.players?.[seatId];
  if (!player) return { ok: true, amount: 0 };
  const moved = moveCreditsToPot(session, state, seatId, 1, 'sabaccPot');
  if (moved.ok && moved.amount > 0) {
    pushEvent(session, state, 'fold-penalty', seatId, `${seatLabel(session, seatId)} pays a 1-credit fold penalty to the Sabacc pot.`, { tone: 'credits', amount: moved.amount });
    return moved;
  }
  pushEvent(session, state, 'fold-penalty-waived', seatId, `${seatLabel(session, seatId)} could not cover the 1-credit fold penalty.`, { tone: 'danger' });
  return { ok: true, amount: 0 };
}

function startCardRound(session, state, round = 1) {
  state.cardRound = Math.max(1, Math.min(3, safeAmount(round, 1)));
  state.phase = 'drawing';
  state.statusLabel = `ROUND ${state.cardRound}`;
  state.betting = null;
  for (const seatId of getOrder(session)) {
    const player = state.players?.[seatId];
    if (player && !player.folded && !player.bombedOut) {
      player.cardActionRound = 0;
      player.called = false;
    }
  }
  if (state.marketEnabled) setupMarketForRound(state, state.cardRound);
  else state.market = [];
  state.activeSeatId = firstActionSeatId(session, state);
  const marketPhrase = state.marketEnabled ? ', use the Holopad market house rule,' : '';
  state.message = `${seatLabel(session, state.activeSeatId)} may draw, trade with the deck${marketPhrase} stand/pass, or fold.`;
  pushEvent(session, state, 'card-round-opened', state.activeSeatId, `Sabacc card round ${state.cardRound} opens.`, { tone: 'card' });
  updateEvaluations(state);
  return state;
}

// SAB-CODE-001: a card round is complete only when EVERY seat still in the hand has taken its action this round. The previous check used the
// shrinking list of seats still eligible to act, so a Stand by the first player left the second with nothing to do and betting opened early.
function hasCardRoundClosed(session, state) {
  const live = getOrder(session).filter(seatId => {
    const player = state.players?.[seatId];
    return player && !player.folded && !player.bombedOut;
  });
  if (!live.length) return true;
  return live.every(seatId => safeAmount(state.players?.[seatId]?.cardActionRound, 0) >= safeAmount(state.cardRound, 1));
}

function completeCardAction(session, state, seatId) {
  if (state.players?.[seatId]) state.players[seatId].cardActionRound = safeAmount(state.cardRound, 1);
  updateEvaluations(state);
  advanceTurn(session, state, seatId);
}

function isCreditWager(session = {}) {
  return GameCreditEscrowService.isCreditWager(session);
}

function tableBuyIn(session = {}) {
  const escrow = session.escrow?.credits || {};
  return safeAmount(escrow.buyIn ?? session.wagerProfile?.buyIn ?? session.wagerProfile?.creditBuyIn ?? session.metadata?.creditBuyIn ?? 0, 0);
}

function practiceBankroll(session = {}) {
  return safeAmount(session.metadata?.practiceBankroll ?? 1000, 1000);
}

function initialCreditsForSeat(session = {}, seat = {}) {
  if (isCreditWager(session)) {
    const buyIn = tableBuyIn(session);
    if (isAutomatedSeat(seat)) return safeAmount(session.wagerProfile?.houseStake ?? buyIn, buyIn);
    return buyIn;
  }
  return practiceBankroll(session);
}

function ensureTableCredits(session, state) {
  for (const seat of playableSeats(session.seats)) {
    const player = state.players?.[seat.seatId];
    if (!player) continue;
    if (player.tableCredits === null || player.tableCredits === undefined || Number.isNaN(Number(player.tableCredits))) {
      player.tableCredits = initialCreditsForSeat(session, seat);
    } else {
      player.tableCredits = safeAmount(player.tableCredits, initialCreditsForSeat(session, seat));
    }
  }
  return state;
}

function pushEvent(session, state, type, seatId, message, data = {}) {
  state.eventLog ??= [];
  state.eventLog.unshift({ id: randomId('sab_evt'), at: now(), type, seatId: seatId || null, seatLabel: seatId ? seatLabel(session, seatId) : null, message: String(message || ''), tone: data.tone || 'neutral', ...data });
  state.eventLog = state.eventLog.slice(0, 40);
}


function queueSabaccReceipt(state, receipt = {}) {
  state.pendingReceipts ??= [];
  state.pendingReceipts.push({ id: randomId('sab_receipt'), at: now(), game: 'Sabacc', ...receipt });
}

function drainSabaccReceipts(state) {
  const receipts = Array.isArray(state.pendingReceipts) ? [...state.pendingReceipts] : [];
  state.pendingReceipts = [];
  return receipts;
}

async function emitSabaccReceipts(session, receipts = []) {
  for (const receipt of receipts) {
    await GameNotificationService.emitGameReceipt(session, {
      title: receipt.title || 'Sabacc Receipt',
      eventType: receipt.eventType || 'sabacc-receipt',
      amount: receipt.amount ?? null,
      lines: receipt.lines || []
    });
  }
}

function maybeAuditAiDecision(session, state, seat = {}, decision = {}) {
  const ai = decision?.ai || null;
  const fairness = String(ai?.fairness || seat.aiFairness || seat.aiProfile?.fairness || '').trim();
  if (!['houseEdge', 'cheating', 'gmControlled'].includes(fairness)) return;
  const message = `${seatLabel(session, seat.seatId)} AI fairness audit: ${fairness} chose ${decision.type || ai?.action || 'an action'}.`;
  pushEvent(session, state, 'ai-fairness-audit', seat.seatId, message, { tone: fairness === 'cheating' ? 'danger' : 'credits', gmOnly: true, fairness, ai });
}

function publicCardActionMessage(seat = {}, verb = 'acts') {
  return `${seat.displayName || 'Seat'} ${verb} a card.`;
}

function attachAiDecision(player = {}, payload = {}) {
  if (payload?.ai) player.lastAiDecision = payload.ai;
}

function updateEvaluations(state) {
  for (const player of Object.values(state.players ?? {})) {
    player.hand = ensureCardArray(player.hand);
    player.evaluation = isOrsl(state) ? evaluateOrslHand(player.hand || []) : evaluateSabaccHand(player.hand || []);
    player.bombedOut = Boolean(player.evaluation.bombedOut);
  }
  return state;
}

function nextSeatId(session, state, afterSeatId, predicate = null) {
  const order = getOrder(session);
  if (!order.length) return null;
  const index = Math.max(0, order.indexOf(afterSeatId));
  for (let i = 1; i <= order.length; i += 1) {
    const candidate = order[(index + i) % order.length];
    const player = state.players?.[candidate];
    if (!player) continue;
    if (predicate ? predicate(candidate, player) : (!player.called && !player.folded && !player.bombedOut)) return candidate;
  }
  return null;
}

function allCalledOrOut(session, state) {
  return getOrder(session).every(seatId => {
    const player = state.players?.[seatId];
    return !player || player.called || player.folded || player.bombedOut;
  });
}

function moveCreditsToPot(session, state, seatId, amount, potKey = 'handPot') {
  const player = state.players?.[seatId];
  const value = safeAmount(amount, 0);
  if (!player || value <= 0) return { ok: true, amount: 0 };
  ensureTableCredits(session, state);
  if (player.tableCredits < value) return { ok: false, error: `${seatLabel(session, seatId)} does not have enough table credits.` };
  player.tableCredits -= value;
  player.contribution = safeAmount(player.contribution, 0) + value;
  // Per-hand ledger so a voided ORSL hand (SAB-RD-016) can refund exactly what this hand took.
  if (potKey === 'handPot') player.handPotPaid = safeAmount(player.handPotPaid, 0) + value; else player.handSabaccPaid = safeAmount(player.handSabaccPaid, 0) + value;
  if (potKey === 'handPot') player.roundContribution = safeAmount(player.roundContribution, 0) + value;
  state[potKey] = safeAmount(state[potKey], 0) + value;
  return { ok: true, amount: value };
}

function awardTableCredits(state, seatId, amount) {
  const player = state.players?.[seatId];
  const value = safeAmount(amount, 0);
  if (!player || value <= 0) return;
  player.tableCredits = safeAmount(player.tableCredits, 0) + value;
}

// SAB-CODE-002: action starts with the first seat still in the hand to the dealer's left (the next seat in seat order), not the first
// non-dealer seat in the array.
function firstActionSeatId(session, state) {
  const order = getOrder(session);
  if (!order.length) return null;
  const live = id => !state.players?.[id]?.folded && !state.players?.[id]?.bombedOut;
  const dealerIndex = order.indexOf(state.dealerSeatId);
  for (let i = 1; i <= order.length; i += 1) {
    const candidate = order[((dealerIndex < 0 ? -1 : dealerIndex) + i) % order.length];
    if (live(candidate)) return candidate;
  }
  return order.find(live) || null;
}

function openBettingRound(session, state, reason = 'Opening betting round.') {
  const minBet = Math.max(1, safeAmount(state.ante, 10));
  state.phase = 'betting';
  state.statusLabel = 'BETTING';
  state.betting = {
    round: safeAmount(state.betting?.round, 0) + 1,
    currentBet: 0,
    minBet,
    minRaise: minBet,
    actedSeatIds: [],
    contributions: {},
    lastAggressorSeatId: null,
    openedAt: now()
  };
  for (const seatId of getOrder(session)) {
    if (state.players?.[seatId]) {
      state.players[seatId].roundContribution = 0;
      state.betting.contributions[seatId] = 0;
    }
  }
  state.activeSeatId = firstActionSeatId(session, state);
  state.message = `${reason} ${seatLabel(session, state.activeSeatId)} may check, bet, or fold.`;
  pushEvent(session, state, 'betting-opened', state.activeSeatId, state.message, { tone: 'credits' });
  return state;
}

function activeBettingSeatIds(session, state) {
  return getOrder(session).filter(seatId => {
    const player = state.players?.[seatId];
    return player && !player.folded && !player.bombedOut;
  });
}

function bettingContribution(state, seatId) {
  return safeAmount(state.betting?.contributions?.[seatId] ?? state.players?.[seatId]?.roundContribution ?? 0, 0);
}

function hasBettingClosed(session, state) {
  const active = activeBettingSeatIds(session, state);
  if (active.length <= 1) return true;
  const acted = new Set(state.betting?.actedSeatIds || []);
  const currentBet = safeAmount(state.betting?.currentBet, 0);
  return active.every(seatId => acted.has(seatId) && bettingContribution(state, seatId) >= currentBet);
}

function closeBettingRound(session, state) {
  state.betting = { ...(state.betting || {}), closedAt: now(), closed: true };
  state.phase = 'spike-dice';
  state.statusLabel = 'SPIKE DICE';
  pushEvent(session, state, 'betting-closed', state.activeSeatId, 'Betting round closed. Spike dice phase begins.', { tone: 'credits' });
  const roll = isOrsl(state) ? rollOrslSpike(session, state) : rollCorellianSpikeDice(session, state);
  if (state.phase === 'hand-complete') return state; // ORSL: a doubles redeal the deck could not supply voided the hand
  state.lastSpikeDicePhase = { at: now(), cardRound: safeAmount(state.cardRound, 1), roll };
  state.message = roll?.matched
    ? `Spike dice ${roll.label}: doubles trigger a table-wide hand shift.`
    : `Spike dice ${roll?.label || 'rolled'}: stable; play continues.`;
  if (safeAmount(state.cardRound, 1) >= 3) return resolveHand(session, state);
  startCardRound(session, state, safeAmount(state.cardRound, 1) + 1);
  return state;
}

function advanceBetting(session, state, fromSeatId) {
  updateEvaluations(state);
  if (activeBettingSeatIds(session, state).length <= 1) return resolveHand(session, state);
  if (hasBettingClosed(session, state)) return closeBettingRound(session, state);
  const next = nextSeatId(session, state, fromSeatId, (seatId, player) => {
    if (player.folded || player.bombedOut) return false;
    return bettingContribution(state, seatId) < safeAmount(state.betting?.currentBet, 0) || !(state.betting?.actedSeatIds || []).includes(seatId);
  });
  if (!next) return closeBettingRound(session, state);
  state.activeSeatId = next;
  state.message = `${seatLabel(session, next)} is facing the betting round.`;
  return state;
}

function beginHand(session, state) {
  ensureTableCredits(session, state);
  state.phase = 'dealing';
  state.statusLabel = 'DEALING';
  state.round = safeAmount(state.round, 0) + 1;
  if (state.round > 1) { // the dealer moves one seat to the left each hand
    const seatOrder = getOrder(session);
    const at = seatOrder.indexOf(state.dealerSeatId);
    if (seatOrder.length) state.dealerSeatId = seatOrder[(at < 0 ? 0 : at + 1) % seatOrder.length];
  }
  state.deck = buildSabaccDeck();
  state.discard = [];
  state.junkPile = [];
  state.market = [];
  state.cardRound = 0;
  state.shiftRoll = null;
  state.winnerSeatId = null;
  state.showdown = null;
  state.handLimitReached = false;
  state.handPot = safeAmount(state.handPot, 0);
  state.sabaccPot = safeAmount(state.sabaccPot, 0);
  state.betting = null;
  const ante = safeAmount(state.ante, 0);
  const sabaccAnte = safeAmount(state.sabaccAnte, 0);
  for (const seat of playableSeats(session.seats)) {
    const player = state.players[seat.seatId] ?? buildPlayerState(seat);
    const drawn = drawSabaccCards(state.deck, SABACC_STARTING_HAND_SIZE);
    state.deck = drawn.deck;
    player.hand = drawn.cards;
    player.called = false;
    player.folded = false;
    player.bombedOut = false;
    player.roundContribution = 0;
    player.handPotPaid = 0;
    player.handSabaccPaid = 0;
    player.cardActionRound = 0;
    player.lastAiDecision = null;
    state.players[seat.seatId] = player;
    // SAB-CODE-004: the two antes are one obligation. Check the combined amount first so a seat that cannot cover both is folded
    // WITHOUT a partial deduction (previously the hand ante was taken and the seat then folded).
    ensureTableCredits(session, state);
    if (safeAmount(player.tableCredits, 0) < ante + sabaccAnte) {
      player.folded = true;
      player.lastAction = 'Could not cover the Sabacc ante and folded.';
      pushEvent(session, state, 'ante-failed', seat.seatId, player.lastAction, { tone: 'danger' });
      continue;
    }
    const handAnte = moveCreditsToPot(session, state, seat.seatId, ante, 'handPot');
    const sabaccStake = moveCreditsToPot(session, state, seat.seatId, sabaccAnte, 'sabaccPot');
    if (!handAnte.ok || !sabaccStake.ok) {
      player.folded = true;
      player.lastAction = 'Could not cover the Sabacc ante and folded.';
      pushEvent(session, state, 'ante-failed', seat.seatId, player.lastAction, { tone: 'danger' });
    } else {
      player.lastAction = `Anted ${ante} to the hand pot and ${sabaccAnte} to the Sabacc pot.`;
    }
  }
  if (isOrsl(state)) { // p.2 Deal: the top card of the remaining deck is turned faceup beside it to start the discard pile
    const top = drawSabaccCards(state.deck, 1);
    state.deck = ensureCardArray(top.deck);
    state.discard = ensureCardArray(top.cards);
  }
  updateEvaluations(state);
  if (activeSabaccSeatIds(session, state).length <= 1) return resolveHand(session, state);
  startCardRound(session, state, 1);
  return state;
}

function resolveHand(session, state) {
  if (isOrsl(state)) return resolveOrslHand(session, state);
  updateEvaluations(state);
  const entries = getOrder(session)
    .map(seatId => ({ seatId, cards: state.players[seatId]?.hand || [], evaluation: state.players[seatId]?.evaluation }))
    .filter(entry => !state.players[entry.seatId]?.folded);
  const result = compareSabaccHands(entries);
  state.phase = 'hand-complete';
  state.statusLabel = 'SHOWDOWN';
  state.activeSeatId = null;
  state.winnerSeatId = result.winnerSeatId;
  state.showdown = {
    id: randomId('showdown'),
    at: now(),
    revealStartedAt: now(),
    revealedSeatIds: entries.map(entry => entry.seatId).filter(Boolean),
    reason: result.reason || '',
    tiedSeatIds: result.tiedSeatIds || [],
    winnerSeatId: result.winnerSeatId || null
  };

  const handPot = safeAmount(state.handPot, 0);
  const sabaccPot = safeAmount(state.sabaccPot, 0);
  let potWon = 0;
  let sabaccPotWon = 0;
  let splitSeatIds = [];

  if (result.winnerSeatId && state.players[result.winnerSeatId]) {
    potWon = handPot;
    if (result.claimsSabaccPot) sabaccPotWon = sabaccPot;
    awardTableCredits(state, result.winnerSeatId, potWon + sabaccPotWon);
    state.players[result.winnerSeatId].wins = safeAmount(state.players[result.winnerSeatId].wins, 0) + 1;
    state.players[result.winnerSeatId].lastAction = result.claimsSabaccPot
      ? `Claims the hand pot and Sabacc pot with ${result.reason}.`
      : `Claims the hand pot with ${result.reason}.`;
    state.handPot = 0;
    if (result.claimsSabaccPot) state.sabaccPot = 0;
  } else if (result.tied && Array.isArray(result.tiedSeatIds) && result.tiedSeatIds.length) {
    splitSeatIds = result.tiedSeatIds;
    const splitHand = Math.floor(handPot / splitSeatIds.length);
    const handRemainder = handPot - (splitHand * splitSeatIds.length);
    const splitSabacc = result.claimsSabaccPot ? Math.floor(sabaccPot / splitSeatIds.length) : 0;
    const sabaccRemainder = result.claimsSabaccPot ? sabaccPot - (splitSabacc * splitSeatIds.length) : sabaccPot;
    for (const seatId of splitSeatIds) {
      awardTableCredits(state, seatId, splitHand + splitSabacc);
      if (state.players[seatId]) state.players[seatId].lastAction = `Splits the pot with ${result.reason}.`;
    }
    potWon = splitHand * splitSeatIds.length;
    sabaccPotWon = splitSabacc * splitSeatIds.length;
    state.handPot = handRemainder;
    state.sabaccPot = sabaccRemainder;
  }

  state.handHistory.unshift({
    id: randomId('sab_hand'),
    round: state.round,
    winnerSeatId: result.winnerSeatId,
    winnerLabel: result.winnerSeatId ? seatLabel(session, result.winnerSeatId) : null,
    tiedSeatIds: splitSeatIds,
    reason: result.reason,
    specialWinner: result.specialWinner,
    claimsSabaccPot: result.claimsSabaccPot,
    handPot,
    sabaccPot,
    potWon,
    sabaccPotWon,
    at: now()
  });
  state.handHistory = state.handHistory.slice(0, 12);
  state.handLimitReached = Boolean(state.handLimit && safeAmount(state.round, 0) >= safeAmount(state.handLimit, 0));
  if (state.handLimitReached) {
    state.statusLabel = 'TABLE LIMIT';
    pushEvent(session, state, 'hand-limit-reached', null, `Sabacc hand limit reached after hand ${state.round}. Cash out to close the table.`, { tone: 'credits', handLimit: state.handLimit });
  }

  queueSabaccReceipt(state, {
    title: 'Sabacc Hand Receipt',
    eventType: 'sabacc-hand-receipt',
    amount: potWon + sabaccPotWon,
    lines: [
      `Hand ${state.round}: ${result.winnerSeatId ? `${seatLabel(session, result.winnerSeatId)} won` : (splitSeatIds.length ? 'Split hand' : 'No winner')}`,
      `Result: ${result.reason || 'No ranked hand'}`,
      `Hand pot paid: ${potWon}`,
      `Sabacc pot paid: ${sabaccPotWon}`,
      splitSeatIds.length ? `Split seats: ${splitSeatIds.map(id => seatLabel(session, id)).join(', ')}` : ''
    ].filter(Boolean)
  });

  if (result.winnerSeatId) {
    state.message = result.claimsSabaccPot
      ? `${seatLabel(session, result.winnerSeatId)} wins the hand and Sabacc pot with ${result.reason}.`
      : `${seatLabel(session, result.winnerSeatId)} wins the hand with ${result.reason}.`;
  } else if (splitSeatIds.length) {
    state.message = `${result.reason}. The hand pot${result.claimsSabaccPot ? ' and Sabacc pot' : ''} split between tied players.`;
  } else {
    state.message = `${result.reason || 'No one wins the hand.'} The hand pot carries forward.`;
  }
  if (state.handLimitReached) state.message = `${state.message} Hand limit ${state.handLimit} reached; cash out to settle the table.`;
  pushEvent(session, state, result.claimsSabaccPot ? 'sabacc-pot-won' : (splitSeatIds.length ? 'hand-tied' : 'hand-won'), result.winnerSeatId, state.message, { tone: result.winnerSeatId || splitSeatIds.length ? 'success' : 'neutral', potWon, sabaccPotWon, splitSeatIds, handLimitReached: state.handLimitReached });
  return state;
}

// ---- Corellian Spike - ORSL v1.1 (corellian-spike-orsl-v1.1): card actions, junk, spike redeal, void and showdown -------------------------
// Source p.2; owner rulings SAB-RD-009..016 (docs/games/sabacc-orsl-v1.1-rules-matrix.md). Every optional action is validated BEFORE any mutation.
function applyOrslCardAction(session, state, seat, player, action, payload = {}) {
  const prof = orslProfile();
  const deck = ensureCardArray(state.deck);
  const discard = ensureCardArray(state.discard);
  const cardId = String(payload.cardId || payload.cardInstanceId || '').trim();
  const handIndex = player.hand.findIndex(card => card.id === cardId);
  const finish = (lastAction, eventType, verb) => {
    attachAiDecision(player, payload);
    player.lastAction = lastAction;
    pushEvent(session, state, eventType, seat.seatId, publicCardActionMessage(seat, verb), { tone: 'draw', ai: payload.ai || null });
    completeCardAction(session, state, seat.seatId);
    return { ok: true };
  };
  if (action === 'buy-deck') {
    if (!deck.length) return { ok: false, error: 'The deck has no card to supply; choose another action.' }; // SAB-RD-016: no replacement deck
    const moved = moveCreditsToPot(session, state, seat.seatId, prof.buyDeckCost, 'handPot');
    if (!moved.ok) return moved;
    const drawn = drawSabaccCards(state.deck, 1); state.deck = ensureCardArray(drawn.deck); player.hand.push(...drawn.cards);
    return finish(`Buys a card from the deck for ${prof.buyDeckCost}.`, 'buy-deck', 'buys a card from the deck');
  }
  if (action === 'buy-discard') {
    // The print says "if the discard pile is empty, discard the top card from the deck" (ambiguous): with no discard the action is not offered.
    if (!discard.length) return { ok: false, error: 'The discard pile is empty; you cannot buy from it.' };
    const moved = moveCreditsToPot(session, state, seat.seatId, prof.buyDiscardCost, 'handPot');
    if (!moved.ok) return moved;
    player.hand.push(state.discard.pop());
    return finish(`Buys the top discard for ${prof.buyDiscardCost}.`, 'buy-discard', 'buys the top discard');
  }
  if (action === 'trade-deck') {
    if (handIndex < 0) return { ok: false, error: 'Choose a card from your hand to trade.' };
    if (!deck.length) return { ok: false, error: 'The deck has no card to supply; choose another action.' };
    const old = player.hand[handIndex];
    const drawn = drawSabaccCards(state.deck, 1); state.deck = ensureCardArray(drawn.deck);
    state.discard = [...discard, old]; // trades use the public discard pile (SAB-RD-013)
    player.hand[handIndex] = drawn.cards[0];
    return finish('Trades a card with the deck.', 'trade-deck', 'trades with the deck');
  }
  if (action === 'trade-discard') {
    if (handIndex < 0) return { ok: false, error: 'Choose a card from your hand to trade.' };
    if (!discard.length) return { ok: false, error: 'The discard pile is empty; you cannot trade with it.' };
    const old = player.hand[handIndex];
    const taken = state.discard.pop(); // take the top discard first, then discard a hand card on top of the pile
    state.discard.push(old);
    player.hand[handIndex] = taken;
    return finish('Trades a card with the discard pile.', 'trade-discard', 'trades with the discard pile');
  }
  return { ok: false, error: 'That action is not part of the ORSL ruleset. Buy or trade a card, or stand.' };
}

// Junk Your Hand (fold): the hand goes to the Junk pile and the player pays the junk penalty into the pot, never more than they hold (no negative balance).
function applyOrslJunk(session, state, seatId) {
  const player = state.players?.[seatId];
  if (!player) return { ok: true, amount: 0 };
  const penalty = Math.min(orslProfile().junkPenalty, safeAmount(player.tableCredits, 0));
  const moved = moveCreditsToPot(session, state, seatId, penalty, 'handPot');
  state.junkPile = [...ensureCardArray(state.junkPile), ...ensureCardArray(player.hand)];
  player.hand = [];
  pushEvent(session, state, 'fold-penalty', seatId, `${seatLabel(session, seatId)} junks their hand and pays ${moved.amount || 0} into the pot.`, { tone: 'credits', amount: moved.amount || 0 });
  return moved;
}

// SAB-RD-016: if a mandatory Spike redeal cannot be completed the hand is voided and this hand's contributions are refunded; a Sabacc Pot carried
// from earlier completed hands stays in place (only this hand's Sabacc ante is returned).
function voidOrslHand(session, state, reason) {
  let refundedHand = 0, refundedSabacc = 0;
  for (const seat of playableSeats(session.seats)) {
    const player = state.players?.[seat.seatId]; if (!player) continue;
    const back = safeAmount(player.handPotPaid, 0) + safeAmount(player.handSabaccPaid, 0);
    refundedHand += safeAmount(player.handPotPaid, 0); refundedSabacc += safeAmount(player.handSabaccPaid, 0);
    awardTableCredits(state, seat.seatId, back);
    player.handPotPaid = 0; player.handSabaccPaid = 0; player.roundContribution = 0;
  }
  state.handPot = Math.max(0, safeAmount(state.handPot, 0) - refundedHand);
  state.sabaccPot = Math.max(0, safeAmount(state.sabaccPot, 0) - refundedSabacc);
  state.phase = 'hand-complete'; state.statusLabel = 'HAND VOIDED'; state.activeSeatId = null; state.winnerSeatId = null; state.showdown = null;
  state.message = `${reason} The hand is voided and every contribution to it is refunded.`;
  state.handHistory.unshift({ id: randomId('sab_hand'), round: state.round, winnerSeatId: null, winnerLabel: null, tiedSeatIds: [], reason: 'Hand voided', voided: true, handPot: 0, sabaccPot: safeAmount(state.sabaccPot, 0), potWon: 0, sabaccPotWon: 0, at: now() });
  state.handHistory = state.handHistory.slice(0, 12);
  pushEvent(session, state, 'hand-voided', null, state.message, { tone: 'danger' });
  return state;
}

// ORSL Spike Phase: on doubles every player discards their hand (to the Junk pile) and is dealt a new hand of the same size.
function rollOrslSpike(session, state) {
  state.shiftRoll = rollSabaccShiftDice();
  if (!state.shiftRoll.matched) { pushEvent(session, state, 'shift-dice-safe', null, `Spike dice show ${state.shiftRoll.label}; no shift.`, { tone: 'neutral' }); return state.shiftRoll; }
  const live = activeSabaccSeatIds(session, state);
  const needed = live.reduce((n, seatId) => n + ensureCardArray(state.players[seatId].hand).length, 0);
  if (ensureCardArray(state.deck).length < needed) { voidOrslHand(session, state, 'The deck cannot supply the doubles redeal.'); return state.shiftRoll; }
  for (const seatId of live) {
    const player = state.players[seatId];
    const size = player.hand.length;
    state.junkPile = [...ensureCardArray(state.junkPile), ...player.hand];
    const drawn = drawSabaccCards(state.deck, size); state.deck = ensureCardArray(drawn.deck); player.hand = drawn.cards;
    player.lastAction = `Spike doubles: redealt ${size} card${size === 1 ? '' : 's'}.`;
  }
  updateEvaluations(state);
  pushEvent(session, state, 'spike-shift', null, `Spike dice match ${state.shiftRoll.label}; every active hand is redealt.`, { tone: 'shift' });
  return state.shiftRoll;
}

function orslDealerRelativeOrder(session, state) {
  const order = getOrder(session); const at = order.indexOf(state.dealerSeatId);
  return at < 0 ? order : [...order.slice(at + 1), ...order.slice(0, at + 1)];
}

function resolveOrslHand(session, state) {
  updateEvaluations(state);
  const live = getOrder(session).filter(seatId => state.players[seatId] && !state.players[seatId].folded);
  const handPot = safeAmount(state.handPot, 0);
  const sabaccPot = safeAmount(state.sabaccPot, 0);
  const order = orslDealerRelativeOrder(session, state);
  let settle;
  if (live.length === 1) { // everyone else junked: the last player wins the ordinary Pot at once; no qualifying showdown, so the Sabacc Pot carries (SAB-RD-014)
    settle = { winners: live, blindDraw: false, drawn: [], potShares: { [live[0]]: handPot }, sabaccShares: {}, sabaccCarried: sabaccPot, winningHand: null, deck: ensureCardArray(state.deck), byFold: true };
  } else if (!live.length) {
    settle = { winners: [], blindDraw: false, drawn: [], potShares: {}, sabaccShares: {}, sabaccCarried: sabaccPot, winningHand: null, deck: ensureCardArray(state.deck), carryHandPot: handPot };
  } else {
    settle = settleOrslShowdown({ entries: live.map(seatId => ({ seatId, cards: state.players[seatId].hand })), pot: handPot, sabaccPot, deck: ensureCardArray(state.deck), dealerRelativeOrder: order });
  }
  for (const [seatId, amount] of Object.entries(settle.potShares)) awardTableCredits(state, seatId, amount);
  for (const [seatId, amount] of Object.entries(settle.sabaccShares)) awardTableCredits(state, seatId, amount);
  const potWon = Object.values(settle.potShares).reduce((a, b) => a + b, 0);
  const sabaccPotWon = Object.values(settle.sabaccShares).reduce((a, b) => a + b, 0);
  state.handPot = safeAmount(settle.carryHandPot, 0);
  state.sabaccPot = settle.sabaccCarried;
  state.deck = settle.deck;
  state.junkPile = [...ensureCardArray(state.junkPile), ...settle.drawn.flat().map(entry => entry.card)];
  const winners = settle.winners;
  const solo = winners.length === 1 ? winners[0] : null;
  const reason = settle.byFold ? 'All other players junked their hands' : (settle.winningHand?.label || 'No ranked hand');
  state.phase = 'hand-complete'; state.statusLabel = 'SHOWDOWN'; state.activeSeatId = null; state.winnerSeatId = solo;
  state.showdown = { id: randomId('showdown'), at: now(), revealStartedAt: now(), revealedSeatIds: settle.byFold ? [] : live, reason, tiedSeatIds: winners.length > 1 ? winners : [], winnerSeatId: solo, blindDraw: Boolean(settle.blindDraw) };
  for (const seatId of winners) if (state.players[seatId]) { state.players[seatId].wins = safeAmount(state.players[seatId].wins, 0) + 1; state.players[seatId].lastAction = sabaccPotWon ? `Wins the pot and the Sabacc Pot with ${reason}.` : `Wins the pot with ${reason}.`; }
  state.handHistory.unshift({ id: randomId('sab_hand'), round: state.round, winnerSeatId: solo, winnerLabel: solo ? seatLabel(session, solo) : null, tiedSeatIds: winners.length > 1 ? winners : [], reason, specialWinner: Boolean(settle.winningHand?.named), claimsSabaccPot: sabaccPotWon > 0, handPot, sabaccPot, potWon, sabaccPotWon, blindDraw: Boolean(settle.blindDraw), at: now() });
  state.handHistory = state.handHistory.slice(0, 12);
  state.handLimitReached = Boolean(state.handLimit && safeAmount(state.round, 0) >= safeAmount(state.handLimit, 0));
  if (state.handLimitReached) { state.statusLabel = 'TABLE LIMIT'; pushEvent(session, state, 'hand-limit-reached', null, `Sabacc hand limit reached after hand ${state.round}. Cash out to close the table.`, { tone: 'credits', handLimit: state.handLimit }); }
  queueSabaccReceipt(state, { title: 'Sabacc Hand Receipt', eventType: 'sabacc-hand-receipt', amount: potWon + sabaccPotWon, lines: [
    `Hand ${state.round}: ${solo ? `${seatLabel(session, solo)} won` : (winners.length ? 'Split hand' : 'No winner')}`, `Result: ${reason}`, `Hand pot paid: ${potWon}`, `Sabacc pot paid: ${sabaccPotWon}`,
    settle.blindDraw ? 'Decided by blind draw.' : '' ].filter(Boolean) });
  state.message = solo ? `${seatLabel(session, solo)} wins the hand${sabaccPotWon ? ' and the Sabacc Pot' : ''} with ${reason}.` : (winners.length ? `${reason}. The pot is split between tied players.` : 'No one wins the hand.');
  if (state.handLimitReached) state.message = `${state.message} Hand limit ${state.handLimit} reached; cash out to settle the table.`;
  pushEvent(session, state, sabaccPotWon ? 'sabacc-pot-won' : (winners.length > 1 ? 'hand-tied' : 'hand-won'), solo, state.message, { tone: 'success' });
  return state;
}

function advanceTurn(session, state, fromSeatId) {
  updateEvaluations(state);
  if (canResolveSabaccHand(session, state)) return resolveHand(session, state);
  if (state.phase === 'drawing' && hasCardRoundClosed(session, state)) return openBettingRound(session, state, `Sabacc card round ${state.cardRound} complete.`);
  const next = nextSeatId(session, state, fromSeatId);
  if (!next) return resolveHand(session, state);
  state.activeSeatId = next;
  state.message = `${seatLabel(session, next)} is deciding whether to draw, trade${state.marketEnabled ? ', use the market' : ''}, stand/pass, or fold.`;
  return state;
}

async function persist(session, state, status = 'active', logEntry = null) {
  return GameSessionStore.upsertSession({ ...session, status, gameState: state, log: [...(session.log ?? []), logEntry].filter(Boolean) });
}

function chooseAiBettingAction(session, state, seat) {
  const player = state.players?.[seat.seatId];
  const evaluation = player?.evaluation || evaluateSabaccHand(player?.hand || []);
  const profile = buildSabaccAiProfile(seat.aiProfile || seat.aiDifficulty || 'medium');
  // SAB-AI-006: a GM-controlled seat never bets autonomously (same boundary as the card phase).
  if (profile.gmControlled) return { type: 'check', gmControlled: true };
  const currentBet = safeAmount(state.betting?.currentBet, 0);
  const paid = bettingContribution(state, seat.seatId);
  const toCall = Math.max(0, currentBet - paid);
  const minRaise = safeAmount(state.betting?.minRaise, safeAmount(state.ante, 5));
  const tableCredits = safeAmount(player?.tableCredits, 0);
  const strong = evaluation.specialWinner || Number(evaluation.distance || 99) <= 1 || Number(evaluation.rank || 0) >= 700000000;
  const weak = !evaluation.canWin || Number(evaluation.distance || 99) >= 7;
  const reckless = ['reckless', 'aggressive', 'showboat', 'desperate'].includes(profile.personality);
  const deceptive = ['deceptive', 'opportunist', 'showboat'].includes(profile.personality);
  const pressureBet = Math.min(tableCredits, Math.max(minRaise, Math.floor(tableCredits * 0.18)));
  // Owner ruling 2026-11-29: bluffing is ordinary play and is allowed in every fairness mode.
  const bluffWindow = deceptive && !weak && !strong && Math.random() < (profile.difficulty === 'grandmaster' ? 0.22 : 0.12);
  if (currentBet <= 0) {
    if ((strong || reckless || bluffWindow) && tableCredits >= minRaise) return { type: 'bet', amount: bluffWindow ? pressureBet : minRaise, ai: { action: 'bet', reason: bluffWindow ? 'Applies personality-driven bluff pressure.' : 'Opens the betting round from a playable hand.', samples: 0, fairness: profile.fairness, personality: profile.personality } };
    return { type: 'check', ai: { action: 'check', reason: 'Checks behind with no live bet.', samples: 0, fairness: profile.fairness, personality: profile.personality } };
  }
  if (toCall <= 0) return { type: 'check', ai: { action: 'check', reason: 'No additional stake required.', samples: 0 } };
  if (weak && !reckless && toCall > Math.max(minRaise, tableCredits / 3)) return { type: 'fold', ai: { action: 'fold', reason: 'Folds a weak hand against pressure.', samples: 0, fairness: profile.fairness, personality: profile.personality } };
  if (strong && tableCredits >= toCall + minRaise && ['hard', 'pro', 'grandmaster'].includes(profile.difficulty)) return { type: 'raise', amount: minRaise, ai: { action: 'raise', reason: 'Raises with a strong Sabacc holding.', samples: 0, fairness: profile.fairness, personality: profile.personality } };
  if (!strong && deceptive && tableCredits >= toCall + minRaise && Math.random() < 0.1) return { type: 'raise', amount: minRaise, ai: { action: 'raise', reason: 'Runs a deceptive raise against table pressure.', samples: 0, fairness: profile.fairness, personality: profile.personality } };
  if (tableCredits >= toCall) return { type: 'call-bet', ai: { action: 'call', reason: 'Calls the live bet.', samples: 0, fairness: profile.fairness, personality: profile.personality } };
  return { type: 'fold', ai: { action: 'fold', reason: 'Cannot cover the live bet.', samples: 0, fairness: profile.fairness, personality: profile.personality } };
}

async function processAi(session, state) {
  let guard = 0;
  while (['betting', 'drawing'].includes(state.phase) && state.activeSeatId && guard < 40) {
    guard += 1;
    const seat = findSeat(session, state.activeSeatId);
    if (!isAutomatedSeat(seat)) break;
    const player = state.players[seat.seatId];
    const aiProfile = seat.aiProfile || seat.aiDifficulty || 'medium';
    const choice = isOrsl(state)
      ? (() => { const obs = buildOrslObservation(session, state, seat.seatId); const profile = buildSabaccAiProfile(aiProfile); return state.phase === 'betting' ? chooseOrslBetting(obs, profile) : chooseOrslCardAction(obs, profile); })()
      : (state.phase === 'betting'
        ? chooseAiBettingAction(session, state, seat)
        : SabaccAi.chooseAction({ player, state, aiProfile }));
    if (choice?.gmControlled) break;
    maybeAuditAiDecision(session, state, seat, choice);
    let result = applyActionToState(session, state, seat, choice.type, choice);
    if (!result?.ok) {
      // SAB-AI-005: a rejected proposal is never resubmitted. Try one deterministic engine-legal fallback; if that is also
      // rejected, stop this automated turn rather than spin the guard (no state was mutated by a rejected action).
      const fallbackType = state.phase === 'betting'
        ? (choice.type === 'fold' ? null : 'fold')
        : (choice.type === 'stand' ? 'fold' : (safeAmount(player?.hand?.length, 0) >= SABACC_MIN_HAND_SIZE ? 'stand' : 'draw-card'));
      result = fallbackType ? applyActionToState(session, state, seat, fallbackType, { ai: { action: fallbackType, reason: 'Fallback after the first choice was rejected.', samples: 0 } }) : result;
      if (!result?.ok) {
        console.warn?.('SWSE Sabacc AI | automated action rejected, stopping this turn', { seatId: seat.seatId, phase: state.phase, action: choice.type, error: result?.error });
        break;
      }
    }
  }
  return { session, state };
}

function applyBettingActionToState(session, state, seat, action, payload = {}) {
  const player = state.players?.[seat.seatId];
  if (!player) return { ok: false, error: 'Sabacc player missing.' };
  if (state.phase !== 'betting') return { ok: false, error: 'This Sabacc table is not in a betting round.' };
  if (state.activeSeatId !== seat.seatId) return { ok: false, error: 'It is not this seat\'s betting turn.' };
  if (player.folded || player.bombedOut) return { ok: false, error: 'This Sabacc seat is already out of the hand.' };
  state.betting ??= { currentBet: 0, minBet: safeAmount(state.ante, 5), minRaise: safeAmount(state.ante, 5), actedSeatIds: [], contributions: {} };
  state.betting.actedSeatIds = Array.from(new Set([...(state.betting.actedSeatIds || []), seat.seatId]));
  state.betting.contributions ??= {};
  const currentBet = safeAmount(state.betting.currentBet, 0);
  const paid = bettingContribution(state, seat.seatId);
  const toCall = Math.max(0, currentBet - paid);
  const amount = safeAmount(payload.amount, 0);

  if (isOrsl(state) && ['bet', 'call-bet', 'raise'].includes(action)) {
    // SAB-RD-016: no all-in or partial calls. A player who cannot call must junk; no bet may leave less than the junk penalty to pay.
    const penalty = orslProfile().junkPenalty; const credits = safeAmount(player.tableCredits, 0);
    const outlay = action === 'call-bet' ? toCall : (action === 'raise' ? toCall + (amount || safeAmount(state.betting.minRaise, 1)) : (amount || safeAmount(state.betting.minBet, 1)));
    if (action === 'call-bet' && toCall > 0 && credits < toCall) return { ok: false, error: `You cannot cover the bet of ${toCall}; you must junk your hand.` };
    if (credits - outlay < penalty) return { ok: false, error: `ORSL has no all-in: keep ${penalty} credits for the junk penalty, or junk your hand.` };
  }

  if (action === 'check') {
    if (toCall > 0) return { ok: false, error: `You must call ${toCall}, raise, or fold.` };
    player.lastAction = 'Checks.';
    pushEvent(session, state, 'check', seat.seatId, `${seat.displayName} checks.`, { tone: 'credits', ai: payload.ai || null });
    advanceBetting(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'bet') {
    const bet = amount || safeAmount(state.betting.minBet, 1);
    if (currentBet > 0) return { ok: false, error: 'There is already a live bet. Call or raise instead.' };
    if (bet < safeAmount(state.betting.minBet, 1)) return { ok: false, error: `Minimum Sabacc bet is ${state.betting.minBet}.` };
    const moved = moveCreditsToPot(session, state, seat.seatId, bet, 'handPot');
    if (!moved.ok) return moved;
    state.betting.currentBet = bet;
    state.betting.contributions[seat.seatId] = bet;
    state.betting.lastAggressorSeatId = seat.seatId;
    player.lastAction = `Bets ${bet} credits.`;
    pushEvent(session, state, 'bet', seat.seatId, `${seat.displayName} bets ${bet}.`, { tone: 'credits', amount: bet, ai: payload.ai || null });
    advanceBetting(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'call-bet') {
    if (toCall <= 0) return { ok: false, error: 'There is no live bet to call.' };
    const moved = moveCreditsToPot(session, state, seat.seatId, toCall, 'handPot');
    if (!moved.ok) return moved;
    state.betting.contributions[seat.seatId] = paid + toCall;
    player.lastAction = `Calls ${toCall} credits.`;
    pushEvent(session, state, 'call-bet', seat.seatId, `${seat.displayName} calls ${toCall}.`, { tone: 'credits', amount: toCall, ai: payload.ai || null });
    advanceBetting(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'raise') {
    const raiseBy = amount || safeAmount(state.betting.minRaise, 1);
    if (currentBet <= 0) return { ok: false, error: 'Open the betting with Bet, not Raise.' };
    if (raiseBy < safeAmount(state.betting.minRaise, 1)) return { ok: false, error: `Minimum raise is ${state.betting.minRaise}.` };
    const total = toCall + raiseBy;
    const moved = moveCreditsToPot(session, state, seat.seatId, total, 'handPot');
    if (!moved.ok) return moved;
    state.betting.currentBet = currentBet + raiseBy;
    state.betting.contributions[seat.seatId] = paid + total;
    state.betting.lastAggressorSeatId = seat.seatId;
    state.betting.actedSeatIds = [seat.seatId];
    player.lastAction = `Raises by ${raiseBy} credits.`;
    pushEvent(session, state, 'raise', seat.seatId, `${seat.displayName} raises by ${raiseBy}.`, { tone: 'credits', amount: raiseBy, ai: payload.ai || null });
    advanceBetting(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'fold') {
    if (isOrsl(state)) applyOrslJunk(session, state, seat.seatId); else applySabaccFoldPenalty(session, state, seat.seatId);
    player.folded = true;
    player.lastAction = 'Folds out of the betting round.';
    pushEvent(session, state, 'fold', seat.seatId, `${seat.displayName} folds.`, { tone: 'danger', ai: payload.ai || null });
    advanceBetting(session, state, seat.seatId);
    return { ok: true };
  }

  return { ok: false, error: 'Unknown Sabacc betting action.' };
}

function applyActionToState(session, state, seat, action, payload = {}) {
  const player = state.players?.[seat.seatId];
  if (!player) return { ok: false, error: 'Sabacc player missing.' };
  if (action === 'start-hand') {
    if (!['ready', 'hand-complete'].includes(state.phase)) return { ok: false, error: 'A Sabacc hand is already in progress.' };
    if (state.handLimitReached || (state.handLimit && safeAmount(state.round, 0) >= safeAmount(state.handLimit, 0))) return { ok: false, error: 'This Sabacc table has reached its hand limit. Cash out to close the table.' };
    beginHand(session, state);
    return { ok: true };
  }
  if (['check', 'bet', 'call-bet', 'raise'].includes(action) || (action === 'fold' && state.phase === 'betting')) return applyBettingActionToState(session, state, seat, action, payload);
  if (state.phase !== 'drawing') return { ok: false, error: 'This Sabacc hand is not accepting card actions.' };
  if (state.activeSeatId !== seat.seatId) return { ok: false, error: 'It is not this seat\'s Sabacc turn.' };
  if (player.called || player.folded || player.bombedOut) return { ok: false, error: 'This Sabacc seat has already finished the hand.' };
  player.hand = ensureCardArray(player.hand);
  if (isOrsl(state) && !['stand', 'call-hand'].includes(action)) return applyOrslCardAction(session, state, seat, player, action, payload);

  if (action === 'draw-card') {
    if (!canDrawSabaccCard(player)) return { ok: false, error: `A Sabacc hand cannot hold more than ${SABACC_MAX_HAND_SIZE} cards.` };
    const card = drawSabaccCardForState(state);
    player.hand.push(card);
    attachAiDecision(player, payload);
    player.lastAction = 'Draws a card.';
    pushEvent(session, state, 'draw-card', seat.seatId, publicCardActionMessage(seat, 'draws'), { tone: 'draw', ai: payload.ai || null });
    completeCardAction(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'discard-card') {
    return { ok: false, error: 'Standalone discarding is not legal at this Sabacc table. Trade with the deck or market instead.' };
  }

  if (action === 'shift-card') {
    const cardId = String(payload.cardId || payload.cardInstanceId || '');
    const index = player.hand.findIndex(card => card.id === cardId);
    if (index < 0) return { ok: false, error: 'Card not found in hand.' };
    const old = player.hand[index];
    state.discard = ensureCardArray(state.discard);
    state.discard.push(old);
    const replacement = drawSabaccCardForState(state);
    player.hand[index] = {
      ...replacement,
      id: old.id,
      shiftedFrom: { catalogId: old.catalogId, label: old.label, value: old.value },
      shiftedAt: now()
    };
    attachAiDecision(player, payload);
    player.lastAction = 'Trades a card with the deck.';
    pushEvent(session, state, 'shift-card', seat.seatId, publicCardActionMessage(seat, 'trades with the deck'), { tone: 'shift', ai: payload.ai || null });
    completeCardAction(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'buy-market-card') {
    if (!state.marketEnabled) return { ok: false, error: 'The Holopad Casino Market house rule is disabled for this table.' };
    if (!canDrawSabaccCard(player)) return { ok: false, error: `A Sabacc hand cannot hold more than ${SABACC_MAX_HAND_SIZE} cards.` };
    const slotId = String(payload.slotId || '').trim();
    const slot = (state.market || []).find(entry => entry.id === slotId);
    if (!slot?.card) return { ok: false, error: 'Market card not found.' };
    const moved = moveCreditsToPot(session, state, seat.seatId, safeAmount(slot.cost, 0), 'handPot');
    if (!moved.ok) return moved;
    const isLastCardActor = safeAmount(state.cardRound, 1) >= 3 && activeCardSeatIds(session, state).filter(id => id !== seat.seatId).length === 0;
    const taken = refillMarketSlot(state, slotId, Boolean(slot.replaceAfterTake) && !isLastCardActor);
    player.hand.push(taken.card);
    attachAiDecision(player, payload);
    player.lastAction = `Purchases the ${taken.label} card.`;
    pushEvent(session, state, 'buy-market-card', seat.seatId, `${seat.displayName} purchases the ${taken.label}.`, { tone: 'credits', ai: payload.ai || null });
    completeCardAction(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'trade-market-card') {
    if (!state.marketEnabled) return { ok: false, error: 'The Holopad Casino Market house rule is disabled for this table.' };
    const cardId = String(payload.cardId || payload.cardInstanceId || '').trim();
    const slotId = String(payload.slotId || '').trim();
    const index = player.hand.findIndex(card => card.id === cardId);
    const slot = (state.market || []).find(entry => entry.id === slotId);
    if (index < 0) return { ok: false, error: 'Card not found in hand.' };
    if (!slot?.card) return { ok: false, error: 'Market card not found.' };
    const moved = moveCreditsToPot(session, state, seat.seatId, safeAmount(slot.cost, 0), 'handPot');
    if (!moved.ok) return moved;
    const old = player.hand[index];
    state.discard.push(old);
    const isLastCardActor = safeAmount(state.cardRound, 1) >= 3 && activeCardSeatIds(session, state).filter(id => id !== seat.seatId).length === 0;
    const taken = refillMarketSlot(state, slotId, Boolean(slot.replaceAfterTake) && !isLastCardActor);
    player.hand[index] = taken.card;
    attachAiDecision(player, payload);
    player.lastAction = `Trades with the ${taken.label} card.`;
    pushEvent(session, state, 'trade-market-card', seat.seatId, `${seat.displayName} trades with the ${taken.label}.`, { tone: 'shift', ai: payload.ai || null });
    completeCardAction(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'call-hand' || action === 'stand') {
    updateEvaluations(state);
    if (player.hand.length < SABACC_MIN_HAND_SIZE) return { ok: false, error: `You need at least ${SABACC_MIN_HAND_SIZE} cards to stand in Sabacc.` };
    player.called = true;
    player.cardActionRound = safeAmount(state.cardRound, 1);
    attachAiDecision(player, payload);
    player.lastAction = 'Passes/stands for this card round.';
    pushEvent(session, state, 'stand', seat.seatId, `${seat.displayName} passes/stands.`, { tone: 'stand', ai: payload.ai || null });
    updateEvaluations(state);
    advanceTurn(session, state, seat.seatId);
    return { ok: true };
  }

  if (action === 'fold') {
    applySabaccFoldPenalty(session, state, seat.seatId);
    player.folded = true;
    player.cardActionRound = safeAmount(state.cardRound, 1);
    attachAiDecision(player, payload);
    player.lastAction = 'Folds out of the hand.';
    pushEvent(session, state, 'fold', seat.seatId, `${seat.displayName} folds.`, { tone: 'danger', ai: payload.ai || null });
    advanceTurn(session, state, seat.seatId);
    return { ok: true };
  }

  return { ok: false, error: 'Unknown Sabacc action.' };
}

function tableCreditBalances(session, state) {
  const balances = {};
  for (const seat of playableSeats(session.seats)) {
    if (isAutomatedSeat(seat) || !seat.actorId) continue;
    balances[seat.seatId] = safeAmount(state.players?.[seat.seatId]?.tableCredits, 0);
  }
  return balances;
}

function buildWagerProfileForSabacc(rulesMode, creditBuyIn) {
  const settings = getGameSettingsSnapshot();
  const normalizedBuyIn = safeAmount(creditBuyIn, 0);
  const safeRulesMode = rulesMode === 'wagered' && settings.allowWagers && settings.allowCreditWagers && normalizedBuyIn > 0 ? 'wagered' : 'republic-senate';
  const capped = Math.min(normalizedBuyIn, safeAmount(settings.maxCreditWager, normalizedBuyIn) || normalizedBuyIn);
  return {
    rulesMode: safeRulesMode,
    wagerProfile: safeRulesMode === 'wagered'
      ? GameCreditEscrowService.buildCreditWagerProfile({ buyIn: capped, houseStake: capped })
      : { mode: 'none' },
    creditBuyIn: capped
  };
}

export class SabaccEngine {
  static getState(session = {}) { return ensureState(session); }

  static findSeatForActor(session = {}, actor = null, participantId = null) {
    const userId = currentUserId();
    const preferred = participantId || participantIdForActor(actor);
    return playableSeats(session.seats).find(seat => {
      if (preferred && seat.recipientId === preferred) return true;
      if (actor?.id && seat.actorId === actor.id) return true;
      if (userId && seat.userId === userId) return true;
      return false;
    }) ?? null;
  }

  static async createSoloAiSession({ actor, actorId = null, title = '', sessionId = null, requesterId = null, rulesMode = 'republic-senate', creditBuyIn = 0, handLimit = 0, marketEnabled = true, sabaccVariant = '' } = {}) {
    const variantCheck = validateNewSabaccRuleset(sabaccVariant);
    if (!variantCheck.ok) { ui.notifications?.warn?.(variantCheck.error); return { ok: false, error: variantCheck.error }; }
    const resolvedActor = actor || (actorId ? game.actors?.get?.(actorId) : null);
    const resolvedSessionId = sessionId || `game_${globalThis.foundry?.utils?.randomID?.(12) || Math.random().toString(36).slice(2, 14)}`;
    if (!game?.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('create-solo-sabacc', { actorId: resolvedActor?.id ?? actorId ?? null, title, sessionId: resolvedSessionId, rulesMode, creditBuyIn, sabaccVariant, handLimit: normalizeSabaccHandLimit(handLimit), marketEnabled: normalizeSabaccMarketEnabled(marketEnabled) });
      return { pending: true, requestId, sessionId: resolvedSessionId };
    }
    const requester = requesterId ? game.users?.get?.(requesterId) : game?.user;
    const userId = requesterId || currentUserId();
    const hostRecipientId = requester?.isGM ? `gm:${userId}` : `player:${userId}`;
    const settings = getGameSettingsSnapshot();
    const wager = buildWagerProfileForSabacc(rulesMode, creditBuyIn);
    const requestedFairness = settings.defaultAiFairness || 'fair';
    const safeFairness = requestedFairness === 'cheating' && (!settings.allowCheatingAi || settings.requireGmApprovalForCheatingAi)
      ? 'fair'
      : (requestedFairness === 'houseEdge' && !settings.allowHouseEdgeAi ? 'fair' : requestedFairness);
    const generated = await GameOpponentProfileService.buildPazaakAiOpponentProfile({ difficulty: settings.defaultAiDifficulty || 'medium', fairness: safeFairness, personality: settings.defaultAiPersonality || 'random' });
    const aiProfile = buildSabaccAiProfile(generated);
    const hostSeat = { seatId: 'seat_host', type: requester?.isGM ? 'gm' : 'player', userId, actorId: resolvedActor?.id ?? actorId ?? null, recipientId: hostRecipientId, displayName: actorDisplay(resolvedActor), avatar: actorImg(resolvedActor), status: 'host' };
    const aiSeat = { seatId: 'seat_ai', type: 'ai', userId: null, actorId: null, recipientId: null, displayName: aiProfile.name || 'Sabacc Dealer Droid', avatar: 'icons/commodities/tech/cog-bronze.webp', status: 'accepted', profession: aiProfile.profession || '', tableFact: aiProfile.tableFact || '', aiProfile, aiDifficulty: aiProfile.difficulty, aiFairness: aiProfile.fairness, aiPersonality: aiProfile.personality };
    let shell = { id: resolvedSessionId, gameId: 'sabacc', title: title || `${actorDisplay(resolvedActor)} at the Sabacc Table`, status: 'active', authorityMode: wager.rulesMode === 'wagered' ? 'gm' : 'host', hostUserId: userId, hostActorId: resolvedActor?.id ?? actorId ?? null, seats: [hostSeat, aiSeat], rulesMode: wager.rulesMode, wagerProfile: wager.wagerProfile, prizeProfile: { enabled: false }, escrow: {}, metadata: { createdBy: hostRecipientId, mode: 'solo-ai', sabaccAnte: variantCheck.ruleset.ante || 10, sabaccPotAnte: variantCheck.ruleset.sabaccAnte || 5, creditBuyIn: wager.creditBuyIn, sabaccVariant: variantCheck.id, sabaccHandLimit: normalizeSabaccHandLimit(handLimit), sabaccMarketEnabled: normalizeSabaccMarketEnabled(marketEnabled), aiProfile }, log: [sessionLogEntry('solo-ai-sabacc-created', hostRecipientId)] };
    shell.gameState = ensureState(shell);
    if (GameCreditEscrowService.isCreditWager(shell)) {
      const escrowed = await GameCreditEscrowService.prepareEscrow(shell, { by: hostRecipientId });
      shell = escrowed.session || shell;
      if (!escrowed.ok) return shell;
    } else {
      shell = await GameSessionStore.upsertSession(shell);
    }
    const state = ensureState(shell);
    beginHand(shell, state);
    await processAi(shell, state);
    const receipts = drainSabaccReceipts(state);
    shell.gameState = state;
    const updated = await GameSessionStore.upsertSession(shell);
    await emitSabaccReceipts(updated, receipts);
    GameNotificationService.emitSessionUpdated(updated, { sabaccPhase: updated.gameState?.phase, action: 'create-solo-sabacc' });
    return updated;
  }

  static async submitAction({ sessionId, seatId, action, payload = {}, actorId = null, requesterId = null } = {}) {
    if (!game?.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('sabacc-action', { sessionId, seatId, action, payload, actorId, requesterId });
      return { pending: true, requestId, sessionId };
    }
    const session = GameSessionStore.getSession(sessionId);
    if (!session || session.gameId !== 'sabacc') return { ok: false, error: 'Sabacc session not found.' };
    const state = ensureState(session);
    const normalized = String(action || '').trim();
    if (normalized === 'cancel-session') {
      state.phase = 'cancelled';
      state.statusLabel = 'CANCELLED';
      state.activeSeatId = null;
      state.message = payload.reason || 'The Sabacc table was cancelled.';
      pushEvent(session, state, 'session-cancelled', null, state.message, { tone: 'danger' });
      let updated = await persist(session, state, 'cancelled', sessionLogEntry('sabacc-cancelled', requesterId || currentUserId(), { reason: state.message }));
      if (GameCreditEscrowService.isCreditWager(updated) && ['escrowed', 'payout-failed'].includes(updated.escrow?.credits?.status)) {
        const refunded = await GameCreditEscrowService.refundSession(updated, state.message);
        updated = refunded.session || updated;
      }
      GameNotificationService.emitSessionUpdated(updated, { sabaccPhase: updated.gameState?.phase, action: 'sabacc-cancel-session' });
      return { ok: true, session: updated };
    }
    if (normalized === 'cash-out') {
      if (['betting', 'drawing', 'dealing'].includes(state.phase)) return { ok: false, error: 'Finish the current Sabacc hand before cashing out.' };
      state.phase = 'complete';
      state.statusLabel = 'COMPLETE';
      state.activeSeatId = null;
      state.message = 'Sabacc table closed. Table credits are being cashed out.';
      const balances = tableCreditBalances(session, state);
      pushEvent(session, state, 'cash-out', null, state.message, { tone: 'credits', balances });
      queueSabaccReceipt(state, {
        title: 'Sabacc Table Cash-Out',
        eventType: 'sabacc-cashout-receipt',
        lines: Object.entries(balances).map(([id, amount]) => `${seatLabel(session, id)} cashed out ${amount} table credits`)
      });
      const receipts = drainSabaccReceipts(state);
      let updated = await persist(session, state, 'complete', sessionLogEntry('sabacc-cash-out', requesterId || currentUserId(), { balances }));
      if (GameCreditEscrowService.isCreditWager(updated)) {
        const settled = await GameCreditEscrowService.settleTableCreditBalances(updated, { balances: tableCreditBalances(updated, state), reason: `${updated.title || 'Sabacc'} table-credit cashout` });
        updated = settled.session || updated;
      }
      await emitSabaccReceipts(updated, receipts);
      GameNotificationService.emitSessionUpdated(updated, { sabaccPhase: updated.gameState?.phase, action: 'sabacc-cash-out' });
      return { ok: true, session: updated };
    }
    if (normalized === 'next-hand') {
      if (!['ready', 'hand-complete'].includes(state.phase)) return { ok: false, error: 'A Sabacc hand is already in progress.' };
      if (state.handLimitReached || (state.handLimit && safeAmount(state.round, 0) >= safeAmount(state.handLimit, 0))) return { ok: false, error: 'This Sabacc table has reached its hand limit. Cash out to close the table.' };
      beginHand(session, state);
      await processAi(session, state);
      const receipts = drainSabaccReceipts(state);
      const updated = await persist(session, state, 'active', sessionLogEntry('sabacc-next-hand', requesterId || currentUserId()));
      await emitSabaccReceipts(updated, receipts);
      GameNotificationService.emitSessionUpdated(updated, { sabaccPhase: updated.gameState?.phase, action: 'sabacc-next-hand' });
      return { ok: true, session: updated };
    }
    const seat = findSeat(session, seatId);
    if (!seat) return { ok: false, error: 'Sabacc seat not found.' };
    const result = applyActionToState(session, state, seat, normalized, payload || {});
    if (!result.ok) return result;
    await processAi(session, state);
    const receipts = drainSabaccReceipts(state);
    const status = state.phase === 'complete' ? 'complete' : 'active';
    let updated = await persist(session, state, status, sessionLogEntry(`sabacc-${normalized}`, seat.recipientId || seat.seatId, { seatId: seat.seatId }));
    await emitSabaccReceipts(updated, receipts);
    GameNotificationService.emitSessionUpdated(updated, { sabaccPhase: updated.gameState?.phase, action: `sabacc-${normalized}` });
    return { ok: true, session: updated };
  }
}
