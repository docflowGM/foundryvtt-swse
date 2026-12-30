import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// D-07: the manifest status is display metadata (GM house-rule surface, config summary). A key may only claim 'wired' when a live runtime path reads it.
// These keys were verified (2026-12-05) to have NO live reader: either no reader at all, or readers only inside the dormant
// HouseruleMechanics hub chain (houserule-healing*.js / houserule-actor-enhancements.js), whose initialize() has no caller.
// This test pins metadata truth only; it does not activate any mechanic.
const { HOUSERULE_MANIFEST } = await import('../scripts/houserules/houserules-manifest.js');
const status = new Map(HOUSERULE_MANIFEST.map((e) => [e.key, e.status]));
const noReader = ['allowAbilityReroll', 'allowDroidDestiny', 'republicCloneAbilityAllocation', 'initiativeRolePriority', 'weaponsOperatorsRollInit', 'allowDroidFollowerSizeChoice'];
const dormantHub = ['healingSkillEnabled', 'firstAidEnabled', 'firstAidHealingType', 'firstAidFixedAmount', 'longTermCareEnabled', 'longTermCareHealing', 'longTermCareFixedAmount', 'longTermCareMultipleTargets', 'performSurgeryEnabled', 'performSurgeryHealing', 'performSurgeryFixedAmount', 'surgeryFailureDamage', 'revivifyEnabled', 'criticalCareEnabled', 'criticalCareHealing', 'criticalCareFixedAmount'];
// Wave 20 R5 healing restore group: these four per-use gates now have a live console consumer (GMCombatRecoveryService) and say 'partial'.
const restoredGates = ['firstAidEnabled', 'longTermCareEnabled', 'performSurgeryEnabled', 'revivifyEnabled'];
for (const k of restoredGates) assert.equal(status.get(k), 'partial', `${k} gates a live console workflow`);
for (const k of [...noReader, ...dormantHub].filter((x) => !restoredGates.includes(x))) {
  assert.ok(status.has(k), `${k} missing from manifest`);
  assert.equal(status.get(k), 'unwired', `${k} has no live runtime reader and must not claim '${status.get(k)}'`);
}
// Recovery keys read by the live GM combat recovery service / RecoveryMechanics stay wired.
for (const k of ['recoveryHPType', 'recoveryVitality', 'customRecoveryHP']) assert.equal(status.get(k), 'wired', `${k} is live`);
// Owner decision 2026-12-30: these three are only PARTLY live (GM console path works; the automatic rest/update hooks never register), so they say 'partial'.
for (const k of ['recoveryEnabled', 'recoveryRequiresFullRest', 'statusEffectsEnabled']) assert.equal(status.get(k), 'partial', `${k} is partly live (GM console only)`);

// Liveness audit (2026-12-29, post-1294/wave20/houserule-liveness-audit.md): every setting below has no reachable reader today, so the manifest must not claim wired/partial. Metadata truth only; no mechanic is activated, hidden or retired.
const auditedDead = ["abilityScoreMethod", "allowAbilityReroll", "allowDroidDestiny", "allowDroidFollowerSizeChoice", "allowHumanFollowerNormalBonus", "allowPlayersNonheroic", "allowSuiteReselection", "autoApplyFromConditionTrack", "autoRemoveOnRest", "bannedSpecies", "blockMechanicalAlternative", "characterCreation", "conditionTrackAutoApply", "conditionTrackCap", "conditionTrackEnabled", "conditionTrackProgression", "conditionTrackStartDamage", "conditionTrackVariant", "criticalCareEnabled", "criticalCareFixedAmount", "criticalCareHealing", "criticalHitVariant", "darkInspirationEnabled", "darkSidePowerIncreaseScore", "darkSideTemptation", "deathSaveDC", "deathSystem", "diagonalMovement", "droidPointBuyPool", "enableEmergencyPatch", "enableFollowerBackgrounds", "enableGlancingHit", "enableLastGrasp", "enableSubsystemRepairCost", "feintSkill", "firstAidEnabled", "firstAidFixedAmount", "firstAidHealingType", "forcePointRecovery", "forceSensitiveJediOnly", "grappleDCBonus", "grappleEnabled", "grappleVariant", "groupDeflectBlock", "healingSkillEnabled", "houserulePreset", "initiativeRolePriority", "knowledgeSkillMode", "limitMoveObjectDamage", "longTermCareEnabled", "longTermCareFixedAmount", "longTermCareHealing", "longTermCareMultipleTargets", "multiclassBonusChoice", "performSurgeryEnabled", "performSurgeryFixedAmount", "performSurgeryHealing", "prestigeClassSkillPolicy", "recoveryTiming", "republicCloneAbilityAllocation", "retrainingEnabled", "revivifyEnabled", "revivifyWindow", "skillFocusActivationLevel", "skillFocusRestriction", "skillFocusVariant", "skillRankClassSkillPolicy", "skillTrainingCap", "skillTrainingEnabled", "spaceInitiativeSystem", "statusEffectDurationTracking", "surgeryFailureDamage", "talentDoubleLevels", "talentTreeRestriction", "trainingCostScale", "trainingPointsPerLevel", "trainingPointsPerRest", "trainingRequiresTrainer", "weaponRangeReduction", "weaponsOperatorsRollInit"];
for (const k of auditedDead.filter((x) => !restoredGates.includes(x))) {
  assert.ok(status.has(k), `${k} missing from manifest`);
  assert.equal(status.get(k), 'unwired', `${k} has no reachable reader and must not claim '${status.get(k)}'`);
}
console.log('houserule-manifest-status-truth OK');
// Wave 20 R5: autoRemoveOnRest now has a real consumer (StatusEffectsMechanics.registerRestRemoval, called from actor-hooks.js); see tests/houserule-auto-remove-on-rest.test.mjs.
assert.equal(status.get('autoRemoveOnRest'), 'wired');
