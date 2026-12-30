import { beginContractedForcePoint, latestOwnAttackEvent, latestMeleeHitAgainst } from "/systems/foundryvtt-swse/scripts/engine/force/contracted-force-point.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { DialogPort, openForceAlchemyWorkbenchPort as openForceAlchemyWorkbench } from "/systems/foundryvtt-swse/scripts/utils/ui-ports.js";
import { RollEngine } from "/systems/foundryvtt-swse/scripts/engine/roll-engine.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { getClassLevel, getTotalLevel } from "/systems/foundryvtt-swse/scripts/actors/derived/level-split.js";
import { DSPEngine } from "/systems/foundryvtt-swse/scripts/engine/darkside/dsp-engine.js";

import { getTalentAbilityMod as abilityMod } from "/systems/foundryvtt-swse/scripts/engine/talent/talent-ability-helpers.js";
import { isMeleeWeapon as canonicalIsMeleeWeapon } from "/systems/foundryvtt-swse/scripts/items/weapon-branch-resolver.js";
import { ConditionTrackFeatActions } from "/systems/foundryvtt-swse/scripts/engine/feats/condition-track-feat-actions.js";
import { isResponsibleGM } from "/systems/foundryvtt-swse/scripts/utils/responsible-gm.js";
import { increaseDarkSideScore } from '/systems/foundryvtt-swse/scripts/engine/darkside/dark-side-score-writer.js';
import { isDamageRefused, DAMAGE_REFUSED_TEXT, readRefusedOperation, writeRefusedOperation, clearRefusedOperationRecord, markRefusedOperationRefund, clearHeldOperation, CLEARABLE_SITH_KEYS, heldOperationClearButtonHtml } from "/systems/foundryvtt-swse/scripts/utils/damage-refusal.js";

const NS = 'foundryvtt-swse';

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function slug(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function normalizedName(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*\((\d+)\)\s*$/, '');
}

function hasTalent(actor, name) {
  const wanted = normalizedName(name);
  return !!actor?.items?.some?.(item => item?.type === 'talent' && normalizedName(item?.name) === wanted);
}

function encounterId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : 'out-of-combat';
}

/**
 * Owner transaction policy (2026-12-30), requirements 4 and 5, and the owner's pending/terminal ruling. A refused attempt (damage held for GM
 * adjudication) has its Force Point and action returned, but its dice are NOT: the rolled values stay on the actor as the operation's identity,
 * and a retry reuses them (no fresh roll, no second application). The record does not expire with the encounter: a PENDING operation keeps its
 * roll until it lands or a GM clears it. The record is cleared the moment the damage lands. The shared stored-roll helpers live in damage-refusal.js.
 */
function readRefusedOp(actor, key) { return readRefusedOperation(actor, key); }
async function writeRefusedOp(actor, key, record) { return writeRefusedOperation(actor, key, record); }
async function clearRefusedOp(actor, key) { return clearRefusedOperationRecord(actor, key); }
/** True only when the ledger shows the receipt rolled back; the result never claims a refund it cannot confirm. */
function forcePointRefundConfirmed(actor, receipt) {
  const receipts = actor?.getFlag?.(NS, 'forcePointLedger')?.receipts ?? actor?.flags?.[NS]?.forcePointLedger?.receipts ?? [];
  const found = receipts.find?.(r => r?.receiptId === receipt?.receiptId);
  return found?.state === 'rolled-back';
}
/** The debited action that settle() gave back, with the turn it was returned in (a terminal clear debits it again only within that same turn). */
function restoredActionOf(fp) {
  const a = fp?.action;
  if (!a || a.committed !== true || a.rollbackStatus !== 'refunded') return null;
  const c = game?.combat;
  return { actionType: a.actionType, combatId: c?.id ?? null, round: c?.round ?? null, turn: c?.turn ?? null };
}
function refundWording(confirmed) { return confirmed ? 'The Force Point (and any action spent) was returned.' : 'The Force Point refund could not be confirmed; a GM must verify the Force Point total.'; }

function sithClassLevel(actor) {
  const apprentice = getClassLevel(actor, 'sith_apprentice') || getClassLevel(actor, 'apprentice');
  const lord = getClassLevel(actor, 'sith_lord') || getClassLevel(actor, 'lord');
  return Math.max(1, Number(apprentice || 0) + Number(lord || 0));
}

function baseAttackBonus(actor) {
  return Number(actor?.system?.derived?.bab?.total ?? actor?.system?.bab?.total ?? actor?.system?.baseAttackBonus ?? actor?.system?.bab ?? 0) || 0;
}

function rangedAttackBonus(actor) {
  return Number(actor?.system?.derived?.combat?.rangedAttack ?? actor?.system?.combat?.rangedAttack ?? actor?.system?.attackBonus?.ranged?.total ?? (baseAttackBonus(actor) + abilityMod(actor, 'dex'))) || 0;
}

function useTheForceTotal(actor) {
  return Number(actor?.system?.derived?.skills?.useTheForce?.total ?? actor?.system?.derived?.skillsByKey?.useTheForce?.total ?? actor?.system?.skills?.useTheForce?.total ?? actor?.system?.skills?.useTheForce?.mod ?? 0) || 0;
}

function defenseTotal(actor, key) {
  return Number(actor?.system?.derived?.defenses?.[key]?.total ?? actor?.system?.defenses?.[key]?.total ?? actor?.system?.defenses?.[key]?.value ?? actor?.system?.[`${key}Defense`] ?? 10) || 10;
}

function selectedTargetActors() {
  return Array.from(game?.user?.targets ?? []).map(token => token?.actor).filter(Boolean);
}

function forcePowers(actor) {
  return Array.from(actor?.items ?? []).filter(item => item?.type === 'force-power');
}

function isSpentPower(item) {
  return item?.system?.discarded === true;
}

function isReadyPower(item) {
  return item?.system?.discarded !== true;
}

function hasDarkSideDescriptor(power) {
  const values = [
    power?.system?.darkSideOption === true ? 'dark side' : '',
    power?.system?.descriptor,
    power?.system?.descriptors,
    power?.system?.tags,
    power?.system?.keywords,
    power?.system?.discipline,
    power?.name
  ].flat().map(value => String(value ?? '').toLowerCase()).join(' ');
  return values.includes('dark side') || values.includes('dark_side') || values.includes('dark-side');
}

async function postCard(actor, title, body, flags = {}) {
  const content = `<section class="swse-chat-card swse-chat-card--sith-talent">
    <header class="swse-chat-card__header"><strong>${esc(title)}</strong><span>Sith Talent</span></header>
    <div class="swse-chat-card__body">${body}</div>
  </section>`;
  return SWSEChat.postHTML({ actor, content, flags: { 'foundryvtt-swse': { sithTalent: true, talentName: title, ...flags } } });
}

async function chooseTargetActor(title, fallbackLabel = 'target') {
  const selected = selectedTargetActors();
  if (selected.length) return selected[0];
  ui?.notifications?.warn?.(`${title} requires a targeted ${fallbackLabel}.`);
  return null;
}

function htmlSelect(name, label, options = []) {
  return `<div class="form-group"><label>${esc(label)}</label><select name="${esc(name)}">${options.map(opt => `<option value="${esc(opt.value)}">${esc(opt.label)}</option>`).join('')}</select></div>`;
}

async function promptSelect(title, body, select) {
  const content = `<form class="swse-dialog swse-sith-talent-dialog"><p>${body}</p>${htmlSelect(select.name, select.label, select.options)}</form>`;
  return DialogPort.prompt({
    title,
    content,
    label: 'Continue',
    callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      return String(new FormData(form).get(select.name) ?? '');
    }
  });
}

async function promptText(title, body, { name = 'value', label = 'Value', placeholder = '' } = {}) {
  const content = `<form class="swse-dialog swse-sith-talent-dialog"><p>${body}</p><div class="form-group"><label>${esc(label)}</label><input type="text" name="${esc(name)}" placeholder="${esc(placeholder)}" /></div></form>`;
  return DialogPort.prompt({
    title,
    content,
    label: 'Continue',
    callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      return String(new FormData(form).get(name) ?? '').trim();
    }
  });
}

async function rollAndPost(actor, title, formula, context = {}) {
  const roll = await RollEngine.safeRoll(formula, actor?.getRollData?.() ?? {}, { actor, domain: context.domain ?? 'sith-talent' });
  await SWSEChat.postRoll({
    actor,
    roll,
    flavor: title,
    context: {
      category: 'talent',
      type: 'sith-talent',
      itemName: title,
      label: title,
      totalLabel: context.totalLabel ?? 'Total',
      ...context
    }
  });
  return roll;
}

async function applyHealing(actor, amount) {
  const healing = Math.max(0, Number(amount) || 0);
  if (healing <= 0) return 0;
  const result = await ActorEngine.applyHealing(actor, healing, 'sith-talent-healing');
  return Number(result?.applied ?? 0) || 0;
}


async function findTalentDocumentByName(name) {
  const wanted = normalizedName(name);
  const pack = game?.packs?.get?.('foundryvtt-swse.talents');
  if (!pack) return null;
  const docs = await pack.getDocuments();
  return docs.find(doc => normalizedName(doc?.name) === wanted) ?? null;
}


function characterLevel(actor) {
  return Math.max(1, Number(getTotalLevel(actor) || actor?.system?.level || 1) || 1);
}

function darkSideDevoteeLevel(actor) {
  const direct = getClassLevel(actor, 'dark_side_devotee')
    || getClassLevel(actor, 'dark side devotee')
    || getClassLevel(actor, 'devotee');
  return Math.max(1, Number(direct || characterLevel(actor) || 1) || 1);
}

// Skill Engine cutover (stage 4): a talent's skill check is a canonical skill check (rollSkill posts the card with the talent
// named): permission gate, typed ledger, roll-time bonuses and the final result apply once. Null when the check was blocked.
async function rollTalentSkill(actor, skillKey, title, { dc = null } = {}) {
  const { rollSkill } = await import('/systems/foundryvtt-swse/scripts/rolls/skills.js');
  return rollSkill(actor, skillKey, { sourceName: title, resultConsumer: title, ...(dc !== null ? { dc } : {}) });
}

function isLightSidePower(power) {
  const values = [
    power?.system?.lightSideOption === true ? 'light side' : '',
    power?.system?.descriptor,
    power?.system?.descriptors,
    power?.system?.tags,
    power?.system?.keywords,
    power?.system?.discipline,
    power?.name
  ].flat().map(value => String(value ?? '').toLowerCase()).join(' ');
  return values.includes('light side') || values.includes('light_side') || values.includes('light-side');
}

function isBeastActor(actor) {
  const values = [
    actor?.type,
    actor?.system?.npcProfile?.kind,
    actor?.system?.creatureType,
    actor?.system?.speciesType,
    actor?.system?.type,
    actor?.system?.category,
    actor?.system?.biography
  ].flat().map(value => String(value ?? '').toLowerCase()).join(' ');
  return values.includes('beast') || values.includes('mount') || values.includes('creature');
}

// Math Integrity Freeze, Batch 2B: delegated to the canonical branch
// authority (scripts/items/weapon-branch-resolver.js).
function isMeleeWeapon(item) {
  if (!item || item.type !== 'weapon') return false;
  return canonicalIsMeleeWeapon(item);
}

function meleeWeaponOptions(actor) {
  return Array.from(actor?.items ?? [])
    .filter(isMeleeWeapon)
    .map(item => ({ value: item.id, label: item.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function actorHpValue(actor) {
  return Number(actor?.system?.hp?.value ?? actor?.system?.hitPoints?.value ?? actor?.system?.attributes?.hp?.value ?? 0) || 0;
}

function actorHpMax(actor) {
  return Number(actor?.system?.hp?.max ?? actor?.system?.hitPoints?.max ?? actor?.system?.attributes?.hp?.max ?? actor?.system?.derived?.hp?.max ?? 0) || 0;
}

function conditionTrackValue(actor) {
  return Math.max(0, Number(actor?.system?.conditionTrack?.current ?? actor?.system?.condition?.track ?? 0) || 0);
}

async function markEncounterUse(actor, key, title) {
  const enc = encounterId();
  const state = actor.getFlag?.(NS, `encounterUses.${key}`) ?? {};
  if (state?.encounterId === enc && state?.used === true) {
    ui?.notifications?.warn?.(`${title} has already been used this encounter.`);
    await postCard(actor, title, `<p>${esc(title)} has already been used this encounter.</p>`, { encounterId: enc, used: true });
    return false;
  }
  await ActorEngine.updateActorFlags(actor, NS, `encounterUses.${key}`, { encounterId: enc, used: true, usedAt: Date.now() }, { recalc: false });
  return true;
}

function targetListOrManual(title) {
  const targets = selectedTargetActors();
  if (!targets.length) {
    ui?.notifications?.warn?.(`${title} needs targeted allies to apply automated actor updates. A manual card will be posted instead.`);
  }
  return targets;
}

async function lightsaberFormTalentOptions() {
  const pack = game?.packs?.get?.('foundryvtt-swse.talents');
  if (!pack) return [];
  const docs = await pack.getDocuments();
  return docs
    .filter(doc => {
      const system = doc?.system ?? {};
      const haystack = [system.tree, system.talent_tree, system.category, system.treeId, ...(Array.isArray(system.tags) ? system.tags : [])].join(' ').toLowerCase();
      return haystack.includes('lightsaber form') || haystack.includes('lightsaber_forms') || haystack.includes('lightsaber-forms');
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map(doc => ({ value: doc.name, label: doc.name }));
}

export class SithTalentActions {
  static hasTalent(actor, name) { return hasTalent(actor, name); }

  static async execute(actor, kind, actionData = {}, options = {}) {
    const handlers = {
      darkHealing: () => this.promptDarkHealing(actor),
      improvedDarkHealing: () => this.announceImprovedDarkHealing(actor),
      darkHealingField: () => this.promptDarkHealingField(actor),
      darkScourge: () => this.announceDarkScourge(actor),
      darkSideAdept: () => this.promptDarkSideReroll(actor, { master: false }),
      darkSideMaster: () => this.promptDarkSideReroll(actor, { master: true }),
      forceDeception: () => this.announceForceDeception(actor),
      wickedStrike: () => this.promptWickedStrike(actor),
      affliction: () => this.promptAffliction(actor),
      drainForce: () => this.promptDrainForce(actor),
      causeMutation: () => this.announceCauseMutationDeferred(actor),
      rapidAlchemy: () => this.promptRapidAlchemy(actor),
      rapidAlchemySacrifice: () => this.promptRapidAlchemySacrifice(actor),
      sithAlchemy: () => this.openSithAlchemyWorkbench(actor, 'sith-talisman', 'sith'),
      sithAlchemySpecialist: () => this.openSithAlchemyWorkbench(actor, 'sith-alchemy-specialist', 'specialist'),
      desperateMeasures: () => this.promptDesperateMeasures(actor),
      focusTerror: () => this.promptFocusTerror(actor),
      inciteRage: () => this.promptInciteRage(actor),
      powerOfHatred: () => this.promptPowerOfHatred(actor),
      charmBeast: () => this.promptCharmBeast(actor),
      bondedMount: () => this.promptBondedMount(actor),
      entreatBeast: () => this.promptEntreatBeast(actor),
      soothingPresence: () => this.announceSoothingPresence(actor),
      wildSense: () => this.promptWildSense(actor),
      channelAggression: () => this.promptChannelAggression(actor),
      channelAnger: () => this.promptChannelAnger(actor),
      cripplingStrike: () => this.promptCripplingStrike(actor),
      embraceTheDarkSide: () => this.promptEmbraceTheDarkSide(actor),
      darkSideTalisman: () => this.announceDarkSideTalismanDeferred(actor, false),
      greaterDarkSideTalisman: () => this.announceDarkSideTalismanDeferred(actor, true),
      stolenForm: () => this.promptStolenForm(actor)
    };
    const handler = handlers[kind];
    if (handler) return handler();
    return postCard(actor, actionData?.name ?? kind, `<p>${esc(actionData?.description ?? 'No Sith talent handler is registered for this action yet.')}</p>`, { sithTalentAction: kind });
  }

  static async openSithAlchemyWorkbench(actor, riteId = 'sith-talisman', category = 'sith') {
    if (!hasTalent(actor, 'Sith Alchemy') && category !== 'specialist') {
      return postCard(actor, 'Sith Alchemy', '<p>This actor does not have Sith Alchemy.</p>');
    }
    if (category === 'specialist' && !hasTalent(actor, 'Sith Alchemy Specialist')) {
      return postCard(actor, 'Sith Alchemy Specialist', '<p>This actor does not have Sith Alchemy Specialist.</p>');
    }
    return openForceAlchemyWorkbench(actor, {
      launchSource: 'sith-talent-action',
      riteId,
      activeCategory: category,
    });
  }

  static async promptDarkHealing(actor) {
    if (!hasTalent(actor, 'Dark Healing')) return postCard(actor, 'Dark Healing', '<p>This actor does not have Dark Healing.</p>');
    const target = await chooseTargetActor('Dark Healing', 'creature');
    if (!target) return null;
    // A refused attempt keeps its dice (owner transaction policy, req 4/5): the retry must be the same operation, against the same target.
    const pending = readRefusedOp(actor, 'darkHealing');
    if (pending && pending.targetId !== target.id) {
      ui?.notifications?.warn?.('Dark Healing: an earlier attempt is held for GM adjudication against another target. Resolve it (or have the GM clear it) first.');
      return null;
    }
    const fp = await beginContractedForcePoint(actor, "sith:Dark Healing", {}, { label: "Dark Healing" });
    if (!fp.ok) return null;
    let refusal = null;
    const settled = await fp.settle(async () => {

      let attackTotal; let hit; let damage; let fullDamage;
      const fortitude = defenseTotal(target, 'fortitude');
      if (pending) {
        attackTotal = pending.attackTotal; hit = Number(attackTotal ?? 0) >= fortitude; fullDamage = pending.fullDamage; damage = hit ? fullDamage : Math.floor(fullDamage / 2);
      } else {
        const attackBonus = rangedAttackBonus(actor);
        const attackRoll = await rollAndPost(actor, 'Dark Healing — Ranged Attack vs Fortitude', `1d20 + ${attackBonus}`, { totalLabel: 'Attack vs Fortitude', targetDefense: fortitude });
        attackTotal = attackRoll?.total ?? null;
        hit = Number(attackTotal ?? 0) >= fortitude;
      }
      if (!hit && !hasTalent(actor, 'Improved Dark Healing')) {
        // A legally resolved miss: the Force Point stays spent (no refund) and no refused operation is recorded.
        await clearRefusedOp(actor, 'darkHealing');
        return postCard(actor, 'Dark Healing', `<p>${esc(actor.name)} spends 1 Force Point and attacks <strong>${esc(target.name)}</strong>.</p><p><strong>Attack:</strong> ${attackTotal ?? '?'} vs Fortitude ${fortitude}; miss. No effect.</p>`, { targetActorId: target.id, hit: false });
      }

      if (!pending) {
        const formula = `${sithClassLevel(actor)}d6`;
        const damageRoll = await rollAndPost(actor, 'Dark Healing — Damage', formula, { totalLabel: 'Force Damage' });
        fullDamage = Number(damageRoll?.total ?? 0) || 0;
        damage = hit ? fullDamage : Math.floor(fullDamage / 2);
      }
      if (damage > 0) {
        const dealt = await ActorEngine.applyDamage(target, { amount: damage, type: 'force', source: 'Dark Healing', sourceActor: actor, options: { bypassThreshold: false } });
        if (isDamageRefused(dealt)) {
          // Owner transaction policy 2026-12-30: refused damage settles nothing (no healing, no effect), the Force Point and standard action are
          // returned by settle(), and the attempt keeps its dice so a retry cannot reroll.
          const rec = await writeRefusedOp(actor, 'darkHealing', { ...(pending ? { id: pending.id, createdAt: pending.createdAt } : {}), targetId: target.id, attackTotal, fullDamage, damage, hit, retries: (pending?.retries ?? 0) + (pending ? 1 : 0) });
          refusal = { rec, attackTotal, damage, hit };
          return null;
        }
      }
      await clearRefusedOp(actor, 'darkHealing');
      const healed = await applyHealing(actor, damage);
      return postCard(actor, hasTalent(actor, 'Improved Dark Healing') ? 'Improved Dark Healing' : 'Dark Healing', `<p>${esc(actor.name)} drains life from <strong>${esc(target.name)}</strong>.</p><p><strong>Attack:</strong> ${attackTotal ?? '?'} vs Fortitude ${fortitude}; ${hit ? 'hit' : 'miss, half damage due to Improved Dark Healing'}.</p><p><strong>Damage:</strong> ${damage}. <strong>Healing applied:</strong> ${healed} HP.</p>`, { targetActorId: target.id, hit, damage, healed, reusedRoll: !!pending, ...(pending ? { resumedOperationId: pending.id } : {}) });
    });
    if (!refusal) return settled;
    const refunded = forcePointRefundConfirmed(actor, fp.receipt);
    await markRefusedOperationRefund(actor, 'darkHealing', refusal.rec, { refunded, abilitySourceRef: 'sith:Dark Healing', restoredAction: restoredActionOf(fp) });
    await postCard(actor, 'Dark Healing', `<p>${esc(actor.name)} attacks <strong>${esc(target.name)}</strong> (attack ${refusal.attackTotal ?? '?'}, ${refusal.damage} Force damage rolled): ${DAMAGE_REFUSED_TEXT}. No Force damage, no healing. ${refundWording(refunded)} The rolled values are kept; a retry reuses them.</p>${heldOperationClearButtonHtml(actor, 'darkHealing')}`, { targetActorId: target.id, hit: refusal.hit, damageRefused: true, forcePointRefunded: refunded, operationId: refusal.rec?.id ?? null });
    return { refused: true, adjudicationRequired: true, forcePointRefunded: refunded, operationId: refusal.rec?.id ?? null, targetActorId: target.id, attackTotal: refusal.attackTotal, rolledDamage: refusal.damage };
  }

  /**
   * GM-only TERMINAL clear of an operation held for adjudication. The cleared roll is recorded (id, reason) and is never reusable. Because the
   * Force Point was provisionally returned, it is charged again here (spend + finalize); if that cannot be confirmed the operation stays pending.
   * A later use is a NEW operation (new id, fresh roll) that spends its own Force Point. Keys: darkHealing, darkHealingField, channelAggression.
   */
  static async clearRefusedOperation(actor, key, { reason } = {}) {
    if (!game?.user?.isGM) { ui?.notifications?.warn?.('Only a GM may clear an operation held for adjudication.'); return false; }
    if (!CLEARABLE_SITH_KEYS.includes(key)) return false;
    const out = await clearHeldOperation(actor, key, { reason });
    if (!out.ok) ui?.notifications?.warn?.(`Operation not cleared: ${out.reason}.`);
    return out.ok;
  }

  static async announceImprovedDarkHealing(actor) {
    return postCard(actor, 'Improved Dark Healing', '<p>Your Dark Healing range is 12 squares, and missed Dark Healing attacks still deal half damage and heal you by the same amount. Use the Dark Healing action to resolve the attack.</p>', { talentName: 'Improved Dark Healing' });
  }

  static async promptDarkHealingField(actor) {
    if (!hasTalent(actor, 'Dark Healing Field')) return postCard(actor, 'Dark Healing Field', '<p>This actor does not have Dark Healing Field.</p>');
    const state = actor.getFlag?.(NS, 'encounterUses.darkHealingField') ?? {};
    const enc = encounterId();
    if (state?.encounterId === enc && state?.used === true) {
      ui?.notifications?.warn?.('Dark Healing Field has already been used this encounter.');
      return postCard(actor, 'Dark Healing Field', '<p>Dark Healing Field has already been used this encounter.</p>', { used: true, encounterId: enc, pendingAdjudication: Array.isArray(state?.pendingTargets) && state.pendingTargets.length ? state.pendingTargets : undefined });
    }
    const targets = selectedTargetActors().slice(0, 3);
    if (!targets.length) {
      ui?.notifications?.warn?.('Dark Healing Field requires one to three targeted creatures.');
      return null;
    }
    // An all-targets-refused attempt keeps its dice; the retry must name the same targets and reuses the check and every damage roll.
    const pending = readRefusedOp(actor, 'darkHealingField');
    if (pending) {
      const same = Array.isArray(pending.rows) && pending.rows.length === targets.length && targets.every(t => pending.rows.some(r => r.targetId === t.id));
      if (!same) {
        ui?.notifications?.warn?.('Dark Healing Field: an earlier attempt is held for GM adjudication against other targets. Resolve it (or have the GM clear it) first.');
        return null;
      }
    }
    const fp = await beginContractedForcePoint(actor, "sith:Dark Healing Field", {}, { label: "Dark Healing Field" });
    if (!fp.ok) return null;
    let refusal = null;
    const settled = await fp.settle(async () => {

      const sithLevel = sithClassLevel(actor);
      // Skill Engine cutover (stage 4): the Use the Force check is a canonical skill check (rollSkill posts its card). A blocked
      // check returns null, so the Force Point is returned and nothing is applied.
      let checkTotal;
      if (pending) checkTotal = Number(pending.checkTotal ?? 0) || 0;
      else {
        const checkRoll = await rollTalentSkill(actor, 'useTheForce', 'Dark Healing Field');
        if (!checkRoll) return null;
        checkTotal = Number(checkRoll?.total ?? 0) || 0;
      }
      const rows = [];
      const resolved = [];
      const refusedRows = [];
      let totalDamage = 0;
      for (const target of targets) {
        const fortitude = defenseTotal(target, 'fortitude');
        const hit = checkTotal >= fortitude;
        let fullDamage;
        const prior = pending?.rows?.find(r => r.targetId === target.id);
        if (prior) fullDamage = Number(prior.fullDamage) || 0;
        else {
          const damageRoll = await RollEngine.safeRoll(`${sithLevel}d6`, actor?.getRollData?.() ?? {}, { actor, domain: 'sith-talent.dark-healing-field.damage' });
          fullDamage = Number(damageRoll?.total ?? 0);
        }
        const damage = hit ? fullDamage : Math.floor(fullDamage / 2);
        const dealt = damage > 0 ? await ActorEngine.applyDamage(target, { amount: damage, type: 'force', source: 'Dark Healing Field', sourceActor: actor, options: { bypassThreshold: false } }) : null;
        if (isDamageRefused(dealt)) {
          // Owner transaction policy: refused damage contributes no drain and no healing, and stays pending with its rolled value.
          refusedRows.push({ targetId: target.id, targetName: target.name, fullDamage, damage, hit });
          rows.push(`<li><strong>${esc(target.name)}</strong>: UTF ${checkTotal || '?'} vs Fortitude ${fortitude}; ${hit ? 'hit' : 'miss, half damage'}; ${damage} rolled; ${DAMAGE_REFUSED_TEXT}.</li>`);
          continue;
        }
        resolved.push(target.id);
        totalDamage += damage;
        rows.push(`<li><strong>${esc(target.name)}</strong>: UTF ${checkTotal || '?'} vs Fortitude ${fortitude}; ${hit ? 'hit' : 'miss, half damage'}; ${damage} Force damage.</li>`);
      }
      if (targets.length > 0 && resolved.length === 0 && refusedRows.length === targets.length) {
        // Every target refused: nothing is legally resolved, so nothing settles (no use recorded, no healing) and the Force Point is returned.
        const rec = await writeRefusedOp(actor, 'darkHealingField', { ...(pending ? { id: pending.id, createdAt: pending.createdAt } : {}), checkTotal, rows: refusedRows, retries: (pending?.retries ?? 0) + (pending ? 1 : 0) });
        refusal = { rec, rows, targetCount: targets.length };
        return null;
      }
      await clearRefusedOp(actor, 'darkHealingField');
      const healed = await applyHealing(actor, Math.floor(totalDamage / 2));
      // Partial refusal (DARK-HEALING-FIELD-PARTIAL-REFUSAL-001, deferred): resolved targets stay resolved (no refund); each refused target is
      // listed with its rolled value for the GM. No automatic late resolution, healing or second use is invented.
      await ActorEngine.updateActorFlags(actor, NS, 'encounterUses.darkHealingField', { encounterId: enc, used: true, targetCount: targets.length, totalDamage, healed, usedAt: Date.now(), ...(refusedRows.length ? { pendingTargets: refusedRows } : {}) }, { recalc: false });
      return postCard(actor, 'Dark Healing Field', `<p>${esc(actor.name)} drains life energy from up to three creatures.</p><ul>${rows.join('')}</ul><p><strong>Total damage:</strong> ${totalDamage}. <strong>Healing applied:</strong> ${healed} HP.</p>${refusedRows.length ? `<p>${refusedRows.length} target(s) await GM adjudication; their rolled damage is recorded and will not be rerolled. The Force Point stays spent because other targets resolved.</p>` : ''}`, { targetCount: targets.length, totalDamage, healed, ...(refusedRows.length ? { pendingAdjudication: refusedRows, forcePointRefunded: false } : {}) });
    });
    if (!refusal) return settled;
    const refunded = forcePointRefundConfirmed(actor, fp.receipt);
    await markRefusedOperationRefund(actor, 'darkHealingField', refusal.rec, { refunded, abilitySourceRef: 'sith:Dark Healing Field' });
    await postCard(actor, 'Dark Healing Field', `<p>${esc(actor.name)}: ${DAMAGE_REFUSED_TEXT} for every target.</p><ul>${refusal.rows.join('')}</ul><p>No use was recorded and no healing was applied. ${refundWording(refunded)} The rolled values are kept; a retry against the same targets reuses them.</p>${heldOperationClearButtonHtml(actor, 'darkHealingField')}`, { targetCount: refusal.targetCount, damageRefused: true, forcePointRefunded: refunded, operationId: refusal.rec?.id ?? null });
    return { refused: true, adjudicationRequired: true, forcePointRefunded: refunded, operationId: refusal.rec?.id ?? null, targetCount: refusal.targetCount };
  }

  static async announceDarkScourge(actor) {
    return postCard(actor, 'Dark Scourge', '<p>Against Jedi characters, you gain a +1 Dark Side bonus on attack rolls. This is conditional and is not applied as an always-on attack bonus.</p>', { talentName: 'Dark Scourge', conditionalBonus: 1 });
  }

  static async promptDarkSideReroll(actor, { master = false } = {}) {
    const darkPowers = forcePowers(actor).filter(hasDarkSideDescriptor);
    const selected = darkPowers.length ? await promptSelect(master ? 'Dark Side Master' : 'Dark Side Adept', 'Choose the [Dark Side] Force Power whose Use the Force activation check you are rerolling.', { name: 'powerId', label: 'Dark Side Force Power', options: darkPowers.map(power => ({ value: power.id, label: power.name })) }) : null;
    const power = darkPowers.find(p => p.id === selected) ?? null;
    const utf = useTheForceTotal(actor);
    const first = await RollEngine.safeRoll(`1d20 + ${utf}`, actor?.getRollData?.() ?? {}, { actor, domain: 'sith-talent.dark-side-reroll' });
    const second = await RollEngine.safeRoll(`1d20 + ${utf}`, actor?.getRollData?.() ?? {}, { actor, domain: 'sith-talent.dark-side-reroll' });
    let kept = second;
    let spent = false;
    if (master && Number(first?.total ?? 0) > Number(second?.total ?? 0)) {
      const spend = await DialogPort.confirm?.({ title: 'Dark Side Master', content: `<p>Spend 1 Force Point to keep the better result (${first.total}) instead of the reroll (${second.total})?</p>` });
      if (spend) {
        const fp = await beginContractedForcePoint(actor, 'sith:Dark Side Master', {}, { label: 'Dark Side Master' });
        if (fp.ok) spent = await fp.settle(async () => { kept = first; return true; });
      }
    }
    return postCard(actor, master ? 'Dark Side Master' : 'Dark Side Adept', `<p>${esc(actor.name)} rerolls a Use the Force check made to activate ${power ? `<strong>${esc(power.name)}</strong>` : 'a [Dark Side] Force Power'}.</p><p><strong>Original:</strong> ${first?.total ?? '?'}. <strong>Reroll:</strong> ${second?.total ?? '?'}. <strong>Kept:</strong> ${kept?.total ?? '?'}${master && spent ? ' after spending 1 Force Point' : ''}.</p><p>${master ? 'Dark Side Master may spend a Force Point to keep the better result.' : 'Dark Side Adept must keep the reroll, even if it is worse.'}</p>`, { powerId: power?.id ?? null, original: first?.total ?? null, reroll: second?.total ?? null, kept: kept?.total ?? null, forcePointSpent: spent });
  }

  static async announceForceDeception(actor) {
    return postCard(actor, 'Force Deception', '<p>You may use your Use the Force modifier instead of Deception, and you are considered Trained in Deception for this talent. Derived skills now mark Deception as a Use the Force substitution when this talent is present.</p>', { talentName: 'Force Deception' });
  }

  static async promptWickedStrike(actor) {
    if (!hasTalent(actor, 'Wicked Strike')) return postCard(actor, 'Wicked Strike', '<p>This actor does not have Wicked Strike.</p>');
    const target = await chooseTargetActor('Wicked Strike', 'critical-hit target');
    if (!target) return null;
    // The triggering critical hit is read from this actor's own verified attack record, never confirmed by the user.
    const attackEvent = latestOwnAttackEvent(actor, { targetId: target.id, critical: true });
    if (!attackEvent) { ui?.notifications?.warn?.('Wicked Strike: no verified lightsaber critical hit against that target this round.'); return null; }
    const fp = await beginContractedForcePoint(actor, 'sith:Wicked Strike', { attackEvent }, { label: 'Wicked Strike' });
    if (!fp.ok) return null;
    return fp.settle(async () => {
    const current = Math.max(0, Number(target?.system?.conditionTrack?.current ?? 0) || 0);
    const shifted = await ActorEngine.applyConditionShift(target, 2, 'wicked-strike');
    const next = shifted?.newCondition ?? current;
    return postCard(actor, 'Wicked Strike', `<p>${esc(actor.name)} spends 1 Force Point after a lightsaber critical hit against <strong>${esc(target.name)}</strong>.</p><p><strong>Condition Track:</strong> ${current} → ${next}.</p>`, { targetActorId: target.id, previousCondition: current, newCondition: next });
    });
  }

  static async promptAffliction(actor) {
    const target = await chooseTargetActor('Affliction', 'Force Power target');
    if (!target) return null;
    const afflictions = target.getFlag?.(NS, 'pendingAfflictions') ?? [];
    const next = Array.isArray(afflictions) ? [...afflictions] : [];
    next.push({ id: `${actor.id}-${Date.now()}`, sourceActorId: actor.id, sourceActorName: actor.name, encounterId: encounterId(), createdAt: Date.now(), triggered: false });
    await ActorEngine.updateActorFlags(target, NS, 'pendingAfflictions', next, { recalc: false });
    return postCard(actor, 'Affliction', `<p>${esc(actor.name)} marks <strong>${esc(target.name)}</strong> with Affliction after damaging a single opponent with a Force Power.</p><p>At the beginning of the target's next turn, before actions, the target takes 2d6 Force damage.</p>`, { targetActorId: target.id });
  }

  static async promptDrainForce(actor) {
    if (!hasTalent(actor, 'Drain Force')) return postCard(actor, 'Drain Force', '<p>This actor does not have Drain Force.</p>');
    const state = actor.getFlag?.(NS, 'encounterUses.drainForce') ?? {};
    const enc = encounterId();
    if (state?.encounterId === enc && state?.used === true) {
      ui?.notifications?.warn?.('Drain Force has already been used this encounter.');
      return postCard(actor, 'Drain Force', '<p>Drain Force has already been used this encounter.</p>', { used: true, encounterId: enc });
    }
    const target = await chooseTargetActor('Drain Force', 'Force-sensitive opponent');
    if (!target) return null;
    const spent = forcePowers(actor).filter(isSpentPower);
    if (!spent.length) {
      return postCard(actor, 'Drain Force', '<p>Drain Force was triggered, but this actor has no spent Force Powers to regain. The target still loses one Force Point if the GM confirms the trigger.</p>', { targetActorId: target.id });
    }
    const powerId = await promptSelect('Drain Force', 'Choose one spent Force Power to regain. The target loses one Force Point.', { name: 'powerId', label: 'Regain Force Power', options: spent.map(power => ({ value: power.id, label: power.name })) });
    if (!powerId) return null;
    const power = spent.find(p => p.id === powerId);
    const targetFp = Number(target?.system?.forcePoints?.value ?? 0) || 0;
    await ActorEngine.updateEmbeddedDocuments(actor, 'Item', [{ _id: power.id, 'system.discarded': false, 'flags.foundryvtt-swse.lastRecoverySource': 'drain-force' }], { source: 'drain-force', render: false });
    await ActorEngine.updateActor(target, { 'system.forcePoints.value': Math.max(0, targetFp - 1) }, { source: 'drain-force' });
    await ActorEngine.updateActorFlags(actor, NS, 'encounterUses.drainForce', { encounterId: enc, used: true, recoveredPowerId: power.id, recoveredPowerName: power.name, targetActorId: target.id, usedAt: Date.now() }, { recalc: false });
    return postCard(actor, 'Drain Force', `<p>${esc(actor.name)} reacts after damaging Force-sensitive <strong>${esc(target.name)}</strong>.</p><p><strong>Recovered Force Power:</strong> ${esc(power.name)}.</p><p><strong>${esc(target.name)} Force Points:</strong> ${targetFp} → ${Math.max(0, targetFp - 1)}.</p>`, { targetActorId: target.id, recoveredPowerId: power.id });
  }

  static async announceCauseMutationDeferred(actor) {
    return postCard(actor, 'Cause Mutation', '<p>Cause Mutation is data-cleaned and surfaced as a manual Sith Alchemy workflow. Full mutation/template application is deferred until the system has dedicated Sith Alchemy transformation UI. Record the target creature, selected template, modified CL, medical lab access, required days, and Force Point spend with the GM.</p>', { talentName: 'Cause Mutation', implementationDeferred: true, requiresDedicatedUi: true });
  }

  static async promptRapidAlchemy(actor) {
    if (!hasTalent(actor, 'Rapid Alchemy')) return postCard(actor, 'Rapid Alchemy', '<p>This actor does not have Rapid Alchemy.</p>');
    const options = meleeWeaponOptions(actor);
    if (!options.length) {
      return postCard(actor, 'Rapid Alchemy', '<p>No melee weapons were found on this actor. Add or equip the melee weapon, then use this action again. The GM can also adjudicate the +2 Equipment attack bonus manually for the encounter.</p>', { manual: true });
    }
    const weaponId = await promptSelect('Rapid Alchemy', 'Choose the melee weapon you are alchemically altering for the remainder of the encounter.', { name: 'weaponId', label: 'Melee Weapon', options });
    if (!weaponId) return null;
    const weapon = actor.items.get?.(weaponId) ?? Array.from(actor.items ?? []).find(item => item.id === weaponId);
    const enc = encounterId();
    await ActorEngine.updateActorFlags(actor, NS, 'rapidAlchemy', { encounterId: enc, weaponId, weaponName: weapon?.name ?? 'Selected weapon', attackBonus: 2, damageBonus: 5, active: true, sacrificePending: false, sacrificed: false, createdAt: Date.now() }, { recalc: false });
    return postCard(actor, 'Rapid Alchemy', `<p>${esc(actor.name)} alters <strong>${esc(weapon?.name ?? 'a melee weapon')}</strong>.</p><p>For the remainder of the encounter, attacks with that weapon gain a <strong>+2 Equipment bonus</strong>. Use <strong>Rapid Alchemy: Sacrifice Bonus</strong> before a damage roll to trade that attack bonus for <strong>+5 Equipment bonus</strong> on one damage roll with the same weapon.</p>`, { weaponId, weaponName: weapon?.name ?? null, attackBonus: 2 });
  }

  static async promptRapidAlchemySacrifice(actor) {
    const state = actor.getFlag?.(NS, 'rapidAlchemy') ?? null;
    if (!state?.active || state?.encounterId !== encounterId()) {
      return postCard(actor, 'Rapid Alchemy: Sacrifice Bonus', '<p>No active Rapid Alchemy weapon is recorded for this encounter.</p>', { active: false });
    }
    if (state?.sacrificed === true || state?.sacrificePending === true) {
      return postCard(actor, 'Rapid Alchemy: Sacrifice Bonus', '<p>The Rapid Alchemy attack bonus has already been sacrificed or is already pending for the next damage roll.</p>', { alreadySacrificed: true });
    }
    await ActorEngine.updateActorFlags(actor, NS, 'rapidAlchemy', { ...state, active: false, sacrificePending: true, sacrificed: true, sacrificedAt: Date.now() }, { recalc: false });
    return postCard(actor, 'Rapid Alchemy: Sacrifice Bonus', `<p>${esc(actor.name)} sacrifices Rapid Alchemy's +2 attack bonus on <strong>${esc(state.weaponName ?? 'the altered weapon')}</strong>.</p><p>The next damage roll made with that weapon gains a <strong>+5 Equipment bonus</strong>.</p>`, { weaponId: state.weaponId, damageBonus: 5 });
  }

  static async announceSithAlchemyDeferred(actor) {
    let dsp = null;
    const record = await DialogPort.confirm?.({
      title: 'Sith Alchemy',
      content: '<p>Sith Alchemy crafting automation is deferred until the item/transformation UI exists.</p><p>If the character has just completed an Alchemical Transformation, record the required <strong>+1 Dark Side Score</strong> on the character sheet now?</p>'
    });
    if (record) dsp = await increaseDarkSideScore(actor, 1, 'Sith Alchemy transformation', { guardKey: 'sith-talent-dark-side-score' });
    return postCard(actor, 'Sith Alchemy', `<p>Sith Alchemy description and prerequisites are cleaned up, but full Sith Alchemy crafting/transformation automation is intentionally deferred because it needs dedicated item, talisman, armor, weapon, mutation, and trait UI.</p><p>Resolve Sith Amulet, Sith Armor, Sith Talisman, and Sith Weapon creation with the GM until that UI exists.</p>${dsp ? `<p><strong>Dark Side Score:</strong> ${dsp.before} → ${dsp.after}.</p>` : '<p>No Dark Side Score increase was recorded from this card.</p>'}`, { talentName: 'Sith Alchemy', implementationDeferred: true, requiresDedicatedUi: true, darkSideScoreDelta: dsp?.delta ?? 0 });
  }

  static async announceSithAlchemySpecialistDeferred(actor) {
    let dsp = null;
    const record = await DialogPort.confirm?.({
      title: 'Sith Alchemy Specialist',
      content: '<p>Sith Alchemy Specialist trait automation is deferred until the item/trait UI exists.</p><p>If the character has just applied a Sith Alchemy Specialist trait, record the required <strong>+1 Dark Side Score</strong> on the character sheet now?</p>'
    });
    if (record) dsp = await increaseDarkSideScore(actor, 1, 'Sith Alchemy Specialist trait', { guardKey: 'sith-talent-dark-side-score' });
    return postCard(actor, 'Sith Alchemy Specialist', `<p>Sith Alchemy Specialist is data-cleaned and surfaced as a manual crafting card. Full trait application is deferred until the Sith Alchemy item/trait UI exists.</p><p>Record the selected object, selected trait, 1 hour work, and Force Point spend with the GM.</p>${dsp ? `<p><strong>Dark Side Score:</strong> ${dsp.before} → ${dsp.after}.</p>` : '<p>No Dark Side Score increase was recorded from this card.</p>'}`, { talentName: 'Sith Alchemy Specialist', implementationDeferred: true, requiresDedicatedUi: true, darkSideScoreDelta: dsp?.delta ?? 0 });
  }

  static async promptCharmBeast(actor) {
    if (!hasTalent(actor, 'Charm Beast')) return postCard(actor, 'Charm Beast', '<p>This actor does not have Charm Beast.</p>');
    const target = selectedTargetActors()[0] ?? null;
    const roll = await rollTalentSkill(actor, 'useTheForce', 'Charm Beast');
    if (!roll) return null;
    const targetNote = target ? `<p><strong>Target:</strong> ${esc(target.name)}${isBeastActor(target) ? '' : ' <em>(GM: verify this is an eligible undomesticated beast with Int 2 or less)</em>'}</p>` : '<p>No target selected; GM/player must verify the eligible beast and attitude context.</p>';
    return postCard(actor, 'Charm Beast', `${targetNote}<p>${esc(actor.name)} may use Use the Force in place of Persuasion to change the attitude of an eligible undomesticated creature, and does not take the normal -5 language penalty.</p><p><strong>Use the Force result:</strong> ${roll?.total ?? '?'}</p>`, { targetActorId: target?.id ?? null, useTheForceTotal: roll?.total ?? null });
  }

  static async promptBondedMount(actor) {
    if (!hasTalent(actor, 'Bonded Mount')) return postCard(actor, 'Bonded Mount', '<p>This actor does not have Bonded Mount.</p>');
    const target = await chooseTargetActor('Bonded Mount', 'domesticated beast mount');
    if (!target) return null;
    const fp = await beginContractedForcePoint(actor, "sith:Bonded Mount", {}, { label: "Bonded Mount" });
    if (!fp.ok) return null;
    return fp.settle(async () => {
      const key = `bondedMounts.${target.id}`;
      const record = { mountActorId: target.id, mountName: target.name, bondedAt: Date.now(), sourceActorId: actor.id, sourceActorName: actor.name };
      await ActorEngine.updateActorFlags(actor, NS, key, record, { recalc: false });
      try { await ActorEngine.updateActorFlags(target, NS, 'bondedMount', { riderActorId: actor.id, riderName: actor.name, bondedAt: record.bondedAt }, { recalc: false }); } catch (err) { console.warn('[SWSE] Bonded Mount target flag failed:', err); }
      return postCard(actor, 'Bonded Mount', `<p>${esc(actor.name)} spends 1 Force Point as a Full-Round Action to bond <strong>${esc(target.name)}</strong> as a mount.</p><p>Recorded the bond on the rider${isBeastActor(target) ? '' : '; GM should verify the target is a domesticated Friendly/Helpful beast'}.</p><p>While riding, the mount uses the rider's Reflex and Will Defenses, and the rider benefits from the mount's special senses. Those mounted-state bonuses remain GM/player adjudicated until the mount/rider UI owns mounted state.</p>`, { targetActorId: target.id, forcePointSpent: true });
    });
  }

  static async promptEntreatBeast(actor) {
    if (!hasTalent(actor, 'Entreat Beast')) return postCard(actor, 'Entreat Beast', '<p>This actor does not have Entreat Beast.</p>');
    const target = await chooseTargetActor('Entreat Beast', 'small beast');
    if (!target) return null;
    const task = await promptSelect('Entreat Beast', 'Choose the minor task requested of the beast.', {
      name: 'task',
      label: 'Task',
      options: [
        { value: 'Deliver an Object', label: 'Deliver an Object' },
        { value: 'Retrieve an Object', label: 'Retrieve an Object' },
        { value: 'Manipulate a Small Object', label: 'Manipulate a Small Object' }
      ]
    });
    if (!task) return null;
    const will = defenseTotal(target, 'will');
    const roll = await rollTalentSkill(actor, 'useTheForce', 'Entreat Beast', { dc: will });
    if (!roll) return null;
    const success = Number(roll?.total ?? 0) >= will;
    return postCard(actor, 'Entreat Beast', `<p>${esc(actor.name)} entreats <strong>${esc(target.name)}</strong> to perform: <strong>${esc(task)}</strong>.</p><p><strong>Use the Force:</strong> ${roll?.total ?? '?'} vs Will ${will}; ${success ? 'success' : 'failure'}.</p><p>Range, line of sight, size, attitude, and the exact task outcome remain GM/player adjudicated.</p>`, { targetActorId: target.id, task, success, useTheForceTotal: roll?.total ?? null });
  }

  static async announceSoothingPresence(actor) {
    if (!hasTalent(actor, 'Soothing Presence')) return postCard(actor, 'Soothing Presence', '<p>This actor does not have Soothing Presence.</p>');
    const target = selectedTargetActors()[0] ?? null;
    return postCard(actor, 'Soothing Presence', `<p>Whenever ${esc(actor.name)} encounters a Beast with an Unfriendly Attitude, that Beast automatically shifts to Indifferent with no Skill Check required.</p>${target ? `<p><strong>Target noted:</strong> ${esc(target.name)}.</p>` : '<p>No target selected; apply this to eligible encountered beasts.</p>'}`, { targetActorId: target?.id ?? null });
  }

  static async promptWildSense(actor) {
    if (!hasTalent(actor, 'Wild Sense')) return postCard(actor, 'Wild Sense', '<p>This actor does not have Wild Sense.</p>');
    const target = await chooseTargetActor('Wild Sense', 'beast');
    if (!target) return null;
    // The beast's own Perception check, through the canonical skill check (rollSkill posts its card).
    const roll = await rollTalentSkill(target, 'perception', 'Wild Sense');
    if (!roll) return null;
    await ActorEngine.updateActorFlags(actor, NS, 'wildSense', { targetActorId: target.id, targetName: target.name, perceptionTotal: roll?.total ?? null, round: game?.combat?.round ?? null, turn: game?.combat?.turn ?? null, expires: 'end-of-turn', usedAt: Date.now() }, { recalc: false });
    return postCard(actor, 'Wild Sense', `<p>${esc(actor.name)} touches the mind of <strong>${esc(target.name)}</strong>.</p><p><strong>${esc(target.name)} Perception:</strong> ${roll?.total ?? '?'}</p><p>${esc(actor.name)} perceives what the beast perceives and is considered to have line of sight to anything the beast has line of sight to until the end of this turn.</p><p>Beast attitude, 12-square range, and line of sight remain GM/player adjudicated.</p>`, { targetActorId: target.id, perceptionTotal: roll?.total ?? null });
  }

  static async promptChannelAggression(actor) {
    if (!hasTalent(actor, 'Channel Aggression')) return postCard(actor, 'Channel Aggression', '<p>This actor does not have Channel Aggression.</p>');
    const target = await chooseTargetActor('Channel Aggression', 'flanked or no-Dex target');
    if (!target) return null;
    const pending = readRefusedOp(actor, 'channelAggression');
    if (pending && pending.targetId !== target.id) {
      ui?.notifications?.warn?.('Channel Aggression: an earlier use is held for GM adjudication against another target. Resolve it (or have the GM clear it) first.');
      return null;
    }
    const fp = await beginContractedForcePoint(actor, "sith:Channel Aggression", {}, { label: "Channel Aggression" });
    if (!fp.ok) return null;
    let refusal = null;
    const settled = await fp.settle(async () => {
      const dice = Math.min(10, Math.max(1, darkSideDevoteeLevel(actor)));
      let roll = null; let damage;
      if (pending) damage = Number(pending.damage) || 0;
      else {
        roll = await RollEngine.safeRoll(`${dice}d6`, actor?.getRollData?.() ?? {}, { actor, domain: 'sith-talent.channel-aggression' });
        damage = Number(roll?.total ?? 0) || 0;
      }
      const dealt = damage > 0 ? await ActorEngine.applyDamage(target, { amount: damage, type: 'force', source: 'Channel Aggression', sourceActor: actor, options: { bypassThreshold: false } }) : null;
      if (isDamageRefused(dealt)) {
        const rec = await writeRefusedOp(actor, 'channelAggression', { ...(pending ? { id: pending.id, createdAt: pending.createdAt } : {}), targetId: target.id, damage, dice, retries: (pending?.retries ?? 0) + (pending ? 1 : 0) });
        refusal = { rec, damage };
        return null;
      }
      await clearRefusedOp(actor, 'channelAggression');
      if (roll) await SWSEChat.postRoll({ actor, roll, flavor: 'Channel Aggression — Bonus Damage', context: { category: 'talent', type: 'dark-side-devotee-talent', itemName: 'Channel Aggression', totalLabel: 'Bonus Damage' } });
      return postCard(actor, 'Channel Aggression', `<p>${esc(actor.name)} spends 1 Force Point as a Free Action after a qualifying successful attack against <strong>${esc(target.name)}</strong>.</p><p><strong>Bonus damage:</strong> ${damage} (${dice}d6), applied as Force damage.</p><p>GM/player must verify the target was flanked or denied Dexterity bonus to Reflex Defense.</p>`, { targetActorId: target.id, damage, dice, forcePointSpent: true, reusedRoll: !!pending, ...(pending ? { resumedOperationId: pending.id } : {}) });
    });
    if (!refusal) return settled;
    const refunded = forcePointRefundConfirmed(actor, fp.receipt);
    await markRefusedOperationRefund(actor, 'channelAggression', refusal.rec, { refunded, abilitySourceRef: 'sith:Channel Aggression' });
    await postCard(actor, 'Channel Aggression', `<p>${esc(actor.name)} rolled ${refusal.damage} bonus damage against <strong>${esc(target.name)}</strong>: ${DAMAGE_REFUSED_TEXT}. ${refundWording(refunded)} The rolled damage is kept; a retry reuses it.</p>${heldOperationClearButtonHtml(actor, 'channelAggression')}`, { targetActorId: target.id, damageRefused: true, forcePointRefunded: refunded, operationId: refusal.rec?.id ?? null });
    return { refused: true, adjudicationRequired: true, forcePointRefunded: refunded, operationId: refusal.rec?.id ?? null, targetActorId: target.id, rolledDamage: refusal.damage };
  }

  static async promptChannelAnger(actor) {
    if (!hasTalent(actor, 'Channel Anger')) return postCard(actor, 'Channel Anger', '<p>This actor does not have Channel Anger.</p>');
    const existing = actor.getFlag?.(NS, 'channelAnger') ?? null;
    if (existing?.active === true) return postCard(actor, 'Channel Anger', '<p>Channel Anger is already active on this actor.</p>', { alreadyActive: true });
    const fp = await beginContractedForcePoint(actor, "sith:Channel Anger", {}, { label: "Channel Anger" });
    if (!fp.ok) return null;
    return fp.settle(async () => {
      const duration = Math.max(1, 5 + abilityMod(actor, 'con'));
      const round = Number(game?.combat?.round ?? 0) || 0;
      const state = { active: true, startedRound: round || null, durationRounds: duration, expiresAfterRound: round ? round + duration : null, meleeAttackBonus: 2, meleeDamageBonus: 2, conditionPenaltyPending: true, createdAt: Date.now() };
      await ActorEngine.updateActorFlags(actor, NS, 'channelAnger', state, { recalc: false });
      return postCard(actor, 'Channel Anger', `<p>${esc(actor.name)} spends 1 Force Point as a Swift Action and enters a rage.</p><p><strong>Effect:</strong> +2 Rage bonus on melee attack rolls and melee damage rolls for ${duration} rounds.</p><p><strong>Restriction:</strong> cannot use Skills requiring patience and concentration, such as Mechanics, Stealth, or Use the Force.</p><p><strong>End:</strong> moves -1 step on the Condition Track when the rage ends${round ? ` after round ${round + duration}` : '; track duration manually outside combat'}.</p>`, { durationRounds: duration, meleeAttackBonus: 2, meleeDamageBonus: 2, forcePointSpent: true });
    });
  }

  static async endChannelAnger(actor) {
    const state = actor.getFlag?.(NS, 'channelAnger') ?? null;
    if (!state?.active) return null;
    const before = conditionTrackValue(actor);
    const shifted = await ActorEngine.applyConditionShift(actor, 1, 'channel-anger-end');
    const after = shifted?.newCondition ?? before;
    await ActorEngine.unsetActorFlag(actor, NS, 'channelAnger', { recalc: false });
    return postCard(actor, 'Channel Anger Ends', `<p>${esc(actor.name)}'s rage ends.</p><p><strong>Condition Track:</strong> ${before} → ${after}.</p>`, { beforeCondition: before, afterCondition: after });
  }

  static async promptCripplingStrike(actor) {
    if (!hasTalent(actor, 'Crippling Strike')) return postCard(actor, 'Crippling Strike', '<p>This actor does not have Crippling Strike.</p>');
    const target = await chooseTargetActor('Crippling Strike', 'critical-hit target');
    if (!target) return null;
    const attackEvent = latestOwnAttackEvent(actor, { targetId: target.id, critical: true });
    if (!attackEvent) { ui?.notifications?.warn?.('Crippling Strike: no verified critical hit against that target this round.'); return null; }
    const fp = await beginContractedForcePoint(actor, 'sith:Crippling Strike', { attackEvent }, { label: 'Crippling Strike' });
    if (!fp.ok) return null;
    return fp.settle(async () => {
    const hpMax = actorHpMax(target);
    const currentSpeed = Number(target?.system?.derived?.speed?.walk ?? target?.system?.derived?.speed?.total ?? target?.system?.speed?.value ?? target?.system?.speed ?? 0) || 0;
    const crippledSpeed = currentSpeed > 0 ? Math.max(1, Math.floor(currentSpeed / 2)) : null;
    await ActorEngine.updateActorFlags(target, NS, 'cripplingStrike', { sourceActorId: actor.id, sourceActorName: actor.name, originalSpeed: currentSpeed || null, crippledSpeed, maxHpWhenCrippled: hpMax || null, appliedAt: Date.now(), until: 'fully-healed' }, { recalc: false });
    return postCard(actor, 'Crippling Strike', `<p>${esc(actor.name)} spends 1 Force Point after a critical hit to cripple <strong>${esc(target.name)}</strong>.</p><p>${crippledSpeed ? `<strong>Speed:</strong> ${currentSpeed} → ${crippledSpeed} until fully healed.` : 'The target is flagged as crippled; adjust speed manually if the actor has no numeric speed path.'}</p><p>Triggered by a verified critical hit this round.</p>`, { targetActorId: target.id, forcePointSpent: true, originalSpeed: currentSpeed || null, crippledSpeed });
    });
  }

  static async promptEmbraceTheDarkSide(actor) {
    if (!hasTalent(actor, 'Embrace the Dark Side') && !hasTalent(actor, 'Embrace Dark Side')) return postCard(actor, 'Embrace the Dark Side', '<p>This actor does not have Embrace the Dark Side.</p>');
    const darkPowers = forcePowers(actor).filter(hasDarkSideDescriptor);
    const lightPowers = forcePowers(actor).filter(isLightSidePower);
    const selected = darkPowers.length ? await promptSelect('Embrace the Dark Side', 'Choose the [Dark Side] Force Power whose Use the Force activation check you are rerolling.', { name: 'powerId', label: 'Dark Side Force Power', options: darkPowers.map(power => ({ value: power.id, label: power.name })) }) : null;
    const power = darkPowers.find(p => p.id === selected) ?? null;
    const utf = useTheForceTotal(actor);
    const reroll = await RollEngine.safeRoll(`1d20 + ${utf}`, actor?.getRollData?.() ?? {}, { actor, domain: 'sith-talent.embrace-the-dark-side' });
    await SWSEChat.postRoll({ actor, roll: reroll, flavor: 'Embrace the Dark Side — Mandatory Reroll Result', context: { category: 'talent', type: 'dark-side-devotee-talent', itemName: 'Embrace the Dark Side', totalLabel: 'Reroll Result' } });
    return postCard(actor, 'Embrace the Dark Side', `<p>${esc(actor.name)} rerolls a Use the Force check made to activate ${power ? `<strong>${esc(power.name)}</strong>` : 'a [Dark Side] Force Power'} and must keep the reroll result.</p><p><strong>Reroll:</strong> ${reroll?.total ?? '?'}</p><p>${lightPowers.length ? `This actor has ${lightPowers.length} [Light Side] Force Power${lightPowers.length === 1 ? '' : 's'}; the Force executor blocks [Light Side] activation while this talent is present.` : 'This actor can no longer use Force Powers with the [Light Side] descriptor.'}</p>`, { powerId: power?.id ?? null, rerollTotal: reroll?.total ?? null, lightSideBlocked: true });
  }

  static async announceDarkSideTalismanDeferred(actor, greater = false) {
    const title = greater ? 'Greater Dark Side Talisman' : 'Dark Side Talisman';
    if (!hasTalent(actor, title)) return postCard(actor, title, `<p>This actor does not have ${esc(title)}.</p>`);
    return postCard(actor, title, `<p>${esc(title)} is data-cleaned and surfaced as a manual talisman card only.</p><p>Full talisman creation/equipping/defense automation is intentionally deferred until the talisman/item UI exists. Do not apply an always-on defense bonus from this action.</p><p>This talent text does not state that creating this talisman increases Dark Side Score; no Dark Side Score mutation was applied.</p>`, { implementationDeferred: true, requiresDedicatedUi: true, greater });
  }

  static async promptStolenForm(actor) {
    if (!hasTalent(actor, 'Stolen Form')) return postCard(actor, 'Stolen Form', '<p>This actor does not have Stolen Form.</p>');
    const options = await lightsaberFormTalentOptions();
    if (!options.length) {
      const manual = await promptText('Stolen Form', 'No Lightsaber Forms talents were found in the talents compendium. Enter the chosen Lightsaber Forms talent to record it on the actor.', { label: 'Lightsaber Form Talent', placeholder: 'Ataru, Makashi, Soresu...' });
      if (!manual) return null;
      await ActorEngine.updateActorFlags(actor, NS, `stolenForm.${slug(manual)}`, { talentName: manual, recordedAt: Date.now(), manual: true }, { recalc: false });
      return postCard(actor, 'Stolen Form', `<p>Recorded <strong>${esc(manual)}</strong> as a Stolen Form selection. Add the granted talent manually if it is not present on the actor.</p>`, { talentName: manual, manual: true });
    }
    const selected = await promptSelect('Stolen Form', 'Choose one Lightsaber Forms talent to gain through Stolen Form. You must still meet that form talent\'s prerequisites.', { name: 'talentName', label: 'Lightsaber Forms Talent', options });
    if (!selected) return null;
    if (hasTalent(actor, selected)) {
      await ActorEngine.updateActorFlags(actor, NS, `stolenForm.${slug(selected)}`, { talentName: selected, alreadyOwned: true, recordedAt: Date.now() }, { recalc: false });
      return postCard(actor, 'Stolen Form', `<p>${esc(actor.name)} already has <strong>${esc(selected)}</strong>. Recorded it as a Stolen Form selection for prerequisite/benefit tracking.</p>`, { talentName: selected, alreadyOwned: true });
    }
    const doc = await findTalentDocumentByName(selected);
    if (!doc) {
      await ActorEngine.updateActorFlags(actor, NS, `stolenForm.${slug(selected)}`, { talentName: selected, manual: true, recordedAt: Date.now() }, { recalc: false });
      return postCard(actor, 'Stolen Form', `<p>Recorded <strong>${esc(selected)}</strong> as a Stolen Form selection, but the talent document could not be loaded. Add it manually if needed.</p>`, { talentName: selected, manual: true });
    }
    const data = doc.toObject();
    data.flags = foundry.utils.mergeObject(data.flags ?? {}, { 'foundryvtt-swse': { grantedBy: 'Stolen Form', stolenFormSelection: true, originalTalentId: doc.id, selectedAt: Date.now() } }, { inplace: false, recursive: true });
    data.system = foundry.utils.mergeObject(data.system ?? {}, { grantedBy: 'Stolen Form', sourceTalent: 'Stolen Form' }, { inplace: false, recursive: true });
    const created = await ActorEngine.createEmbeddedDocuments(actor, 'Item', [data], { source: 'stolen-form' });
    await ActorEngine.updateActorFlags(actor, NS, `stolenForm.${slug(selected)}`, { talentName: selected, itemId: created?.[0]?.id ?? null, recordedAt: Date.now() }, { recalc: false });
    return postCard(actor, 'Stolen Form', `<p>${esc(actor.name)} gains <strong>${esc(selected)}</strong> from the Lightsaber Forms Talent Tree via Stolen Form.</p><p>The granted talent was added to the actor and flagged as granted by Stolen Form.</p>`, { talentName: selected, grantedItemId: created?.[0]?.id ?? null });
  }

  static async promptDesperateMeasures(actor) {
    if (!hasTalent(actor, 'Desperate Measures')) return postCard(actor, 'Desperate Measures', '<p>This actor does not have Desperate Measures.</p>');
    if (!(await markEncounterUse(actor, 'desperateMeasures', 'Desperate Measures'))) return null;
    const targets = targetListOrManual('Desperate Measures');
    const rows = targets.map(target => `<li><strong>${esc(target.name)}</strong>: may make an immediate attack at a -5 penalty.</li>`).join('');
    return postCard(actor, 'Desperate Measures', `<p>${esc(actor.name)} instills desperation in allies within 12 squares and line of sight.</p>${rows ? `<ul>${rows}</ul>` : '<p>No allies were targeted; apply the immediate -5 attack option manually to eligible allies.</p>'}<p>Any range, line of sight, ally status, and attack legality remain GM/player adjudicated.</p>`, { targetActorIds: targets.map(t => t.id), oncePerEncounter: true });
  }

  static async promptFocusTerror(actor) {
    if (!hasTalent(actor, 'Focus Terror')) return postCard(actor, 'Focus Terror', '<p>This actor does not have Focus Terror.</p>');
    // Certified text (Legacy Era Campaign Guide): once per encounter, swift action; allies move +2 steps up the Condition Track and take -2 on attack
    // rolls and skill checks for a number of rounds equal to the character level. The shared executor owns the Swift Action, the encounter limit,
    // permissions, per-target failure isolation and rollback; the -2 penalty flag is the rider read by combat-roll-math.
    const targets = targetListOrManual('Focus Terror');
    if (!targets.length) {
      return postCard(actor, 'Focus Terror', `<p>${esc(actor.name)} harnesses allied fear.</p><p>No allies were targeted; apply +2 condition-track improvement and -2 attack/skill penalties manually to eligible allies. Nothing was spent.</p><p>Range and line of sight remain GM/player adjudicated.</p>`, { targetActorIds: [] });
    }
    const duration = characterLevel(actor);
    const enc = encounterId();
    const round = Number(game?.combat?.round ?? 0) || 0;
    const result = await ConditionTrackFeatActions.declaredGroupConditionShift(actor, {
      name: 'Focus Terror', useKey: 'sith-focus-terror', cost: { swift: 1 }, steps: 2, members: targets, riderForAtTop: true,
      afterEach: (target) => ActorEngine.updateActorFlags(target, NS, 'sithCommander.focusTerror', { encounterId: enc, sourceActorId: actor.id, sourceActorName: actor.name, attackPenalty: -2, skillPenalty: -2, startedRound: round, durationRounds: duration, expiresAfterRound: round + duration, createdAt: Date.now() }, { recalc: false })
    });
    if (!result.success) {
      if (result.reason === 'used-this-encounter') { ui?.notifications?.warn?.('Focus Terror has already been used this encounter.'); return postCard(actor, 'Focus Terror', '<p>Focus Terror has already been used this encounter.</p>', { encounterId: enc, used: true }); }
      if (result.reason === 'insufficient-action') { ui?.notifications?.warn?.(`${actor.name} does not have a Swift Action available for Focus Terror.`); return null; }
      return postCard(actor, 'Focus Terror', `<p>Focus Terror was not applied: no targeted ally could be updated. The Swift Action and encounter use were not spent.</p><ul>${(result.failed ?? []).map(f => `<li>${esc(f.name)}: ${esc(f.reason)}</li>`).join('')}</ul>`, { failed: result.failed ?? [] });
    }
    const rows = [...result.moved.map(m => `<li><strong>${esc(m.name)}</strong>: Condition Track ${m.conditionBefore} → ${m.conditionAfter ?? Math.max(0, m.conditionBefore + (Number(m.applied) || 0))}; -2 attack rolls and Skill Checks for ${duration} rounds.</li>`),
      ...result.skipped.map(m => `<li><strong>${esc(m.name)}</strong>: already at the top of the Condition Track; -2 attack rolls and Skill Checks for ${duration} rounds.</li>`),
      ...result.failed.map(f => `<li><strong>${esc(f.name)}</strong>: NOT updated (${esc(f.reason)}); apply manually.</li>`)];
    return postCard(actor, 'Focus Terror', `<p>${esc(actor.name)} harnesses allied fear (Swift Action).</p><ul>${rows.join('')}</ul><p>Range and line of sight remain GM/player adjudicated.</p>`, { targetActorIds: targets.map(t => t.id), durationRounds: duration, partial: result.partial === true });
  }

  static async promptInciteRage(actor) {
    if (!hasTalent(actor, 'Incite Rage')) return postCard(actor, 'Incite Rage', '<p>This actor does not have Incite Rage.</p>');
    if (!(await markEncounterUse(actor, 'inciteRage', 'Incite Rage'))) return null;
    const targets = targetListOrManual('Incite Rage');
    const enc = encounterId();
    const rows = [];
    for (const target of targets) {
      await ActorEngine.updateActorFlags(target, NS, 'sithCommander.inciteRage', { encounterId: enc, sourceActorId: actor.id, sourceActorName: actor.name, attackBonus: 1, reflexPenalty: -2, createdAt: Date.now() }, { recalc: false });
      rows.push(`<li><strong>${esc(target.name)}</strong>: +1 rage bonus on attack rolls and -2 Reflex Defense until the encounter ends or ${esc(actor.name)} is unconscious/killed.</li>`);
    }
    return postCard(actor, 'Incite Rage', `<p>${esc(actor.name)} channels anger and hatred into allies.</p>${rows.length ? `<ul>${rows.join('')}</ul>` : '<p>No allies were targeted; apply +1 attack / -2 Reflex manually to eligible allies.</p>'}<p>Range, line of sight, ally status, and source incapacitation remain GM/player adjudicated where the system cannot infer them.</p>`, { targetActorIds: targets.map(t => t.id) });
  }

  static async promptPowerOfHatred(actor) {
    if (!hasTalent(actor, 'Power of Hatred')) return postCard(actor, 'Power of Hatred', '<p>This actor does not have Power of Hatred.</p>');
    if (!(await markEncounterUse(actor, 'powerOfHatred', 'Power of Hatred'))) return null;
    const targets = targetListOrManual('Power of Hatred');
    const amount = characterLevel(actor);
    const enc = encounterId();
    const rows = [];
    for (const target of targets) {
      const hp = actorHpValue(target);
      const max = actorHpMax(target);
      if (max > 0 && hp >= Math.floor(max / 2)) {
        rows.push(`<li><strong>${esc(target.name)}</strong>: not below half HP (${hp}/${max}); no bonus HP applied.</li>`);
        continue;
      }
      const currentTemp = Number(target?.system?.hp?.temp ?? 0) || 0;
      const nextTemp = Math.max(currentTemp, amount);
      await ActorEngine.updateActor(target, { 'system.hp.temp': nextTemp }, { source: 'power-of-hatred' });
      await ActorEngine.updateActorFlags(target, NS, 'sithCommander.powerOfHatred', { encounterId: enc, sourceActorId: actor.id, sourceActorName: actor.name, amount, previousTempHp: currentTemp, appliedTempHp: nextTemp, createdAt: Date.now() }, { recalc: false });
      rows.push(`<li><strong>${esc(target.name)}</strong>: temporary HP ${currentTemp} → ${nextTemp}.</li>`);
    }
    return postCard(actor, 'Power of Hatred', `<p>${esc(actor.name)} inflames allied hatred.</p>${rows.length ? `<ul>${rows.join('')}</ul>` : '<p>No allies were targeted; grant bonus hit points manually to eligible allies below half HP.</p>'}<p>Bonus HP from multiple sources do not stack; the system preserves higher existing temporary HP.</p>`, { targetActorIds: targets.map(t => t.id), tempHpAmount: amount });
  }


  static registerHooks() {
    if (globalThis.SWSE?.__sithTalentActionsRegistered) return;
    globalThis.SWSE = globalThis.SWSE ?? {};
    globalThis.SWSE.__sithTalentActionsRegistered = true;

    Hooks.on('combatTurn', async (combat) => {
      if (!isResponsibleGM()) return; // fires on every client; Affliction damage must be applied once
      try {
        const actor = combat?.combatant?.actor ?? null;
        if (!actor) return;
        const rage = actor.getFlag?.(NS, 'channelAnger') ?? null;
        if (rage?.active === true && Number(rage?.expiresAfterRound ?? 0) > 0 && Number(combat?.round ?? 0) > Number(rage.expiresAfterRound)) {
          await SithTalentActions.endChannelAnger(actor);
        }
        const afflictions = actor.getFlag?.(NS, 'pendingAfflictions') ?? [];
        if (!Array.isArray(afflictions) || !afflictions.length) return;
        const active = afflictions.filter(entry => entry && entry.triggered !== true);
        if (!active.length) return;
        let total = 0;
        const rows = [];
        const retained = new Map();
        for (const entry of active) {
          // A refused entry keeps its rolled 2d6 (owner transaction policy req 4/5): the next trigger reuses it instead of rolling again.
          let damage = Number.isFinite(Number(entry.rolledDamage)) && entry.rolledDamage !== null && entry.rolledDamage !== undefined ? Number(entry.rolledDamage) : null;
          if (damage === null) {
            const roll = await RollEngine.safeRoll('2d6', actor?.getRollData?.() ?? {}, { actor, domain: 'sith-talent.affliction' });
            damage = Number(roll?.total ?? 0) || 0;
          }
          const dealt = await ActorEngine.applyDamage(actor, { amount: damage, type: 'force', source: 'Affliction', sourceActor: game?.actors?.get?.(entry.sourceActorId) ?? null, options: { bypassThreshold: false } });
          if (isDamageRefused(dealt)) {
            // Refused damage settles nothing; the affliction keeps its identity and rolled value for the GM.
            retained.set(entry, { ...entry, rolledDamage: damage, refusedCount: (Number(entry.refusedCount) || 0) + 1 });
            rows.push(`<li>${damage} rolled from ${esc(entry.sourceActorName || 'Affliction')}: ${DAMAGE_REFUSED_TEXT}; the affliction stays pending with this roll.</li>`);
            continue;
          }
          total += damage;
          rows.push(`<li>${damage} Force damage from ${esc(entry.sourceActorName || 'Affliction')}</li>`);
        }
        if (retained.size) await ActorEngine.updateActorFlags(actor, NS, 'pendingAfflictions', afflictions.filter(entry => !active.includes(entry) || retained.has(entry)).map(entry => retained.get(entry) ?? entry), { recalc: false });
        else await ActorEngine.unsetActorFlag(actor, NS, 'pendingAfflictions', { recalc: false });
        await postCard(actor, 'Affliction', `<p>${esc(actor.name)} suffers Affliction damage at the beginning of their turn, before taking actions.</p><ul>${rows.join('')}</ul><p><strong>Total:</strong> ${total} Force damage.</p>`, { targetActorId: actor.id, totalDamage: total });
      } catch (err) {
        console.warn('[SWSE] Affliction turn-start damage failed:', err);
      }
    });

    // F-TAL-004: this was a preUpdateActor listener that awaited writes inside the pre-hook. It now runs after the update, only on the client whose user
    // made it; the condition is unchanged (the new HP value reached maximum).
    Hooks.on('updateActor', async (actor, update, _options, userId) => {
      if (userId !== undefined && userId !== game.user?.id) return;
      try {
        const incomingHp = update?.system?.hp?.value ?? update?.system?.hitPoints?.value ?? update?.system?.attributes?.hp?.value;
        if (incomingHp === undefined) return;
        const cripple = actor.getFlag?.(NS, 'cripplingStrike') ?? null;
        const maxHp = actorHpMax(actor);
        if (cripple && maxHp > 0 && Number(incomingHp) >= maxHp) {
          await ActorEngine.unsetActorFlag(actor, NS, 'cripplingStrike', { recalc: false });
          await postCard(actor, 'Crippling Strike Ends', `<p>${esc(actor.name)} has returned to maximum hit points. Remove the Crippling Strike speed reduction.</p>`, { targetActorId: actor.id });
        }
      } catch (err) {
        console.warn('[SWSE] Crippling Strike cleanup failed:', err);
      }
    });

    // deleteCombat fires on every client: only the originating user's client cleans up, and only actors it may modify (a restore of
    // temp HP must not run once per connected client).
    Hooks.on('deleteCombat', async (combat, _options, userId) => {
      if (userId !== undefined && userId !== game.user?.id) return;
      try {
        for (const combatant of combat?.combatants ?? []) {
          const actor = combatant?.actor;
          if (!actor || actor.isOwner === false) continue;
          const power = actor.getFlag?.(NS, 'sithCommander.powerOfHatred') ?? null;
          if (power?.encounterId === combat?.id) {
            const currentTemp = Number(actor?.system?.hp?.temp ?? 0) || 0;
            const applied = Number(power?.appliedTempHp ?? 0) || 0;
            if (applied > 0 && currentTemp <= applied) {
              await ActorEngine.updateActor(actor, { 'system.hp.temp': Math.max(0, Number(power?.previousTempHp ?? 0) || 0) }, { source: 'power-of-hatred-cleanup' });
            }
            await ActorEngine.unsetActorFlag(actor, NS, 'sithCommander.powerOfHatred', { recalc: false });
          }
          await ActorEngine.unsetActorFlag(actor, NS, 'sithCommander.focusTerror', { recalc: false });
          await ActorEngine.unsetActorFlag(actor, NS, 'sithCommander.inciteRage', { recalc: false });
          const rapid = actor.getFlag?.(NS, 'rapidAlchemy') ?? null;
          if (rapid?.encounterId === combat?.id) await ActorEngine.unsetActorFlag(actor, NS, 'rapidAlchemy', { recalc: false });
        }
      } catch (err) {
        console.warn('[SWSE] Sith encounter cleanup failed:', err);
      }
    });
  }
}

export function registerSithTalentActions() {
  SithTalentActions.registerHooks();
}
