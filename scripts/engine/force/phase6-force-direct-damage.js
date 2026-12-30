import { DamageSystem } from "/systems/foundryvtt-swse/scripts/combat/damage-system.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { isDamageRefused, DAMAGE_REFUSED_TEXT, readRefusedOperation, writeRefusedOperation, clearRefusedOperationRecord, clearHeldOperation, heldOperationClearButtonHtml } from "/systems/foundryvtt-swse/scripts/utils/damage-refusal.js";

const normalize = value => String(value ?? '').trim().toLowerCase();

export const PHASE6_FORCE_DAMAGE_RULES = Object.freeze({
  'force lightning': Object.freeze({
    damageType: 'force',
    range: '6 squares',
    target: 'one creature',
    tiers: Object.freeze([
      { minimum: 15, maximum: 19, formula: '2d6' },
      { minimum: 20, maximum: 24, formula: '4d6' },
      { minimum: 25, maximum: 29, formula: '6d6' },
      { minimum: 30, maximum: null, formula: '8d6' }
    ]),
    sourceVerified: true
  }),
  'force slam': Object.freeze({
    damageType: 'force',
    range: '6-square cone',
    target: 'all creatures in cone',
    formula: '4d6',
    forcePointFormula: '2d6',
    defense: 'fortitude',
    missDamage: 'half',
    hitCondition: 'prone',
    sourceVerified: true
  })
});

export function getForceLightningFormula(checkTotal) {
  const total = Number(checkTotal) || 0;
  return PHASE6_FORCE_DAMAGE_RULES['force lightning'].tiers.find(tier =>
    total >= tier.minimum && (tier.maximum == null || total <= tier.maximum)
  )?.formula ?? null;
}

export function getActorFortitude(actor) {
  const candidates = [
    actor?.system?.derived?.defenses?.fortitude?.total,
    actor?.system?.derived?.defenses?.fortitude,
    actor?.system?.defenses?.fortitude?.total,
    actor?.system?.defenses?.fortitude
  ];
  for (const value of candidates) {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;
  }
  return 10;
}

export function buildForceDamagePacket({ sourceActor, sourceItem, target, amount, powerName, hit = true, area = false } = {}) {
  return {
    amount: Math.max(0, Number(amount) || 0),
    type: 'force',
    damageType: 'force',
    sourceActor,
    sourceItem,
    targetActor: target,
    flags: {
      forcePower: true,
      forcePowerName: powerName,
      hit,
      area,
      sourceVerified: true
    }
  };
}

async function rollFormula(formula, actor) {
  const roll = await new Roll(formula, actor?.getRollData?.() ?? {}).evaluate();
  return { roll, total: Number(roll.total) || 0 };
}

async function applyProne(target, sourceItem) {
  if (!target) return null;
  const existing = Array.from(target.effects ?? []).find(effect =>
    effect?.flags?.['foundryvtt-swse']?.condition === 'prone' || effect?.statuses?.has?.('prone')
  );
  if (existing) return existing.id;

  const created = await ActorEngine.createActiveEffects(target, [{
    label: 'Prone',
    icon: 'icons/svg/falling.svg',
    origin: sourceItem?.uuid ?? null,
    disabled: false,
    transfer: false,
    statuses: ['prone'],
    changes: [],
    flags: {
      'foundryvtt-swse': { effectType: 'condition', condition: 'prone',
forcePowerCondition: { sourcePower: sourceItem?.name ?? 'Force Slam' }
}
    }
  }], { source: 'force-power-force-slam-prone' });
  return created?.[0]?.id ?? null;
}

function manualDamageOutcome(power, result, options = {}, details = {}) {
  return {
    ...result,
    outcome: 'manual-adjudication',
    damageType: 'force',
    damageOutcome: {
      success: true,
      manual: true,
      power: power?.name ?? 'Force power',
      checkTotal: Number(result?.roll) || 0,
      targetContext: options.targetContext ?? null,
      reason: 'No actor target was selected. Damage and target effects were not rolled or applied automatically.',
      sourceVerified: true,
      ...details
    }
  };
}

export async function resolveForceLightning({ caster, power, checkTotal, target, storedDamage = null } = {}) {
  if (!target) throw new Error('Force Lightning requires one target actor for automated damage resolution.');
  const formula = getForceLightningFormula(checkTotal);
  if (!formula) return { success: false, reason: 'check-failed', damageType: 'force' };

  // A resumed operation reuses its stored damage roll (owner pending-operation ruling): no fresh roll.
  const damageRoll = storedDamage !== null && storedDamage !== undefined ? { roll: null, total: Number(storedDamage) || 0 } : await rollFormula(formula, caster);
  const packet = buildForceDamagePacket({
    sourceActor: caster,
    sourceItem: power,
    target,
    amount: damageRoll.total,
    powerName: power?.name ?? 'Force Lightning',
    hit: true,
    area: false
  });
  const application = await DamageSystem.applyPacketToActor(target, packet);
  return { success: true, formula, damage: damageRoll.total, damageType: 'force', roll: damageRoll.roll, application };
}

export async function resolveForceSlam({ caster, power, checkTotal, targets = [], forcePointOption = false, storedDamage = null } = {}) {
  const actors = Array.from(targets).filter(Boolean);
  if (!actors.length) throw new Error('Force Slam requires target actors for automated cone resolution.');

  const formula = forcePointOption ? '6d6' : '4d6';
  const damageRoll = storedDamage !== null && storedDamage !== undefined ? { roll: null, total: Number(storedDamage) || 0 } : await rollFormula(formula, caster);
  const results = [];

  for (const target of actors) {
    const fortitude = getActorFortitude(target);
    const hit = Number(checkTotal) >= fortitude;
    const amount = hit ? damageRoll.total : Math.floor(damageRoll.total / 2);
    const packet = buildForceDamagePacket({
      sourceActor: caster,
      sourceItem: power,
      target,
      amount,
      powerName: power?.name ?? 'Force Slam',
      hit,
      area: true
    });
    const application = await DamageSystem.applyPacketToActor(target, packet);
    // A refused (GM-adjudication) hit applies nothing, including the Prone condition.
    const refused = isDamageRefused(application);
    const proneEffectId = hit && !refused ? await applyProne(target, power) : null;
    results.push({ targetId: target.id, targetName: target.name, fortitude, hit, amount, proneEffectId, application, refused });
  }

  return { success: true, formula, rolledDamage: damageRoll.total, damageType: 'force', roll: damageRoll.roll, results };
}

/** The Force Point spend context of a Force power activation, shared by the resume path and the GM terminal clear. */
export const forcePowerChargeParams = (powerId) => ({ useKind: 'roll-bonus', rollDomain: 'force-power.activation', domain: 'force-power.activation', targetItemInstanceId: powerId, powerId });

/** GM terminal clear of a held Force Lightning / Force Slam operation: the same shared helper, semantics and ledger as the Sith talents. */
export async function clearHeldForceOperation(actor, powerId, { reason } = {}) {
  return clearHeldOperation(actor, `force_${powerId}`, { reason });
}

export function installPhase6ForceDamage(ForceExecutor) {
  if (!ForceExecutor || ForceExecutor.__phase6ForceDamageInstalled) return;

  ForceExecutor.registerExecuteMiddleware('phase6-force-damage', async (previous, actor, powerId, options) => {
    const power = actor?.items?.get?.(powerId);
    const name = normalize(power?.name);
    const isLightning = name === 'force lightning';
    const isSlam = name === 'force slam';
    const lightningTarget = options.target ?? options.targetActor ?? null;
    const slamTargets = options.targets ?? options.targetActors ?? [];

    const heldKey = `force_${powerId}`;
    const targetIds = (isLightning ? [lightningTarget] : Array.from(slamTargets)).filter(Boolean).map(t => t.id).sort();
    const held = (isLightning || isSlam) ? readRefusedOperation(actor, heldKey) : null;
    let resumed = null;
    let result;
    if (held) {
      // A PENDING operation is resumed, never restarted: same operation id, stored check and stored damage roll, no new roll.
      if (JSON.stringify(held.targetIds ?? []) !== JSON.stringify(targetIds)) {
        const msg = `${power?.name}: an earlier use is held for GM adjudication against other targets. Resolve it (or have the GM clear it) first.`;
        ui?.notifications?.warn?.(msg);
        return { success: false, refused: true, adjudicationRequired: true, error: msg, operationId: held.id, powerName: power?.name };
      }
      const resumeFail = (error) => ({ success: false, error, refused: true, adjudicationRequired: true, operationId: held.id, powerName: power?.name });
      if (power?.system?.discarded) return resumeFail(`${power.name} is already discarded`);
      let respent = null;
      if (held.forcePointRefunded === true) {
        try {
          const receipt = await ActorEngine.spendForcePoints(actor, 1, { useKind: 'roll-bonus', rollDomain: 'force-power.activation', domain: 'force-power.activation', targetItemInstanceId: powerId, powerId });
          if (!receipt?.spent) return resumeFail(`${power.name}: the Force Point could not be spent again; nothing was resumed.`);
          await ActorEngine.finalizeForcePointSpend(actor, receipt);
          respent = receipt;
        } catch (error) { return resumeFail(`${power.name}: ${error.message}`); }
      }
      await ActorEngine.updateEmbeddedDocuments(actor, 'Item', [{ _id: powerId, 'system.discarded': true, 'system.lastUsed': Date.now() }], { source: 'force-power-use', render: false });
      resumed = held;
      result = { success: true, roll: held.checkTotal, dc: held.dc ?? null, powerName: power?.name, discarded: true, forcePowerSpent: held.forcePointRefunded === true || held.forcePointSpent === true, forcePointReceipt: respent };
    } else {
      result = await previous(actor, powerId, options);
    }
    if (!result?.success || (!isLightning && !isSlam)) return result;

    if (isLightning && !lightningTarget) {
      return manualDamageOutcome(power, result, options, {
        expectedTarget: 'one creature within 6 squares',
        formula: getForceLightningFormula(result.roll),
        defense: 'reflex/manual'
      });
    }

    if (isSlam && !slamTargets.length) {
      return manualDamageOutcome(power, result, options, {
        expectedTargets: 'all creatures in a 6-square cone',
        formula: options.forcePointOption === true ? '6d6' : '4d6',
        defense: 'fortitude',
        missEffect: 'half damage, no prone'
      });
    }

    try {
      const damageOutcome = isLightning
        ? await resolveForceLightning({ caster: actor, power, checkTotal: result.roll, target: lightningTarget, storedDamage: resumed?.damage ?? null })
        : await resolveForceSlam({ caster: actor, power, checkTotal: result.roll, targets: slamTargets, forcePointOption: options.forcePointOption === true, storedDamage: resumed?.damage ?? null });
      const refusedRows = isLightning
        ? (isDamageRefused(damageOutcome.application) ? [{ targetId: lightningTarget.id }] : [])
        : (damageOutcome.results ?? []).filter(r => r.refused);
      const total = isLightning ? 1 : (damageOutcome.results ?? []).length;
      if (!refusedRows.length) {
        if (resumed) await clearRefusedOperationRecord(actor, heldKey);
        return { ...result, outcome: 'damage', damageType: 'force', damageOutcome, ...(resumed ? { resumedOperationId: resumed.id, reusedRoll: true } : {}) };
      }
      if (refusedRows.length < total) {
        // Partial refusal (Force Slam only): resolved targets stay resolved, the use stays spent, and each refused target is reported with its
        // rolled damage. Whether a later GM-resolved target changes the use is an open owner question (see the register); nothing is invented.
        return { ...result, outcome: 'damage', damageType: 'force', damageOutcome, partialRefusal: true, adjudicationRequired: true, pendingAdjudication: refusedRows.map(r => ({ targetId: r.targetId, rolledDamage: r.amount ?? damageOutcome.rolledDamage ?? null })), forcePointRefunded: false };
      }
      // Every target refused: nothing settled. Return the suite use and the Force Point; keep the dice as the operation identity.
      const rolledDamage = isLightning ? damageOutcome.damage : damageOutcome.rolledDamage;
      let rec = resumed;
      const spentFp = result.forcePowerSpent === true;
      await ActorEngine.updateEmbeddedDocuments(actor, 'Item', [{ _id: powerId, 'system.discarded': false }], { source: 'force-power-refused-damage-restore', render: false });
      let refunded = false;
      if (spentFp) {
        const receipt = result.forcePointReceipt ?? null;
        const pure = receipt && Number(receipt.normalSpent) > 0 && !(receipt.bonusEntriesSpent?.length);
        if (pure) {
          const before = Number(actor.system?.forcePoints?.value ?? 0);
          try { await ActorEngine.gainForcePoints(actor, Number(receipt.normalSpent)); } catch (_e) { /* confirmed below */ }
          refunded = Number(actor.system?.forcePoints?.value ?? 0) > before;
        }
      }
      const record = { ...(resumed ? { id: resumed.id, createdAt: resumed.createdAt } : {}), powerId, targetIds, checkTotal: result.roll, dc: result.dc ?? null, damage: rolledDamage, forcePointSpent: spentFp, forcePointRefunded: refunded, suiteUseRestored: true, retries: (resumed?.retries ?? 0) + (resumed ? 1 : 0) };
      rec = await writeRefusedOperation(actor, heldKey, record);
      await ui?.notifications?.warn?.(`${power?.name}: ${DAMAGE_REFUSED_TEXT}.`);
      try {
        await SWSEChat.postHTML({ actor, content: `<section class="swse-chat-card swse-chat-card--force-refused"><header class="swse-chat-card__header"><strong>${power?.name ?? 'Force power'}</strong></header><div class="swse-chat-card__body"><p>${DAMAGE_REFUSED_TEXT}. Nothing was applied or recorded. ${refunded ? 'The Force Point was returned.' : (spentFp ? 'The Force Point refund could not be confirmed; a GM must verify the Force Point total.' : '')} The rolled values are kept; a retry against the same targets reuses them.</p>${heldOperationClearButtonHtml(actor, heldKey)}</div></section>`, flags: { 'foundryvtt-swse': { forcePowerRefused: true, operationId: rec?.id ?? null } } });
      } catch (_e) { /* the notification above already told the player */ }
      return {
        success: false, refused: true, adjudicationRequired: true, outcome: 'refused', damageType: 'force', powerName: power?.name,
        error: `${power?.name}: ${DAMAGE_REFUSED_TEXT}. Nothing was applied or recorded.`,
        operationId: rec?.id ?? null, forcePointRefunded: refunded, forcePointSpent: spentFp, suiteUseRestored: true, checkTotal: result.roll, rolledDamage,
        damageOutcome: { success: false, refused: true, application: undefined }
      };
    } catch (error) {
      SWSELogger.error(`SWSE | Force Powers | ${power?.name ?? 'Force damage'} resolution failed`, error);
      ui?.notifications?.error?.(`${power?.name ?? 'Force power'} failed: ${error.message}`);
      return { ...result, success: false, error: error.message };
    }
  });

  Object.defineProperty(ForceExecutor, '__phase6ForceDamageInstalled', { value: true, configurable: false });
  SWSELogger.log('SWSE | Force Powers | Phase 6 direct damage integration installed');
}
