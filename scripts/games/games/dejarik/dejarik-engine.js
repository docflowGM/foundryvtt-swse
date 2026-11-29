import { GameSessionStore } from '../../game-session-store.js';
import { GameNotificationService } from '../../game-notification-service.js';
import { getGameSettingsSnapshot } from '../../game-settings.js';
import { GameOpponentProfileService } from '../../game-opponent-profile-service.js';
import { HolonetSocketService } from '/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-socket-service.js';
import { buildDejarikBoard, defaultStartingSpaces } from './dejarik-board.js';
import { DEJARIK_PIECES, defaultDejarikTeam, getDejarikPiece } from './dejarik-pieces.js';
import { canAttackPiece, canMovePiece, dejarikRulesModeLabel, legalAttackTargets, legalMoveSpaceIds, normalizeDejarikRulesMode, resolveDejarikAttack, winnerSeatId, dejarikOutcome } from './dejarik-rules.js';
import { DejarikAi, chooseDejarikAiTeam } from './dejarik-ai.js';
import { buildGameAiProfile } from '../../ai/game-ai-profile-service.js';

function clone(value) { if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value); return JSON.parse(JSON.stringify(value ?? null)); }
function randomId(prefix = 'dej') { return `${prefix}_${globalThis.foundry?.utils?.randomID?.(8) || Math.random().toString(36).slice(2, 10)}`; }
function now() { return Date.now(); }
function currentUserId() { return game?.user?.id ?? null; }
function actorDisplay(actor) { return actor?.name || game?.user?.name || 'Player'; }
function actorImg(actor) { return actor?.img || 'icons/svg/mystery-man.svg'; }
function participantIdForActor(actor) { return game?.user?.isGM ? `gm:${game.user.id}` : `player:${game?.user?.id ?? 'unknown'}`; }
function isAutomatedSeat(seat = {}) { return seat.type === 'ai' || seat.type === 'npc' || seat.aiProfile; }
function playableSeats(seats = []) { return (Array.isArray(seats) ? seats : []).filter(seat => !seat.spectator && !['declined', 'cancelled'].includes(seat.status)); }
function seatLabel(session, seatId) { return playableSeats(session.seats).find(seat => seat.seatId === seatId)?.displayName || 'Unknown Seat'; }
function getOrder(session = {}) { return playableSeats(session.seats).map(seat => seat.seatId).filter(Boolean); }
function findSeat(session, seatId) { return playableSeats(session.seats).find(seat => seat.seatId === seatId) ?? null; }
function sessionLogEntry(type, by, data = {}) { return { id: randomId('log'), at: now(), type, by: by ?? null, data }; }
function requestedDejarikRulesMode(session = {}) { return normalizeDejarikRulesMode(session.metadata?.dejarikRulesMode || session.dejarikRulesMode || session.rulesMode); }


function allowedDejarikMonsterIds(session = {}, state = {}) {
  const fromState = Array.isArray(state.draft?.allowedMonsterIds) ? state.draft.allowedMonsterIds : [];
  const fromMeta = Array.isArray(session.metadata?.allowedDejarikMonsterIds) ? session.metadata.allowedDejarikMonsterIds : [];
  const allowed = (fromState.length ? fromState : fromMeta.length ? fromMeta : DEJARIK_PIECES.map(piece => piece.id))
    .map(id => String(id || '').trim())
    .filter(id => DEJARIK_PIECES.some(piece => piece.id === id));
  return Array.from(new Set(allowed));
}

function normalizeMonsterSelection(ids = [], allowed = []) {
  const allowedSet = new Set(allowedDejarikMonsterIds({ metadata: { allowedDejarikMonsterIds: allowed } }, { draft: { allowedMonsterIds: allowed } }));
  const selected = [];
  for (const id of (Array.isArray(ids) ? ids : [ids])) {
    const safe = String(id || '').trim();
    if (!safe || !allowedSet.has(safe) || selected.includes(safe)) continue;
    selected.push(safe);
    if (selected.length >= 4) break;
  }
  return selected;
}

function randomDejarikTeam(allowed = [], avoid = []) {
  const pool = allowedDejarikMonsterIds({ metadata: { allowedDejarikMonsterIds: allowed } }, { draft: { allowedMonsterIds: allowed } });
  const avoidSet = new Set((Array.isArray(avoid) ? avoid : []).map(String));
  const preferred = pool.filter(id => !avoidSet.has(id));
  const source = preferred.length >= 4 ? preferred : pool;
  const shuffled = [...source];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, 4);
}

function buildDraftState(session = {}, rulesMode = requestedDejarikRulesMode(session)) {
  const seats = playableSeats(session.seats).slice(0, 2);
  const allowedMonsterIds = allowedDejarikMonsterIds(session);
  const playerSeatId = seats.find(seat => !isAutomatedSeat(seat))?.seatId || seats[0]?.seatId || null;
  return {
    engine: 'dejarik',
    version: 4,
    rulesMode,
    rulesModeLabel: dejarikRulesModeLabel(rulesMode),
    actionModel: rulesMode === 'classic-holochess' ? 'classic-two-action-foundation' : 'single-action',
    phase: 'draft',
    statusLabel: 'DRAFTING',
    board: buildDejarikBoard(),
    activeSeatId: playerSeatId,
    initiativeSeatId: playerSeatId,
    pieces: {},
    draft: {
      playerSeatId,
      allowedMonsterIds,
      selectedMonsterIds: [],
      requiredCount: 4,
      aiSeatId: seats.find(seat => isAutomatedSeat(seat))?.seatId || seats.find(seat => seat.seatId !== playerSeatId)?.seatId || null
    },
    eventLog: [],
    winnerSeatId: null,
    message: 'Choose four holomonsters to deploy to the Dejarik board.'
  };
}

// DJ-RD-007 (owner-approved 2026-11-29): in Skirmish PvP each human drafts and deploys their OWN team; nobody is handed a randomly built one.
// Classic (random 4/4 split) and solo-vs-AI keep their own flows.
function isSkirmishPvp(session = {}, state = {}) {
  if (normalizeDejarikRulesMode(state.rulesMode) === 'classic-holochess') return false;
  const seats = playableSeats(session.seats).slice(0, 2);
  return seats.length === 2 && seats.every(seat => !isAutomatedSeat(seat));
}
function pvpSelection(state, seatId) { return Array.isArray(state.draft?.selectionsBySeat?.[seatId]) ? state.draft.selectionsBySeat[seatId] : []; }

function deployPvpTeam(session, state, seat, selected) {
  const order = getOrder(session).slice(0, 2);
  state.draft.readySeatIds = Array.isArray(state.draft.readySeatIds) ? state.draft.readySeatIds : [];
  if (state.draft.readySeatIds.includes(seat.seatId)) return { ok: true }; // a duplicate deploy is idempotent
  state.draft.readySeatIds.push(seat.seatId);
  if (!order.every(id => state.draft.readySeatIds.includes(id))) {
    state.message = `${seatLabel(session, seat.seatId)} has locked in a team. Waiting for ${seatLabel(session, order.find(id => id !== seat.seatId))}.`;
    pushEvent(session, state, 'draft-ready', seat.seatId, state.message, { tone: 'setup' });
    return { ok: true };
  }
  const pieces = {};
  order.forEach((seatId, side) => {
    const spaces = defaultStartingSpaces(side === 0 ? 'alpha' : 'beta');
    pvpSelection(state, seatId).forEach((pieceId, index) => { const piece = buildPiece(pieceId, seatId, spaces[index]); pieces[piece.id] = piece; });
  });
  state.pieces = pieces;
  state.draft = { ...state.draft, deployedMonsterIdsBySeat: Object.fromEntries(order.map(id => [id, pvpSelection(state, id)])), deployedAt: now() };
  state.phase = 'playing'; state.statusLabel = 'PLAYING'; state.activeSeatId = order[0]; state.initiativeSeatId = order[0];
  state.message = `Both players have deployed their own teams. ${seatLabel(session, order[0])} activates first.`;
  pushEvent(session, state, 'draft-deployed', order[0], state.message, { tone: 'setup' });
  return { ok: true };
}

function deployDraftTeam(session = {}, state = {}, seat = {}, selectedMonsterIds = []) {
  if (state.phase !== 'draft') return { ok: false, error: 'This Dejarik board is not in the draft phase.' };
  const order = getOrder(session).slice(0, 2);
  if (!order.includes(seat.seatId)) return { ok: false, error: 'Only a board participant can deploy a Dejarik team.' };
  const allowed = allowedDejarikMonsterIds(session, state);
  const selected = normalizeMonsterSelection(selectedMonsterIds, allowed);
  if (selected.length !== 4) return { ok: false, error: 'Select exactly four Dejarik holomonsters before deploying.' };
  if (isSkirmishPvp(session, state)) return deployPvpTeam(session, state, seat, selected);
  const playerSeatId = seat.seatId;
  const aiSeatId = order.find(id => id !== playerSeatId) || state.draft?.aiSeatId || null;
  if (!aiSeatId) return { ok: false, error: 'No opposing Dejarik seat is available.' };
  const aiSeat = findSeat(session, aiSeatId);
  // Solo Skirmish: an automated opponent builds a plausible, legal team against the player's visible one (DJ-RD-007). A human second seat is
  // unchanged here (the PvP draft is a separate change), as is Classic.
  const aiTeam = isAutomatedSeat(aiSeat) && state.rulesMode !== 'classic-holochess'
    ? chooseDejarikAiTeam({ allowed, avoid: selected, opponentTeam: selected, difficulty: buildGameAiProfile(aiSeat.aiProfile || aiSeat.aiDifficulty || 'medium', { personality: 'methodical' }).difficulty })
    : randomDejarikTeam(allowed, selected);
  if (aiTeam.length !== 4) return { ok: false, error: 'The Dejarik AI could not assemble a four-monster team.' };
  const pieces = {};
  const playerSpaces = defaultStartingSpaces('alpha');
  const aiSpaces = defaultStartingSpaces('beta');
  selected.forEach((pieceId, index) => {
    const piece = buildPiece(pieceId, playerSeatId, playerSpaces[index]);
    pieces[piece.id] = piece;
  });
  aiTeam.forEach((pieceId, index) => {
    const piece = buildPiece(pieceId, aiSeatId, aiSpaces[index]);
    pieces[piece.id] = piece;
  });
  state.pieces = pieces;
  state.draft = { ...(state.draft || {}), selectedMonsterIds: selected, deployedMonsterIds: selected, aiMonsterIds: aiTeam, deployedAt: now() };
  state.phase = 'playing';
  state.statusLabel = 'PLAYING';
  state.activeSeatId = playerSeatId;
  state.initiativeSeatId = playerSeatId;
  state.message = `${seatLabel(session, playerSeatId)} deploys four holomonsters. ${seatLabel(session, aiSeatId)} answers with four of their own.`;
  pushEvent(session, state, 'draft-deployed', playerSeatId, state.message, { tone: 'setup', selectedMonsterIds: selected, aiMonsterIds: aiTeam });
  return { ok: true };
}

function buildPiece(pieceId, ownerSeatId, spaceId) {
  const def = getDejarikPiece(pieceId);
  return { id: randomId('piece'), creatureId: def.id, label: def.label, ownerSeatId, spaceId, previousSpaceId: null, atk: def.atk, hp: def.hp, maxHp: def.hp, rng: def.rng, mov: def.mov, classic: clone(def.classic || {}), attack: Number(def.classic?.attack || def.atk || 0), defense: Number(def.classic?.defense || def.hp || 0), movement: Number(def.classic?.movement || def.mov || 0), ability: def.ability, abilityLabel: def.abilityLabel, abilityDescription: def.abilityDescription, image: def.image, defeated: false, activated: false };
}

function buildState(session = {}) {
  const rulesMode = requestedDejarikRulesMode(session);
  return buildDraftState(session, rulesMode);
}

function resetMatchState(session = {}) {
  const fresh = buildState(session);
  fresh.eventLog.unshift({ id: randomId('dej_evt'), at: now(), type: 'rematch', seatId: null, seatLabel: null, message: 'The Dejarik holotable resets for a rematch.', tone: 'setup' });
  return fresh;
}

function ensureState(session = {}) {
  const state = session.gameState?.engine === 'dejarik' ? clone(session.gameState) : buildState(session);
  state.board = Array.isArray(state.board) && state.board.length ? state.board : buildDejarikBoard();
  state.pieces ??= {};
  state.rulesMode = normalizeDejarikRulesMode(state.rulesMode || session.metadata?.dejarikRulesMode || session.dejarikRulesMode || session.rulesMode);
  state.rulesModeLabel = dejarikRulesModeLabel(state.rulesMode);
  state.actionModel ||= state.rulesMode === 'classic-holochess' ? 'classic-two-action-foundation' : 'single-action';
  state.eventLog = Array.isArray(state.eventLog) ? state.eventLog : [];
  if (state.phase === 'draft') {
    state.draft = { ...(state.draft || {}) };
    state.draft.allowedMonsterIds = allowedDejarikMonsterIds(session, state);
    state.draft.selectedMonsterIds = normalizeMonsterSelection(state.draft.selectedMonsterIds || [], state.draft.allowedMonsterIds);
    state.draft.requiredCount = 4;
    state.activeSeatId ||= state.draft.playerSeatId || playableSeats(session.seats).find(seat => !isAutomatedSeat(seat))?.seatId || getOrder(session)[0] || null;
  }
  return state;
}

function pushEvent(session, state, type, seatId, message, data = {}) {
  state.eventLog ??= [];
  state.eventLog.unshift({ id: randomId('dej_evt'), at: now(), type, seatId: seatId || null, seatLabel: seatId ? seatLabel(session, seatId) : null, message: String(message || ''), tone: data.tone || 'neutral', ...data });
  state.eventLog = state.eventLog.slice(0, 30);
}


function nextSeatId(session, state, fromSeatId) {
  const order = getOrder(session);
  if (!order.length) return null;
  const index = Math.max(0, order.indexOf(fromSeatId));
  return order[(index + 1) % order.length] || order[0];
}

// DJ-RD-009 (owner-approved house rules, 2026-11-29): threefold repetition, a draw after 20 consecutive turns without damage or elimination, and a
// 100-turn hard safety limit. A "turn" is one player's turn (every move, attack or end-turn passes the turn once).
export const DEJARIK_NO_PROGRESS_LIMIT = 20;
export const DEJARIK_TURN_LIMIT = 100;
export const DEJARIK_REPETITION_LIMIT = 3;

function finishDrawn(session, state, reason) {
  state.phase = 'complete';
  state.statusLabel = 'GAME COMPLETE';
  state.winnerSeatId = null;
  state.outcome = { status: 'draw', winnerSeatId: null, reason };
  state.activeSeatId = null;
  state.message = `Dejarik ends in a draw: ${reason}`;
  pushEvent(session, state, 'match-drawn', null, state.message, { tone: 'warn' });
  return state;
}

function positionKey(state, nextSeatId) {
  const pieces = Object.values(state.pieces || {}).map(piece => `${piece.id}:${piece.spaceId}:${piece.defeated ? 'x' : Number(piece.hp || 0)}`).sort().join('|');
  return `${nextSeatId}#${pieces}`;
}

// Returns a draw reason when a house-rule limit is reached after the turn that just ended, otherwise null. Mutates only the progress counters.
function trackTurnProgress(state, nextSeatId) {
  const hpTotal = Object.values(state.pieces || {}).reduce((sum, piece) => sum + (piece.defeated ? 0 : Math.max(0, Number(piece.hp || 0))), 0);
  const alive = Object.values(state.pieces || {}).filter(piece => !piece.defeated && Number(piece.hp || 0) > 0).length;
  const progressed = state.lastHpTotal !== undefined && (hpTotal !== state.lastHpTotal || alive !== state.lastAliveCount);
  state.lastHpTotal = hpTotal; state.lastAliveCount = alive;
  state.turnCount = Number(state.turnCount || 0) + 1;
  state.noProgressTurns = progressed ? 0 : Number(state.noProgressTurns || 0) + 1;
  state.positionCounts ??= {};
  const key = positionKey(state, nextSeatId);
  state.positionCounts[key] = Number(state.positionCounts[key] || 0) + 1;
  if (progressed) state.positionCounts = { [key]: 1 }; // positions before a capture/damage can never recur, so the table restarts
  if (state.positionCounts[key] >= DEJARIK_REPETITION_LIMIT) return 'the same position occurred three times.';
  if (state.noProgressTurns >= DEJARIK_NO_PROGRESS_LIMIT) return `${DEJARIK_NO_PROGRESS_LIMIT} turns passed without damage or an elimination.`;
  if (state.turnCount >= DEJARIK_TURN_LIMIT) return `the ${DEJARIK_TURN_LIMIT}-turn limit was reached.`;
  return null;
}

function endTurn(session, state, fromSeatId) {
  const outcome = dejarikOutcome(state);
  if (outcome.status === 'draw') return finishDrawn(session, state, 'both teams were eliminated.');
  const winner = winnerSeatId(state);
  if (winner) {
    state.phase = 'complete';
    state.statusLabel = 'GAME COMPLETE';
    state.winnerSeatId = winner;
    state.outcome = { status: 'win', winnerSeatId: winner, reason: outcome.reason };
    state.activeSeatId = null;
    state.message = `${seatLabel(session, winner)} wins Dejarik.`;
    pushEvent(session, state, 'match-won', winner, state.message, { tone: 'success' });
    return state;
  }
  const nextSeat = nextSeatId(session, state, fromSeatId);
  const limitReached = trackTurnProgress(state, nextSeat);
  if (limitReached) return finishDrawn(session, state, limitReached);
  state.activeSeatId = nextSeat;
  state.message = `${seatLabel(session, state.activeSeatId)} activates a holomonster.`;
  return state;
}

const DRAFT_ACTIONS = new Set(['select-monster', 'clear-draft', 'deploy-team']);

// Draft-phase commands (select-monster / clear-draft / deploy-team). The play-phase dispatcher (applyAction) rejects everything
// outside phase "playing", so these must be routed here first; the engine remains the only authority on legal selections.
function applyDraftAction(session, state, seat, action, payload = {}) {
  if (state.phase !== 'draft') {
    return { ok: false, error: state.phase === 'playing' ? 'The Dejarik draft is closed; the match is in play.' : 'This Dejarik match is not in the draft phase.' };
  }
  const pvp = isSkirmishPvp(session, state);
  if (pvp && !getOrder(session).slice(0, 2).includes(seat.seatId)) return { ok: false, error: 'Only a board participant can draft Dejarik holomonsters.' };
  if (!pvp && state.draft?.playerSeatId && state.draft.playerSeatId !== seat.seatId) return { ok: false, error: 'Only the drafting seat can choose Dejarik holomonsters.' };
  if (pvp && (state.draft?.readySeatIds || []).includes(seat.seatId) && action !== 'deploy-team') return { ok: false, error: 'Your team is already locked in.' };
  const allowed = allowedDejarikMonsterIds(session, state);
  const current = normalizeMonsterSelection(pvp ? pvpSelection(state, seat.seatId) : (state.draft?.selectedMonsterIds || []), allowed);
  const store = (ids) => { if (pvp) { state.draft.selectionsBySeat = { ...(state.draft.selectionsBySeat || {}), [seat.seatId]: ids }; } state.draft.selectedMonsterIds = ids; };
  if (action === 'clear-draft') {
    store([]);
    state.message = 'Draft cleared. Choose four holomonsters to deploy to the Dejarik board.';
    return { ok: true };
  }
  if (action === 'select-monster') {
    const monsterId = String(payload.monsterId || '').trim();
    if (!allowed.includes(monsterId)) return { ok: false, error: 'That holomonster is not available for this table.' };
    if (current.includes(monsterId)) {
      store(current.filter(id => id !== monsterId));
    } else {
      if (current.length >= (state.draft?.requiredCount || 4)) return { ok: false, error: 'Four holomonsters are already selected; remove one first.' };
      store([...current, monsterId]);
    }
    const n = (pvp ? pvpSelection(state, seat.seatId) : state.draft.selectedMonsterIds).length;
    state.message = n >= 4 ? 'Ready to deploy.' : `${n}/4 holomonsters selected.`;
    return { ok: true };
  }
  return deployDraftTeam(session, state, seat, current);
}

function applyAction(session, state, seat, action, payload = {}) {
  if (state.phase !== 'playing') return { ok: false, error: 'This Dejarik match is not in play.' };
  if (action === 'surrender') { // DJ-RD-009: either player may surrender at any time during play; the other player wins
    const winner = getOrder(session).find(seatId => seatId !== seat.seatId) || null;
    state.phase = 'complete'; state.statusLabel = 'GAME COMPLETE'; state.winnerSeatId = winner; state.activeSeatId = null;
    state.outcome = { status: 'win', winnerSeatId: winner, reason: 'Surrender' };
    state.message = `${seatLabel(session, seat.seatId)} surrenders. ${winner ? seatLabel(session, winner) : 'The opponent'} wins Dejarik.`;
    pushEvent(session, state, 'match-surrendered', seat.seatId, state.message, { tone: 'warn' });
    return { ok: true };
  }
  if (state.activeSeatId !== seat.seatId) return { ok: false, error: 'It is not this seat\'s Dejarik turn.' };
  if (action === 'end-turn') { endTurn(session, state, seat.seatId); return { ok: true }; }
  const piece = state.pieces?.[String(payload.pieceId || '')];
  if (!piece || piece.ownerSeatId !== seat.seatId) return { ok: false, error: 'Choose one of your active pieces.' };
  if (action === 'move') {
    const check = canMovePiece(state, piece, String(payload.toSpaceId || ''));
    if (!check.ok) return check;
    piece.previousSpaceId = piece.spaceId;
    piece.spaceId = String(payload.toSpaceId);
    piece.activated = true;
    const attacksFromNewSpace = legalAttackTargets(state, piece).length;
    const movesFromNewSpace = legalMoveSpaceIds(state, piece).length;
    pushEvent(session, state, 'move', seat.seatId, `${piece.label} moves from ${piece.previousSpaceId} to ${piece.spaceId}. ${attacksFromNewSpace} target${attacksFromNewSpace === 1 ? '' : 's'} threatened.`, { tone: 'move', pieceId: piece.id, fromSpaceId: piece.previousSpaceId, toSpaceId: piece.spaceId, attacksFromNewSpace, movesFromNewSpace });
    endTurn(session, state, seat.seatId);
    return { ok: true };
  }
  if (action === 'attack') {
    const defender = state.pieces?.[String(payload.targetPieceId || '')];
    const check = canAttackPiece(piece, defender, state);
    if (!check.ok) return check;
    const resolved = resolveDejarikAttack(state, piece, defender, check);
    piece.activated = true;
    const rangeText = Number(check.distance || 0) > 1 ? ` at range ${check.distance}` : '';
    if (resolved.mode === 'classic-holochess') {
      const contest = `attack ${resolved.attackRoll?.total ?? '?'} vs defense ${resolved.defenseRoll?.total ?? '?'} (${resolved.margin >= 0 ? '+' : ''}${resolved.margin})`;
      const pushedLabel = resolved.pushedPieceId === piece.id ? piece.label : defender.label;
      const pushText = resolved.pushedTo ? ` ${pushedLabel} is pushed to ${resolved.pushedTo}.` : '';
      const outcomeText = resolved.attackerDefeated ? ` ${piece.label} is defeated by the counter.` : (defender.defeated ? ` ${defender.label} is defeated.` : pushText || ' No legal push space is available.');
      pushEvent(session, state, 'attack', `${seat.seatId}`, `${piece.label} contests ${defender.label}${rangeText}: ${contest}.${outcomeText}`, { tone: defender.defeated || resolved.attackerDefeated ? 'danger' : 'attack', attackerId: piece.id, defenderId: defender.id, beforeHp: resolved.beforeHp, afterHp: defender.hp, damage: resolved.damage, defeated: defender.defeated, attackerDefeated: resolved.attackerDefeated, distance: check.distance, effects: resolved.effects, pushedTo: resolved.pushedTo, classic: { attackTotal: resolved.attackRoll?.total, defenseTotal: resolved.defenseRoll?.total, margin: resolved.margin, outcome: resolved.outcome } });
    } else {
      const effectText = resolved.effects.includes('sacrifice') ? ` ${piece.label} sacrifices itself.` : (resolved.pushedTo ? ` ${defender.label} is pushed to ${resolved.pushedTo}.` : '');
      const outcomeText = defender.defeated ? ` ${defender.label} is defeated.` : ` ${defender.label} has ${defender.hp}/${defender.maxHp} HP left.`;
      pushEvent(session, state, 'attack', seat.seatId, `${piece.label} hits ${defender.label}${rangeText} for ${resolved.damage}.${effectText}${outcomeText}`, { tone: defender.defeated ? 'danger' : 'attack', attackerId: piece.id, defenderId: defender.id, beforeHp: resolved.beforeHp, afterHp: defender.hp, damage: resolved.damage, defeated: defender.defeated, distance: check.distance, effects: resolved.effects, pushedTo: resolved.pushedTo });
    }
    endTurn(session, state, seat.seatId);
    return { ok: true };
  }
  return { ok: false, error: 'Unknown Dejarik action.' };
}

async function persist(session, state, status = 'active', logEntry = null) {
  return GameSessionStore.upsertSession({ ...session, status, gameState: state, log: [...(session.log ?? []), logEntry].filter(Boolean) });
}

async function processAi(session, state) {
  let guard = 0;
  while (state.phase === 'playing' && state.activeSeatId && guard < 12) {
    guard += 1;
    const seat = findSeat(session, state.activeSeatId);
    if (!isAutomatedSeat(seat)) break;
    const choice = DejarikAi.chooseAction({ session, state, seat, aiProfile: seat.aiProfile || seat.aiDifficulty || 'medium' });
    if (choice?.gmControlled) break;
    const result = applyAction(session, state, seat, choice.type, choice);
    if (!result?.ok) {
      // A rejected action mutates nothing, so resubmitting it would only burn the guard and stall the table. Use the AI's own
      // existing no-action response (end-turn) once, record a GM-only diagnostic, and stop if even that is refused.
      pushEvent(session, state, 'ai-fallback', seat.seatId, `Automated ${choice?.type || 'action'} rejected (${result?.error || 'illegal'}); ending the turn instead.`, { gmOnly: true, tone: 'warn' });
      if (choice?.type === 'end-turn') break;
      const fallback = applyAction(session, state, seat, 'end-turn', {});
      if (!fallback?.ok) break;
    }
  }
  return { session, state };
}

export class DejarikEngine {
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

  static async createSoloAiSession({ actor, actorId = null, title = '', sessionId = null, requesterId = null, dejarikRulesMode = 'holopad-skirmish' } = {}) {
    const resolvedActor = actor || (actorId ? game.actors?.get?.(actorId) : null);
    const resolvedSessionId = sessionId || `game_${globalThis.foundry?.utils?.randomID?.(12) || Math.random().toString(36).slice(2, 14)}`;
    if (!game?.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('create-solo-dejarik', { actorId: resolvedActor?.id ?? actorId ?? null, title, sessionId: resolvedSessionId, dejarikRulesMode });
      return { pending: true, requestId, sessionId: resolvedSessionId };
    }
    const requester = requesterId ? game.users?.get?.(requesterId) : game?.user;
    const userId = requesterId || currentUserId();
    const hostRecipientId = requester?.isGM ? `gm:${userId}` : `player:${userId}`;
    const settings = getGameSettingsSnapshot();
    const generated = await GameOpponentProfileService.buildPazaakAiOpponentProfile({ difficulty: settings.defaultAiDifficulty || 'medium', fairness: settings.defaultAiFairness || 'fair', personality: settings.defaultAiPersonality || 'random' });
    const hostSeat = { seatId: 'seat_host', type: requester?.isGM ? 'gm' : 'player', userId, actorId: resolvedActor?.id ?? actorId ?? null, recipientId: hostRecipientId, displayName: actorDisplay(resolvedActor), avatar: actorImg(resolvedActor), status: 'host' };
    const aiSeat = { seatId: 'seat_ai', type: 'ai', userId: null, actorId: null, recipientId: null, displayName: generated.name || 'Holochess Droid', avatar: 'icons/commodities/tech/cog-bronze.webp', status: 'accepted', profession: generated.profession || '', tableFact: generated.tableFact || '', aiProfile: generated, aiDifficulty: generated.difficulty, aiFairness: generated.fairness, aiPersonality: generated.personality };
    const safeDejarikRulesMode = normalizeDejarikRulesMode(dejarikRulesMode);
    const shell = { id: resolvedSessionId, gameId: 'dejarik', title: title || `${actorDisplay(resolvedActor)} plays Dejarik`, status: 'active', authorityMode: 'host', hostUserId: userId, hostActorId: resolvedActor?.id ?? actorId ?? null, seats: [hostSeat, aiSeat], rulesMode: 'republic-senate', wagerProfile: { mode: 'none' }, prizeProfile: { enabled: false }, escrow: {}, metadata: { createdBy: hostRecipientId, mode: 'solo-ai', aiProfile: generated, dejarikRulesMode: safeDejarikRulesMode }, log: [sessionLogEntry('solo-ai-dejarik-created', hostRecipientId, { dejarikRulesMode: safeDejarikRulesMode })] };
    shell.gameState = ensureState(shell);
    await processAi(shell, shell.gameState);
    const updated = await GameSessionStore.upsertSession(shell);
    GameNotificationService.emitSessionUpdated(updated, { dejarikPhase: updated.gameState?.phase, action: 'create-solo-dejarik' });
    return updated;
  }

  static async submitAction({ sessionId, seatId, action, payload = {}, actorId = null, requesterId = null } = {}) {
    if (!game?.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('dejarik-action', { sessionId, seatId, action, payload, actorId, requesterId });
      return { pending: true, requestId, sessionId };
    }
    const session = GameSessionStore.getSession(sessionId);
    if (!session || session.gameId !== 'dejarik') return { ok: false, error: 'Dejarik session not found.' };
    const state = ensureState(session);
    const normalized = String(action || '').trim();
    if (normalized === 'cancel-session') {
      state.phase = 'cancelled'; state.statusLabel = 'CANCELLED'; state.activeSeatId = null; state.message = payload.reason || 'The Dejarik table was cancelled.'; pushEvent(session, state, 'session-cancelled', null, state.message, { tone: 'danger' });
      const updated = await persist(session, state, 'cancelled', sessionLogEntry('dejarik-cancelled', requesterId || currentUserId(), { reason: state.message }));
      GameNotificationService.emitSessionUpdated(updated, { dejarikPhase: updated.gameState?.phase, action: 'dejarik-cancel-session' });
      return { ok: true, session: updated };
    }
    if (normalized === 'rematch') {
      if (!['complete', 'cancelled'].includes(state.phase)) return { ok: false, error: 'Finish the current Dejarik match before starting a rematch.' };
      const rematchState = resetMatchState(session);
      await processAi(session, rematchState);
      const updated = await persist(session, rematchState, 'active', sessionLogEntry('dejarik-rematch', requesterId || currentUserId()));
      GameNotificationService.emitSessionUpdated(updated, { dejarikPhase: updated.gameState?.phase, action: 'dejarik-rematch' });
      return { ok: true, session: updated };
    }
    const seat = findSeat(session, seatId);
    if (!seat) return { ok: false, error: 'Dejarik seat not found.' };
    const result = DRAFT_ACTIONS.has(normalized)
      ? applyDraftAction(session, state, seat, normalized, payload || {})
      : (state.phase === 'draft' ? { ok: false, error: 'Deploy your Dejarik team before taking board actions.' } : applyAction(session, state, seat, normalized, payload || {}));
    if (!result.ok) return result;
    await processAi(session, state);
    const status = state.phase === 'complete' ? 'complete' : 'active';
    const updated = await persist(session, state, status, sessionLogEntry(`dejarik-${normalized}`, seat.recipientId || seat.seatId, { seatId: seat.seatId }));
    GameNotificationService.emitSessionUpdated(updated, { dejarikPhase: updated.gameState?.phase, action: `dejarik-${normalized}` });
    return { ok: true, session: updated };
  }
}
