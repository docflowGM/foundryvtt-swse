/**
 * SWSE Chat Interaction Bridge
 *
 * The single chat-render hook owner for SWSE chat interactions.
 * This is UI plumbing only: it binds controls and delegates to engines/adapters.
 * It does not roll dice, compute game math, or mutate actors directly.
 */

import { enhanceSWSEChatMessage } from "/systems/foundryvtt-swse/scripts/ui/chat/chat-surface-enhancer.js";
import { buildVirtualUnarmedWeapon } from "/systems/foundryvtt-swse/scripts/engine/combat/unarmed-attack-helper.js";
import { getSelfDestructDamage, hydrateDroidPart, getDroidPartRuleOverlay } from "/systems/foundryvtt-swse/scripts/data/droid-part-schema.js";
import { firstKnownDroidSize } from "/systems/foundryvtt-swse/scripts/domain/droids/droid-size-rules.js";
import { DROID_SIZE_UNRESOLVED_NOTICE } from "/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js";
import { decodeCombatWorkflowContext } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-context-serializer.js";
import { buildDamagePacket } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-packet-builder.js";
import { GrappleLegalityEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/grapple-legality-engine.js";
import { ActionEconomyConsumption } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js";
import { decodeDamageComponents } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-component-rules.js";

let registered = false;

function normalizeRoot(html) {
  if (html instanceof HTMLElement) return html;
  if (html?.[0] instanceof HTMLElement) return html[0];
  return null;
}

function markBound(el, key) {
  const marker = `swse${key}Bound`;
  if (el.dataset?.[marker] === 'true') return false;
  el.dataset[marker] = 'true';
  return true;
}


function userCanControlActor(actor) {
  if (!actor) return false;
  if (game?.user?.isGM) return true;
  return actor.isOwner === true;
}

function labelForGrappleAction(action, button = null) {
  const explicit = button?.dataset?.actionName || button?.textContent?.trim();
  if (explicit) return explicit;
  const labels = {
    'grapple-check': 'Opposed Grapple',
    pin: 'Attempt Pin',
    trip: 'Trip Grappled Opponent',
    throw: 'Throw Grappled Opponent',
    crush: 'Crush Pinned Opponent',
    escape: 'Escape Grapple',
    release: 'Release Grapple'
  };
  return labels[action] ?? 'Grapple Action';
}

function actionCostForGrappleAction(action, button = null) {
  const explicit = button?.dataset?.actionCost || button?.dataset?.actionType;
  if (explicit) return explicit;
  if (action === 'release') return 'free';
  return 'standard';
}

async function spendGrappleActionEconomy(actor, target, action, button = null) {
  const actionType = actionCostForGrappleAction(action, button);
  const actionName = labelForGrappleAction(action, button);
  return await ActionEconomyConsumption.spend(actor, actionType, {
    source: 'chat-grapple-follow-through',
    sourceName: actionName,
    actionName,
    grappleAction: action,
    targetId: target?.id ?? target?._id ?? null,
    targetName: target?.name ?? ''
  }, {
    gmOverride: button?.dataset?.gmOverride === 'true' || button?.dataset?.gmOverride === true,
    notify: true
  });
}

function actorFromId(id) {
  if (!id) return null;
  return game.actors?.get?.(id)
    ?? canvas?.tokens?.placeables?.find?.(t => t.id === id || t.document?.id === id || t.actor?.id === id)?.actor
    ?? null;
}


// P5C-RATCHET-AMEND-30 (FC-028/FC-144): an actor with no recorded size has no size. It is never Medium.
function actorSize(actor) {
  return firstKnownDroidSize(actor?.system?.size, actor?.system?.droidSystems?.size, actor?.system?.droidSize);
}

function buildVirtualDroidPartWeapon(actor, itemId) {
  const ruleId = String(itemId || '').replace(/^swse-droid-part-/, '');
  const part = hydrateDroidPart({ id: ruleId });
  // AMEND-30: hydrateDroidPart resolves through the slugged id ('self-destruct-system' slugs to 'self-destruct'), so the
  // overlay-only self-destruct entries never hydrate a weaponProfile and this builder fell through to an invented 1d6 for every droid.
  const profile = part.weaponProfile ?? getDroidPartRuleOverlay()?.[ruleId]?.weaponProfile ?? {};
  const sizeScaled = !!profile.damageBySize;
  const damage = sizeScaled
    ? getSelfDestructDamage(actorSize(actor), { miniaturized: profile.miniaturized === true })
    : (profile.damage ?? '1d6');
  // AMEND-30: size-scaled damage with no known size (or no printed value for that size) is not invented. No weapon is built, so nothing
  // is rolled or spent; the GM resolves the size (recorded override) or adjudicates the effect at the table.
  if (sizeScaled && !damage) {
    ui?.notifications?.warn?.(DROID_SIZE_UNRESOLVED_NOTICE);
    return null;
  }
  return {
    id: itemId,
    name: profile.name ?? part.name ?? 'Droid Part',
    type: 'weapon',
    img: actor?.img ?? 'icons/svg/aura.svg',
    flags: { 'foundryvtt-swse': { virtual: true, droidPart: true, droidPartId: ruleId, selfDestruct: profile.selfDestruct === true } },
    system: {
      damage: damage || '1d6',
      damageType: profile.damageType ?? 'normal',
      attackAttribute: profile.mode === 'ranged' || profile.mode === 'area' ? 'dex' : 'str',
      meleeOrRanged: profile.mode === 'ranged' || profile.mode === 'area' ? 'ranged' : 'melee',
      weaponType: profile.weaponType ?? 'simple',
      weaponGroup: profile.weaponType ?? 'simple',
      proficiency: profile.weaponType ?? 'simple',
      range: profile.range ?? '',
      attackBonus: profile.attackBonus ?? 0,
      integrated: true,
      description: part.description ?? ''
    }
  };
}

function itemFromActor(actor, itemId) {
  if (!actor || !itemId) return null;
  if (itemId === 'swse-virtual-unarmed' || String(itemId).startsWith('swse-virtual-unarmed')) {
    return buildVirtualUnarmedWeapon(actor, { id: itemId });
  }
  if (String(itemId).startsWith('swse-droid-part-')) {
    return buildVirtualDroidPartWeapon(actor, itemId);
  }
  return actor.items?.get?.(itemId) ?? actor.items?.find?.(item => item.id === itemId || item._id === itemId) ?? null;
}

function boolFromDataset(value) {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return null;
}

function mergeDamageButtonWorkflowContext(button, decoded = null) {
  const context = decoded && typeof decoded === 'object' ? { ...decoded } : {};
  const attack = { ...(context.attack ?? {}) };
  const damage = { ...(context.damage ?? {}) };
  const resources = { ...(context.resources ?? {}) };
  const tags = new Set(Array.isArray(context.contextTags) ? context.contextTags : []);
  for (const tag of String(button.dataset.contextTags || '').split('|')) {
    if (tag.trim()) tags.add(tag.trim());
  }

  if (button.dataset.workflowId) context.workflowId = context.workflowId ?? button.dataset.workflowId;
  if (button.dataset.actionId) context.actionId = context.actionId ?? button.dataset.actionId;
  if (button.dataset.attackMode) attack.mode = attack.mode ?? button.dataset.attackMode;
  if (button.dataset.target) context.targetId = context.targetId ?? button.dataset.target;

  const hit = button.dataset.hit;
  if (hit === 'true') damage.hit = true;
  else if (hit === 'false') damage.hit = false;
  else if (damage.hit === undefined) damage.hit = null;

  const buttonDamageTypes = String(button.dataset.damageTypes || '').split('|').map(v => v.trim()).filter(Boolean);
  if (button.dataset.damageType) damage.damageType = damage.damageType ?? button.dataset.damageType;
  if (buttonDamageTypes.length) damage.damageTypes = Array.from(new Set([...(Array.isArray(damage.damageTypes) ? damage.damageTypes : []), ...buttonDamageTypes]));
  const buttonComponents = decodeDamageComponents(button.dataset.damageComponents || '');
  if (buttonComponents.length) damage.damageComponents = buttonComponents;

  damage.crit = boolFromDataset(button.dataset.isCrit) ?? damage.crit;
  damage.natural1 = boolFromDataset(button.dataset.natural1) ?? damage.natural1;
  damage.natural20 = boolFromDataset(button.dataset.natural20) ?? damage.natural20;
  damage.critMultiplier = Number.parseInt(button.dataset.critMult, 10) || damage.critMultiplier || 2;

  attack.isArea = boolFromDataset(button.dataset.areaAttack) ?? attack.isArea;
  attack.isBurstFire = boolFromDataset(button.dataset.burstFire) ?? attack.isBurstFire;
  attack.isAutofire = boolFromDataset(button.dataset.autofire) ?? attack.isAutofire;
  attack.isStun = boolFromDataset(button.dataset.stun) ?? attack.isStun;
  attack.isIon = boolFromDataset(button.dataset.ion) ?? attack.isIon;
  resources.ammoCost = Number.parseInt(button.dataset.ammoCost, 10) || resources.ammoCost || 0;

  return {
    ...context,
    contextTags: [...tags],
    attack,
    damage,
    resources
  };
}

async function handleCombatDamageRollButton(event, button, message) {
  event.preventDefault();
  event.stopPropagation();

  if (isAttackMessageSuperseded(message)) {
    warnSupersededDamageAttempt(message);
    return;
  }

  const attacker = actorFromId(button.dataset.attacker || button.dataset.actorId);
  const target = actorFromId(button.dataset.target);
  const weapon = itemFromActor(attacker, button.dataset.weapon);

  if (!attacker || !weapon) {
    ui?.notifications?.warn?.('Damage roll context could not be resolved.');
    return;
  }

  const combatContext = mergeDamageButtonWorkflowContext(button, decodeCombatWorkflowContext(button.dataset.workflowContext));
  const resolvedTarget = target || actorFromId(combatContext?.targetId) || null;
  const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');
  await SWSERoll.rollDamage(attacker, weapon, {
    target: resolvedTarget,
    isCritical: button.dataset.isCrit === 'true' || combatContext?.damage?.crit === true,
    critMultiplier: Number.parseInt(button.dataset.critMult, 10) || combatContext?.damage?.critMultiplier || 2,
    damageComponents: combatContext?.damage?.damageComponents ?? decodeDamageComponents(button.dataset.damageComponents || ''),
    combatContext,
    workflowContext: combatContext
  });
}

/**
 * Phase 3 rolling-system alignment: a successful attack reroll marks the
 * original attack message `flags.foundryvtt-swse.superseded = true` (see
 * meta-resource-feat-resolver.js resolveAttackRerollButton). Damage actions
 * on that original, now-stale card must not silently apply damage from
 * before the reroll — the reroll's own message is authoritative instead.
 */
/**
 * Phase 5 rolling-system alignment: a combined Full Attack card's damage
 * button carries data-attack-instance-id/data-expected-revision (see
 * full-attack-card-renderer.js). If a reroll advanced that ONE attack's
 * stored revision since this button was rendered, the button is stale —
 * refuse rather than applying damage from a superseded hit/critical after
 * a reroll made it a miss (or changed its critical multiplier). Returns
 * false (not stale) for any button without these attributes — an ordinary
 * single-attack damage button, unaffected.
 */
async function isFullAttackRowStale(message, button) {
  const attackInstanceId = button?.dataset?.attackInstanceId;
  if (!attackInstanceId) return false;
  try {
    const { getAttackEntry } = await import('/systems/foundryvtt-swse/scripts/engine/combat/full-attack-message-state.js');
    const entry = getAttackEntry(message, attackInstanceId);
    if (!entry) return false;
    const expectedRevision = Number(button.dataset.expectedRevision ?? 0);
    return entry.activeRevision !== expectedRevision;
  } catch (_err) {
    return false;
  }
}

function warnStaleFullAttackRow() {
  ui?.notifications?.warn?.('This attack was rerolled after this card was rendered. Reopen the card to see the current result before rolling or applying damage.');
}

function isAttackMessageSuperseded(message) {
  try {
    return message?.getFlag?.('foundryvtt-swse', 'superseded') === true;
  } catch (_err) {
    return false;
  }
}

function warnSupersededDamageAttempt(message) {
  const supersededBy = (() => {
    try { return message?.getFlag?.('foundryvtt-swse', 'supersededBy') ?? null; } catch (_err) { return null; }
  })();
  console.warn('[SWSE Chat] Damage action blocked: attack message has been superseded by a reroll.', { messageId: message?.id, supersededBy });
  ui?.notifications?.warn?.('This attack was superseded by a reroll. Use the newer reroll message to roll or apply damage.');
}

// Phase 4 rolling-system alignment (docs/audits/rolling-system-alignment-phase-4.md,
// "Damage-action routing behavior"): before this pass, "Apply Damage" had no
// idempotency tracking at all — clicking it twice (double-click, accidental
// re-click, a second GM clicking the same button) applied the same damage
// packet to the same target's HP twice with no record. No existing
// mechanism in this codebase explicitly permits re-applying the same
// message's damage to the same target, so this defaults to a hard block
// with a receipt, not a silent allowance — a GM who genuinely needs to
// reapply can still adjust HP directly.
function damageApplicationReceiptKey(weaponKey, targetId) {
  return `${weaponKey || 'unknown-weapon'}:${targetId || 'selected'}`;
}

function findDamageApplicationReceipt(message, key) {
  try {
    const receipts = message?.getFlag?.('foundryvtt-swse', 'damageApplications');
    return Array.isArray(receipts) ? receipts.find(r => r?.key === key) ?? null : null;
  } catch (_err) {
    return null;
  }
}

// Returns true when the receipt was persisted, false when the (best-effort) write failed.
async function recordDamageApplicationReceipt(message, key, receipt) {
  try {
    const existing = message?.getFlag?.('foundryvtt-swse', 'damageApplications');
    const receipts = Array.isArray(existing) ? existing : [];
    // A missing persistence method is a failed save, never a silent success (optional chaining would skip the write and still report true).
    if (typeof message?.setFlag !== 'function') {
      console.warn('[SWSE Chat] Damage application receipt could not be saved: the chat message has no setFlag (damage was still applied).');
      return false;
    }
    await message.setFlag('foundryvtt-swse', 'damageApplications', [...receipts, { key, ...receipt }]);
    return true;
  } catch (err) {
    // Best-effort: a failed receipt write must never undo the damage that
    // was already applied to the actor — it only means a future duplicate
    // click won't be caught, which is a lesser failure than losing the
    // player's already-applied damage.
    console.warn('[SWSE Chat] Failed to record damage application receipt (damage was still applied).', err);
    return false;
  }
}

async function handleLegacyDamageRollButton(event, button, message) {
  event.preventDefault();
  event.stopPropagation();

  if (isAttackMessageSuperseded(message)) {
    warnSupersededDamageAttempt(message);
    return;
  }
  if (await isFullAttackRowStale(message, button)) {
    warnStaleFullAttackRow();
    return;
  }

  const actor = actorFromId(button.dataset.actorId)
    || actorFromId(button.dataset.attacker)
    || actorFromId(message?.speaker?.actor);
  const weaponId = button.dataset.weaponId;
  const weapon = itemFromActor(actor, weaponId);

  if (!actor || !weapon) {
    const actorLabel = button.dataset.actorId || message?.speaker?.actor || 'missing actor';
    const weaponLabel = weaponId || 'missing weapon';
    console.warn('[SWSE Chat] Damage roll context could not be resolved.', { actor: actorLabel, weapon: weaponLabel, messageId: message?.id });
    ui?.notifications?.warn?.('Damage roll context could not be resolved.');
    return;
  }

  const combatContext = mergeDamageButtonWorkflowContext(button, decodeCombatWorkflowContext(button.dataset.workflowContext));
  const target = actorFromId(button.dataset.target) || actorFromId(combatContext?.targetId) || null;
  // Phase 5D-I-C-A: an effect-only attack form (no damage roll) applies its outcome effects from this card action instead of rolling damage
  if (combatContext?.special?.mechanics?.some?.((m) => m?.effectOnly === true)) {
    if (!target) { ui?.notifications?.warn?.('Select a target to apply this attack\'s effects.'); return; }
    // Owner correction 2026-12-30 (AMEND-28): the effects of an effect-only attack depend on a hit decided against a Reflex that is incomplete
    // while the target has an active personal shield whose class is unresolved. Settle nothing; the GM adjudicates the hit first.
    const shieldAdj = target?.system?.derived?.shield?.adjudication;
    if (shieldAdj?.required === true && shieldAdj?.reason === 'shield-class-unresolved') {
      ui?.notifications?.warn?.(`${target?.name ?? 'The target'} has an active personal shield whose class is unresolved: the hit is not authoritative. No effects were applied; the GM must adjudicate the hit first.`);
      return;
    }
    const { applyEffectOnlyOutcome } = await import('/systems/foundryvtt-swse/scripts/engine/combat/canonical-special-effects.js');
    const out = await applyEffectOnlyOutcome({ special: combatContext.special, target, attacker: actor, weapon, message, weaponLabel: weapon?.name ?? 'Weapon' });
    if (!out.applied.length) ui?.notifications?.info?.(`${weapon?.name ?? 'Attack'}: no effect applied (${out.skipped.map((s) => `${s.id}: ${s.reason}`).join('; ') || 'none'}).`);
    return;
  }
  const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');
  await SWSERoll.rollDamage(actor, weapon, {
    isCritical: button.dataset.isCrit === 'true' || combatContext?.damage?.crit === true,
    critMultiplier: Number.parseInt(button.dataset.critMult, 10) || combatContext?.damage?.critMultiplier || 2,
    twoHanded: button.dataset.twoHanded === 'true',
    damageComponents: combatContext?.damage?.damageComponents ?? decodeDamageComponents(button.dataset.damageComponents || ''),
    target,
    combatContext,
    workflowContext: combatContext
  });
}

async function handleApplyDamageButton(event, button, message) {
  event.preventDefault();
  event.stopPropagation();

  if (isAttackMessageSuperseded(message)) {
    warnSupersededDamageAttempt(message);
    return;
  }
  if (await isFullAttackRowStale(message, button)) {
    warnStaleFullAttackRow();
    return;
  }

  const rawAmount = Number.parseInt(button.dataset.rawAmount || button.dataset.amount, 10);
  if (!Number.isFinite(rawAmount)) {
    ui?.notifications?.warn?.('Damage amount could not be resolved.');
    return;
  }

  const combatContext = mergeDamageButtonWorkflowContext(button, decodeCombatWorkflowContext(button.dataset.workflowContext));
  const attacker = actorFromId(button.dataset.attacker || button.dataset.actorId || combatContext?.actorId);
  const target = actorFromId(button.dataset.target) || actorFromId(combatContext?.targetId) || null;
  const weapon = itemFromActor(attacker, button.dataset.weapon || button.dataset.weaponId || combatContext?.weaponId);
  // AMEND-30: a droid part whose size-scaled damage could not be resolved built no weapon (notice already shown); apply nothing.
  if (!weapon && String(button.dataset.weapon || button.dataset.weaponId || combatContext?.weaponId || '').startsWith('swse-droid-part-')) return;
  // Phase 5D-I-C-A: a weapon with structured per-target-class damage needs the one unobservable class fact answered (once, stored) before the packet is built
  if (target && combatContext?.special?.targetRules) {
    const { resolveTargetClassFacts } = await import('/systems/foundryvtt-swse/scripts/engine/combat/canonical-special-effects.js');
    combatContext.special = await resolveTargetClassFacts({ special: combatContext.special, target, message, weaponLabel: weapon?.name ?? 'Weapon' });
  }
  const packet = buildDamagePacket({
    attacker,
    target,
    weapon,
    amount: rawAmount,
    workflowContext: combatContext,
    options: {
      damageType: button.dataset.damageType || combatContext?.damage?.damageType || undefined,
      damageTypes: String(button.dataset.damageTypes || '').split('|').map(v => v.trim()).filter(Boolean),
      damageComponents: combatContext?.damage?.damageComponents ?? decodeDamageComponents(button.dataset.damageComponents || ''),
      isCritical: button.dataset.isCrit === 'true' || combatContext?.damage?.crit === true,
      critMultiplier: Number.parseInt(button.dataset.critMult, 10) || combatContext?.damage?.critMultiplier || 2,
      ammoCost: Number.parseInt(button.dataset.ammoCost, 10) || combatContext?.resources?.ammoCost || 0,
      hit: button.dataset.hit === 'true' ? true : button.dataset.hit === 'false' ? false : combatContext?.damage?.hit
    }
  });

  if (packet.disposition?.damageAllowed === false || packet.amount <= 0) {
    ui?.notifications?.info?.(packet.disposition?.reason || 'This attack does not apply damage.');
    return;
  }

  const weaponKey = button.dataset.weapon || button.dataset.weaponId || combatContext?.weaponId || null;

  // P5C-RATCHET-AMEND-26 (FC-001): a receipt is written only after an application is confirmed applied.
  // Applied = a non-null result whose success is not false. A null, thrown or success:false result stays retryable.
  const wasApplied = (result) => !!result && typeof result === 'object' && result.success !== false && result.adjudicationRequired !== true && result.blocked !== true;
  const { DamageSystem } = await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js');
  const applySafely = async (actor) => {
    try {
      const result = await DamageSystem.applyPacketToActor(actor, packet);
      if (result?.adjudicationRequired === true) {
        // Owner correction 2026-12-30 (AMEND-28): refused damage settles nothing: no receipt, no special effects, retryable after GM reconciliation.
        ui?.notifications?.warn?.(`${actor?.name ?? 'The target'}: damage needs GM adjudication (${result?.adjudication?.reason ?? 'unresolved mitigation'}). Nothing was applied or recorded; apply the damage by hand or reconcile and click again.`);
      }
      return { result, ok: wasApplied(result) };
    } catch (err) {
      console.warn('[SWSE Chat] Damage application threw; no receipt written.', err);
      return { result: null, ok: false };
    }
  };
  const warnReceiptFailure = (names) => ui?.notifications?.warn?.(
    `Damage was applied to ${names}, but the application record could not be saved. Damage may already have applied: the GM must check current HP and reconcile before retrying this button.`
  );

  if (!target) {
    // Selected-token path: keyed by each actor's real uuid (linked and unlinked-synthetic actors are distinct).
    const legacyKey = damageApplicationReceiptKey(weaponKey, 'selected');
    if (findDamageApplicationReceipt(message, legacyKey)) {
      ui?.notifications?.warn?.('Damage from this message was recorded by an older version that did not track which tokens were hit. Nothing was applied; the GM must reconcile it manually (adjust HP by hand if needed).');
      return;
    }
    const controlled = Array.from(globalThis.canvas?.tokens?.controlled ?? []);
    if (!controlled.length) {
      ui?.notifications?.warn?.('Select at least one token to apply damage to.');
      return;
    }
    const byUuid = new Map();
    for (const token of controlled) {
      const actor = token?.actor ?? null;
      const uuid = actor?.uuid ?? null;
      if (actor && uuid && !byUuid.has(uuid)) byUuid.set(uuid, actor);
    }
    const failed = [];
    const unrecorded = [];
    let skipped = 0;
    for (const [uuid, actor] of byUuid) {
      const key = `${legacyKey}:${uuid}`;
      if (findDamageApplicationReceipt(message, key)) { skipped++; continue; }
      const { ok } = await applySafely(actor);
      if (!ok) { failed.push(actor.name ?? uuid); continue; }
      const saved = await recordDamageApplicationReceipt(message, key, { targetId: actor.id ?? null, targetUuid: uuid, amount: packet.amount, appliedAt: Date.now() });
      if (!saved) unrecorded.push(actor.name ?? uuid);
    }
    if (failed.length) ui?.notifications?.warn?.(`Damage could not be applied to: ${failed.join(', ')}. Those targets can be retried; successful applications were kept.`);
    if (unrecorded.length) warnReceiptFailure(unrecorded.join(', '));
    if (!byUuid.size) ui?.notifications?.warn?.('Selected tokens have no actor to apply damage to.');
    else if (skipped === byUuid.size) ui?.notifications?.warn?.('Damage from this attack has already been applied to the selected targets. Roll a new attack/damage to apply more.');
    return;
  }

  const receiptKey = damageApplicationReceiptKey(weaponKey, target.id);
  const existingReceipt = findDamageApplicationReceipt(message, receiptKey);
  if (existingReceipt) {
    ui?.notifications?.warn?.('Damage from this attack has already been applied to this target. Roll a new attack/damage to apply more.');
    return;
  }

  const hpBefore = Number(target?.system?.hp?.value);
  const { result: damageResult, ok: targetApplied } = await applySafely(target);
  if (!targetApplied) {
    ui?.notifications?.warn?.(`Damage could not be applied to ${target.name ?? 'the target'}. It was not recorded as applied and can be retried.`);
    return;
  }
  const targetSaved = await recordDamageApplicationReceipt(message, receiptKey, { targetId: target.id ?? null, amount: packet.amount, appliedAt: Date.now() });
  if (!targetSaved) warnReceiptFailure(target.name ?? 'the target');

  // Phase 5D-E: canonical special effects evaluated at attack time (CT riders, overwhelming stun) execute now, once per
  // message + target, through the existing CombatTargetEffectAdapter -> ActorEngine path. Damage is already applied and receipted.
  if (target && combatContext?.special?.records?.length) {
    try {
      const { applyCanonicalSpecialEffects } = await import('/systems/foundryvtt-swse/scripts/engine/combat/canonical-special-effects.js');
      await applyCanonicalSpecialEffects({
        special: combatContext.special, target, attacker, message, weaponLabel: weapon?.name ?? 'Weapon',
        hpBefore, hpAfter: Number(target?.system?.hp?.value), rawAmount,
        // Phase 5D-I-C-A: the resolved damage event (threshold / condition-track facts), the post-target-rule amount, the weapon and its damage type
        resolution: damageResult?.resolution ?? null, appliedAmount: packet.amount, weapon, damageType: packet.type ?? null
      });
    } catch (err) {
      console.warn('[SWSE Chat] Canonical special effects could not be applied (damage was applied).', err);
    }
  }
}

async function handleGrappleActionButton(event, button) {
  event.preventDefault();
  event.stopPropagation();

  const actor = actorFromId(button.dataset.actorId);
  const target = actorFromId(button.dataset.targetId);
  const action = String(button.dataset.grappleAction || '').trim().toLowerCase();

  if (!actor || !target) {
    ui?.notifications?.warn?.('Grapple action context could not be resolved.');
    return;
  }
  if (!userCanControlActor(actor)) {
    ui?.notifications?.warn?.(`You do not control ${actor.name ?? 'this actor'}.`);
    return;
  }

  // Phase 5D-I-C-B: weapon control actions (Shock Whip swift shock, Tractor Beam move / hurl). They are weapon actions on a control the wielder already
  // holds -- not grapple maneuvers -- so the grapple legality dialog does not apply; the control record itself is the legality.
  if (action.startsWith('control-')) {
    const wc = await import('/systems/foundryvtt-swse/scripts/engine/combat/weapon-control-effects.js');
    const weapon = actor.items?.get?.(button.dataset.weaponId) ?? null;
    const squares = Number(button.dataset.squares);
    let out = null;
    if (action === 'control-shock') {
      const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');
      out = await wc.shockHeldTarget({ controller: actor, target, weapon, spendAction: (a, type) => ActionEconomyConsumption.spend(a, type) });
    } else if (action === 'control-move') {
      out = await wc.moveTractoredObject({ controller: actor, target, squares });
    } else if (action === 'control-hurl') {
      const { computeFinalAttackComposition } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js');
      const attackBonus = (await computeFinalAttackComposition(actor, weapon, {}))?.atkBonus;
      out = await wc.hurlTractoredObject({ controller: actor, target, weapon, squares, attackBonus });
    } else ui?.notifications?.warn?.('Unknown weapon control action.');
    if (out && out.ok === false) ui?.notifications?.warn?.(`Control action refused: ${String(out.reason).replace(/-/g, ' ')}.`);
    return;
  }

  const checkLegality = action === 'release' || action === 'escape'
    ? GrappleLegalityEngine.validateTargetPair(actor, target)
    : action === 'grapple-check' || ['pin', 'trip', 'throw', 'crush'].includes(action)
      ? GrappleLegalityEngine.validateExistingGrapple(actor, target)
      : GrappleLegalityEngine.validateInitiate(actor, target);
  if (!await GrappleLegalityEngine.confirm(checkLegality, { actionName: labelForGrappleAction(action, button) })) return;

  const economy = await spendGrappleActionEconomy(actor, target, action, button);
  if (economy?.permitted === false || economy?.allowed === false) return;

  const { SWSEGrappling } = await import('/systems/foundryvtt-swse/scripts/combat/systems/grappling-system.js');
  let result = null;
  if (action === 'grapple-check') {
    result = await SWSEGrappling.grappleCheck(actor, target, { actionId: 'grapple-check', actionType: economy.actionType, skipLegalityConfirm: true });
  } else if (action === 'pin') {
    result = await SWSEGrappling.attemptPin(actor, target, { actionId: 'pin', actionType: economy.actionType, skipLegalityConfirm: true });
  } else if (['trip', 'throw', 'crush'].includes(action)) {
    result = await SWSEGrappling.performAdvancedGrappleManeuver(actor, target, action, { actionId: `grapple-${action}`, actionType: economy.actionType, skipLegalityConfirm: true });
  } else if (action === 'escape') {
    result = await SWSEGrappling.escapeGrapple(actor, target, {
      actionId: 'escape-grapple',
      actionType: economy.actionType,
      escapeMode: button.dataset.escapeMode || null,
      skipLegalityConfirm: true
    });
  } else if (action === 'release') {
    result = await SWSEGrappling.releaseGrapple(actor, target);
  } else {
    ui?.notifications?.warn?.('Unknown grapple action.');
  }

  if (!result && economy?.committed === true && typeof economy.rollback === 'function') {
    await economy.rollback();
  }
}

async function handleReactionButton(event, button, message) {
  event.preventDefault();

  const reactionKey = button.dataset.swseReactionKey || button.dataset.reaction || button.getAttribute('data-reaction');
  if (!reactionKey) return;

  const defenderId = button.dataset.swseDefenderId || button.dataset.defender || button.dataset.actorId || '';
  const attackerId = button.dataset.swseAttackerId || button.dataset.attacker || '';
  const ownerId = button.dataset.swseReactionOwner || '';

  const defender = actorFromId(defenderId);
  const attacker = actorFromId(attackerId);

  if (!defender) {
    ui?.notifications?.warn?.('Reaction could not resolve defender context.');
    return;
  }

  if (ownerId && game.user?.isGM !== true) {
    const actorOwners = Object.entries(defender?.ownership ?? {})
      .filter(([, lvl]) => Number(lvl) >= 3)
      .map(([id]) => id);
    if (actorOwners.length && !actorOwners.includes(game.user.id) && ownerId !== game.user.id) {
      ui?.notifications?.warn?.('You do not control this reaction.');
      return;
    }
  }

  const typedList = value => String(value ?? '').split(',').map(x => x.trim()).filter(Boolean);
  const { ReactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/reactions/reaction-engine.js');
  await ReactionEngine.resolveReaction({
    reactionKey,
    attacker,
    defender,
    sourceMessage: message,
    attackContext: {
      messageId: button.dataset.swseMessageId || message?.id || null,
      eventId: button.dataset.swseEventId || button.closest('[data-swse-event-id]')?.dataset?.swseEventId || null,
      attackEventId: button.dataset.swseAttackEventId || null,
      dc: Number(button.dataset.swseDc || button.dataset.dc || button.dataset.swseAttackTotal || 0) || null,
      attackTotal: Number(button.dataset.swseAttackTotal || button.dataset.swseDc || 0) || null,
      reactionKey,
      attackerId: (attacker?.id ?? attackerId) || null,
      defenderId: (defender?.id ?? defenderId) || null,
      trigger: button.dataset.swseTrigger || button.dataset.trigger || 'ON_ATTACK_DECLARED',
      attackType: button.dataset.swseAttackType || null,
      // Resolve a real owned attacker Item; never trust weapon name markup as
      // the authority for lightsaber/weapon-qualified reaction eligibility.
      weapon: attacker?.items?.get?.(button.dataset.swseWeaponId ?? '') ?? null,
      damageType: button.dataset.swseDamageType || null,
      damageTypes: typedList(button.dataset.swseDamageTypes),
      originalDamageTypes: typedList(button.dataset.swseOriginalDamageTypes),
      cannotBeNegatedBy: typedList(button.dataset.swseCannotBeNegatedBy),
      sonicCannotBeDeflected: button.dataset.swseSonicCannotBeDeflected === 'true'
    }
  });
}


async function handleHolonetCardAction(event, button, message) {
  event.preventDefault();
  event.stopPropagation();

  const action = button.dataset.holonetAction || '';
  if (!['open-thread', 'open-bulletin', 'open-record'].includes(action)) return;

  const threadId = button.dataset.holonetThreadId || '';
  const recordId = button.dataset.holonetRecordId || '';
  const actor = actorFromId(button.dataset.actorId || message?.speaker?.actor)
    || game.user?.character
    || game.actors?.find?.(a => a?.isOwner && a?.type === 'character')
    || null;

  if (!actor) {
    ui?.notifications?.warn?.('Open a character sheet before opening this Holonet thread.');
    return;
  }

  try {
    if (action === 'open-thread') {
      const { ShellRouter } = await import('/systems/foundryvtt-swse/scripts/ui/shell/ShellRouter.js');
      await ShellRouter.openSurface(actor, 'messenger', {
        threadId,
        recordId,
        source: 'chat-holonet-card'
      });
      return;
    }

    const { HolonetEngine } = await import('/systems/foundryvtt-swse/scripts/holonet/holonet-engine.js');
    const { HolonetDeliveryRouter } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-delivery-router.js');
    const recipientId = HolonetDeliveryRouter.getCurrentRecipientId();
    if (recordId && recipientId) await HolonetEngine.markRead(recordId, recipientId);
    ui?.notifications?.info?.(action === 'open-bulletin' ? 'Bulletin acknowledged.' : 'Holonet notice acknowledged.');
  } catch (err) {
    console.warn('[SWSE Chat] Failed to open Holonet card:', err);
    ui?.notifications?.warn?.('Holonet card could not be opened.');
  }
}

async function handleHolonetMessageAction(event, button, message) {
  event.preventDefault();
  event.stopPropagation();

  const action = button.dataset.holonetAction || '';
  if (!['accept-transfer', 'decline-transfer', 'pay-credit-request', 'decline-credit-request', 'accept-item-transfer', 'decline-item-transfer', 'accept-asset-transfer', 'decline-asset-transfer'].includes(action)) return;
  const threadId = button.dataset.holonetThreadId || '';
  const recordId = button.dataset.holonetRecordId || '';
  const actor = actorFromId(button.dataset.actorId || message?.speaker?.actor)
    || game.user?.character
    || game.actors?.find?.(a => a?.isOwner && a?.type === 'character')
    || null;
  if (!actor || !threadId || !recordId) {
    ui?.notifications?.warn?.('Holonet transaction context could not be resolved.');
    return;
  }
  try {
    const { HolonetMessengerService } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
    await HolonetMessengerService.threadAction({ actor, threadId, action, recordId });
  } catch (err) {
    console.warn('[SWSE Chat] Holonet transaction action failed:', err);
    ui?.notifications?.warn?.('Holonet transaction action failed.');
  }
}


async function handleStoreReceiptAction(event, button, message) {
  event.preventDefault();
  event.stopPropagation();

  const action = button.dataset.storeAction || '';
  const actor = actorFromId(button.dataset.actorId || message?.speaker?.actor)
    || game.user?.character
    || game.actors?.find?.(a => a?.isOwner && a?.type === 'character')
    || null;

  if (!actor) {
    ui?.notifications?.warn?.('Open a character sheet before using this receipt shortcut.');
    return;
  }

  try {
    const { ShellRouter } = await import('/systems/foundryvtt-swse/scripts/ui/shell/ShellRouter.js');
    if (action === 'open-store') {
      await ShellRouter.openSurface(actor, 'store', {
        source: 'chat-store-receipt',
        transactionId: button.dataset.storeTransactionId || ''
      });
      return;
    }
    if (action === 'open-holonet') {
      await ShellRouter.openSurface(actor, 'messenger', {
        source: 'chat-store-receipt',
        transactionId: button.dataset.storeTransactionId || ''
      });
      return;
    }
    await ShellRouter.openSurface(actor, 'sheet', { source: 'chat-store-receipt' });
  } catch (err) {
    console.warn('[SWSE Chat] Failed to process store receipt action:', err);
    ui?.notifications?.warn?.('Receipt shortcut could not be opened.');
  }
}

async function handleAttackRerollButton(event, button, message) {
  event.preventDefault();

  const { MetaResourceFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
  if (typeof MetaResourceFeatResolver.resolveAttackRerollButton === 'function') {
    await MetaResourceFeatResolver.resolveAttackRerollButton(button, { message });
    return;
  }

  ui?.notifications?.warn?.('Attack reroll resolver is not available.');
}

// Phase 5 rolling-system alignment: interactive per-attack reroll for one
// row of a combined Full Attack chat card. Distinct handler/button class
// from the single-attack reroll above because it updates one attack's
// stored revision within a shared message instead of creating a new
// message + superseding the old one — see meta-resource-feat-resolver.js
// #resolveFullAttackRerollButton for why a separate function was needed
// rather than branching the existing one.
async function handleFullAttackRerollButton(event, button, message) {
  event.preventDefault();
  if (button.disabled) return;

  const { MetaResourceFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
  if (typeof MetaResourceFeatResolver.resolveFullAttackRerollButton === 'function') {
    await MetaResourceFeatResolver.resolveFullAttackRerollButton(button, { message });
    return;
  }

  ui?.notifications?.warn?.('Full attack reroll resolver is not available.');
}

async function handleTemporaryDefenseButton(event, button) {
  event.preventDefault();
  const actor = actorFromId(button.dataset.actorId);
  if (!actor) {
    ui?.notifications?.warn?.('Actor could not be resolved.');
    return;
  }
  if (!actor.isOwner) {
    ui?.notifications?.warn?.('You do not control this actor.');
    return;
  }

  const { MetaResourceFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
  const result = await MetaResourceFeatResolver.applyTemporaryDefenseRule(actor, button.dataset.ruleId || button.dataset.sourceId || null);
  if (result?.success) ui?.notifications?.info?.(`${result.rule?.sourceName ?? 'Temporary defense'} applied.`);
  else ui?.notifications?.warn?.(result?.reason ?? 'Temporary defense could not be applied.');
}

async function handleSkillRerollButton(event, button, message) {
  event.preventDefault();

  const { SkillFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
  if (typeof SkillFeatResolver.resolveChatRerollButton === 'function') {
    await SkillFeatResolver.resolveChatRerollButton(button, { message });
    return;
  }

  ui?.notifications?.warn?.('Skill reroll resolver is not available.');
}

async function handleSkillChallengeReviewButton(event, button, message) {
  event.preventDefault();

  const { SkillChallengeRollAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/skill-challenges/SkillChallengeRollAdapter.js');
  if (typeof SkillChallengeRollAdapter.resolveReviewAction === 'function') {
    await SkillChallengeRollAdapter.resolveReviewAction(button, { message });
    return;
  }

  ui?.notifications?.warn?.('Skill Challenge roll resolver is not available.');
}

async function handleMaintainedPowerButton(event, button) {
  event.preventDefault();
  const { actorUuid, instanceId, swseMaintainedAction: verb, damage } = button.dataset;
  const doc = actorUuid && globalThis.fromUuidSync ? fromUuidSync(actorUuid) : null;
  const actor = doc?.actor ?? doc;
  if (!actor || !userCanControlActor(actor)) { ui?.notifications?.warn?.('You do not control that Force user.'); return; }
  button.disabled = true;
  try {
    const { ForcePowerMaintenance } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-power-maintenance.js');
    await ForcePowerMaintenance.handleControl(actor, instanceId, verb, { damage: Number(damage) || 0 });
  } catch (err) {
    console.error('[SWSE Chat] Maintained power control failed', err);
    ui?.notifications?.error?.(err?.message ?? 'Maintained power control failed');
  } finally {
    button.disabled = false;
  }
}

function bind(root, selector, key, handler, message) {
  root.querySelectorAll(selector).forEach(button => {
    if (!markBound(button, key)) return;
    button.addEventListener('click', event => handler(event, button, message));
  });
}

export class ChatInteractionBridge {
  static register() {
    if (registered) return false;
    registered = true;

    Hooks.on('renderChatMessageHTML', (message, html, data) => {
      this.bind(message, html, data);
    });

    Hooks.on('createChatMessage', message => {
      try {
        globalThis.SWSEChatEventBridge?.attachMessage?.(message);
      } catch (err) {
        console.warn('[SWSE Chat] Event bridge attach failed', err);
      }
    });

    return true;
  }

  static bind(message, html) {
    const root = normalizeRoot(html);
    if (!root) return false;

    enhanceSWSEChatMessage(message, root);

    bind(root, '.swse-roll-damage', 'LegacyDamage', handleLegacyDamageRollButton, message);
    bind(root, '.swse-roll-damage-btn', 'CombatDamage', handleCombatDamageRollButton, message);
    bind(root, '.swse-apply-damage-btn', 'ApplyDamage', handleApplyDamageButton, message);
    bind(root, '.swse-grapple-action', 'GrappleAction', handleGrappleActionButton, message);
    bind(root, '[data-reaction], [data-swse-reaction-key]', 'Reaction', handleReactionButton, message);
    bind(root, '[data-holonet-action="open-thread"], [data-holonet-action="open-bulletin"], [data-holonet-action="open-record"]', 'HolonetOpenCard', handleHolonetCardAction, message);
    bind(root, '[data-holonet-action="accept-transfer"], [data-holonet-action="decline-transfer"], [data-holonet-action="pay-credit-request"], [data-holonet-action="decline-credit-request"], [data-holonet-action="accept-item-transfer"], [data-holonet-action="decline-item-transfer"], [data-holonet-action="accept-asset-transfer"], [data-holonet-action="decline-asset-transfer"]', 'HolonetMessageAction', handleHolonetMessageAction, message);
    bind(root, '[data-store-action]', 'StoreReceiptAction', handleStoreReceiptAction, message);
    bind(root, '.swse-skill-reroll-btn', 'SkillReroll', handleSkillRerollButton, message);
    bind(root, '[data-skill-challenge-chat-action]', 'SkillChallengeReview', handleSkillChallengeReviewButton, message);
    bind(root, '.swse-attack-reroll-btn', 'AttackReroll', handleAttackRerollButton, message);
    bind(root, '.swse-full-attack-reroll-btn', 'FullAttackReroll', handleFullAttackRerollButton, message);
    bind(root, '.swse-temp-defense-btn', 'TemporaryDefense', handleTemporaryDefenseButton, message);
    bind(root, '[data-swse-maintained-action]', 'MaintainedPower', handleMaintainedPowerButton, message);

    return true;
  }
}

export function registerChatInteractionBridge() {
  globalThis.SWSE = globalThis.SWSE || {};
  globalThis.SWSE.ChatInteractionBridge = ChatInteractionBridge;
  return ChatInteractionBridge.register();
}

export default ChatInteractionBridge;
