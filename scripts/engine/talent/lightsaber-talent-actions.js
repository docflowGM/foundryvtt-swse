import { formatVsDc } from '/systems/foundryvtt-swse/scripts/chat/dc-label.js';
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { createEffectOnActor } from "/systems/foundryvtt-swse/scripts/core/document-api-v13.js";
import { DialogPort } from "/systems/foundryvtt-swse/scripts/utils/ui-ports.js";
import { showRollModifiersDialog } from "/systems/foundryvtt-swse/scripts/rolls/roll-config.js";
import { rollSkillCheck } from "/systems/foundryvtt-swse/scripts/rolls/skills.js";
import { ownedAbilityInstance } from "/systems/foundryvtt-swse/scripts/utils/canonical-ability-identity.js";
import { readBonusPool } from "/systems/foundryvtt-swse/scripts/engine/force/bonus-force-point-pool.js";
import { verifyAdjacentAllyEvent } from "/systems/foundryvtt-swse/scripts/engine/force/ability-option-contracts.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { canonicalFeatSlug } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/ability-selector.js";
import { accruedPenalty, withRecordedUse, withCreditedBackUse } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/reaction-rules.js";
import { isWeaponReadied } from "/systems/foundryvtt-swse/scripts/engine/equipment/combat-readiness.js";
import { isItemActivated } from "/systems/foundryvtt-swse/scripts/engine/inventory/item-activation-state.js";
import { resolveReactionWeapon, selectedReactionModifiers, canonicalLightsaberGroupOf } from "/systems/foundryvtt-swse/scripts/engine/combat/reactions/reaction-weapon-context.js";
import { isResponsibleGM } from "/systems/foundryvtt-swse/scripts/utils/responsible-gm.js";

// seam for the two roll collaborators (a test injects its own; production uses the real roll dialog and skill roll)
export const LIGHTSABER_TALENT_IO = { showRollModifiersDialog, rollSkillCheck };

const NS = 'foundryvtt-swse';
const BLOCK_DEFLECT_FLAG = 'blockDeflectUseState';

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function slug(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function normalizedTalentName(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*\((\d+)\)\s*$/, '');
}

// Phase 5D-I-C-C: talent ownership is IDENTITY-FIRST. A talent carrying a canonical identity is the talent its identity says (display name irrelevant, and a
// canonical talent merely NAMED "Block" is not Block); the name match survives only for a talent with no canonical identity (legacy / homebrew).
function hasTalent(actor, name) {
  const wanted = normalizedTalentName(name), wantedSlug = slug(name);
  return !!actor?.items?.some?.(item => {
    if (item?.type !== 'talent') return false;
    const canonical = canonicalFeatSlug(item);
    return canonical !== null ? canonical === wantedSlug : normalizedTalentName(item?.name) === wanted;
  });
}

function countTalent(actor, name) {
  const wanted = normalizedTalentName(name), wantedSlug = slug(name);
  let total = 0;
  for (const item of actor?.items ?? []) {
    if (item?.type !== 'talent') continue;
    const canonical = canonicalFeatSlug(item);
    if (canonical !== null ? canonical !== wantedSlug : normalizedTalentName(item?.name) !== wanted) continue;
    const rawName = String(item?.name ?? '').trim().toLowerCase();
    const parenthetical = Number(rawName.match(/\((\d+)\)\s*$/)?.[1] ?? 0) || 0;
    const systemQty = Number(item?.system?.quantity ?? item?.system?.rank ?? item?.system?.ranks ?? item?.system?.uses?.max ?? 0) || 0;
    total += Math.max(1, parenthetical || systemQty || 1);
  }
  return total;
}

function encounterId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : 'out-of-combat';
}

function turnKey(actor) {
  const combat = game?.combat;
  const ownTurn = combat?.combatant?.actor?.id === actor?.id;
  return `${encounterId()}:${combat?.round ?? 'noround'}:${ownTurn ? combat?.turn ?? 'turn' : 'between-turns'}`;
}

function currentBlockDeflectState(actor) {
  const flag = actor?.getFlag?.(NS, BLOCK_DEFLECT_FLAG) ?? {};
  const key = turnKey(actor);
  if (flag?.turnKey !== key || flag?.encounterId !== encounterId()) return { turnKey: key, encounterId: encounterId(), uses: 0, increments: [] };
  return { turnKey: key, encounterId: encounterId(), uses: Math.max(0, Number(flag?.uses ?? 0) || 0), increments: Array.isArray(flag?.increments) ? flag.increments.map(Number).filter(Number.isFinite) : [] };
}

// Phase 5D-I-C-C: which weapon is the reaction weapon. The canonical reaction-weapon context answers from the actor's owned, equipped canonical weapons;
// with no canonical weapon the existing (legacy) path is untouched. Several materially different legal weapons are asked about ONCE -- the best modifiers of
// all equipped weapons are never silently combined.
async function chooseReactionWeapon(candidates, title) {
  const options = candidates.map((c) => `<option value="${esc(c.item.id)}">${esc(c.item.name)}</option>`).join('');
  const picked = await DialogPort.prompt({
    title: `${title} - choose the weapon`,
    content: `<form class="swse-dialog"><p>More than one equipped weapon can be used for ${esc(title)} with different effects. Choose the one you are using.</p><div class="form-group"><select name="weapon">${options}</select></div></form>`,
    label: 'Use this weapon',
    callback: (html) => { const root = html instanceof HTMLElement ? html : html?.[0] ?? html; const form = root?.querySelector?.('form') ?? root; return String(new FormData(form).get('weapon') ?? ''); }
  });
  return candidates.find((c) => c.item.id === picked) ?? null;
}

async function reactionWeaponFor(actor, reaction, { skip = false } = {}) {
  if (skip) return { status: 'skipped' };
  const label = reaction === 'redirect-shot' ? 'Redirect Shot' : reaction === 'block' ? 'Block' : 'Deflect';
  const res = await resolveReactionWeapon(actor, reaction, { choose: (c) => chooseReactionWeapon(c, label) });
  if (res.status === 'none') { ui?.notifications?.warn?.(`${label}: no equipped weapon can be used for it (${String(res.reason).replace(/-/g, ' ')}).`); return null; }
  if (res.status === 'choice') { if (!res.cancelled) ui?.notifications?.warn?.(`${label}: choose which weapon you are using.`); return null; }
  return res;
}

async function postCard(actor, title, body, flags = {}) {
  const content = `<section class="swse-chat-card swse-chat-card--lightsaber-talent">
    <header class="swse-chat-card__header"><strong>${esc(title)}</strong><span>Lightsaber Combat Talent</span></header>
    <div class="swse-chat-card__body">${body}</div>
  </section>`;
  return SWSEChat.postHTML({ actor, content, flags: { 'foundryvtt-swse': { lightsaberTalent: true, ...flags } } });
}

// Phase 5D-I-C-C: a canonical weapon is a lightsaber by its structured group; the display-name test is the legacy fallback for a weapon with no canonical identity
const isLightsaberLike = (item, legacyText) => { const canonical = canonicalLightsaberGroupOf(item); return canonical !== null ? canonical : /lightsaber/i.test(legacyText); };

function weaponOptions(actor) {
  return Array.from(actor?.items ?? [])
    .filter(item => ['weapon', 'lightsaber'].includes(String(item?.type ?? '').toLowerCase()) || isLightsaberLike(item, String(item?.name ?? '')))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

async function promptAttackRollDc(title, { note = '', includeArea = false, includeProtectAdjacent = false, includeCortosis = false, includeShelteringStance = false, includeLightsaberSpecialist = false, includeShotoPin = false, fixedDc = null } = {}) {
  const content = `<form class="swse-dialog swse-lightsaber-defense-dialog">
    ${note ? `<p>${esc(note)}</p>` : ''}
    <div class="form-group"><label>Incoming attack roll result / DC${fixedDc ? ' (from the verified attack)' : ''}</label><input name="dc" type="number" min="1" step="1" value="${fixedDc ?? 20}" ${fixedDc ? 'readonly' : ''} /></div>
    ${includeArea ? '<label class="checkbox"><input type="checkbox" name="area" /> This is an area attack/autofire/Force Lightning-style barrage</label>' : ''}
    ${includeProtectAdjacent ? '<label class="checkbox"><input type="checkbox" name="protectAdjacent" /> Protect an adjacent character instead of yourself</label>' : ''}
    ${includeShelteringStance ? '<label class="checkbox"><input type="checkbox" name="shelteringStance" /> Sheltering Stance applies: adjacent ally protection does not cost a Force Point</label>' : ''}
    ${includeLightsaberSpecialist ? '<label class="checkbox"><input type="checkbox" name="lightsaberSpecialist" /> Lightsaber Specialist applies: I am armed with a lightsaber I built (+2 UTF)</label>' : ''}
    ${includeShotoPin ? '<label class="checkbox"><input type="checkbox" name="shotoPin" /> Shoto Pin applies: I am Blocking with a light/shoto lightsaber</label>' : ''}
    ${includeCortosis ? '<label class="checkbox"><input type="checkbox" name="cortosis" /> I am using a Cortosis Gauntlet for Block</label>' : ''}
    <p class="notes">You must be aware of the attack and not Flat-Footed. Lightsaber requirements remain table-adjudicated unless a talent explicitly changes them.</p>
  </form>`;
  return DialogPort.prompt({
    title,
    content,
    label: 'Roll Use the Force',
    callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      const fd = new FormData(form);
      return {
        // A verified attack event fixes the DC; the typed field is only for explicit manual adjudication.
        dc: fixedDc ? Number(fixedDc) : Math.max(1, Number(fd.get('dc') || 20) || 20),
        area: fd.get('area') === 'on',
        protectAdjacent: fd.get('protectAdjacent') === 'on',
        shelteringStance: fd.get('shelteringStance') === 'on',
        lightsaberSpecialist: fd.get('lightsaberSpecialist') === 'on',
        shotoPin: fd.get('shotoPin') === 'on',
        cortosis: fd.get('cortosis') === 'on'
      };
    }
  });
}

async function promptNamedTarget(title, note = '') {
  const content = `<form class="swse-dialog swse-lightsaber-target-dialog">
    ${note ? `<p>${esc(note)}</p>` : ''}
    <div class="form-group"><label>Target</label><input name="targetName" type="text" placeholder="Target name" /></div>
    <p class="notes">Exact range, line of sight, adjacency, target type, and weapon context remain GM/player adjudicated when the scene cannot prove them.</p>
  </form>`;
  return DialogPort.prompt({
    title,
    content,
    label: 'Continue',
    callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      const fd = new FormData(form);
      return { targetName: String(fd.get('targetName') || 'target').trim() || 'target' };
    }
  });
}

function selectedTargetToken() {
  return Array.from(game?.user?.targets ?? [])[0] ?? canvas?.tokens?.controlled?.[0] ?? null;
}

async function promptSeveringStrikeDetails(actor) {
  const target = selectedTargetToken();
  const targetName = target?.name ?? target?.actor?.name ?? '';
  const content = `<form class="swse-dialog swse-lightsaber-severing-dialog">
    <p>Use only when your lightsaber damage would kill the target: damage is at least both the target's current HP and Damage Threshold.</p>
    <div class="form-group"><label>Target</label><input name="targetName" type="text" value="${esc(targetName)}" placeholder="Target name" /></div>
    <div class="form-group"><label>Limb severed</label>
      <select name="limb">
        <option value="arm">Arm/wrist/elbow</option>
        <option value="leg">Leg/knee/ankle</option>
      </select>
    </div>
    <label class="checkbox"><input type="checkbox" name="applyCondition" ${target?.actor ? 'checked' : ''} /> Apply -1 Condition Track and Persistent Condition to selected/targeted token</label>
    <p class="notes">The damage replacement itself is GM/player adjudicated: deal half damage instead of full damage. Limb penalties and surgery/cybernetic recovery are recorded in chat.</p>
  </form>`;
  return DialogPort.prompt({
    title: 'Severing Strike',
    content,
    label: 'Use Severing Strike',
    callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      const fd = new FormData(form);
      return {
        targetToken: target,
        targetActor: target?.actor ?? null,
        targetName: String(fd.get('targetName') || targetName || 'target').trim() || 'target',
        limb: String(fd.get('limb') || 'arm'),
        applyCondition: fd.get('applyCondition') === 'on'
      };
    }
  });
}

// Typed-contract Force Point use (FP-RD-003): authorize+pay at the last cancellable point, run the effect, then
// finalize at the applied boundary or give back exactly what was paid. A cancelled dialog never charges.
async function payForcePoint(actor, spendContext) {
  try {
    const receipt = await ActorEngine.spendForcePoints(actor, 1, spendContext);
    return receipt?.spent ? { ok: true, receipt } : { ok: false, message: 'No Force Point was spent' };
  } catch (error) {
    return { ok: false, message: error.message };
  }
}
async function settleForcePoint(actor, receipt, applied) {
  if (!receipt) return;
  try {
    if (applied) {
      const finality = await ActorEngine.finalizeForcePointSpend(actor, receipt);
      if (!finality?.finalized) console.error('SWSE | Force Point receipt could not be finalized', finality);
    } else {
      const outcome = await ActorEngine.rollbackForcePointSpend(actor, receipt);
      if (!outcome?.rolledBack) console.error('SWSE | Force Point compensation was refused', outcome);
    }
  } catch (error) {
    console.error('SWSE | Force Point settlement failed; manual reconciliation required', error);
  }
}

// Pending attacks on ADJACENT allies that this actor could answer with Block/Deflect (verified from the attackers' records).
function protectableAttackEvents(actor, talent) {
  const found = [];
  for (const other of Array.from(game?.actors ?? [])) {
    const events = other?.getFlag?.(NS, 'outgoingAttackEvents')?.events ?? other?.flags?.['foundryvtt-swse']?.outgoingAttackEvents?.events ?? [];
    for (const event of events) {
      if (event.state !== 'pending') continue;
      const verdict = verifyAdjacentAllyEvent(actor, { talent, claim: { id: event.id, attackerId: other.id } });
      if (verdict.valid) found.push({ claim: { id: event.id, attackerId: other.id }, event, ally: verdict.ally, attacker: other });
    }
  }
  return found;
}

async function pickProtectableEvent(actor, talent) {
  const options = protectableAttackEvents(actor, talent);
  if (!options.length) return null;
  if (options.length === 1) return options[0];
  const list = options.map((o, i) => `<option value="${i}">${esc(o.attacker.name)} attacks ${esc(o.ally.name)} (${o.event.attackTotal})</option>`).join('');
  const picked = await DialogPort.prompt({
    title: `Protect an adjacent ally`, label: 'Protect',
    content: `<form class="swse-dialog"><div class="form-group"><label>Attack to answer</label><select name="pick">${list}</select></div></form>`,
    callback: (html) => { const root = html instanceof HTMLElement ? html : html?.[0] ?? html; return Number(new FormData(root?.querySelector?.('form') ?? root).get('pick')); }
  });
  return Number.isInteger(picked) ? options[picked] ?? null : null;
}

// JATM regimen temporary Force Points (typed entries): offer the player the choice. A temporary point's
// spend is non-counting on the qualifying check (owner ruling FP-RD-007, Option B).
async function askUseTemporaryPoint(actor, talent, modResult) {
  if (modResult?.useForcePoint !== true) return false;
  const entries = readBonusPool(actor).entries ?? [];
  const has = Array.isArray(entries) && entries.some(e => e?.entitlement?.kind === 'regimen-reaction' && Number(e.value) >= 1 && (e.entitlement.talents ?? []).includes(talent));
  if (!has) return false;
  return await DialogPort.confirm({
    title: 'Temporary Force Point',
    content: `<p>Spend a temporary Force Point from your Force regimen on this ${talent === 'block' ? 'Block' : 'Deflect'} check instead of an ordinary Force Point? It does not count toward the one Force Point per round limit (a Force Point on this qualifying check is exempt).</p>`,
    defaultYes: false
  }) === true;
}

export class LightsaberTalentActions {
  static hasTalent(actor, name) { return hasTalent(actor, name); }

  static _lightsaberDefenseBonus(actor) {
    return Math.max(1, Math.min(3, countTalent(actor, 'Lightsaber Defense') || 1));
  }

  static async _recordBlockDeflectUse(actor, kind, success, increment = 5) {
    const state = currentBlockDeflectState(actor);
    await ActorEngine.updateActorFlags(actor, NS, BLOCK_DEFLECT_FLAG, {
      ...state,
      ...withRecordedUse(state, increment),
      lastKind: kind,
      lastSuccess: success === true,
      updatedAt: Date.now()
    }, { recalc: false });
  }

  static async _creditBackBlockDeflectUse(actor, reason = '') {
    const state = currentBlockDeflectState(actor);
    if (state.uses <= 0) return false;
    await ActorEngine.updateActorFlags(actor, NS, BLOCK_DEFLECT_FLAG, {
      ...state,
      ...withCreditedBackUse(state),
      creditedBackReason: reason,
      creditedBackAt: Date.now()
    }, { recalc: false });
    return true;
  }

  static async promptBlock(actor, { sourceElement = null, attackEvent = null } = {}) {
    if (!hasTalent(actor, 'Block')) {
      ui?.notifications?.warn?.('Block talent required.');
      return null;
    }
    const hasCortosis = hasTalent(actor, 'Cortosis Gauntlet Block');
    const choice = await promptAttackRollDc('Block', {
      fixedDc: attackEvent?.attackTotal ?? null,
      includeArea: true,
      includeProtectAdjacent: true,
      includeShelteringStance: hasTalent(actor, 'Sheltering Stance'),
      includeLightsaberSpecialist: hasTalent(actor, 'Lightsaber Specialist'),
      includeShotoPin: hasTalent(actor, 'Shoto Pin') || hasTalent(actor, 'Shoto Pin Block'),
      includeCortosis: hasCortosis,
      note: 'Reaction: negate a melee attack with a Use the Force check against the attack roll result.'
    });
    if (!choice) return null;

    // Adjacent ally (Core errata p.41): needs a verified attack on an adjacent ally; Sheltering Stance (owned, by
    // canonical identity) waives the Force Point. Nothing is charged until the check is about to be rolled.
    let protect = null;
    let shelteringApplies = false;
    if (choice.protectAdjacent) {
      protect = await pickProtectableEvent(actor, 'block');
      if (!protect) {
        ui?.notifications?.warn?.('No verified attack on an adjacent ally can be answered with Block (adjacent ally and a real incoming attack are required).');
        return null;
      }
      choice.dc = protect.event.attackTotal;
      shelteringApplies = !!ownedAbilityInstance(actor, { type: 'talent', slug: 'sheltering-stance' });
    }

    const reactionWeapon = await reactionWeaponFor(actor, 'block', { skip: choice.cortosis === true });
    if (!reactionWeapon) return null;
    const weaponMods = selectedReactionModifiers(reactionWeapon, 'block');
    const state = currentBlockDeflectState(actor);
    const penalty = -accruedPenalty(state);
    const modResult = await LIGHTSABER_TALENT_IO.showRollModifiersDialog({ title: 'Block - Use the Force', rollType: 'force', actor, skillKey: 'useTheForce', sourceElement, showCover: false, showConcealment: false });
    if (modResult === null) return null;
    const useTemporaryForcePoint = (attackEvent && !protect) ? await askUseTemporaryPoint(actor, 'block', modResult) : false;
    // Pay for protecting an adjacent ally at the last cancellable point; give it back if the check never happens.
    let protectReceipt = null;
    if (protect && !shelteringApplies) {
      const paid = await payForcePoint(actor, { useKind: 'ability-option', abilitySourceRef: 'lightsaber:promptBlock', reaction: protect.claim });
      if (!paid.ok) {
        ui?.notifications?.warn?.(`Block against an adjacent character requires a Force Point: ${paid.message}`);
        return null;
      }
      protectReceipt = paid.receipt;
    }
    const roll = await LIGHTSABER_TALENT_IO.rollSkillCheck(actor, 'useTheForce', {
      ...modResult,
      useTemporaryForcePoint,
      customModifier: Number(modResult.customModifier || 0) + penalty + weaponMods.flat + weaponMods.equipmentBonus + ((choice.lightsaberSpecialist && hasTalent(actor, 'Lightsaber Specialist')) ? 2 : 0),
      dc: choice.dc,
      source: 'block-talent',
      resultConsumer: 'Block', skillUse: { key: 'block', label: 'Block' },
      // Verified incoming attack (AttackEventAuthority) or an explicitly manual, GM-adjudicated DC that unlocks no regimen entitlement.
      reactionEvent: (attackEvent && !protect) ? { id: attackEvent.id, attackerId: attackEvent.attackerId, attackType: attackEvent.attackType, attackTotal: attackEvent.attackTotal, verified: true } : null,
      manualAttackDc: !attackEvent && !protect,
      targetContext: { targetName: 'incoming melee attack', attackRollDc: choice.dc },
      sourceElement
    });
    if (!roll) {
      await settleForcePoint(actor, protectReceipt, false);
      return null;
    }
    await settleForcePoint(actor, protectReceipt, true);
    if (protect) await ActorEngine.consumeAttackEventAsDefender(actor, protect.event.id);
    const success = roll.success === true;
    await this._recordBlockDeflectUse(actor, 'Block', success, weaponMods.increment);
    if (success) {
      await ActorEngine.updateActorFlags(actor, NS, 'lastSuccessfulBlock', { encounterId: encounterId(), round: game?.combat?.round ?? null, turn: game?.combat?.turn ?? null, usedAt: Date.now(), area: choice.area }, { recalc: false });
    }
    await postCard(actor, 'Block', `<p>${esc(actor.name)} attempts to Block a melee attack (${roll.roll?.total ?? "unknown"}${formatVsDc(choice.dc, { applies: true })}).</p>
      <p><strong>${success ? 'Success' : 'Failure'}:</strong> ${success ? (choice.area ? 'For a melee area attack, take half damage if the attack hit or no damage if it missed.' : 'The melee attack is negated.') : 'The melee attack is not negated.'}</p>
      ${penalty ? `<p><strong>Cumulative Block/Deflect penalty:</strong> ${penalty}</p>` : ''}
      ${weaponMods.notes.length ? `<p><strong>Weapon (${esc(reactionWeapon.weapon?.name ?? 'weapon')}):</strong> ${esc(weaponMods.notes.join('; '))}.</p>` : ''}
      ${choice.protectAdjacent ? `<p><strong>Adjacent ally:</strong> ${shelteringApplies ? 'Sheltering Stance waives the normal Force Point cost.' : '1 Force Point spent to protect an adjacent character.'}</p>` : ''}
      ${(choice.lightsaberSpecialist && hasTalent(actor, 'Lightsaber Specialist')) ? '<p><strong>Lightsaber Specialist:</strong> +2 morale bonus included for Block with a lightsaber you built.</p>' : ''}
      ${(success && choice.shotoPin && (hasTalent(actor, 'Shoto Pin') || hasTalent(actor, 'Shoto Pin Block'))) ? '<p><strong>Shoto Pin:</strong> the attacker can make no further melee attacks until the start of its next turn, until you are no longer adjacent, or until you move, attack, or use an action.</p>' : ''}
      ${choice.cortosis ? '<p><strong>Cortosis Gauntlet:</strong> if this successfully Blocks a lightsaber attack, the attacking lightsaber is deactivated.</p>' : ''}
      <p><strong>Requirements:</strong> active lightsaber unless using Cortosis Gauntlet Block, aware of attack, not Flat-Footed.</p>`,
      { talentName: 'Block', success, dc: choice.dc, penalty, protectAdjacent: choice.protectAdjacent, shelteringStance: shelteringApplies, lightsaberSpecialist: choice.lightsaberSpecialist === true, shotoPin: choice.shotoPin === true });
    return { success, roll: roll.roll, dc: choice.dc, penalty, weaponModifiers: weaponMods, reactionWeapon: reactionWeapon.identityKey ?? null };
  }

  static async promptDeflect(actor, { sourceElement = null, attackEvent = null } = {}) {
    if (!hasTalent(actor, 'Deflect')) {
      ui?.notifications?.warn?.('Deflect talent required.');
      return null;
    }
    const choice = await promptAttackRollDc('Deflect', {
      fixedDc: attackEvent?.attackTotal ?? null,
      includeArea: true,
      includeProtectAdjacent: true,
      includeShelteringStance: hasTalent(actor, 'Sheltering Stance'),
      includeLightsaberSpecialist: hasTalent(actor, 'Lightsaber Specialist'),
      note: 'Reaction: negate a ranged attack with a Use the Force check against the attack roll result.'
    });
    if (!choice) return null;

    // Adjacent ally (Core errata p.41): needs a verified attack on an adjacent ally; Sheltering Stance (owned, by
    // canonical identity) waives the Force Point. Nothing is charged until the check is about to be rolled.
    let protect = null;
    let shelteringApplies = false;
    if (choice.protectAdjacent) {
      protect = await pickProtectableEvent(actor, 'deflect');
      if (!protect) {
        ui?.notifications?.warn?.('No verified attack on an adjacent ally can be answered with Deflect (adjacent ally and a real incoming attack are required).');
        return null;
      }
      choice.dc = protect.event.attackTotal;
      shelteringApplies = !!ownedAbilityInstance(actor, { type: 'talent', slug: 'sheltering-stance' });
    }

    const reactionWeapon = await reactionWeaponFor(actor, 'deflect');
    if (!reactionWeapon) return null;
    const weaponMods = selectedReactionModifiers(reactionWeapon, 'deflect');
    const state = currentBlockDeflectState(actor);
    const penalty = -accruedPenalty(state);
    const modResult = await LIGHTSABER_TALENT_IO.showRollModifiersDialog({ title: 'Deflect - Use the Force', rollType: 'force', actor, skillKey: 'useTheForce', sourceElement, showCover: false, showConcealment: false });
    if (modResult === null) return null;
    const useTemporaryForcePoint = (attackEvent && !protect) ? await askUseTemporaryPoint(actor, 'deflect', modResult) : false;
    // Pay for protecting an adjacent ally at the last cancellable point; give it back if the check never happens.
    let protectReceipt = null;
    if (protect && !shelteringApplies) {
      const paid = await payForcePoint(actor, { useKind: 'ability-option', abilitySourceRef: 'lightsaber:promptDeflect', reaction: protect.claim });
      if (!paid.ok) {
        ui?.notifications?.warn?.(`Deflect against an adjacent character requires a Force Point: ${paid.message}`);
        return null;
      }
      protectReceipt = paid.receipt;
    }
    const roll = await LIGHTSABER_TALENT_IO.rollSkillCheck(actor, 'useTheForce', {
      ...modResult,
      useTemporaryForcePoint,
      customModifier: Number(modResult.customModifier || 0) + penalty + weaponMods.flat + weaponMods.equipmentBonus + ((choice.lightsaberSpecialist && hasTalent(actor, 'Lightsaber Specialist')) ? 2 : 0),
      dc: choice.dc,
      source: 'deflect-talent',
      resultConsumer: 'Deflect', skillUse: { key: 'deflect', label: 'Deflect' },
      // Verified incoming attack (AttackEventAuthority) or an explicitly manual, GM-adjudicated DC that unlocks no regimen entitlement.
      reactionEvent: (attackEvent && !protect) ? { id: attackEvent.id, attackerId: attackEvent.attackerId, attackType: attackEvent.attackType, attackTotal: attackEvent.attackTotal, verified: true } : null,
      manualAttackDc: !attackEvent && !protect,
      targetContext: { targetName: 'incoming ranged attack', attackRollDc: choice.dc },
      sourceElement
    });
    if (!roll) {
      await settleForcePoint(actor, protectReceipt, false);
      return null;
    }
    await settleForcePoint(actor, protectReceipt, true);
    if (protect) await ActorEngine.consumeAttackEventAsDefender(actor, protect.event.id);
    const success = roll.success === true;
    await this._recordBlockDeflectUse(actor, 'Deflect', success, weaponMods.increment);
    if (success) {
      await ActorEngine.updateActorFlags(actor, NS, 'lastSuccessfulDeflect', { encounterId: encounterId(), round: game?.combat?.round ?? null, turn: game?.combat?.turn ?? null, usedAt: Date.now(), area: choice.area }, { recalc: false });
    }
    await postCard(actor, 'Deflect', `<p>${esc(actor.name)} attempts to Deflect a ranged attack (${roll.roll?.total ?? "unknown"}${formatVsDc(choice.dc, { applies: true })}).</p>
      <p><strong>${success ? 'Success' : 'Failure'}:</strong> ${success ? (choice.area ? 'For autofire/Force Lightning-style barrages, take half damage if the attack hit or no damage if it missed.' : 'The ranged attack is negated.') : 'The ranged attack is not negated.'}</p>
      ${penalty ? `<p><strong>Cumulative Block/Deflect penalty:</strong> ${penalty}</p>` : ''}
      ${weaponMods.notes.length ? `<p><strong>Weapon (${esc(reactionWeapon.weapon?.name ?? 'weapon')}):</strong> ${esc(weaponMods.notes.join('; '))}.</p>` : ''}
      ${choice.protectAdjacent ? `<p><strong>Adjacent ally:</strong> ${shelteringApplies ? 'Sheltering Stance waives the normal Force Point cost.' : '1 Force Point spent to protect an adjacent character.'}</p>` : ''}
      ${(choice.lightsaberSpecialist && hasTalent(actor, 'Lightsaber Specialist')) ? '<p><strong>Lightsaber Specialist:</strong> +2 morale bonus included for Deflect with a lightsaber you built.</p>' : ''}
      <p><strong>Limits:</strong> requires active lightsaber, awareness, not Flat-Footed; cannot negate Colossal (Frigate)+ vehicle attacks unless point-defense.</p>`,
      { talentName: 'Deflect', success, dc: choice.dc, penalty, protectAdjacent: choice.protectAdjacent, shelteringStance: shelteringApplies, lightsaberSpecialist: choice.lightsaberSpecialist === true });
    return { success, roll: roll.roll, dc: choice.dc, penalty, weaponModifiers: weaponMods, reactionWeapon: reactionWeapon.identityKey ?? null };
  }

  static async promptLightsaberDefense(actor) {
    if (!hasTalent(actor, 'Lightsaber Defense')) {
      ui?.notifications?.warn?.('Lightsaber Defense talent required.');
      return null;
    }
    // the lightsaber must actually be READIED (effective posture) AND ignited -- posture and activation are separate facts (canonical group first; the legacy name test only for a weapon with no canonical identity)
    const readySaber = weaponOptions(actor).some((w) => ['weapon', 'lightsaber'].includes(String(w?.type ?? '').toLowerCase()) && isLightsaberLike(w, String(w?.name ?? '')) && isWeaponReadied(actor, w) && isItemActivated(w));
    if (!readySaber) {
      ui?.notifications?.warn?.('Lightsaber Defense requires a drawn and ignited lightsaber.');
      return null;
    }
    const bonus = this._lightsaberDefenseBonus(actor);
    await createEffectOnActor(actor, {
      name: `Lightsaber Defense (+${bonus} Reflex)`,
      icon: 'icons/svg/shield.svg',
      changes: [{ key: 'system.defenses.reflex.misc', mode: 2, value: String(bonus), priority: 20 }],
      disabled: false,
      duration: { rounds: 1, turns: 1 },
      flags: { 'foundryvtt-swse': { talentName: 'Lightsaber Defense', deflectionBonus: bonus, expiresStartOfSourceNextTurn: true, requiresActiveLightsaber: true, notFlatFooted: true } }
    }, { source: 'lightsaber-defense' });
    const shotoMasterNote = hasTalent(actor, 'Shoto Master') ? '<p><strong>Shoto Master:</strong> this may be activated as a Free Action while wielding both a one-handed lightsaber and a light lightsaber/shoto.</p>' : '';
    await postCard(actor, 'Lightsaber Defense', `<p>${esc(actor.name)} gains a +${bonus} deflection bonus to Reflex Defense until the start of their next turn.</p><p>Requires a drawn and ignited lightsaber; the bonus does not apply while Flat-Footed or unaware.</p>${shotoMasterNote}`, { talentName: 'Lightsaber Defense', bonus, shotoMaster: hasTalent(actor, 'Shoto Master') });
    return { success: true, bonus };
  }

  static async promptLightsaberThrow(actor, { sourceElement = null } = {}) {
    if (!hasTalent(actor, 'Lightsaber Throw')) {
      ui?.notifications?.warn?.('Lightsaber Throw talent required.');
      return null;
    }
    const weapons = weaponOptions(actor).filter(w => isLightsaberLike(w, String(w.name ?? '') + ' ' + String(w.system?.group ?? '') + ' ' + String(w.system?.weaponType ?? '')));
    const weaponList = weapons.length ? `<div class="form-group"><label>Lightsaber</label><select name="weaponId">${weapons.map(w => `<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></div>` : '';
    const content = `<form class="swse-dialog"><p>Throw a lightsaber as a Standard Action; it is treated as a thrown weapon, not an improvised weapon.</p>${weaponList}<label class="checkbox"><input type="checkbox" name="pullBack" /> Target is within 6 squares and I want to pull the lightsaber back with a Swift Action now</label><p class="notes">The thrown attack itself uses the normal attack roller/range penalties. This helper handles the optional DC 20 Use the Force pull-back.</p></form>`;
    const choice = await DialogPort.prompt({ title: 'Lightsaber Throw', content, label: 'Use Lightsaber Throw', callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      const fd = new FormData(form);
      return { weaponId: String(fd.get('weaponId') || ''), pullBack: fd.get('pullBack') === 'on' };
    }});
    if (!choice) return null;
    let pullBackResult = null;
    if (choice.pullBack) {
      const modResult = await LIGHTSABER_TALENT_IO.showRollModifiersDialog({ title: 'Lightsaber Throw Pull-Back - DC 20 Use the Force', rollType: 'force', actor, skillKey: 'useTheForce', sourceElement, showCover: false, showConcealment: false });
      if (modResult !== null) {
        pullBackResult = await LIGHTSABER_TALENT_IO.rollSkillCheck(actor, 'useTheForce', { ...modResult, dc: 20, source: 'lightsaber-throw-pullback', resultConsumer: 'Lightsaber Throw Pull-Back', skillUse: { key: 'lightsaber-throw-pullback', label: 'Lightsaber Throw Pull-Back' }, sourceElement });
      }
    }
    await postCard(actor, 'Lightsaber Throw', `<p>${esc(actor.name)} may throw a lightsaber as a Standard Action using normal thrown-weapon range penalties.</p>${choice.pullBack ? `<p><strong>Pull-back:</strong> DC 20 Use the Force ${pullBackResult ? (pullBackResult.success ? 'succeeded' : 'failed') : 'was not rolled'}.</p>` : '<p>If the target is within 6 squares, the lightsaber can be pulled back as a Swift Action with DC 20 Use the Force.</p>'}`, { talentName: 'Lightsaber Throw', pullBack: choice.pullBack, pullBackSuccess: pullBackResult?.success ?? null });
    return { success: true, pullBackResult };
  }

  static async promptRedirectShot(actor) {
    if (!hasTalent(actor, 'Redirect Shot')) {
      ui?.notifications?.warn?.('Redirect Shot talent required.');
      return null;
    }
    const flag = actor?.getFlag?.(NS, 'redirectShot') ?? {};
    const roundKey = `${encounterId()}:${game?.combat?.round ?? 'noround'}`;
    if (flag?.roundKey === roundKey && flag?.used === true) {
      ui?.notifications?.warn?.('Redirect Shot has already been used this round.');
      return null;
    }
    // Phase 5D-I-C-C: eligibility only (a weapon's modifiers grant nothing here); several equally-valid weapons are not asked about (no number differs)
    const redirectWeapon = await reactionWeaponFor(actor, 'redirect-shot');
    if (!redirectWeapon) return null;
    const target = await promptNamedTarget('Redirect Shot', 'Use after successfully Deflecting a single blaster bolt. Autofire barrages and other projectiles cannot be redirected.');
    if (!target) return null;
    await ActorEngine.updateActorFlags(actor, NS, 'redirectShot', { roundKey, used: true, targetName: target.targetName, usedAt: Date.now() }, { recalc: false });
    const improved = hasTalent(actor, 'Improved Redirect');
    const credited = improved ? await this._creditBackBlockDeflectUse(actor, 'Improved Redirect') : false;
    await postCard(actor, 'Redirect Shot', `<p>${esc(actor.name)} redirects a deflected blaster bolt toward <strong>${esc(target.targetName)}</strong>.</p><p>Make the immediate ranged attack using normal range penalties, not counting the distance the bolt traveled to reach you. If it hits, it deals normal weapon damage.</p>${improved ? `<p><strong>Improved Redirect:</strong> the Deflect use that triggered this Redirect ${credited ? 'does not count toward the cumulative Block/Deflect penalty.' : 'would not count toward the cumulative Block/Deflect penalty; no tracked Deflect use was available to credit back.'}</p>` : ''}`, { talentName: 'Redirect Shot', targetName: target.targetName, improvedRedirect: improved, creditedBack: credited });
    return { success: true, targetName: target.targetName, improvedRedirect: improved, creditedBack: credited };
  }

  static async promptPrecision(actor) {
    if (!hasTalent(actor, 'Precision')) {
      ui?.notifications?.warn?.('Precision talent required.');
      return null;
    }
    const target = await promptNamedTarget('Precision', 'Use as a Standard Action with a lightsaber melee attack against an adjacent opponent.');
    if (!target) return null;
    await postCard(actor, 'Precision', `<p>${esc(actor.name)} makes a lightsaber attack against adjacent target <strong>${esc(target.targetName)}</strong>.</p><p>If the attack hits, it deals normal damage and reduces the target's speed to 2 squares until the end of ${esc(actor.name)}'s next turn.</p>`, { talentName: 'Precision', targetName: target.targetName });
    return { success: true, targetName: target.targetName };
  }

  static async promptRiposte(actor) {
    if (!hasTalent(actor, 'Riposte')) {
      ui?.notifications?.warn?.('Riposte talent required.');
      return null;
    }
    const flag = actor?.getFlag?.(NS, 'encounterUses.riposte') ?? {};
    if (flag?.encounterId === encounterId() && flag?.used === true) {
      ui?.notifications?.warn?.('Riposte has already been used this encounter.');
      return null;
    }
    const target = await promptNamedTarget('Riposte', 'Use after successfully negating a non-area melee attack with Block.');
    if (!target) return null;
    await ActorEngine.updateActorFlags(actor, NS, 'encounterUses.riposte', { encounterId: encounterId(), used: true, targetName: target.targetName, usedAt: Date.now() }, { recalc: false });
    const improved = hasTalent(actor, 'Improved Riposte');
    const credited = improved ? await this._creditBackBlockDeflectUse(actor, 'Improved Riposte') : false;
    await postCard(actor, 'Riposte', `<p>${esc(actor.name)} makes a lightsaber attack against <strong>${esc(target.targetName)}</strong>, whose non-area melee attack was successfully negated with Block.</p><p>Once per encounter. Cannot be used against melee area attacks such as Whirlwind Attack.</p>${improved ? `<p><strong>Improved Riposte:</strong> the Block use that triggered this Riposte ${credited ? 'does not count toward the cumulative Block/Deflect penalty.' : 'would not count toward the cumulative Block/Deflect penalty; no tracked Block use was available to credit back.'}</p>` : ''}`, { talentName: 'Riposte', targetName: target.targetName, improvedRiposte: improved, creditedBack: credited });
    return { success: true, targetName: target.targetName, improvedRiposte: improved, creditedBack: credited };
  }

  /**
   * Force Fortification (Core Rulebook, Duelist tree): a reaction to a critical hit scored against you. The triggering
   * critical hit must be a verified attack event (never a typed claim); the Force Point is paid through the typed
   * contract, which alone waives the check against an EARLIER Force Point spent this round.
   */
  static async promptForceFortification(actor, { attackEvent = null } = {}) {
    if (!hasTalent(actor, 'Force Fortification')) {
      ui?.notifications?.warn?.('Force Fortification talent required.');
      return null;
    }
    if (!attackEvent) {
      ui?.notifications?.warn?.('Force Fortification answers a critical hit shown on the attack card; no verified critical hit was supplied.');
      return null;
    }
    const paid = await payForcePoint(actor, { useKind: 'ability-option', abilitySourceRef: 'lightsaber:promptForceFortification', reaction: { id: attackEvent.id, attackerId: attackEvent.attackerId } });
    if (!paid.ok) {
      ui?.notifications?.warn?.(`Force Fortification could not be paid: ${paid.message}`);
      return null;
    }
    try {
      await postCard(actor, 'Force Fortification', `<p>${esc(actor.name)} spends 1 Force Point as a Reaction to negate a Critical Hit, taking normal damage instead.</p><p>This Force Point can be spent even if a Force Point has already been spent earlier this round.</p>`, { talentName: 'Force Fortification', forcePointSpent: true, attackEventId: attackEvent.id });
    } catch (error) {
      await settleForcePoint(actor, paid.receipt, false);
      throw error;
    }
    await settleForcePoint(actor, paid.receipt, true);
    return { success: true, forcePointSpent: true };
  }

  static async promptImprovedLightsaberThrow(actor, { sourceElement = null } = {}) {
    if (!hasTalent(actor, 'Improved Lightsaber Throw')) {
      ui?.notifications?.warn?.('Improved Lightsaber Throw talent required.');
      return null;
    }
    const content = `<form class="swse-dialog"><p>Spend 1 Force Point as a Standard Action to throw your lightsaber in a 6-square line. Make one ranged attack roll and compare it to each target's Reflex Defense.</p><div class="form-group"><label>Line / target group</label><input name="targetName" type="text" placeholder="Targets in 6-square line" /></div><label class="checkbox"><input type="checkbox" name="pullBack" checked /> Attempt DC 20 Use the Force to pull the lightsaber back as a Swift Action</label><p class="notes">Hit: normal lightsaber damage. Miss/fails to exceed Reflex: half damage. This is an Area Attack.</p></form>`;
    const choice = await DialogPort.prompt({ title: 'Improved Lightsaber Throw', content, label: 'Use Improved Lightsaber Throw', callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      const fd = new FormData(form);
      return { targetName: String(fd.get('targetName') || 'targets in a 6-square line').trim() || 'targets in a 6-square line', pullBack: fd.get('pullBack') === 'on' };
    }});
    if (!choice) return null;
    // Standard action, own turn, owned canonical talent: all re-verified by the typed contract. Nothing is charged for a cancelled dialog.
    const paid = await payForcePoint(actor, { useKind: 'ability-option', abilitySourceRef: 'lightsaber:promptImprovedLightsaberThrow' });
    if (!paid.ok) {
      ui?.notifications?.warn?.(`Improved Lightsaber Throw could not be paid: ${paid.message}`);
      return null;
    }
    let pullBackResult = null;
    try {
      if (choice.pullBack) {
        const modResult = await LIGHTSABER_TALENT_IO.showRollModifiersDialog({ title: 'Improved Lightsaber Throw Pull-Back - DC 20 Use the Force', rollType: 'force', actor, skillKey: 'useTheForce', sourceElement, showCover: false, showConcealment: false });
        if (modResult !== null) {
          pullBackResult = await LIGHTSABER_TALENT_IO.rollSkillCheck(actor, 'useTheForce', { ...modResult, dc: 20, source: 'improved-lightsaber-throw-pullback', resultConsumer: 'Improved Lightsaber Throw Pull-Back', skillUse: { key: 'improved-lightsaber-throw-pullback', label: 'Improved Lightsaber Throw Pull-Back' }, sourceElement });
        }
      }
      await postCard(actor, 'Improved Lightsaber Throw', `<p>${esc(actor.name)} throws a lightsaber through <strong>${esc(choice.targetName)}</strong>.</p><p><strong>Area Attack:</strong> make one ranged attack roll and compare it to each target's Reflex Defense. Success deals normal lightsaber damage; failure deals half damage.</p>${hasTalent(actor, 'Thrown Lightsaber Mastery') ? '<p><strong>Thrown Lightsaber Mastery:</strong> targets successfully struck move at half Speed until the beginning of your next turn.</p>' : ''}${choice.pullBack ? `<p><strong>Pull-back:</strong> DC 20 Use the Force ${pullBackResult ? (pullBackResult.success ? 'succeeded' : 'failed') : 'was not rolled'}.</p>` : ''}`, { talentName: 'Improved Lightsaber Throw', forcePointSpent: true, areaAttack: true, targetName: choice.targetName, pullBackSuccess: pullBackResult?.success ?? null });
    } catch (error) {
      await settleForcePoint(actor, paid.receipt, false);
      throw error;
    }
    // NOTE (03B): the area attack itself is not yet resolved by a canonical thrown-lightsaber attack path; the paid use is
    // finalized when the talent card is published. See the contract ledger (Improved Lightsaber Throw).
    await settleForcePoint(actor, paid.receipt, true);
    return { success: true, forcePointSpent: true, pullBackResult };
  }

  static async promptSeveringStrike(actor) {
    if (!hasTalent(actor, 'Severing Strike')) {
      ui?.notifications?.warn?.('Severing Strike talent required.');
      return null;
    }
    const choice = await promptSeveringStrikeDetails(actor);
    if (!choice) return null;
    let conditionApplied = null;
    if (choice.applyCondition && choice.targetActor) {
      conditionApplied = await ActorEngine.applyConditionShift(choice.targetActor, 1, 'severing-strike');
      await ActorEngine.updateActor(choice.targetActor, { 'system.conditionTrack.persistent': true }, { source: 'severing-strike-persistent-condition' });
    }
    const limbText = choice.limb === 'leg'
      ? 'The target is knocked Prone, speed is halved, carrying capacity is halved, and Strength/Dexterity checks and skills take a -5 penalty until Surgery or cybernetics resolve the persistent injury.'
      : 'The target cannot wield weapons or use tools with that hand, and Strength/Dexterity checks and skills take a -5 penalty until Surgery or cybernetics resolve the persistent injury.';
    await postCard(actor, 'Severing Strike', `<p>${esc(actor.name)} uses Severing Strike against <strong>${esc(choice.targetName)}</strong>.</p><p><strong>Requirement:</strong> the triggering lightsaber damage would have killed the target by equaling or exceeding both current Hit Points and Damage Threshold.</p><p><strong>Replacement:</strong> deal half damage instead of full damage, move the target -1 step on the Condition Track, and sever ${choice.limb === 'leg' ? 'part of a leg' : 'part of an arm'}.</p><p>${esc(limbText)}</p>${conditionApplied ? `<p><strong>Applied:</strong> Condition Track worsened by ${conditionApplied.applied ?? 0}; Persistent Condition marked on target actor.</p>` : '<p><em>Condition Track/persistent injury not applied automatically; adjudicate on the target sheet if needed.</em></p>'}`, { talentName: 'Severing Strike', targetActorId: choice.targetActor?.id ?? null, limb: choice.limb, conditionApplied: !!conditionApplied });
    return { success: true, targetName: choice.targetName, limb: choice.limb, conditionApplied };
  }

  static async announceGreaterWeaponFocusLightsabers(actor) {
    return postCard(actor, 'Greater Weapon Focus (Lightsabers)', '<p>You gain a +1 bonus on melee attack rolls with lightsabers. This stacks with Weapon Focus (Lightsabers).</p>', { talentName: 'Greater Weapon Focus (Lightsabers)' });
  }

  static async announceGreaterWeaponSpecializationLightsabers(actor) {
    return postCard(actor, 'Greater Weapon Specialization (Lightsabers)', '<p>You gain a +2 bonus on melee damage rolls with lightsabers. This stacks with Weapon Specialization (Lightsabers).</p>', { talentName: 'Greater Weapon Specialization (Lightsabers)' });
  }

  static async announceMultiattackProficiencyLightsabers(actor) {
    const ranks = countTalent(actor, 'Multiattack Proficiency (Lightsabers)') || countTalent(actor, 'Multiattack Proficiency (lightsabers)') || 1;
    return postCard(actor, 'Multiattack Proficiency (Lightsabers)', `<p>When making multiple attacks with lightsabers as part of a Full Attack, reduce the attack penalty by ${2 * ranks}.</p><p>This talent may be taken multiple times; current detected ranks: ${ranks}.</p>`, { talentName: 'Multiattack Proficiency (Lightsabers)', ranks });
  }

  static async announceImprovedRiposte(actor) {
    return postCard(actor, 'Improved Riposte', '<p>When you successfully make a Riposte attack, the Block use that triggered the Riposte does not count toward your cumulative Block/Deflect penalty. This is applied automatically by the Riposte action when possible.</p>', { talentName: 'Improved Riposte' });
  }

  static async announceImprovedRedirect(actor) {
    return postCard(actor, 'Improved Redirect', '<p>Once per turn, when you successfully Redirect an attack, the Deflect use that triggered the Redirect does not count toward your cumulative Block/Deflect penalty. This is applied automatically by the Redirect Shot action when possible.</p>', { talentName: 'Improved Redirect' });
  }

  static async announceThrownLightsaberMastery(actor) {
    return postCard(actor, 'Thrown Lightsaber Mastery', '<p>Any target successfully struck by a thrown lightsaber moves at half Speed until the beginning of your next turn. Improved Lightsaber Throw chat output reminds you of this rider.</p>', { talentName: 'Thrown Lightsaber Mastery' });
  }

  static async announceShotoMaster(actor) {
    return postCard(actor, 'Shoto Master', '<p>When wielding both a one-handed lightsaber and a light lightsaber/guard shoto, treat the one-handed lightsaber as a light weapon. If you have Lightsaber Defense, you may activate it as a Free Action while using that loadout.</p>', { talentName: 'Shoto Master' });
  }

  static async announceCortosisGauntletBlock(actor) {
    return postCard(actor, 'Cortosis Gauntlet Block', '<p>You may use Block without a lightsaber while wearing a Cortosis Gauntlet. If you successfully Block a lightsaber attack with it, the attacking lightsaber is deactivated.</p>', { talentName: 'Cortosis Gauntlet Block' });
  }

  static async announcePreciseRedirect(actor) {
    return postCard(actor, 'Precise Redirect', '<p>When you successfully Redirect a blaster bolt and hit the new target, the redirected attack deals +1 die of damage.</p><p>This is a triggered rider, not a permanent damage bonus.</p>', { talentName: 'Precise Redirect' });
  }

  static async announceShotoFocus(actor) {
    return postCard(actor, 'Shoto Focus', '<p>When wielding both a one-handed lightsaber and a short lightsaber or guard shoto, you gain +2 competence bonus on attack rolls made with the short lightsaber or guard shoto.</p><p>This is weapon/loadout-contextual and is not applied as a global attack bonus.</p>', { talentName: 'Shoto Focus' });
  }

  static async announceWeaponSpecializationLightsabers(actor) {
    return postCard(actor, 'Weapon Specialization (Lightsabers)', '<p>You gain +2 bonus on melee damage rolls with lightsabers. This is applied in lightsaber damage context, not as a global damage modifier.</p>', { talentName: 'Weapon Specialization (Lightsabers)' });
  }

  static async announceImprovedQuickDrawLightsabers(actor) {
    return postCard(actor, 'Improved Quick Draw (Lightsabers)', '<p>During the Surprise Round, if you carry a lightsaber in hand or at your belt, you may draw it, ignite it, and make a single attack even if Surprised. If not Surprised, you may take any single action as normal.</p><p>Once per turn on your turn, you may draw and ignite a lightsaber as a Free Action.</p>', { talentName: 'Improved Quick Draw (Lightsabers)' });
  }

  static async announceSlashingCharge(actor) {
    return postCard(actor, 'Slashing Charge', '<p>Once per encounter, while making a Charge, you take no cumulative penalty to Use the Force checks for each Block attempt you make during the Charge.</p><p>The Charge attack bonus also applies to all Riposte attacks made during the Slashing Charge. Declare after beginning the Charge but before your first Riposte attack.</p>', { talentName: 'Slashing Charge', oncePerEncounter: true });
  }

  static async announceMobileAttackLightsabers(actor) {
    return postCard(actor, 'Mobile Attack (Lightsabers)', '<p>Immediately after making a Full Attack where you attacked with two lightsabers or both ends of a double-bladed lightsaber, you may move up to your Speed as a Free Action.</p>', { talentName: 'Mobile Attack (Lightsabers)' });
  }

  static async announceMasterworkLightsaber(actor) {
    return postCard(actor, 'Masterwork Lightsaber', '<p>When you build a lightsaber, you may add one extra lightsaber accessory or modification at creation.</p><p>When you hit with a lightsaber you built, you may reroll one damage die, keeping the reroll. When mentoring another character through Advanced Lightsaber Construction, reduce the Use the Force DC by 5.</p>', { talentName: 'Masterwork Lightsaber' });
  }

  static async announcePerfectAttunement(actor) {
    return postCard(actor, 'Perfect Attunement', '<p>Whenever you spend a Force Point to add to a lightsaber attack roll made with a lightsaber you built, add the same amount to the damage roll if the attack hits.</p>', { talentName: 'Perfect Attunement' });
  }

  static async announceQuickModification(actor) {
    return postCard(actor, 'Quick Modification', '<p>You can spend 1 minute modifying a lightsaber you built, removing one lightsaber accessory/modification and replacing it with a different one. The GM may rule rare or difficult modifications cannot be swapped this way.</p>', { talentName: 'Quick Modification' });
  }

  static registerHooks() {
    if (globalThis.SWSE?.__lightsaberTalentActionsRegistered) return;
    globalThis.SWSE = globalThis.SWSE ?? {};
    globalThis.SWSE.__lightsaberTalentActionsRegistered = true;

    Hooks.on('combatTurn', async (combat, _prior, current) => {
      if (!isResponsibleGM()) return; // fires on every client; one client resets the use state
      try {
        const actor = current?.combatant?.actor ?? combat?.combatant?.actor ?? null;
        if (!actor) return;
        await ActorEngine.unsetActorFlag(actor, NS, BLOCK_DEFLECT_FLAG, { recalc: false });
      } catch (err) {
        console.warn('[SWSE] Failed to reset Block/Deflect use state:', err);
      }
    });
  }
}

export function registerLightsaberTalentActions() {
  LightsaberTalentActions.registerHooks();
}
