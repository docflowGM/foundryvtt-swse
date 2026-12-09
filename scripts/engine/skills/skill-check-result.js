/**
 * Skill check final result — the single authority for "what did this skill check finally total".
 *
 * A skill check posts one chat message. A reroll (feat, talent or species) never edits the dice of that message; it posts a NEW
 * authoritative reroll message and marks the message it rerolled `superseded` (the same convention attack rerolls use,
 * meta-resource-feat-resolver.js resolveAttackRerollButton). Every consumer that needs the outcome of a skill check — Skill Challenge
 * review, a second reroll, the chat card — reads it through `authoritativeSkillCheckMessage` + `skillCheckTotal`, so the final result
 * after any number of rerolls is the one that counts.
 *
 * The reroll re-evaluates the original check formula (dice and the already-resolved numeric bonus, including a Force Point bonus that
 * was rolled for the original check: the Force Point is never spent again and no second Force Point bonus is rolled). This follows
 * the owner interpretation SKL-CUT-RD-001 (2026-12-08): a Force Point spent on a check keeps applying when that check's d20 is rerolled.
 */

import { RollEngine } from '/systems/foundryvtt-swse/scripts/engine/roll-engine.js';
import { SWSEChat } from '/systems/foundryvtt-swse/scripts/chat/swse-chat.js';

const NS = 'foundryvtt-swse';

function flagsOf(message) {
  return message?.flags?.[NS] ?? {};
}

function finiteOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Normalize the outcome vocabularies in use ('keepBetter' / 'keep_better' / 'mustAccept' / 'must_accept'). */
export function normalizeRerollOutcome(outcome) {
  const raw = String(outcome ?? '').replace(/[\s_-]+/g, '').toLowerCase();
  return ['keepbetter', 'keephigher', 'takebetter', 'better', 'best'].includes(raw) ? 'keepBetter' : 'mustAccept';
}

/** The result a reroll leaves: keep-better keeps the higher of the current result and the reroll; otherwise the reroll stands. */
export function rerollFinalTotal(currentTotal, rerollTotal, outcome) {
  const current = Number(currentTotal);
  const reroll = Number(rerollTotal);
  if (normalizeRerollOutcome(outcome) === 'keepBetter' && Number.isFinite(current)) return Math.max(current, reroll);
  return reroll;
}

export function isSkillCheckSuperseded(message) {
  return flagsOf(message).superseded === true;
}

/** Follow `supersededBy` from a skill check message to the message that currently holds its result. */
export function authoritativeSkillCheckMessage(message, { messages = globalThis.game?.messages } = {}) {
  let current = message ?? null;
  const seen = new Set();
  while (current && isSkillCheckSuperseded(current)) {
    const nextId = flagsOf(current).supersededBy;
    if (!nextId || seen.has(nextId)) break;
    seen.add(nextId);
    const next = messages?.get?.(nextId);
    if (!next) break;
    current = next;
  }
  return current;
}

/** The final total held by ONE skill check message: a reroll message's `finalTotal`, otherwise the rolled total. */
export function skillCheckTotal(message) {
  const flags = flagsOf(message);
  return finiteOrNull(flags.finalTotal)
    ?? finiteOrNull(message?.rolls?.[0]?.total)
    ?? finiteOrNull(flags.total)
    ?? finiteOrNull(flags.rollTotal);
}

/** The final result of a skill check, whichever of its messages is passed in. */
export function finalSkillCheckTotal(message, options = {}) {
  return skillCheckTotal(authoritativeSkillCheckMessage(message, options));
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * Reroll a posted skill check and make the reroll the check's authoritative result.
 *
 * @returns {Promise<null|{newRoll, newMessage, supersededMessage, currentTotal, rerollTotal, finalTotal, outcome}>}
 */
export async function applySkillCheckReroll({ actor, message, skillKey, skillLabel = null, sourceName = 'Reroll', outcome, formula = null, dc = null, rerollKey = null } = {}) {
  if (!actor || !message) return null;
  const current = authoritativeSkillCheckMessage(message);
  const currentFlags = flagsOf(current);
  // One use of a given reroll grant per check: a re-rendered card shows its buttons again, so the used grants travel with the result.
  const rerollsUsed = Array.isArray(currentFlags.rerollsUsed) ? currentFlags.rerollsUsed : [];
  const grantKey = rerollKey ? String(rerollKey) : null;
  if (grantKey && rerollsUsed.includes(grantKey)) {
    globalThis.ui?.notifications?.warn?.(`${sourceName}: this check was already rerolled with it.`);
    return null;
  }
  // A result an action already resolved with (Block, Deflect, a talent, a grapple escape...) is final: a later chat reroll would not
  // reach that resolution, so it is refused instead of silently producing a second, disconnected result.
  if (currentFlags.resultConsumedBy) {
    globalThis.ui?.notifications?.warn?.(`${sourceName}: ${currentFlags.resultConsumedBy} already resolved with this result. Offer rerolls before it resolves.`);
    return null;
  }
  const originalFlags = flagsOf(message);
  const currentTotal = skillCheckTotal(current);
  const rerollFormula = formula || originalFlags.checkFormula || current?.rolls?.[0]?.formula || '1d20';
  const normalizedOutcome = normalizeRerollOutcome(outcome);

  const newRoll = await RollEngine.safeRoll(rerollFormula, actor.getRollData?.() ?? {}, {
    actor,
    domain: `skill.${skillKey}`,
    context: { skillKey, rerollSource: sourceName, sourceMessageId: current?.id ?? null }
  });
  if (!newRoll) {
    globalThis.ui?.notifications?.error?.('Skill reroll failed.');
    return null;
  }

  const rerollTotal = Number(newRoll.total ?? 0);
  const finalTotal = rerollFinalTotal(currentTotal, rerollTotal, normalizedOutcome);
  const keptReroll = finalTotal === rerollTotal;
  const label = skillLabel ?? originalFlags.skillLabel ?? skillKey;
  const checkDc = finiteOrNull(dc) ?? finiteOrNull(currentFlags.dc) ?? finiteOrNull(originalFlags.dc);

  const content = `
      <div class="swse-chat-card swse-skill-reroll-card">
        <header class="card-header">
          <h3>${escapeHtml(sourceName)}: Reroll</h3>
          <div class="card-subtitle">${escapeHtml(label)}</div>
        </header>
        <div class="card-content">
          <div><strong>Original:</strong> ${currentTotal ?? '?'}</div>
          <div><strong>Reroll:</strong> ${rerollTotal}</div>
          <div><strong>Result:</strong> ${finalTotal} ${normalizedOutcome === 'keepBetter' ? (keptReroll ? '(reroll kept)' : '(original kept)') : '(must accept reroll)'}</div>
        </div>
      </div>
    `;

  const newMessage = await SWSEChat.postHTML({
    actor,
    content,
    rolls: [newRoll.toJSON?.() ?? newRoll],
    flags: {
      [NS]: {
        skillReroll: true,
        skillCheckResult: true,
        authoritative: true,
        actorId: actor.id ?? null,
        skillKey,
        skillLabel: label,
        sourceName,
        outcome: normalizedOutcome,
        originalTotal: currentTotal,
        rerollTotal,
        finalTotal,
        dc: checkDc,
        checkFormula: rerollFormula,
        sourceMessageId: current?.id ?? null,
        rootMessageId: originalFlags.rootMessageId ?? message.id ?? null,
        rerollsUsed: grantKey ? [...rerollsUsed, grantKey] : rerollsUsed
      }
    }
  });

  if (current?.id && newMessage?.id) {
    try {
      await current.update({
        [`flags.${NS}.authoritative`]: false,
        [`flags.${NS}.superseded`]: true,
        [`flags.${NS}.supersededBy`]: newMessage.id,
        [`flags.${NS}.supersededReason`]: 'reroll',
        content: `${current.content ?? ''}<div class="swse-superseded-banner"><i class="fa-solid fa-rotate"></i> Rerolled — the newer message holds the final result (${finalTotal}).</div>`
      });
    } catch (err) {
      console.warn('[SWSE] Skill reroll posted, but the rerolled message could not be marked superseded.', err);
      globalThis.ui?.notifications?.warn?.('Reroll succeeded, but the original skill card could not be updated. The reroll result is authoritative.');
    }
  }

  return { newRoll, newMessage, supersededMessage: current, currentTotal, rerollTotal, finalTotal, outcome: normalizedOutcome, dc: checkDc };
}

/** Post the Skill Challenge GM review card for the check's final result (no card when no challenge applies). */
/**
 * Record that an action resolved with this check's current result (rollSkill `resultConsumer`). Later rerolls are refused
 * (applySkillCheckReroll) so the chat log never shows a result that differs from the one the action used.
 */
export async function markSkillCheckResultConsumed(message, consumer) {
  const current = message ? authoritativeSkillCheckMessage(message) : null;
  if (!current || !consumer) return null;
  try {
    await current.update?.({ [`flags.${NS}.resultConsumedBy`]: String(consumer) });
  } catch (err) {
    console.warn('[SWSE] Could not mark the skill check result as consumed', err);
  }
  return current;
}

export async function postSkillChallengeReviewForResult({ actor, message, skillKey, skillLabel = null, dc = null } = {}) {
  const authoritative = authoritativeSkillCheckMessage(message);
  if (!authoritative) return null;
  const { SkillChallengeRollAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/skill-challenges/SkillChallengeRollAdapter.js');
  return SkillChallengeRollAdapter.postRollReviewCardFromSkillRoll({
    actor,
    message: authoritative,
    skillSlug: skillKey,
    skillLabel: skillLabel ?? flagsOf(authoritative).skillLabel ?? undefined,
    total: skillCheckTotal(authoritative),
    dc: finiteOrNull(dc) ?? finiteOrNull(flagsOf(authoritative).dc)
  });
}
