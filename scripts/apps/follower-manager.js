import { FollowerCreator } from "/systems/foundryvtt-swse/scripts/apps/follower-creator.js";
import { sameData, copyData, objectFlagUpdate } from '/systems/foundryvtt-swse/scripts/domain/followers/follower-state-compare.js';
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { FeatRegistry } from "/systems/foundryvtt-swse/scripts/registries/feat-registry.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { RECRUITING_TALENTS, ownedRecruitingTalentNames, planSharedBenefitReconcile } from "/systems/foundryvtt-swse/scripts/domain/followers/follower-house-rules.js";
import { followerSharedBenefitsEnabled } from "/systems/foundryvtt-swse/scripts/infrastructure/hooks/follower-house-rule-settings.js";
import { resolveSkillKey } from "/systems/foundryvtt-swse/scripts/utils/skill-resolver.js";

const AKK_DOG_FIXED_PROFILE_ID = 'akk-dog-follower';

/**
 * Follower Manager - Handles follower enhancements and bonuses.
 *
 * This manager is intentionally owner-driven:
 * - owner talents are the source of truth
 * - follower feat grants are written to follower actors with provenance
 * - removal only deletes feats that this manager granted
 */
export class FollowerManager {

    /**
     * Enhancement talent configurations.
     */
    static ENHANCEMENT_TALENTS = {
        'Close-Combat Assault': {
            prerequisite: 'Reconnaissance Team Leader',
            benefit: 'point-blank-shot',
            featName: 'Point-Blank Shot',
            description: 'Each of your followers gains the Point-Blank Shot feat.'
        },
        'Get Into Position': {
            prerequisite: 'Reconnaissance Team Leader',
            benefit: 'speed-bonus',
            speedBonus: 2,
            description: 'As a Move Action, you can cause one of your Followers to move up to their speed +2 squares.'
        },
        'Reconnaissance Actions': {
            prerequisite: 'Reconnaissance Team Leader',
            benefit: 'reconnaissance-actions',
            description: 'You and your reconnaissance team have learned to work together as a cohesive unit.'
        },
        'Undying Loyalty': {
            prerequisite: 'Inspire Loyalty',
            benefit: 'toughness-feat',
            featName: 'Toughness',
            description: 'Each of your Followers gains the Toughness feat.'
        },
        'Akk Dog Attack Training': {
            prerequisite: 'Akk Dog Master',
            benefit: 'akk-dog-feat',
            featName: 'Powerful Charge',
            targetFilter: 'akk-dog',
            description: 'Your Akk Dog Follower gains the Powerful Charge feat. Other followers are not affected.'
        },
        "Akk Dog Trainer's Actions": {
            prerequisite: 'Akk Dog Master',
            benefit: 'akk-dog-actions',
            targetFilter: 'akk-dog',
            tacticalActions: ['Attack in Concert', 'Fall Upon Prey', 'Paired Maul'],
            description: 'You can use Akk Dog-specific follower actions on your turn. These actions require your Akk Dog Follower and do not apply to other followers.'
        },
        'Protective Reaction': {
            prerequisite: 'Akk Dog Master',
            benefit: 'akk-dog-protective-reaction',
            targetFilter: 'akk-dog',
            tacticalActions: ['Protective Reaction'],
            description: 'When an enemy adjacent to your Akk Dog Follower targets you with an attack, that enemy provokes an Attack of Opportunity from your Akk Dog Follower.'
        },
        'Coordinated Tactics': {
            prerequisite: 'Commanding Officer',
            benefit: 'coordinated-attack-feat',
            featName: 'Coordinated Attack',
            description: 'Each of your followers gains the Coordinated Attack feat when eligible.'
        },
        'Fire at Will': {
            prerequisite: 'Commanding Officer',
            benefit: 'fire-at-will',
            description: 'As a Full-Round Action, you and one follower can each make a ranged attack at -5.'
        },
        'Squad Actions': {
            prerequisite: 'Commanding Officer',
            benefit: 'squad-actions',
            description: 'Enables the Soldier squad action cards for eligible ranged followers.'
        },
        'Punishing Protection': {
            prerequisite: 'Inspire Loyalty',
            benefit: 'punishing-protection',
            description: 'As a Reaction to you being damaged, one of your followers can make an immediate attack against the attacker.'
        },
        'Protector Actions': {
            prerequisite: 'Inspire Loyalty',
            benefit: 'protector-actions',
            description: 'You and your Followers have learned to work together to ensure your safety.'
        },
        'Bodyguard I': {
            prerequisite: 'Attract Minion',
            benefit: 'bodyguard-redirect',
            description: 'Once per turn, redirect an attack to an adjacent minion.'
        },
        'Bodyguard II': {
            prerequisite: 'Bodyguard I',
            benefit: 'bodyguard-defense',
            description: 'Minion gains +half class level to defense when redirecting.'
        },
        'Bodyguard III': {
            prerequisite: 'Bodyguard II',
            benefit: 'bodyguard-counterattack',
            description: 'Minion can counterattack after being hit, defense bonus increases to full class level.'
        },
        'Shelter': {
            prerequisite: 'Attract Minion',
            benefit: 'shelter',
            description: 'Cover bonus to Reflex Defense increased by +2 when adjacent to minion.'
        },
        'Wealth of Allies': {
            prerequisite: 'Attract Minion',
            benefit: 'wealth-of-allies',
            description: 'If a minion is killed, it is replaced by one of the same level after 24 hours.'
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
            description: 'Once per encounter, reduce a minion by 1 condition step and heal them by owner heroic level.'
        }
    };

    static isEnhancementTalent(talentName) {
        return !!this.ENHANCEMENT_TALENTS[talentName];
    }

    static getEnhancementTalents(owner) {
        return Array.from(owner?.items || [])
            .filter(item => item?.type === 'talent' && this.isEnhancementTalent(item.name));
    }

    static _getFixedProfileId(follower) {
        return follower?.flags?.['foundryvtt-swse']?.follower?.fixedFollowerProfileId
            || follower?.system?.npcProfile?.fixedProfileId
            || follower?.system?.progression?.fixedFollowerProfile?.id
            || follower?.flags?.['foundryvtt-swse']?.fixedFollowerProfile?.id
            || follower?.getFlag?.('foundryvtt-swse', 'fixedFollowerProfile')?.id
            || null;
    }

    static _isAkkDogFollower(follower) {
        if (!follower) return false;
        if (this._getFixedProfileId(follower) === AKK_DOG_FIXED_PROFILE_ID) return true;
        const fixedSpecies = follower?.flags?.['foundryvtt-swse']?.follower?.fixedSpeciesName
            || follower?.system?.npcProfile?.speciesType
            || follower?.system?.race
            || follower?.system?.species?.name
            || '';
        const creatureKind = follower?.flags?.['foundryvtt-swse']?.follower?.creatureKind
            || follower?.system?.npcProfile?.creatureKind
            || follower?.system?.progression?.creatureKind
            || '';
        return String(fixedSpecies).toLowerCase() === 'akk dog'
            && String(creatureKind || 'beast').toLowerCase() === 'beast';
    }

    static _matchesEnhancementTarget(follower, enhancement = {}) {
        const targetFilter = String(enhancement?.targetFilter || 'all').toLowerCase();
        if (!targetFilter || targetFilter === 'all' || targetFilter === 'followers') return true;
        if (targetFilter === 'akk-dog' || targetFilter === AKK_DOG_FIXED_PROFILE_ID) return this._isAkkDogFollower(follower);
        return true;
    }

    static _filterFollowersForEnhancement(followers, enhancement = {}) {
        return (followers || []).filter(follower => this._matchesEnhancementTarget(follower, enhancement));
    }

    /**
     * Reconcile owner talent state into current followers and owner flags.
     * Used on world ready to repair actors that gained these talents before hooks were wired.
     *
     * @param {Actor} owner
     * @returns {Promise<void>}
     */
    static async reconcileEnhancementsForOwner(owner) {
        if (!owner || owner.type !== 'character') return;

        const ownedEnhancementTalents = this.getEnhancementTalents(owner);
        const ownedNames = new Set(ownedEnhancementTalents.map(talent => talent.name));

        for (const talent of ownedEnhancementTalents) {
            await this.applyEnhancement(owner, talent, { silent: true });
        }

        await this._removeStaleOwnerEnhancementFlags(owner, ownedNames);
    }

    /**
     * Follower house rule (Shared Follower Benefits): bring EXISTING recruited followers in line with
     * the current setting and the owner's talents. Additive when ON; when OFF or a talent is lost it
     * removes only what this rule previously placed (tracked on the follower), never earned benefits.
     * Followers created later are handled at creation (FollowerCreator), which uses the same rules module.
     *
     * @param {Actor} owner
     */
    static async reconcileSharedBenefitsForOwner(owner) {
        if (!owner || !['character', 'droid'].includes(owner.type)) return;
        const shared = followerSharedBenefitsEnabled();
        const ownedNames = ownedRecruitingTalentNames(owner.items);

        for (const follower of FollowerCreator.getFollowers(owner)) {
            const recruiter = follower.flags?.['foundryvtt-swse']?.follower?.grantingTalent
                ?? follower.system?.progression?.grantingTalentName
                ?? follower.system?.npcProfile?.owner?.talent?.name ?? null;
            if (!RECRUITING_TALENTS.includes(recruiter)) continue; // Akk Dog, minions, etc. are outside the rule

            const skillState = new Set();
            for (const name of ['Perception', 'Stealth']) {
                const key = await resolveSkillKey(name);
                if (key && follower.system?.skills?.[key]?.trained === true) skillState.add(name);
            }
            const feats = Array.from(follower.items || []).filter(item => item.type === 'feat');
            const recorded = follower.flags?.['foundryvtt-swse']?.follower?.houseRuleShared || {};
            const plan = planSharedBenefitReconcile({
                shared, ownedTalentNames: ownedNames, followerFeatNames: feats.map(item => item.name),
                followerTrainedSkillNames: [...skillState], recorded,
            });
            if (!plan.addFeats.length && !plan.removeFeats.length && !plan.addSkills.length && !plan.removeSkills.length
                && JSON.stringify(plan.record) === JSON.stringify({ feats: recorded.feats || [], skills: recorded.skills || [] })) continue;

            const meta = { source: 'follower-house-rule-shared', talentName: recruiter, grantedAt: Date.now() };
            for (const featName of plan.addFeats) await FollowerCreator._addFeatByName(follower, featName, meta);
            const removeIds = feats.filter(item => plan.removeFeats.includes(item.name)).map(item => item.id);
            if (removeIds.length) await ActorEngine.deleteEmbeddedDocuments(follower, 'Item', removeIds, { source: 'FollowerManager.reconcileSharedBenefits' });
            for (const skillName of plan.addSkills) await FollowerCreator._trainSkill(follower, skillName);
            for (const skillName of plan.removeSkills) {
                const key = await resolveSkillKey(skillName);
                if (key) await ActorEngine.updateActor(follower, { [`system.skills.${key}.trained`]: false }, { source: 'FollowerManager.reconcileSharedBenefits' });
            }
            if (!sameData(plan.record, follower.flags?.['foundryvtt-swse']?.follower?.houseRuleShared)) {
                await ActorEngine.updateActor(follower, { 'flags.foundryvtt-swse.follower.houseRuleShared': plan.record }, { source: 'FollowerManager.reconcileSharedBenefits' });
            }
        }
    }

    /**
     * Apply all owner follower-enhancement talents to a newly created follower.
     * This is the critical future-follower path: talents chosen before follower creation
     * still affect followers created later.
     *
     * @param {Actor} owner
     * @param {Actor} follower
     * @param {Object} options
     * @returns {Promise<void>}
     */
    static async applyExistingEnhancementsToFollower(owner, follower, options = {}) {
        if (!owner || !follower) return;

        for (const talent of this.getEnhancementTalents(owner)) {
            await this.applyEnhancement(owner, talent, {
                ...options,
                targetFollower: follower,
                silent: options.silent ?? true
            });
        }
    }

    /**
     * Apply enhancement talent to followers.
     *
     * @param {Actor} owner - The owner of the followers
     * @param {Item} talent - The enhancement talent being added
     * @param {Object} options
     */
    static async applyEnhancement(owner, talent, options = {}) {
        const enhancement = this.ENHANCEMENT_TALENTS[talent?.name];
        if (!owner || !enhancement) return;

        const candidateFollowers = options.targetFollower
            ? [options.targetFollower].filter(Boolean)
            : FollowerCreator.getFollowers(owner);
        const followers = this._filterFollowersForEnhancement(candidateFollowers, enhancement);

        // When applying already-owned enhancements to a newly created follower,
        // target-filtered talents must not mark or mutate the wrong follower.
        if (options.targetFollower && candidateFollowers.length > 0 && followers.length === 0) {
            return;
        }

        switch (enhancement.benefit) {
            case 'point-blank-shot':
            case 'toughness-feat':
            case 'coordinated-attack-feat':
                await this.addFeatToAllFollowers(followers, enhancement.featName, talent, owner, options);
                if (!options.silent && followers.length > 0) {
                    ui.notifications.info(`All followers gained ${enhancement.featName}!`);
                }
                break;

            case 'akk-dog-feat':
                await this.addFeatToAllFollowers(followers, enhancement.featName, talent, owner, options);
                if (!options.silent) {
                    if (followers.length > 0) {
                        ui.notifications.info(`Your Akk Dog Follower gained ${enhancement.featName}!`);
                    } else if (!options.targetFollower) {
                        ui.notifications.info(`${talent.name} will apply when you create or link your Akk Dog Follower.`);
                    }
                }
                break;

            case 'speed-bonus':
                await this.addSpeedBonusToFollowers(owner, followers, enhancement.speedBonus, talent, options);
                break;

            case 'reconnaissance-actions':
            case 'protector-actions':
            case 'punishing-protection':
            case 'fire-at-will':
            case 'squad-actions':
            case 'bodyguard-redirect':
            case 'bodyguard-defense':
            case 'bodyguard-counterattack':
            case 'shelter':
            case 'wealth-of-allies':
            case 'shared-notoriety':
            case 'frighten':
            case 'fear-me':
            case 'akk-dog-actions':
            case 'akk-dog-protective-reaction':
                // These are tactical abilities that don't directly mutate follower stats.
                // The record lists every follower the talent reaches, also when only one new follower is being set up.
                await this.addTacticalAbility(owner, talent, enhancement, {
                    ...options,
                    targetFollowers: options.targetFollower
                        ? [...this._filterFollowersForEnhancement(FollowerCreator.getFollowers(owner), enhancement), ...followers]
                        : followers
                });
                break;
        }
    }

    /**
     * Add a feat to all target followers.
     * @private
     */
    static async addFeatToAllFollowers(followers, featName, sourceTalent = null, owner = null, options = {}) {
        for (const follower of followers || []) {
            await this.addFeatToFollower(follower, featName, sourceTalent, owner, options);
        }
    }

    /**
     * Add a feat to one follower with provenance.
     * Existing feats are never duplicated; if the follower already has the feat from
     * another source, that natural/progression feat is left untouched.
     *
     * @private
     */
    static async addFeatToFollower(follower, featName, sourceTalent = null, owner = null, options = {}) {
        if (!follower || !featName) return false;

        const hasFeat = Array.from(follower.items || []).some(item => item.type === 'feat' && item.name === featName);
        if (hasFeat) return false;

        const featDoc = await FeatRegistry.getDocumentByName?.(featName);
        if (!featDoc) {
            swseLogger.warn(`[FollowerManager] Feat not found for follower enhancement: ${featName}`);
            return false;
        }

        const featData = featDoc.toObject();
        const grantPayload = {
            source: 'follower-enhancement',
            ownerId: owner?.id ?? null,
            ownerName: owner?.name ?? null,
            followerId: follower.id,
            talentName: sourceTalent?.name ?? null,
            talentItemId: sourceTalent?.id ?? null,
            grantedAt: Date.now()
        };

        featData.flags = {
            ...(featData.flags || {}),
            'foundryvtt-swse': {
                ...(featData.flags?.['foundryvtt-swse'] || {}),
                grantedByTalent: grantPayload,
                followerEnhancement: true
            }
        };

        await ActorEngine.createEmbeddedDocuments(follower, 'Item', [featData], {
            source: 'FollowerManager.addFeatToFollower',
            meta: { guardKey: 'follower-enhancement-feat-grant' }
        });

        if (!options.silent) {
            ui.notifications.info(`${follower.name} gained ${featName} from ${sourceTalent?.name ?? 'a follower enhancement'}.`);
        }

        return true;
    }

    /**
     * Add speed bonus to owner flags for use by combat/action UI.
     * @private
     */
    static async addSpeedBonusToFollowers(owner, followers, bonus, talent = null, options = {}) {
        const current = owner.getFlag('foundryvtt-swse', 'followerSpeedBonuses') || {};
        const key = talent?.name || 'Get Into Position';
        if (current[key] === bonus) return;
        await ActorEngine.updateActor(owner, {
            'flags.foundryvtt-swse.followerSpeedBonuses': { ...copyData(current), [key]: bonus }
        }, { source: 'FollowerManager.addSpeedBonusToFollowers' });

        if (!options.silent) {
            ui.notifications.info(`You can now use ${key} to move a follower +${bonus} squares.`);
        }
    }

    /**
     * Add tactical ability to owner flags.
     * @private
     */
    static async addTacticalAbility(owner, talent, enhancement, options = {}) {
        const currentAbilities = owner.getFlag('foundryvtt-swse', 'followerTacticalAbilities') || [];
        const tacticalAbilities = currentAbilities.includes(talent.name) ? [...currentAbilities] : [...currentAbilities, talent.name];

        const currentDetails = owner.getFlag('foundryvtt-swse', 'followerTacticalAbilityDetails') || {};
        const details = copyData(currentDetails);
        const existing = details[talent.name] || {};
        details[talent.name] = {
            ...existing,
            talentName: talent.name,
            talentItemId: talent.id ?? existing.talentItemId ?? null,
            benefit: enhancement?.benefit || existing.benefit || null,
            targetFilter: enhancement?.targetFilter || existing.targetFilter || 'all',
            targetFollowerIds: [...new Set((options.targetFollowers || []).map(follower => follower.id).filter(Boolean))].sort(),
            tacticalActions: Array.isArray(enhancement?.tacticalActions) ? copyData(enhancement.tacticalActions) : [],
            description: enhancement?.description || existing.description || '',
            grantedAt: existing.grantedAt || Date.now()
        };
        // Follower order carries no meaning; a record saved in another order is the same record.
        const stored = existing.targetFollowerIds ? { ...existing, targetFollowerIds: [...existing.targetFollowerIds].sort() } : existing;
        if (tacticalAbilities.length === currentAbilities.length && sameData(details[talent.name], stored)) return;

        // ADDENDUM — both flags are one logical "grant a tactical ability"
        // action; write them in a single governed call rather than two
        // separately-persisted setFlag() calls that could leave the ability
        // name listed with no matching detail record (or vice versa) if one
        // write succeeded and the other failed.
        await ActorEngine.updateActor(owner, {
            'flags.foundryvtt-swse.followerTacticalAbilities': tacticalAbilities,
            'flags.foundryvtt-swse.followerTacticalAbilityDetails': details
        }, { source: 'FollowerManager.addTacticalAbility' });

        if (!options.silent) {
            ui.notifications.info(`Gained tactical ability: ${talent.name}!`);
        }
    }

    /**
     * Remove enhancement when talent is removed.
     * Only removes manager-granted feats; natural/progression feats stay intact.
     *
     * @param {Actor} owner - The owner of the followers
     * @param {Item} talent - The enhancement talent being removed
     */
    static async removeEnhancement(owner, talent) {
        const enhancement = this.ENHANCEMENT_TALENTS[talent?.name];
        if (!owner || !enhancement) return;

        const followers = FollowerCreator.getFollowers(owner);

        switch (enhancement.benefit) {
            case 'point-blank-shot':
            case 'toughness-feat':
            case 'coordinated-attack-feat':
            case 'akk-dog-feat': {
                const targetFollowers = this._filterFollowersForEnhancement(followers, enhancement);
                await this.removeFeatFromAllFollowers(targetFollowers, enhancement.featName, talent, owner);
                break;
            }

            case 'speed-bonus': {
                const current = owner.getFlag('foundryvtt-swse', 'followerSpeedBonuses') || {};
                if (!(talent.name in current)) break;
                const next = copyData(current);
                delete next[talent.name];
                await ActorEngine.updateActor(owner, {
                    'flags.foundryvtt-swse.followerSpeedBonuses': objectFlagUpdate(current, next)
                }, { source: 'FollowerManager.removeEnhancement.speedBonus' });
                break;
            }

            case 'reconnaissance-actions':
            case 'protector-actions':
            case 'punishing-protection':
            case 'fire-at-will':
            case 'squad-actions':
            case 'bodyguard-redirect':
            case 'bodyguard-defense':
            case 'bodyguard-counterattack':
            case 'shelter':
            case 'wealth-of-allies':
            case 'shared-notoriety':
            case 'frighten':
            case 'fear-me':
            case 'akk-dog-actions':
            case 'akk-dog-protective-reaction': {
                const tacticalAbilities = owner.getFlag('foundryvtt-swse', 'followerTacticalAbilities') || [];
                const nextAbilities = tacticalAbilities.filter(name => name !== talent.name);
                const currentDetails = owner.getFlag('foundryvtt-swse', 'followerTacticalAbilityDetails') || {};
                if (nextAbilities.length === tacticalAbilities.length && !(talent.name in currentDetails)) break;
                const details = copyData(currentDetails);
                delete details[talent.name];

                // ADDENDUM — one governed call for both projections of
                // "remove this tactical ability," same reasoning as
                // addTacticalAbility above.
                await ActorEngine.updateActor(owner, {
                    'flags.foundryvtt-swse.followerTacticalAbilities': nextAbilities,
                    'flags.foundryvtt-swse.followerTacticalAbilityDetails': objectFlagUpdate(currentDetails, details)
                }, { source: 'FollowerManager.removeEnhancement.tacticalAbility' });
                break;
            }
        }
    }

    /**
     * Remove manager-granted feats from all followers.
     * @private
     */
    static async removeFeatFromAllFollowers(followers, featName, sourceTalent = null, owner = null) {
        for (const follower of followers || []) {
            const toDelete = Array.from(follower.items || [])
                .filter(item => item.type === 'feat' && item.name === featName)
                .filter(item => this._wasGrantedByEnhancement(item, sourceTalent, owner))
                .map(item => item.id);

            if (toDelete.length) {
                await ActorEngine.deleteEmbeddedDocuments(follower, 'Item', toDelete, {
                    source: 'FollowerManager.removeFeatFromAllFollowers',
                    meta: { guardKey: 'follower-enhancement-feat-removal' }
                });
            }
        }
    }

    static _wasGrantedByEnhancement(item, sourceTalent = null, owner = null) {
        const grant = item?.flags?.['foundryvtt-swse']?.grantedByTalent;
        if (!grant || grant.source !== 'follower-enhancement') return false;

        if (sourceTalent?.id && grant.talentItemId && grant.talentItemId !== sourceTalent.id) return false;
        if (sourceTalent?.name && grant.talentName && grant.talentName !== sourceTalent.name) return false;
        if (owner?.id && grant.ownerId && grant.ownerId !== owner.id) return false;

        return true;
    }

    static async _removeStaleOwnerEnhancementFlags(owner, ownedNames) {
        const currentSpeed = owner.getFlag('foundryvtt-swse', 'followerSpeedBonuses') || {};
        const speedBonuses = copyData(currentSpeed);
        let speedChanged = false;
        for (const key of Object.keys(speedBonuses)) {
            if (this.isEnhancementTalent(key) && !ownedNames.has(key)) {
                delete speedBonuses[key];
                speedChanged = true;
            }
        }

        const tacticalAbilities = owner.getFlag('foundryvtt-swse', 'followerTacticalAbilities') || [];
        const nextTacticalAbilities = tacticalAbilities.filter(name => !this.isEnhancementTalent(name) || ownedNames.has(name));
        const tacticalAbilitiesChanged = nextTacticalAbilities.length !== tacticalAbilities.length;

        const currentDetails = owner.getFlag('foundryvtt-swse', 'followerTacticalAbilityDetails') || {};
        const details = copyData(currentDetails);
        let detailsChanged = false;
        for (const key of Object.keys(details)) {
            if (this.isEnhancementTalent(key) && !ownedNames.has(key)) {
                delete details[key];
                detailsChanged = true;
            }
        }

        // ADDENDUM — collect every changed projection into ONE governed
        // call instead of up to three independently-persisted setFlag()
        // calls.
        const updates = {};
        if (speedChanged) updates['flags.foundryvtt-swse.followerSpeedBonuses'] = objectFlagUpdate(currentSpeed, speedBonuses);
        if (tacticalAbilitiesChanged) updates['flags.foundryvtt-swse.followerTacticalAbilities'] = nextTacticalAbilities;
        if (detailsChanged) updates['flags.foundryvtt-swse.followerTacticalAbilityDetails'] = objectFlagUpdate(currentDetails, details);

        if (Object.keys(updates).length > 0) {
            await ActorEngine.updateActor(owner, updates, { source: 'FollowerManager.removeStaleOwnerEnhancementFlags' });
        }
    }

    /**
     * Update follower stats when owner levels up.
     * Kept for legacy callers; the main level-up path uses FollowerCreator.updateFollowersForLevelUp.
     *
     * @param {Actor} owner - The owner actor
     */
    static async updateFollowerStats(owner) {
        await FollowerCreator.updateFollowersForLevelUp(owner);
    }

    /**
     * Get follower count for a specific talent.
     *
     * @param {Actor} owner - The owner actor
     * @param {string} talentName - The name of the talent
     * @returns {number} Number of followers from this talent
     */
    static getFollowerCountForTalent(owner, talentName) {
        const followers = owner.getFlag('foundryvtt-swse', 'followers') || [];
        return followers.filter(f => f.talent === talentName).length;
    }

    /**
     * Check if actor can create more followers with a talent.
     *
     * @param {Actor} owner - The owner actor
     * @param {string} talentName - The name of the talent
     * @param {number} maxCount - Maximum followers allowed
     * @returns {boolean} True if can create more followers
     */
    static canCreateMoreFollowers(owner, talentName, maxCount) {
        const currentCount = this.getFollowerCountForTalent(owner, talentName);
        return currentCount < maxCount;
    }

    /**
     * Get all enhancement talents that affect a follower.
     *
     * @param {Actor} follower - The follower actor
     * @returns {Array<Item>} Array of enhancement talents
     */
    static getFollowerEnhancements(follower) {
        const ownerFlags = follower.flags?.['foundryvtt-swse']?.follower;
        if (!ownerFlags) return [];

        const owner = game.actors.get(ownerFlags.ownerId);
        if (!owner) return [];

        return this.getEnhancementTalents(owner);
    }
}
