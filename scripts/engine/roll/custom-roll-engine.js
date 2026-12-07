/**
 * CustomRollEngine
 *
 * V2-safe custom roll coordinator.
 * - UI collects intent only.
 * - Formula construction and roll execution live here.
 * - Roll execution delegates through the unified RollEngine/RollCore path.
 * - Chat output routes through SWSEChat.
 */

import { RollEngine } from "/systems/foundryvtt-swse/scripts/engine/roll-engine.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { validateDiceFormula } from "/systems/foundryvtt-swse/scripts/engine/roll/dice-formula.js";

export const CUSTOM_ROLL_DICE = Object.freeze(['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']);

export const CUSTOM_ROLL_MODES = Object.freeze([
  { value: 'publicroll', label: 'Public Roll' },
  { value: 'gmroll', label: 'GM Roll' },
  { value: 'blindroll', label: 'Blind GM Roll' },
  { value: 'selfroll', label: 'Private / Self Roll' }
]);

const DEFAULT_DIE = 'd20';
const DEFAULT_ROLL_MODE = 'publicroll';

function coerceNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeModifier(value) {
  return Math.trunc(coerceNumber(value, 0));
}

function normalizeDc(value) {
  if (value === null || value === undefined || value === '') return null;
  const dc = Math.trunc(coerceNumber(value, NaN));
  return Number.isFinite(dc) ? dc : null;
}

function appendModifier(baseFormula, modifier) {
  const mod = normalizeModifier(modifier);
  if (!mod) return baseFormula;
  const sign = mod >= 0 ? '+' : '-';
  return `(${baseFormula}) ${sign} ${Math.abs(mod)}`;
}

function getDefaultRollMode() {
  let current = null;
  try {
    current = game?.settings?.get?.('core', 'messageMode');
  } catch (_err) {
    try { current = game?.settings?.get?.('core', 'rollMode'); } catch (_legacyErr) { current = null; }
  }
  return CUSTOM_ROLL_MODES.some(mode => mode.value === current) ? current : DEFAULT_ROLL_MODE;
}

function getActorSpeaker(actor = null) {
  if (actor) return SWSEChat.speaker({ actor });
  return ChatMessage.getSpeaker();
}

export class CustomRollEngine {
  static getDiceOptions() {
    return CUSTOM_ROLL_DICE.map(die => ({ value: die, label: die.toUpperCase(), selected: die === DEFAULT_DIE }));
  }

  static getRollModeOptions() {
    const current = getDefaultRollMode();
    return CUSTOM_ROLL_MODES.map(mode => ({ ...mode, selected: mode.value === current }));
  }

  static getDefaultRollMode() {
    return getDefaultRollMode();
  }

  static buildFormula({ rollSource = 'die', die = DEFAULT_DIE, customFormula = '', modifier = 0 } = {}) {
    const source = rollSource === 'formula' ? 'formula' : 'die';

    let baseFormula;
    if (source === 'formula') {
      const entered = String(customFormula ?? '').trim();
      if (!entered) {
        throw new Error('Enter a custom formula or switch to a die roll.');
      }
      // Native Roll.validate decides syntax; the module adds input limits, a character whitelist and the narrow `!` exploding alias.
      const checked = validateDiceFormula(entered);
      if (!checked.ok) throw new Error(checked.error);
      baseFormula = checked.formula;
    } else {
      const normalizedDie = CUSTOM_ROLL_DICE.includes(String(die)) ? String(die) : DEFAULT_DIE;
      baseFormula = `1${normalizedDie}`;
    }

    return appendModifier(baseFormula, modifier);
  }

  static resolveChatVisibility(rollMode = getDefaultRollMode()) {
    const mode = CUSTOM_ROLL_MODES.some(entry => entry.value === rollMode) ? rollMode : getDefaultRollMode();
    const gmIds = ChatMessage.getWhisperRecipients('GM').map(user => user.id);

    switch (mode) {
      case 'gmroll':
        return { rollMode: mode, whisper: gmIds, blind: false };
      case 'blindroll':
        return { rollMode: mode, whisper: gmIds, blind: true };
      case 'selfroll':
        return { rollMode: mode, whisper: [game.user.id], blind: false };
      case 'publicroll':
      default:
        return { rollMode: 'publicroll', whisper: null, blind: false };
    }
  }

  static getDefaultActor() {
    return canvas?.tokens?.controlled?.[0]?.actor ?? game?.user?.character ?? null;
  }

  static async execute({
    actor = null,
    rollSource = 'die',
    die = DEFAULT_DIE,
    customFormula = '',
    modifier = 0,
    dc = null,
    rollMode = getDefaultRollMode(),
    label = 'Custom Roll',
    challenge = null // { session: DiceChallengeSession, requestId } when Dice Challenge is on
  } = {}) {
    // A repeated submission of the same challenge round must not roll again.
    if (challenge?.session?.hasRequest?.(challenge.requestId)) return { duplicate: true, challenge: { total: challenge.session.total, round: challenge.session.roundCount } };
    if (challenge?.session) rollMode = challenge.session.visibility; // visibility is fixed for the whole session
    const rollingActor = actor ?? this.getDefaultActor();
    const customModifier = normalizeModifier(modifier);
    const targetDc = normalizeDc(dc);
    const formula = this.buildFormula({ rollSource, die, customFormula, modifier: customModifier });

    const roll = await RollEngine.safeRoll(formula, {}, {
      actor: rollingActor,
      domain: 'custom-roll',
      chat: false,
      flavor: label,
      context: {
        rollType: 'custom-roll',
        label,
        rollSource,
        die,
        customFormula,
        customModifier,
        dc: targetDc
      }
    });

    const hasDc = targetDc !== null;
    const passed = hasDc ? roll.total >= targetDc : null;
    const outcomeLabel = hasDc ? (passed ? 'Success' : 'Failure') : '';
    const category = hasDc ? (passed ? 'success' : 'fail') : 'neutral';
    const visibility = this.resolveChatVisibility(rollMode);

    // Record the round from the evaluated Roll before posting: a failed chat render must never cause a second dice execution.
    const challengeRound = challenge?.session
      ? challenge.session.addRound({ roll, formula, requestId: challenge.requestId, visibility: visibility.rollMode }).round
      : null;
    const sessionFlags = challengeRound ? { diceChallenge: {
      id: challenge.session.id, userId: challenge.session.userId, actorId: challenge.session.actorId, title: challenge.session.title,
      visibility: challenge.session.visibility, round: challengeRound.round, requestId: challengeRound.requestId, formula
    } } : {};

    // The dice have run and the round is recorded. A failed post must neither throw away that result nor trigger another roll: the round is
    // kept and reported as unpublished (no chat card exists, so it cannot be recovered from chat after a reload).
    let publishError = null;
    const posted = await SWSEChat.postRoll({
      roll,
      actor: rollingActor,
      speaker: getActorSpeaker(rollingActor),
      flavor: label,
      rollMode: visibility.rollMode,
      whisper: visibility.whisper,
      blind: visibility.blind,
      flags: {
        'foundryvtt-swse': {
          rollType: 'custom-roll',
          customRoll: true,
          dc: targetDc,
          passed,
          ...sessionFlags
        }
      },
      context: {
        rollType: 'custom-roll',
        label,
        rollLabel: label,
        customModifier,
        dc: targetDc,
        hasDc,
        passed,
        outcomeLabel,
        category,
        rollMode: visibility.rollMode,
        sourceLabel: rollSource === 'formula' ? 'Custom Formula' : die.toUpperCase(),
        formula,
        ...(challengeRound ? { challengeRound: challengeRound.round, challengeTotal: challengeRound.cumulative, challengeTitle: challenge.session.title } : {})
      }
    }).catch((err) => { if (!challengeRound) throw err; publishError = err?.message ?? String(err); return null; });
    if (challengeRound && posted?.id) challenge.session.attachMessage(challengeRound.requestId, posted.id);
    if (challengeRound && !posted?.id && !publishError) publishError = 'The chat message was not created.';

    return {
      roll,
      formula,
      actor: rollingActor,
      dc: targetDc,
      passed,
      outcomeLabel,
      rollMode: visibility.rollMode,
      challenge: challengeRound ? { round: challengeRound.round, total: challenge.session.total, published: !publishError, ...(publishError ? { publishError } : {}) } : null
    };
  }

  /**
   * Finish a Dice Challenge and publish the cumulative summary with the session's fixed visibility, so a hidden challenge never leaks publicly.
   * The summary is presentation only: it grants no XP, credits or gameplay effect.
   */
  static async finishChallenge(session, { actor = null } = {}) {
    const summary = session.finish();
    const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const rows = summary.rounds.map((r) => `<tr><td>${r.round}</td><td>${esc(r.formula)}</td><td>${r.total}</td><td>${r.cumulative}</td></tr>`).join('');
    const content = `<div class="swse-dice-challenge-summary"><h3>${esc(summary.title)} — ${summary.rounds.length} round${summary.rounds.length === 1 ? '' : 's'}</h3>`
      + `<table><thead><tr><th>#</th><th>Roll</th><th>Total</th><th>Running</th></tr></thead><tbody>${rows}</tbody></table>`
      + `<p class="swse-dice-challenge-summary__total"><strong>Challenge total: ${summary.total}</strong></p>`
      + (summary.unpublished.length ? `<p class="swse-dice-challenge-summary__note">Round${summary.unpublished.length === 1 ? '' : 's'} ${summary.unpublished.join(', ')} ${summary.unpublished.length === 1 ? 'was' : 'were'} rolled but ${summary.unpublished.length === 1 ? 'its chat card was' : 'their chat cards were'} not posted; ${summary.unpublished.length === 1 ? 'it is' : 'they are'} counted in the total.</p>` : '')
      + '</div>';
    const visibility = this.resolveChatVisibility(summary.visibility);
    await SWSEChat.postHTML({
      content, actor, speaker: getActorSpeaker(actor), whisper: visibility.whisper, blind: visibility.blind,
      flags: { 'foundryvtt-swse': { diceChallengeSummary: { id: summary.id, total: summary.total, rounds: summary.rounds.length } } }
    });
    return summary;
  }
}

export default CustomRollEngine;
