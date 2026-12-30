/**
 * Coup de Grace combat-tab workflow (P5C-RATCHET-AMEND-32; belongs to the FC-033 combat-tab action list, not FC-032). Unprotected sheet-side orchestration; it owns NO rule.
 *
 * Printed rule (Core Rulebook, Full-Round Actions, Coup de Grace) and owner rulings 2026-12-29/30 (register CDG-RD-001..007):
 *  - a full-round action against a helpless target, with a melee weapon or a ranged weapon the attacker is adjacent with;
 *  - NO attack roll: the attack automatically hits and automatically scores a critical hit for the fixed printed x2
 *    (AttackOutcomeResolver `coupDeGrace`, damage composition `coupDeGrace`);
 *  - a defender reduced to 0 HP, or an unconscious/disabled defender that is hit, dies / is destroyed (DamageResolutionEngine);
 *    stun and ion damage never kill; vehicles and objects are ineligible;
 *  - death persists as ONE `dead` status effect through ActorEngine (applyDamageImpl); a droid's destruction keeps its droidState marker.
 *
 * Declared context (hybrid policy): the table declares that the target is helpless and, for a ranged weapon, adjacent; Foundry never needs a canvas,
 * token or combat tracker for that. A bottom-condition-track creature is unconscious and helpless (verified from state, owner ruling). A disabled
 * droid is NOT presumed helpless: an authenticated GM must confirm it (source `gm-confirmed`); a player cannot.
 *
 * Cost and refusal contract (CombatWorkflowResult): every refusal happens BEFORE anything is spent. After the action and ammunition are paid, damage
 * that the damage authority refuses (adjudication required) settles NOTHING: no death, no `swse.coupDeGrace` event, no kill claim (AMEND-28).
 * A GM-confirmed droid helplessness maps to `adjudicated` (the calculation and application ran on the GM's confirmation).
 */
import { CombatWorkflowResult } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-result.js";
import { AttackOutcomeResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/attack-outcome-resolver.js";
import { ConditionTrackRules } from "/systems/foundryvtt-swse/scripts/engine/combat/ConditionTrackRules.js";
import { AmmoSystem } from "/systems/foundryvtt-swse/scripts/engine/inventory/ammo-system.js";
import { isRangedWeapon } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { checkAttackSourceReadiness, refuseUnreadyAttack } from "/systems/foundryvtt-swse/scripts/combat/rolls/attack-readiness-gate.js";

/** Actor types a Coup de Grace can target. Vehicles, objects and devices are ineligible (printed). */
export const COUP_DE_GRACE_ELIGIBLE_TYPES = Object.freeze(['character', 'npc', 'beast', 'droid']);

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const warn = (message) => { globalThis.ui?.notifications?.warn?.(message); };

/** The single target: an explicit one, a target id, else the user's one targeted token. `{ target, count }`. */
export function resolveCoupDeGraceTarget(context = {}, options = {}) {
  const direct = options?.target?.actor ?? options?.target ?? context?.target?.actor ?? context?.target ?? null;
  if (direct?.type) return { target: direct, count: 1 };
  const targetId = context?.targetId ?? context?.attack?.targetId ?? context?.damage?.targetId ?? context?.ruleData?.targetId ?? null;
  if (targetId) {
    const found = globalThis.game?.actors?.get?.(targetId);
    if (found) return { target: found, count: 1 };
  }
  const targeted = Array.from(globalThis.game?.user?.targets ?? []).map((t) => t?.actor).filter(Boolean);
  return { target: targeted[0] ?? null, count: targeted.length };
}

/** Does the actor's own state say it is at the bottom of the condition track (unconscious)? */
export function isAtBottomOfConditionTrack(actor) {
  const cap = ConditionTrackRules.getConditionStepCap();
  return Number(actor?.system?.conditionTrack?.current ?? 0) >= cap;
}

function isDisabledDroid(actor) {
  return actor?.type === 'droid'
    && (actor?.system?.droidState?.status === 'disabled' || actor?.system?.droidState?.disabled === true || isAtBottomOfConditionTrack(actor) || Number(actor?.system?.hp?.value ?? 1) <= 0);
}

/**
 * Where does helplessness come from? Pure, no prompts.
 *  - a creature on the bottom condition-track step: unconscious and helpless, `verified` (owner ruling CDG-RD-007);
 *  - a disabled droid: requires confirmation by an authenticated GM (`needsGmConfirmation`), never presumed;
 *  - anything else: the table declares it (`needsDeclaration`); a GM's declaration is `gm-confirmed`, a player's is `player-declared`.
 */
export function classifyHelplessness(target, { isGM = false } = {}) {
  if (!target) return { needsDeclaration: true, source: isGM ? 'gm-confirmed' : 'player-declared', basis: 'declared' };
  if (target.type === 'droid' && isDisabledDroid(target)) return { needsGmConfirmation: true, source: 'gm-confirmed', basis: 'disabled-droid' };
  if (target.type !== 'droid' && isAtBottomOfConditionTrack(target)) return { established: true, source: 'verified', basis: 'bottom-condition-track' };
  return { needsDeclaration: true, source: isGM ? 'gm-confirmed' : 'player-declared', basis: 'declared' };
}

const defaultDeps = {
  isGM: () => globalThis.game?.user?.isGM === true,
  confirm: async ({ title, content }) => {
    const { SWSEDialogV2 } = await import('/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js');
    return (await SWSEDialogV2.confirm({ title, content, defaultYes: false })) === true;
  },
  rollDamage: async (...args) => (await import('/systems/foundryvtt-swse/scripts/combat/rolls/damage.js')).rollDamage(...args),
  buildDamagePacket: async (...args) => (await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-packet-builder.js')).buildDamagePacket(...args),
  applyPacket: async (target, packet) => (await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js')).DamageSystem.applyPacketToActor(target, packet),
  postHtml: async ({ actor, content }) => (await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js')).SWSEChat.postHTML({ actor, content }),
  emit: (payload) => globalThis.Hooks?.callAll?.('swse.coupDeGrace', payload)
};

/**
 * @param {object} sheet           the character-like sheet (actor, _spendActionEconomy)
 * @param {object} context         combat workflow context (`context.action` is the catalog record)
 * @param {object} options         routing options (an explicit `target` / `weapon` may be supplied)
 * @param {object} deps            injectable seams: resolveWeapon(actor, actionData), plus the defaults above
 */
export async function executeCoupDeGraceWorkflow(sheet, context = {}, options = {}, deps = {}) {
  const d = { ...defaultDeps, ...deps };
  const actor = sheet?.actor;
  const actionData = context?.action ?? {};
  const actionId = actionData?.id ?? context?.actionId ?? 'coup-de-grace';
  const refuse = (reason, message) => {
    if (message) warn(message);
    return CombatWorkflowResult.refused(reason, { notified: true, ...(message ? { message } : {}) });
  };
  if (!actor) return CombatWorkflowResult.refused('no-actor');

  // 1. Target and eligibility (nothing is spent on a refusal).
  const { target, count } = resolveCoupDeGraceTarget(context, options);
  if (count > 1) return refuse('coup-de-grace-single-target', 'Coup de Grace has one target: select exactly one.');
  if (target && (target === actor || (target.id && target.id === actor.id))) return refuse('coup-de-grace-self-target', 'A creature cannot deliver a Coup de Grace to itself.');
  if (target && !COUP_DE_GRACE_ELIGIBLE_TYPES.includes(target.type)) {
    return refuse('coup-de-grace-ineligible-target', `Coup de Grace cannot target ${target.name ?? 'this'} (${target.type ?? 'unknown'}): vehicles and objects are not eligible.`);
  }

  // 2. Weapon: a ready melee weapon, or a ranged weapon the attacker declares is adjacent to the target.
  const weapon = (await d.resolveWeapon?.(actor, actionData, options)) ?? null;
  if (!weapon) return refuse('coup-de-grace-no-weapon', 'Ready a weapon (or fight unarmed) to deliver a Coup de Grace.');
  const gate = (d.checkReadiness ?? checkAttackSourceReadiness)(actor, weapon, {});
  if (!gate.ok) { refuseUnreadyAttack(weapon, gate); return CombatWorkflowResult.refused('weapon-not-ready', { notified: true }); }
  const ranged = isRangedWeapon(weapon);
  const ammoCost = AmmoSystem.resolveAmmoCost({ weapon, workflowContext: null, options: { actionData, actionId } });
  const ammoCheck = AmmoSystem.preflightAmmunition(actor, weapon, ammoCost, { actionData, actionId });
  if (ammoCheck?.ok === false) return refuse('insufficient-ammunition', ammoCheck.message || `${weapon.name} does not have enough ammunition.`);

  // 3. Helplessness (declared context, hybrid policy) and ranged adjacency.
  const isGM = d.isGM() === true;
  const help = classifyHelplessness(target, { isGM });
  let helplessSource = help.source;
  if (help.needsGmConfirmation) {
    if (!isGM) return refuse('droid-helplessness-needs-gm-confirmation', `${target.name} is a disabled droid. Its helplessness is not presumed: the GM must confirm it before a Coup de Grace.`);
    const ok = await d.confirm({ title: 'Confirm: disabled droid is helpless', content: `<p>Confirm that <strong>${esc(target.name)}</strong> is helpless (a disabled droid is not presumed helpless).</p>` });
    if (!ok) return CombatWorkflowResult.cancelled('user-cancelled');
  } else if (help.needsDeclaration) {
    const ok = await d.confirm({ title: 'Coup de Grace: helpless target', content: `<p>Declare that <strong>${esc(target?.name ?? 'the target')}</strong> is helpless (for example bound, asleep, paralysed or unconscious).${isGM ? '' : ' The GM may adjudicate otherwise.'}</p>` });
    if (!ok) return CombatWorkflowResult.cancelled('user-cancelled');
  }
  if (ranged) {
    const adjacent = await d.confirm({ title: 'Coup de Grace: ranged weapon', content: `<p>A ranged weapon can deliver a Coup de Grace only against an <strong>adjacent</strong> target. Declare that you are adjacent to ${esc(target?.name ?? 'the target')}.</p>` });
    if (!adjacent) return refuse('coup-de-grace-ranged-not-adjacent', 'Coup de Grace with a ranged weapon needs an adjacent target.');
  }
  const disabledConfirmedBy = help.needsGmConfirmation && isGM ? 'gm' : null;

  // 4. Pay: ONE full-round action (the shared consumption authority; its handle gives it back), then ammunition.
  const spend = await sheet._spendActionEconomy('full-round', { source: options?.source ?? 'coup-de-grace', actionId, actionName: actionData?.name ?? 'Coup de Grace', combatContext: context });
  if (!spend?.allowed) return CombatWorkflowResult.refused('action-economy-denied', { notified: true });
  const giveBack = async (ammoSpend) => {
    if (ammoSpend?.spent) await AmmoSystem.rollbackSpend(actor, weapon, ammoSpend);
    await spend?.rollback?.();
  };
  let ammoSpend = null;
  try {
    ammoSpend = await AmmoSystem.spendForWorkflow(actor, weapon, { workflowContext: null, options: { actionData, actionId }, optionModifiers: {} });
    if (ammoSpend?.success === false) { await giveBack(null); return refuse('insufficient-ammunition', ammoSpend.message || `${weapon.name} does not have enough ammunition.`); }

    // 5. The attack: no roll. The outcome authority declares automatic hit, automatic critical, fixed x2.
    const outcome = AttackOutcomeResolver.resolve({ coupDeGrace: true });
    const rollContext = {
      target, hit: true, isHit: true, isCritical: true, critMultiplier: outcome.damageMultiplier, coupDeGrace: true, actionId,
      applyOptions: { coupDeGrace: { helplessSource, ...(disabledConfirmedBy ? { disabledConfirmedBy } : {}) } }
    };
    const roll = await d.rollDamage(actor, weapon, rollContext);
    if (!roll) { await giveBack(ammoSpend); return refuse('coup-de-grace-damage-not-rolled', 'Coup de Grace damage could not be rolled; nothing was spent.'); }

    // 6. Apply through the one damage path (packet -> actor.applyDamage -> ActorEngine.applyDamage -> DamageResolutionEngine).
    const gmDecides = [];
    let applied = null;
    if (target) {
      const packet = await d.buildDamagePacket({ attacker: actor, target, weapon, roll, amount: roll.total, workflowContext: rollContext, options: rollContext });
      applied = await d.applyPacket(target, packet);
    }
    const refused = !applied || applied.adjudicationRequired === true || applied.blocked === true || applied.success === false || !applied.resolution;
    const resolution = refused ? null : applied.resolution;
    const killed = !!resolution && (resolution.dead === true || resolution.destroyed === true) && resolution.coupDeGraceKill === true;
    const deathNotPersisted = killed && resolution.dead === true && resolution.deathPersisted !== true;

    if (!target) gmDecides.push(`No target actor: apply ${roll.total} damage (double, automatic critical) to the target and determine the outcome by hand.`);
    else if (refused) gmDecides.push(`Damage (${roll.total}) was NOT applied automatically${applied?.adjudicationRequired ? ' (the damage authority requires GM adjudication)' : ''}. Nothing was settled: no death, no event. The GM applies the damage by hand.`);
    else if (deathNotPersisted) gmDecides.push(`${target.name} dies, but the dead status could not be written. The GM marks ${target.name} as dead.`);

    // 7. The event contract (swse.coupDeGrace) fires only when the damage really settled.
    const settled = !!target && !refused;
    const damageDealt = settled ? Number(applied?.applied ?? roll.total) : 0;
    if (settled) d.emit({ attacker: actor, target, weapon, damage: damageDealt, killed, autoCritical: true, doubledDamage: true });

    const lines = [
      `<b>${esc(actor.name)}</b> delivers a <strong>Coup de Grace</strong>${target ? ` to <b>${esc(target.name)}</b>` : ''} with ${esc(weapon.name)}: no attack roll, automatic hit, automatic critical, damage x2 (${roll.total}).`,
      `<em>Helpless: ${esc(help.basis === 'bottom-condition-track' ? 'bottom of the condition track (verified)' : helplessSource)}.</em>`
    ];
    if (settled && killed) lines.push(`<em style="color: red;">${esc(target.name)} ${resolution.destroyed ? 'is destroyed' : 'is dead'}.</em>`);
    else if (settled) lines.push(`<em>${esc(target.name)} takes ${damageDealt} damage and survives (not reduced to 0 HP, or the stun/ion effects resolved instead).</em>`);
    for (const g of gmDecides) lines.push(`<p><strong>GM decides:</strong> ${esc(g)}</p>`);
    await d.postHtml({ actor, content: lines.join('<br>') });

    const payload = { outcome, damage: roll.total, damageApplied: applied, killed, helplessSource, target, weapon };
    const meta = { action: actionData, helplessSource };
    if (gmDecides.length) return CombatWorkflowResult.adjudicated(payload, { ...meta, gmDecides });
    if (disabledConfirmedBy) return CombatWorkflowResult.adjudicated(payload, { ...meta, gmDecides: [], appliedOnGmConfirmation: true, confirmedBy: 'gm' });
    return CombatWorkflowResult.resolved(payload, meta);
  } catch (err) {
    // Something threw before the damage was applied (the apply step swallows its own errors): give the payments back.
    await giveBack(ammoSpend);
    throw err;
  }
}

export default executeCoupDeGraceWorkflow;
