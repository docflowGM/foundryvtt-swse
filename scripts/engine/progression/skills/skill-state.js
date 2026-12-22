/**
 * SKILL STATE
 * Manages trained skills state stored in actor.system.progression.trainedSkills
 *
 * Tracks which skills have been trained through progression (not miscmod).
 */

import { backgroundClassSkillKeys } from "/systems/foundryvtt-swse/scripts/engine/progression/backgrounds/background-class-skills.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
// F-ACT-001: late-bound ActorEngine. A static import here closes the 13-file derived-calculator/ModifierEngine/ActorEngine import cycle; every use is
// inside an async method, so the module is resolved on first write instead (ES module cache: one load).
const getActorEngine = async () => (await import("/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js")).ActorEngine;

export const SkillState = {

    /**
     * Get all trained skills for an actor
     */
    getTrainedSkills(actor) {
        return actor.system.progression?.trainedSkills || {};
    },

    /**
     * Get trained skill names as array
     */
    getTrainedSkillNames(actor) {
        const trained = this.getTrainedSkills(actor);
        return Object.keys(trained).filter(skill => trained[skill] === true);
    },

    /**
     * Check if a skill is trained
     */
    isTrained(actor, skillName) {
        const trained = this.getTrainedSkills(actor);
        return trained[skillName] === true;
    },

    /**
     * Add a trained skill
     */
    async addTrained(actor, skillName) {
        if (!skillName) {return false;}

        const trained = this.getTrainedSkills(actor);
        if (trained[skillName] === true) {
            return false; // Already trained
        }

        trained[skillName] = true;

        // PHASE 3: Route through ActorEngine
        await (await getActorEngine()).updateActor(actor, {
            'system.progression.trainedSkills': trained
        });

        SWSELogger.log(`Trained skill: ${skillName}`);
        return true;
    },

    /**
     * Remove a trained skill
     */
    async removeTrained(actor, skillName) {
        if (!skillName) {return false;}

        const trained = this.getTrainedSkills(actor);
        if (!trained[skillName]) {
            return false; // Not trained
        }

        delete trained[skillName];

        // PHASE 3: Route through ActorEngine
        await (await getActorEngine()).updateActor(actor, {
            'system.progression.trainedSkills': trained
        });

        SWSELogger.log(`Untrained skill: ${skillName}`);
        return true;
    },

    /**
     * Add multiple trained skills
     */
    async addMultiple(actor, skillNames) {
        if (!Array.isArray(skillNames)) {return [];}

        const results = [];
        for (const skillName of skillNames) {
            const result = await this.addTrained(actor, skillName);
            results.push({ skill: skillName, trained: result });
        }

        return results;
    },

    /**
     * Get count of trained skills
     */
    getCount(actor) {
        return this.getTrainedSkillNames(actor).length;
    },

    /**
     * Get background-granted class skills (canonicalized skill keys)
     * Safe accessor: returns empty array if not present
     */
    getBackgroundClassSkills(actor) {
        const flags = actor?.flags?.['foundryvtt-swse'] || {};
        return backgroundClassSkillKeys({ classSkills: flags.backgroundClassSkills, ledger: flags.backgroundLedger }, { saved: true });
    },

    /**
     * Get ranks for a skill (ranked mode)
     * Returns 0 if skill has no ranks
     *
     * @param {Actor} actor - The actor
     * @param {string} skillKey - Skill key
     * @returns {number} - Current rank count
     */
    getRanks(actor, skillKey) {
        if (!actor || !skillKey) {return 0;}
        return (actor.system?.skills?.[skillKey]?.ranks) || 0;
    },

    /**
     * Derive trained status from ranks (ranked mode only)
     * A skill is trained if it has at least 1 rank
     *
     * @param {Actor} actor - The actor
     * @param {string} skillKey - Skill key
     * @returns {boolean} - True if ranks >= 1
     */
    isTrainedFromRanks(actor, skillKey) {
        const ranks = this.getRanks(actor, skillKey);
        return ranks >= 1;
    },

    /**
     * Clear all trained skills
     */
    async clear(actor) {
        // PHASE 3: Route through ActorEngine
        await (await getActorEngine()).updateActor(actor, {
            'system.progression.trainedSkills': {}
        });

        SWSELogger.log('Cleared all trained skills');
    },

    /**
     * Normalize trained skills state
     */
    normalize(state) {
        if (!state) {return {};}
        if (typeof state !== 'object') {return {};}

        const normalized = {};
        for (const [skillName, trained] of Object.entries(state)) {
            if (trained === true || trained === 'true' || trained === 1) {
                normalized[String(skillName).trim()] = true;
            }
        }

        return normalized;
    }
};

export default SkillState;
