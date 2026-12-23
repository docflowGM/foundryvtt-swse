/**
 * Minion Manager
 *
 * Handles Crime Lord / Master Privateer minion talents. These talents mostly
 * create tactical permissions or action cards instead of directly mutating stats.
 */

import { sameData, objectFlagUpdate } from '/systems/foundryvtt-swse/scripts/domain/followers/follower-state-compare.js';
import { MinionCreator } from "/systems/foundryvtt-swse/scripts/apps/minion-creator.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";

export class MinionManager {
  static MINION_TALENTS = {
    'Wealth of Allies': {
      prerequisite: 'Attract Minion',
      benefit: 'wealth-of-allies',
      description: 'If a minion is killed, a replacement of the same level appears after 24 hours.'
    },
    'Shared Notoriety': {
      prerequisite: 'Notorious',
      benefit: 'shared-notoriety',
      description: 'Your minions may reroll Persuasion checks made to intimidate.'
    },
    'Frighten': {
      prerequisite: 'Inspire Fear I',
      benefit: 'frighten',
      description: 'Once per encounter, force enemies to move 1 square away from one minion.'
    },
    'Fear Me': {
      prerequisite: 'Inspire Fear II',
      benefit: 'fear-me',
      description: 'Once per encounter, punish a minion down the track and heal them by owner heroic level.'
    },
    'Bodyguard I': {
      prerequisite: 'Attract Minion',
      benefit: 'bodyguard-i',
      description: 'Once per turn, redirect an attack to an attracted minion.'
    },
    'Bodyguard II': {
      prerequisite: 'Bodyguard I',
      benefit: 'bodyguard-ii',
      description: 'Redirected minion gains Reflex Defense equal to half your class level.'
    },
    'Bodyguard III': {
      prerequisite: 'Bodyguard II',
      benefit: 'bodyguard-iii',
      description: 'Defense bonus improves to full class level and minion can counterattack.'
    },
    'Shelter': {
      prerequisite: 'Attract Minion',
      benefit: 'shelter',
      description: 'Cover bonus to your Reflex Defense increases by +2 while adjacent to a minion.'
    }
  };

  /**
   * PKG-E3 (F-NPC-002): the owner-side minion flags are written in ONE governed ActorEngine write (they used to be one write per flag). The flags themselves are
   * unchanged: whether they are needed at all is a pending owner question (AUD-RQ-18, DEFERRED_RULES_REVIEW), so nothing is deleted here.
   */
  static async _writeOwnerFlags(owner, { abilities, registry }, source) {
    const set = {};
    if (abilities !== undefined) set['flags.foundryvtt-swse.minionTacticalAbilities'] = abilities;
    if (registry !== undefined) set['flags.foundryvtt-swse.minionTalentRegistry'] = registry;
    if (!Object.keys(set).length) return;
    await ActorEngine.applyMutationPlan(owner, { set }, { validate: false, rederive: false, source });
  }

  static isMinionTalent(talentName) {
    return !!this.MINION_TALENTS[talentName];
  }

  static getMinionTalents(owner) {
    return Array.from(owner?.items || []).filter(item => item?.type === 'talent' && this.isMinionTalent(item.name));
  }

  static async reconcileTalentsForOwner(owner) {
    if (!owner || owner.type !== 'character') return;
    const talents = this.getMinionTalents(owner);
    const ownedNames = new Set(talents.map(t => t.name));
    for (const talent of talents) {
      await this.applyTalent(owner, talent, { silent: true });
    }
    await this._removeStaleFlags(owner, ownedNames);
  }

  static async applyExistingEnhancementsToMinion(owner, minion, options = {}) {
    if (!owner || !minion) return;
    for (const talent of this.getMinionTalents(owner)) {
      await this.applyTalent(owner, talent, { ...options, targetMinion: minion, silent: options.silent ?? true });
    }
  }

  static async applyTalent(owner, talent, options = {}) {
    const config = this.MINION_TALENTS[talent?.name];
    if (!owner || !config) return;

    const flags = [...(owner.getFlag('foundryvtt-swse', 'minionTacticalAbilities') || [])];
    const listed = flags.includes(talent.name);
    if (!listed) flags.push(talent.name);
    const registry = { ...(owner.getFlag('foundryvtt-swse', 'minionTalentRegistry') || {}) };
    const previous = registry[talent.name];
    const record = { benefit: config.benefit, description: config.description, talentItemId: talent.id };
    // `updatedAt` marks a real change; it is not one by itself.
    if (!listed || !previous || !sameData({ ...record, updatedAt: previous.updatedAt }, previous)) {
      registry[talent.name] = { ...record, updatedAt: Date.now() };
      await this._writeOwnerFlags(owner, { abilities: flags, registry }, 'MinionManager.applyTalent');
    }

    const minions = options.targetMinion ? [options.targetMinion] : MinionCreator.getMinions(owner);
    for (const minion of minions) {
      const benefit = { ownerId: owner.id, talentItemId: talent.id, benefit: config.benefit };
      if (sameData(benefit, minion.getFlag?.('foundryvtt-swse', 'minionTalentBenefits')?.[talent.name])) continue;
      await ActorEngine.updateActorFlags(minion, 'foundryvtt-swse', `minionTalentBenefits.${talent.name}`, benefit, { recalc: false });
    }

    if (!options.silent) {
      ui?.notifications?.info?.(`Minion tactical ability active: ${talent.name}`);
    }
  }

  static async removeTalent(owner, talent) {
    if (!owner || !this.isMinionTalent(talent?.name)) return;

    const abilities = owner.getFlag('foundryvtt-swse', 'minionTacticalAbilities') || [];
    const current = owner.getFlag('foundryvtt-swse', 'minionTalentRegistry') || {};
    const registry = { ...current };
    delete registry[talent.name];
    await this._writeOwnerFlags(owner, { abilities: abilities.filter(name => name !== talent.name), registry: objectFlagUpdate(current, registry) }, 'MinionManager.removeTalent');

    for (const minion of MinionCreator.getMinions(owner)) {
      await ActorEngine.unsetActorFlag(minion, 'foundryvtt-swse', `minionTalentBenefits.${talent.name}`, { recalc: false });
    }
  }

  static async _removeStaleFlags(owner, ownedNames) {
    const abilities = owner.getFlag('foundryvtt-swse', 'minionTacticalAbilities') || [];
    const next = abilities.filter(name => !this.isMinionTalent(name) || ownedNames.has(name));
    const registry = { ...(owner.getFlag('foundryvtt-swse', 'minionTalentRegistry') || {}) };
    let registryChanged = false;
    for (const key of Object.keys(registry)) {
      if (this.isMinionTalent(key) && !ownedNames.has(key)) {
        delete registry[key];
        registryChanged = true;
      }
    }
    await this._writeOwnerFlags(owner, {
      abilities: next.length !== abilities.length ? next : undefined,
      registry: registryChanged ? objectFlagUpdate(owner.getFlag('foundryvtt-swse', 'minionTalentRegistry'), registry) : undefined
    }, 'MinionManager.removeStaleFlags');
  }
}
