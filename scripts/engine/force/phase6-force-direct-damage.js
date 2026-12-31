import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";

import { PHASE6_FORCE_DAMAGE_RULES, getForceLightningFormula, formatDamageModifier, buildForceDamageOffer, forceDamageKind } from "/systems/foundryvtt-swse/scripts/engine/force/force-damage-offer.js";
export { PHASE6_FORCE_DAMAGE_RULES, getForceLightningFormula };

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

/**
 * Roll Damage step of a Force power resolution card (Force Lightning / Force Slam).
 * Rolls the offered formula (plus any pre-roll modifier) once and posts a damage card whose Apply Damage button is the
 * same chat button weapons use (packet building, shields, DR, receipts all stay in that path). With no actor target the
 * card applies to the user's selected tokens, exactly like a weapon damage card. Force Slam posts one card per resolved
 * target: full damage on a Fortitude hit (and Prone), half on a miss.
 */
export async function rollForceDamageFromCard({ caster, power, offer, targets = [] } = {}) {
  if (!caster || !power || !offer?.formula) throw new Error('Force damage context could not be resolved.');
  const formula = `${offer.formula}${formatDamageModifier(offer.modifier)}`;
  if (!Roll.validate(formula)) throw new Error(`Invalid damage formula: ${formula}`);
  const roll = await new Roll(formula, caster.getRollData?.() ?? {}).evaluate();
  const total = Math.max(0, Number(roll.total) || 0);
  const kind = offer.kind ?? forceDamageKind(power);
  const base = { category: 'damage', damageType: 'force', forcePower: true, powerId: power.id, powerName: power.name, sourceItemId: power.id, showRollCompanion: false };
  const post = (extra, flavor) => SWSEChat.postRoll({
    actor: caster, roll, flavor,
    context: { ...base, ...extra },
    flags: { 'foundryvtt-swse': { forcePowerDamage: true, powerId: power.id, powerName: power.name } }
  });
  const actors = Array.from(targets).filter(Boolean);

  if (kind === 'slam' && actors.length) {
    const results = [];
    for (const target of actors) {
      const fortitude = getActorFortitude(target);
      const hit = Number(offer.checkTotal) >= fortitude;
      const amount = hit ? total : Math.floor(total / 2);
      const proneEffectId = hit ? await applyProne(target, power) : null;
      await post({
        damageTotal: amount, target, targetId: target.id, targetName: target.name, hit,
        label: `${power.name} damage vs ${target.name}`,
        totalLabel: hit ? 'Damage' : 'Half Damage',
        resolutionLabel: hit ? 'Hit (Fortitude ' + fortitude + ')' : 'Miss (Fortitude ' + fortitude + '): half damage'
      }, `${caster.name} rolls ${power.name} damage: ${target.name}`);
      results.push({ targetId: target.id, hit, amount, proneEffectId });
    }
    return { formula, total, results };
  }

  const target = actors[0] ?? null;
  await post({
    damageTotal: total, ...(target ? { target, targetId: target.id, targetName: target.name } : {}),
    label: `${power.name} damage`
  }, `${caster.name} rolls ${power.name} damage${target ? `: ${target.name}` : ''}`);
  return { formula, total, results: target ? [{ targetId: target.id, amount: total }] : [] };
}

function resolveTargets(ids = []) {
  return ids.map(id => game.actors?.get?.(id)).filter(Boolean);
}

/** Bind the Roll Damage button on a Force power card (the Apply Damage button is bound by the chat bridge). */
export function bindForceDamageButtons(root) {
  root?.querySelectorAll?.('.swse-force-roll-damage').forEach(button => {
    if (button.dataset.swseBound === 'true') return;
    button.dataset.swseBound = 'true';
    button.addEventListener('click', async event => {
      event.preventDefault();
      const caster = game.actors?.get?.(button.dataset.actorId);
      const power = caster?.items?.get?.(button.dataset.powerId);
      if (!caster || !power) { ui?.notifications?.warn?.('Force power context could not be resolved.'); return; }
      if (!caster.isOwner) { ui?.notifications?.warn?.(`You do not control ${caster.name ?? 'this actor'}.`); return; }
      const offer = {
        kind: button.dataset.kind, formula: button.dataset.formula, modifier: Number(button.dataset.modifier) || 0,
        checkTotal: Number(button.dataset.checkTotal) || 0
      };
      const targetIds = String(button.dataset.targetIds || '').split('|').filter(Boolean);
      button.disabled = true;
      try {
        await rollForceDamageFromCard({ caster, power, offer, targets: resolveTargets(targetIds) });
      } catch (error) {
        button.disabled = false;
        SWSELogger.error(`SWSE | Force Powers | ${power.name} damage roll failed`, error);
        ui?.notifications?.error?.(`${power.name} damage failed: ${error.message}`);
      }
    });
  });
}

export function installPhase6ForceDamage(ForceExecutor) {
  if (!ForceExecutor || ForceExecutor.__phase6ForceDamageInstalled) return;

  // The damage itself is no longer rolled and applied inside the Use the Force activation. The resolution card carries a Roll Damage
  // button (see ForceExecutor._generateForcePowerRollMessage / buildForceDamageOffer); this step only reports the pending offer.
  ForceExecutor.registerExecuteMiddleware('phase6-force-damage', async (previous, actor, powerId, options) => {
    const result = await previous(actor, powerId, options);
    const power = actor?.items?.get?.(powerId);
    if (!result?.success || !forceDamageKind(power)) return result;
    const targets = [options.target ?? options.targetActor, ...(options.targets ?? options.targetActors ?? [])].filter(Boolean);
    const damageOffer = buildForceDamageOffer(power, {
      checkTotal: result.roll, success: true, forcePointOption: options.forcePointOption === true,
      damageFormula: options.damageFormula, damageModifier: options.damageModifier, targetIds: targets.map(t => t.id)
    });
    return damageOffer ? { ...result, outcome: 'damage-pending', damageType: 'force', damageOffer } : result;
  });

  Object.defineProperty(ForceExecutor, '__phase6ForceDamageInstalled', { value: true, configurable: false });
  SWSELogger.log('SWSE | Force Powers | Phase 6 direct damage integration installed');
}
