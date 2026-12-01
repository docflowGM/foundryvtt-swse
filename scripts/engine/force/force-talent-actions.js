/**
 * Force-talent actions (F-FRC-007), extracted from ForceExecutor.
 *
 * Force Flow, Aversion, Illusion, Link, Telepathic Link, Suppress Force and Telepathic Influence. These are installed onto ForceExecutor as static methods
 * (see the bottom of force-executor.js), so `this` is ForceExecutor and the helpers they use (_actorHasTalent, _encounterId, _getTalentFlag,
 * _getUseTheForceTotal, _getBonusForcePointPool, _spendForcePointForTalent, _getHeroicLevel) resolve there. This module must NOT import force-executor.js.
 */
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { bonusPoolUpdate, normalizeBonusEntries, buildBonusPool } from "/systems/foundryvtt-swse/scripts/engine/force/bonus-force-point-pool.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { DialogPort } from "/systems/foundryvtt-swse/scripts/utils/ui-ports.js";
import { RollCore } from "/systems/foundryvtt-swse/scripts/engine/roll/roll-core.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";
import { isForcePowerItem } from "/systems/foundryvtt-swse/scripts/utils/item-classification.js";

export class ForceTalentActions {
  static getForceFlowState(actor) {
    const encounterId = this._encounterId();
    const flag = this._getTalentFlag(actor, 'forceFlowTemporaryForcePoints');
    const total = flag?.encounterId === encounterId ? Math.max(0, Number(flag.total ?? 0) || 0) : 0;
    return { encounterId, total };
  }

  static async handleForceFlowNaturalOne(actor, { source = '', rollType = 'roll' } = {}) {
    try {
      if (!actor || !this._actorHasTalent(actor, 'Force Flow')) return { success: false, reason: 'missing-talent' };
      const state = this.getForceFlowState(actor);
      const pool = this._getBonusForcePointPool(actor);
      const entries = normalizeBonusEntries(pool);
      const id = `force-flow-${state.encounterId}-${Date.now()}`;
      entries.push({
        id,
        source: 'Force Flow',
        value: 1,
        max: 1,
        restrictions: 'Temporary Force Point from Force Flow; lost at the end of the encounter if unused.',
        expires: 'encounter',
        encounterId: state.encounterId,
        createdAt: Date.now()
      });
      await ActorEngine.updateActor(actor, bonusPoolUpdate(actor, buildBonusPool(entries, pool)), { source: 'force-flow-temporary-force-point' });
      await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'forceFlowTemporaryForcePoints', {
        encounterId: state.encounterId,
        total: state.total + 1,
        lastEntryId: id,
        lastSource: source,
        lastRollType: rollType,
        lastGainedAt: Date.now()
      }, { recalc: false });
      await SWSEChat.postHTML({
        actor,
        content: `<div class="swse-force-talent-card swse-force-talent-card--force-flow">
          <h3>${actor.name} gains Force Flow</h3>
          <p><strong>Natural 1:</strong> ${source ? `${source} ` : ''}${rollType} grants 1 temporary bonus Force Point.</p>
          <p><em>This bonus Force Point is spent before normal Force Points and is lost at the end of the encounter if not spent.</em></p>
        </div>`
      });
      return { success: true, temporaryForcePoints: state.total + 1 };
    } catch (err) {
      console.error('Force Flow failed:', err);
      return { success: false, error: err.message };
    }
  }

  static async resetForceFlowTemporaryForcePoints(actor, { encounterId = null } = {}) {
    const state = this.getForceFlowState(actor);
    const pool = this._getBonusForcePointPool(actor);
    const entries = normalizeBonusEntries(pool);
    const remainingEntries = entries.filter(entry => !(entry.source === 'Force Flow' && (!encounterId || entry.encounterId === encounterId)));
    const removed = entries.reduce((sum, entry) => {
      if (entry.source === 'Force Flow' && (!encounterId || entry.encounterId === encounterId)) return sum + (Number(entry.value) || 0);
      return sum;
    }, 0);
    if (removed > 0) {
      await ActorEngine.updateActor(actor, bonusPoolUpdate(actor, buildBonusPool(remainingEntries, pool)), { source: 'force-flow-end-encounter-reset' });
    }
    if (!encounterId || state.encounterId === encounterId) await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', 'forceFlowTemporaryForcePoints', { recalc: false });
    return { success: true, removed };
  }

  static getForceTalentActionState(actor) {
    return {
      aversion: { available: this._actorHasTalent(actor, 'Aversion') },
      illusion: {
        available: this._actorHasTalent(actor, 'Illusion'),
        illusionBond: this._actorHasTalent(actor, 'Illusion Bond'),
        masquerade: this._actorHasTalent(actor, 'Masquerade')
      },
      link: { available: this._actorHasTalent(actor, 'Link') },
      suppressForce: { available: this._actorHasTalent(actor, 'Suppress Force') },
      telepathicLink: { available: this._actorHasTalent(actor, 'Telepathic Link') },
      telepathicInfluence: { available: this._actorHasTalent(actor, 'Telepathic Influence') },
      forceFlow: this.getForceFlowState(actor)
    };
  }

  static async activateAversion(actor) {
    let fpSpendAversion = null;
    try {
      if (!actor) throw new Error('Actor not found');
      if (!this._actorHasTalent(actor, 'Aversion')) throw new Error('Aversion talent not found');
      const fpSpend = await this._spendForcePointForTalent(actor, 'Aversion');
      fpSpendAversion = fpSpend;
      const remainingFP = fpSpend?.remaining ?? SchemaAdapters.getForcePoints(actor);
      const effectData = {
        name: 'Aversion',
        icon: 'icons/magic/control/fear-fright-white.webp',
        origin: actor.uuid,
        disabled: false,
        duration: { rounds: 999, startRound: game?.combat?.round ?? null, startTurn: game?.combat?.turn ?? null },
        changes: [],
        flags: {
          'foundryvtt-swse': {
            source: 'talent',
            talentName: 'Aversion',
            encounterEffect: true,
            difficultTerrainAura: { radiusSquares: 2, affects: 'enemies', mindAffecting: true }
          }
        },
        description: 'Until the end of the encounter, all squares within 2 squares of you are difficult terrain for your enemies. Mind-Affecting effect.'
      };
      await ActorEngine.createEmbeddedDocuments(actor, 'ActiveEffect', [effectData], { source: 'aversion-talent' });
      await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'aversionActive', { encounterId: this._encounterId(), activatedAt: Date.now() }, { recalc: false });
      await SWSEChat.postHTML({
        actor,
        content: `<div class="swse-force-talent-card swse-force-talent-card--aversion">
          <h3>${actor.name} radiates Aversion</h3>
          <p><strong>Swift Action · Force Point spent.</strong> Enemies treat all squares within 2 squares of ${actor.name} as difficult terrain until the end of the encounter.</p>
          <p><em>Mind-Affecting effect · Force Points remaining: ${remainingFP}</em></p>
        </div>`
      });
      fpSpend.settle(true);
      return { success: true, forcePointsRemaining: remainingFP };
    } catch (err) {
      fpSpendAversion?.settle?.(false);
      console.error('Aversion failed:', err);
      ui?.notifications?.error?.(`Aversion failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  static _illusionSizeOptions() {
    return [
      { value: 'medium-or-smaller', label: 'Medium or smaller', penalty: 0 },
      { value: 'large', label: 'Large', penalty: 0 },
      { value: 'huge', label: 'Huge', penalty: -1 },
      { value: 'gargantuan', label: 'Gargantuan', penalty: -2 },
      { value: 'colossal', label: 'Colossal', penalty: -5 },
      { value: 'colossal-frigate', label: 'Colossal (Frigate) or larger', penalty: -10 }
    ];
  }

  static async promptIllusion(actor, { sourceElement = null } = {}) {
    if (!actor) throw new Error('Actor not found');
    if (!this._actorHasTalent(actor, 'Illusion')) throw new Error('Illusion talent not found');
    const sizeOptions = this._illusionSizeOptions();
    const content = `<form class="swse-dialog swse-illusion-dialog">
      <p>Choose the illusion size. The size penalty is applied to the Use the Force check.</p>
      <div class="form-group">
        <label>Illusion Size</label>
        <select name="size">
          ${sizeOptions.map(option => `<option value="${option.value}">${option.label} (${option.penalty >= 0 ? '+' : ''}${option.penalty})</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Target Will Defense / DC <span class="notes">optional</span></label>
        <input type="number" name="targetWill" value="" placeholder="Compare result to Will Defense" />
      </div>
      <div class="form-group">
        <label>Additional Modifier</label>
        <input type="number" name="modifier" value="0" />
      </div>
      <div class="form-group">
        <label>Illusion Description</label>
        <textarea name="description" rows="3" placeholder="Form, location, and complexity"></textarea>
      </div>
      ${this._actorHasTalent(actor, 'Illusion Bond') ? `<label class="checkbox"><input type="checkbox" name="humanoid"> Humanoid illusion: apply Illusion Bond sensory link</label>` : ''}
      ${this._actorHasTalent(actor, 'Masquerade') ? `<label class="checkbox"><input type="checkbox" name="masquerade"> Masquerade: use this Illusion as a deceptive appearance for yourself</label>` : ''}
      <p class="notes"><strong>Cost:</strong> 1 Force Point · <strong>Action:</strong> Standard Action · <strong>Duration:</strong> heroic level minutes · <strong>Descriptor:</strong> Mind-Affecting</p>
    </form>`;

    const result = await DialogPort.prompt({
      title: 'Illusion — Use the Force Check',
      content,
      label: 'Roll Illusion',
      callback: (html) => {
        const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
        const form = root?.querySelector?.('form') ?? root;
        const fd = new FormData(form);
        const size = String(fd.get('size') || 'medium-or-smaller');
        const option = sizeOptions.find(o => o.value === size) ?? sizeOptions[0];
        return {
          size,
          sizeLabel: option.label,
          sizePenalty: option.penalty,
          targetWill: Number(fd.get('targetWill') || 0) || null,
          modifier: Number(fd.get('modifier') || 0) || 0,
          description: String(fd.get('description') || '').trim(),
          humanoid: fd.get('humanoid') === 'on',
          masquerade: fd.get('masquerade') === 'on',
          sourceElement
        };
      }
    });
    if (!result) return null;
    return this.executeIllusion(actor, result);
  }

  static async executeIllusion(actor, options = {}) {
    let fpSpendIllusion = null;
    try {
      if (!actor) throw new Error('Actor not found');
      if (!this._actorHasTalent(actor, 'Illusion')) throw new Error('Illusion talent not found');
      const fpSpend = await this._spendForcePointForTalent(actor, 'Illusion');
      fpSpendIllusion = fpSpend;
      const remainingFP = fpSpend?.remaining ?? SchemaAdapters.getForcePoints(actor);
      const baseBonus = this._getUseTheForceTotal(actor);
      const sizePenalty = Number(options.sizePenalty ?? 0) || 0;
      const customModifier = Number(options.modifier ?? options.customModifier ?? 0) || 0;
      const rollBonus = baseBonus + sizePenalty + customModifier;
      const baseDC = Number(options.targetWill ?? 0) || 0;

      const rollResult = await RollCore.execute({
        actor,
        domain: 'force-talent.illusion',
        baseBonus: rollBonus,
        rollOptions: { baseDice: '1d20' },
        rollData: actor.getRollData?.() ?? {},
        context: {
          category: 'force',
          rollCategory: 'force',
          type: 'force-talent',
          talentName: 'Illusion',
          itemName: 'Illusion',
          baseBonus,
          customModifier,
          sizePenalty,
          forceDescriptor: 'mind',
          forceDescriptors: ['Mind-Affecting'],
          dc: baseDC || null,
          targetWill: baseDC || null,
          forceActionLabel: 'Standard Action',
          forceTalentNotes: [{
            key: 'illusion-size',
            label: 'Illusion Size',
            action: options.sizeLabel || 'Selected size',
            value: `${sizePenalty >= 0 ? '+' : ''}${sizePenalty} size modifier`
          }]
        }
      });
      if (!rollResult.success || !rollResult.roll) throw new Error(rollResult.error || 'Illusion roll failed');
      const roll = rollResult.roll;
      const total = Number(rollResult.finalTotal ?? roll.total ?? 0) || 0;
      const heroicLevel = this._getHeroicLevel(actor);
      const success = baseDC ? total >= baseDC : null;
      const resolvedEffect = `Illusion lasts ${heroicLevel} minute${heroicLevel === 1 ? '' : 's'}. Compare the Use the Force result (${total}) against each viewer's Will Defense. Physical interaction reveals the illusion.`;
      const d20 = roll.dice?.find?.(die => Number(die.faces) === 20);
      const d20Result = d20?.results?.find?.(r => r.active !== false) ?? d20?.results?.[0] ?? null;
      const isFumble = Number(d20Result?.result) === 1;
      if (isFumble) await this.handleForceFlowNaturalOne(actor, { source: 'Illusion', rollType: 'Use the Force' });

      await SWSEChat.postRoll({
        actor,
        roll,
        flavor: `${actor.name} creates an Illusion`,
        context: {
          category: 'force',
          type: 'force-talent',
          itemName: 'Illusion',
          label: 'Illusion',
          typeChipLabel: 'Force Talent · UTF',
          totalLabel: 'UTF Check',
          dc: baseDC || null,
          success,
          outcomeLabel: success === null ? 'Compare to Will' : success ? 'Deceived' : 'Resisted',
          forceDescriptor: 'mind',
          forceDescriptors: ['Mind-Affecting'],
          forceResolvedEffect: resolvedEffect,
          forceTalentNotes: [
            { key: 'illusion-size', label: 'Size', action: options.sizeLabel || 'Selected size', value: `${sizePenalty >= 0 ? '+' : ''}${sizePenalty} modifier` },
            { key: 'illusion-duration', label: 'Duration', action: 'Heroic level minutes', value: `${heroicLevel} minute${heroicLevel === 1 ? '' : 's'}` },
            ...(options.humanoid ? [{ key: 'illusion-bond', label: 'Illusion Bond', action: 'Humanoid illusion', value: "You can see and hear as though standing in the illusion's space." }] : []),
            ...(options.masquerade ? [{ key: 'masquerade', label: 'Masquerade', action: 'Deceptive Appearance', value: 'Use this Use the Force result for your disguise/Deception appearance.' }] : []),
            ...(options.description ? [{ key: 'illusion-description', label: 'Illusion', action: 'Description', value: options.description }] : [])
          ],
          baseBonus,
          customModifier: sizePenalty + customModifier,
          forcePointBonus: 0,
          margin: baseDC ? total - baseDC : null,
          forceActionLabel: 'Standard Action'
        },
        flags: {
          'foundryvtt-swse': {
            forceTalent: true,
            talentName: 'Illusion',
            targetWill: baseDC || null,
            size: options.sizeLabel || '',
            sizePenalty,
            forcePointSpent: true
          }
        }
      });
      fpSpend.settle(true);
      return { success: true, roll: total, dc: baseDC || null, forcePointsRemaining: remainingFP };
    } catch (err) {
      fpSpendIllusion?.settle?.(false);
      console.error('Illusion failed:', err);
      ui?.notifications?.error?.(`Illusion failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  static async promptLink(actor) {
    if (!actor) throw new Error('Actor not found');
    if (!this._actorHasTalent(actor, 'Link')) throw new Error('Link talent not found');
    const content = `<form class="swse-dialog swse-link-dialog">
      <p>Designate one willing ally within 12 squares and line of sight. The ally must be trained in Use the Force.</p>
      <div class="form-group"><label>Ally Name</label><input name="allyName" type="text" placeholder="Willing trained ally" /></div>
      <p class="notes">Standard Action · one active Link at a time · lasts until encounter end or until ended as a Free Action.</p>
    </form>`;
    const result = await DialogPort.prompt({
      title: 'Link',
      content,
      label: 'Create Link',
      callback: (html) => {
        const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
        const form = root?.querySelector?.('form') ?? root;
        const fd = new FormData(form);
        return { allyName: String(fd.get('allyName') || '').trim() || 'willing ally' };
      }
    });
    if (!result) return null;
    return this.activateLink(actor, result);
  }

  static async activateLink(actor, { allyName = 'willing ally' } = {}) {
    try {
      if (!actor) throw new Error('Actor not found');
      if (!this._actorHasTalent(actor, 'Link')) throw new Error('Link talent not found');
      await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'forceLink', { encounterId: this._encounterId(), allyName, activatedAt: Date.now() }, { recalc: false });
      await SWSEChat.postHTML({ actor, content: `<div class="swse-force-talent-card swse-force-talent-card--link">
        <h3>${actor.name} creates a Link</h3>
        <p><strong>Standard Action:</strong> ${actor.name} links with <strong>${allyName}</strong>.</p>
        <p>While within 12 squares, either linked character may Aid Another on the other's Use the Force checks as a Reaction. The aiding character takes a -5 penalty on Use the Force checks until the end of their next turn.</p>
      </div>` });
      return { success: true, allyName };
    } catch (err) {
      ui?.notifications?.error?.(`Link failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  static async promptTelepathicLink(actor) {
    if (!actor) throw new Error('Actor not found');
    if (!this._actorHasTalent(actor, 'Telepathic Link')) throw new Error('Telepathic Link talent not found');
    const content = `<form class="swse-dialog swse-telepathic-link-dialog">
      <p>Choose one willing ally with Force Sensitivity. You may maintain one Telepathic Link at a time.</p>
      <div class="form-group"><label>Ally Name</label><input name="allyName" type="text" placeholder="Force-sensitive willing ally" /></div>
      <p class="notes">Swift Action · maintained until ended · one kilometer communication range · once per encounter share a Force Power with consent.</p>
    </form>`;
    const result = await DialogPort.prompt({
      title: 'Telepathic Link', content, label: 'Establish Link',
      callback: (html) => {
        const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
        const form = root?.querySelector?.('form') ?? root;
        const fd = new FormData(form);
        return { allyName: String(fd.get('allyName') || '').trim() || 'willing ally' };
      }
    });
    if (!result) return null;
    await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'telepathicLink', { allyName: result.allyName, encounterId: this._encounterId(), usedSharedPower: false, activatedAt: Date.now() }, { recalc: false });
    await SWSEChat.postHTML({ actor, content: `<div class="swse-force-talent-card swse-force-talent-card--telepathic-link">
      <h3>${actor.name} establishes a Telepathic Link</h3>
      <p><strong>Swift Action:</strong> linked with <strong>${result.allyName}</strong>. You can communicate telepathically within one kilometer.</p>
      <p>Once per encounter, one linked character may use a Force Power from the other's Force Power Suite with consent.</p>
    </div>` });
    return { success: true, allyName: result.allyName };
  }

  static async promptSuppressForce(actor) {
    if (!actor) throw new Error('Actor not found');
    if (!this._actorHasTalent(actor, 'Suppress Force')) throw new Error('Suppress Force talent not found');
    const content = `<form class="swse-dialog swse-suppress-force-dialog">
      <p>Reaction: spend one use of Mind Trick when a target within 12 squares and line of sight attempts a Use the Force check.</p>
      <div class="form-group"><label>Target Name</label><input name="targetName" type="text" placeholder="Target" /></div>
      <div class="form-group"><label>Target UTF Result</label><input name="targetResult" type="number" value="10" /></div>
      <div class="form-group"><label>Situational Modifier</label><input name="modifier" type="number" value="0" /></div>
    </form>`;
    const result = await DialogPort.prompt({ title: 'Suppress Force', content, label: 'Roll Suppression', callback: (html) => {
      const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
      const form = root?.querySelector?.('form') ?? root;
      const fd = new FormData(form);
      return { targetName: String(fd.get('targetName') || '').trim() || 'target', targetResult: Number(fd.get('targetResult') || 0) || 0, modifier: Number(fd.get('modifier') || 0) || 0 };
    }});
    if (!result) return null;
    return this.executeSuppressForce(actor, result);
  }

  static async executeSuppressForce(actor, options = {}) {
    try {
      if (!this._actorHasTalent(actor, 'Suppress Force')) throw new Error('Suppress Force talent not found');
      const mindTrick = Array.from(actor?.items ?? []).find(item => isForcePowerItem(item) && /mind\s*trick/i.test(String(item?.name || '')) && !item.system?.discarded);
      if (!mindTrick) throw new Error('Suppress Force requires spending one ready use of Mind Trick');
      await ActorEngine.updateEmbeddedDocuments(actor, 'Item', [{ _id: mindTrick.id, 'system.discarded': true, 'system.lastUsed': Date.now(), 'flags.foundryvtt-swse.lastUseSource': 'suppress-force' }], { source: 'suppress-force-mind-trick-use', render: false });
      const baseBonus = this._getUseTheForceTotal(actor);
      const rollResult = await RollCore.execute({ actor, domain: 'force-talent.suppress-force', baseBonus: baseBonus + (Number(options.modifier) || 0), rollOptions: { baseDice: '1d20' }, rollData: actor.getRollData?.() ?? {}, context: { category: 'force', rollCategory: 'force', type: 'force-talent', talentName: 'Suppress Force', itemName: 'Suppress Force', baseBonus, customModifier: Number(options.modifier) || 0, dc: Number(options.targetResult) || null, forceDescriptor: 'mind', forceDescriptors: ['Mind-Affecting'], forceActionLabel: 'Reaction' } });
      if (!rollResult.success || !rollResult.roll) throw new Error(rollResult.error || 'Suppress Force roll failed');
      const total = Number(rollResult.finalTotal ?? rollResult.roll.total ?? 0) || 0;
      const targetResult = Number(options.targetResult) || 0;
      const success = targetResult ? total >= targetResult : null;
      await SWSEChat.postRoll({ actor, roll: rollResult.roll, flavor: `${actor.name} uses Suppress Force`, context: { category: 'force', type: 'force-talent', itemName: 'Suppress Force', label: 'Suppress Force', typeChipLabel: 'Force Talent · Reaction', totalLabel: 'UTF Check', dc: targetResult || null, success, outcomeLabel: success === null ? 'Compare UTF' : success ? 'Negated' : 'Not negated', forceDescriptors: ['Mind-Affecting'], forceResolvedEffect: success ? `${options.targetName}'s Use the Force check is negated and the attempted action fails.` : `If this result does not equal or exceed ${options.targetName}'s UTF result, the action proceeds.`, forceTalentNotes: [{ key: 'mind-trick-spent', label: 'Mind Trick', action: 'Spent', value: 'One use of Mind Trick was expended for this Reaction.' }], forceActionLabel: 'Reaction' } });
      return { success: true, roll: total, dc: targetResult || null };
    } catch (err) {
      ui?.notifications?.error?.(`Suppress Force failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  static async grantTelepathicInfluenceForcePoint(actor) {
    try {
      if (!actor || !this._actorHasTalent(actor, 'Telepathic Influence')) return { success: false, reason: 'missing-talent' };
      await SWSEChat.postHTML({ actor, content: `<div class="swse-force-talent-card swse-force-talent-card--telepathic-influence">
        <h3>${actor.name} may grant Telepathic Influence</h3>
        <p><strong>Natural 20:</strong> Instead of regaining all spent Force Powers, ${actor.name} may grant one ally within 12 squares a temporary Force Point until the end of the encounter.</p>
        <p><em>Choose the ally manually; temporary Force Point expires if unused.</em></p>
      </div>` });
      return { success: true };
    } catch (err) { return { success: false, error: err.message }; }
  }
}
