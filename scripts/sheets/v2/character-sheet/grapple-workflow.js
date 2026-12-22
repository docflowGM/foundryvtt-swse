/**
 * Combat-tab grapple workflow, shared by the Character, NPC and Droid sheets.
 *
 * Owner direction 2026-12-22: a target is required for automatic opponent resolution and state changes, not for the player's own roll. With one
 * target the existing automation runs unchanged. Without one, the actor's own roll is made through the same authorities (SWSERoll.rollAttack for a
 * Grab, SWSEGrappling._rollGrappleBonus for a Grapple check) and posted for the GM to adjudicate: no Reflex, opponent roll, outcome or grapple state.
 */
import { SWSEGrappling } from "/systems/foundryvtt-swse/scripts/combat/systems/grappling-system.js";
import { SWSERoll } from "/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js";
import { GrappleLegalityEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/grapple-legality-engine.js";
import { grabAttackPenalty } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/control-rules.js";
import { abilityKeysOfActor } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/ability-selector.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";

/** The actor-side roll of each action that has one. `mode` selects the contextual modifiers, exactly as in the targeted workflow. */
const MANUAL_CHECKS = Object.freeze({
  check: { label: 'Grapple Check', mode: 'attackGrapple' },
  pin: { label: 'Grapple Check (Pin)', mode: 'attackGrapple', feat: 'Pin' },
  trip: { label: 'Grapple Check (Trip)', mode: 'tripGrapple', feat: 'Trip' },
  throw: { label: 'Grapple Check (Throw)', mode: 'throwGrapple', feat: 'Throw' },
  escape: { label: 'Grapple Check (Escape)', mode: 'escapeGrapple' }
});

const NEEDS_TARGET = Object.freeze({
  release: 'Target the creature you are releasing.',
  crush: 'Crush has no check of its own; target the pinned creature to deal its damage.'
});

const warn = (message) => { ui?.notifications?.warn?.(message); return null; };
const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const signed = (value) => `${value >= 0 ? '+' : ''}${value}`;

export function grappleActionKind(actionId, actionData = {}) {
  const text = `${actionId} ${actionData?.name ?? ''} ${actionData?.ruleData?.grappleMode ?? ''}`.toLowerCase();
  for (const kind of ['release', 'escape', 'crush', 'throw', 'trip', 'pin']) if (text.includes(kind)) return kind;
  return text.includes('check') || text.includes('opposed') ? 'check' : 'grab';
}

/** An explicitly supplied target wins; otherwise every creature the user has targeted. */
export function resolveGrappleTargets(context = {}, options = {}) {
  const direct = options?.target?.actor ?? options?.target ?? context?.target?.actor ?? context?.target ?? null;
  if (direct?.type) return [direct];

  const targetId = context?.targetId ?? context?.target?.id ?? context?.attack?.targetId ?? context?.damage?.targetId ?? context?.ruleData?.targetId ?? null;
  if (targetId) {
    const found = game?.actors?.get?.(targetId)
      ?? globalThis.canvas?.tokens?.placeables?.find?.((t) => t?.id === targetId || t?.document?.id === targetId || t?.actor?.id === targetId)?.actor;
    if (found) return [found];
  }
  return Array.from(game?.user?.targets ?? []).map((token) => token?.actor).filter(Boolean);
}

/** Several creatures are targeted: resolves to one of them, 'manual', or null when cancelled. */
async function chooseGrappleTarget(targets, prompt) {
  const rows = targets.map((actor, i) => `<label class="swse-weapon-choice"><input type="radio" name="target" value="${i}"${i === 0 ? ' checked' : ''}> <span>${escapeHTML(actor.name)}</span></label>`);
  rows.push('<label class="swse-weapon-choice"><input type="radio" name="target" value="manual"> <span>Roll without a target (clears my targets; the GM decides the outcome)</span></label>');
  const picked = await prompt({
    title: 'Grapple: choose a target',
    content: `<form class="swse-dialog"><div class="swse-weapon-choice-list">${rows.join('')}</div></form>`,
    label: 'Continue',
    callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      return String(new FormData(root?.querySelector?.('form') ?? root).get('target') ?? '');
    }
  });
  if (picked === 'manual') return picked;
  return /^\d+$/.test(String(picked ?? '')) ? targets[Number(picked)] ?? null : null;
}

/** The attack authority reads the user's targets, so an untargeted roll must really have none. */
function clearUserTargets() {
  for (const token of Array.from(game?.user?.targets ?? [])) token?.setTarget?.(false, { user: game.user, releaseOthers: false });
}

function hasManeuver(actor, kind, feat) {
  if (kind === 'pin') return SWSEGrappling._hasFeat(actor, feat);
  return SWSEGrappling.getAvailableAdvancedManeuvers(actor, null, { includeUnsafe: true }).some((row) => row.key === kind);
}

async function postManualRoll(actor, { label, roll, note = '' }) {
  const total = Number(roll?.total ?? 0) || 0;
  const d20 = Number(roll?.dice?.[0]?.results?.[0]?.result ?? roll?.terms?.find?.((t) => t?.faces === 20)?.results?.[0]?.result);
  const rows = [
    ['Action', label],
    ...(Number.isFinite(d20) ? [['d20', d20], ['Modifier', signed(total - d20)]] : []),
    ['Total', total],
    ['Target', 'None'],
    ['Outcome', 'Awaiting GM adjudication']
  ];
  const content = `
    <section class="swse-chat-card swse-grapple-manual-card">
      <header class="swse-chat-card__header"><strong>${escapeHTML(actor.name)}: ${escapeHTML(label)}</strong></header>
      <div class="swse-chat-card__body">
        ${rows.map(([k, v]) => `<p>${escapeHTML(k)}: <strong>${escapeHTML(v)}</strong></p>`).join('')}
        ${note ? `<p><em>${escapeHTML(note)}</em></p>` : ''}
      </div>
    </section>`;
  await SWSEChat.postHTML({ actor, content, rolls: typeof roll?.toJSON === 'function' ? [roll.toJSON()] : null, flags: { 'foundryvtt-swse': { grappleManualRoll: true } } });
  return { manual: true, label, roll, total, d20: Number.isFinite(d20) ? d20 : null, modifier: Number.isFinite(d20) ? total - d20 : null };
}

async function rollManualGrab(actor, context) {
  // Same weapon, penalty and maneuver as SWSEGrappling.attemptGrab; targetContext 'none' is the attack authority's GM-adjudicated mode.
  const penalty = grabAttackPenalty(abilityKeysOfActor(actor));
  const result = await SWSERoll.rollAttack(actor, SWSEGrappling._getUnarmedAttack(actor), {
    customModifier: penalty,
    maneuver: 'grab',
    actionId: 'grab',
    combatOptions: { grab: true },
    targetContext: { mode: 'none', defenseType: 'reflex' },
    suppressChat: true,
    combatContext: context,
    workflowContext: context
  });
  const roll = result?.roll;
  if (!roll) return null;
  return postManualRoll(actor, { label: 'Grab Attack', roll, note: `Compare with the target's Reflex Defense.${penalty ? ` Includes the ${signed(penalty)} Grab penalty.` : ''}` });
}

async function rollManualCheck(actor, { label, mode }) {
  const bonus = await SWSEGrappling._rollGrappleBonus(actor, { mode });
  const roll = await globalThis.SWSE.RollEngine.safeRoll(`1d20 + ${bonus}`, {}, { domain: `combat.grapple.${mode}` });
  return roll ? postManualRoll(actor, { label, roll, note: "Compare with the opponent's Grapple check." }) : null;
}

async function executeUntargeted(sheet, kind, { actionId, actionData, actionType, context, options }) {
  const actor = sheet.actor;
  if (NEEDS_TARGET[kind]) return warn(NEEDS_TARGET[kind]);

  const check = MANUAL_CHECKS[kind];
  if (check?.feat && !hasManeuver(actor, kind, check.feat)) return warn(`${actor.name} lacks the ${check.feat} feat.`);
  if (kind === 'grab') {
    const limb = GrappleLegalityEngine.validateFreeLimb(actor, { ruleData: actionData?.ruleData ?? {} });
    if (limb.allowed === false) return warn(limb.reason);
  }

  let roll = kind === 'grab'
    ? () => rollManualGrab(actor, context)
    : () => rollManualCheck(actor, check);
  if (kind === 'escape') {
    const method = await SWSEGrappling._resolveEscapeMode(actor, { escapeMode: actionData?.ruleData?.escapeMode ?? options?.escapeMode ?? null, promptEscapeMode: actionData?.ruleData?.promptEscapeMode ?? true });
    if (!method) return null;
    if (method === 'strength') return warn('Target the creature or weapon holding you to use its Strength escape DC.');
    // Acrobatics is an ordinary skill check with its own dialog and chat card.
    if (method === 'acrobatics') roll = () => SWSEGrappling._rollSkillCheck(actor, 'acrobatics', { sourceName: 'Escape Grapple (no target: GM adjudicates)', skillUse: { key: 'escape-grapple', label: 'Escape Grapple' }, useKey: 'escape-grapple' });
  }

  let spent = null;
  if (actionData?.spendAction !== false) {
    spent = await sheet._spendActionEconomy(actionType, {
      source: options?.source ?? context?.source?.invocation ?? 'grapple', actionId, actionName: actionData?.name ?? actionId, manualRoll: true
    });
    if (!spent?.permitted) return null;
  }
  let result = null;
  try {
    result = await roll();
  } finally {
    if (!result && spent?.committed) await spent.rollback();
    if (spent?.committed) await sheet.requestSurfaceRender?.({ reason: 'action-economy-persist' });
  }
  return result ?? null;
}

/** `prompt` is the calling sheet's dialog; the workflow itself does not depend on the UI layer. */
export async function executeGrappleCombatWorkflow(sheet, context = {}, options = {}, { prompt }) {
  const actor = sheet.actor;
  const actionData = context?.action ?? {};
  const actionId = actionData?.id ?? context?.actionId ?? 'grapple';
  const actionType = sheet._deriveCombatActionEconomyType(actionData);
  const kind = grappleActionKind(actionId, actionData);

  const targets = resolveGrappleTargets(context, options);
  const target = targets.length > 1 ? await chooseGrappleTarget(targets, prompt) : targets[0] ?? 'manual';
  if (!target) return null;
  if (target === 'manual') {
    if (targets.length) clearUserTargets();
    return executeUntargeted(sheet, kind, { actionId, actionData, actionType, context, options });
  }

  const actorId = actor?.id ?? actor?._id ?? null;
  const targetId = target?.id ?? target?._id ?? null;
  if (actorId && targetId && actorId === targetId) return warn('A creature cannot grapple itself.');

  const ruleData = actionData?.ruleData ?? {};
  const mode = String(ruleData.grappleMode ?? '').trim().toLowerCase();
  const legality = mode === 'release' || mode === 'escape'
    ? GrappleLegalityEngine.validateTargetPair(actor, target)
    : mode && mode !== 'grab'
      ? GrappleLegalityEngine.validateExistingGrapple(actor, target, { ruleData })
      : GrappleLegalityEngine.validateInitiate(actor, target, { ruleData });
  if (!await GrappleLegalityEngine.confirm(legality, { actionName: actionData?.name ?? actionId })) return null;

  if (actionData?.spendAction !== false) {
    const allowed = await sheet._applyActionEconomy(actionType, {
      source: options?.source ?? context?.source?.invocation ?? 'grapple',
      actionId,
      actionName: actionData?.name ?? actionId,
      combatContext: context
    });
    if (!allowed) return null;
  }

  const workflowOptions = {
    ...options,
    target,
    actionId,
    combatContext: context,
    workflowContext: context,
    ruleData,
    maxTargetSizeDelta: ruleData.maxTargetSizeDelta,
    requiresReach: ruleData.requiresReach,
    requiresFreeLimb: ruleData.requiresFreeLimb,
    escapeMode: ruleData.escapeMode ?? options?.escapeMode ?? null,
    promptEscapeMode: ruleData.promptEscapeMode ?? true,
    skipLegalityConfirm: true
  };

  switch (kind) {
    case 'release': return SWSEGrappling.releaseGrapple(actor, target, workflowOptions);
    case 'escape': return SWSEGrappling.escapeGrapple(actor, target, workflowOptions);
    case 'crush': return SWSEGrappling.crushPinnedOpponent(actor, target, workflowOptions);
    case 'throw': return SWSEGrappling.throwGrappledOpponent(actor, target, workflowOptions);
    case 'trip': return SWSEGrappling.tripGrappledOpponent(actor, target, workflowOptions);
    case 'pin': return SWSEGrappling.attemptPin(actor, target, workflowOptions);
    case 'check': return SWSEGrappling.grappleCheck(actor, target, workflowOptions);
    default: return SWSEGrappling.attemptGrab(actor, target, workflowOptions);
  }
}
