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
for (const k of [...noReader, ...dormantHub]) {
  assert.ok(status.has(k), `${k} missing from manifest`);
  assert.equal(status.get(k), 'unwired', `${k} has no live runtime reader and must not claim '${status.get(k)}'`);
}
// Recovery keys read by the live GM combat recovery service / RecoveryMechanics stay wired.
for (const k of ['recoveryEnabled', 'recoveryRequiresFullRest', 'recoveryHPType', 'recoveryVitality', 'customRecoveryHP']) assert.equal(status.get(k), 'wired', `${k} is live`);
console.log('houserule-manifest-status-truth OK');
