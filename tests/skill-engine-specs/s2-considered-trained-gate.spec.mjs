// Skill Engine Stage A — failure-first spec S2 (considered-trained at the trained-only permission gate).
// Contract requirement SE-R3: one training authority decides "trained" for every consumer (the same answer as the derived skill row).
// Today the canonical gate (SkillEnforcementEngine -> trainingRule) reads the raw system.skills[key].trained flag only. It ignores the
// derived row's trained state and the `isTrained` that rollSkill() passes in, so a character that is considered trained in a trained-only
// skill (a talent grant, Logic Upgrade, or ranked mode) is refused the check. NOT in the rolling suite; non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.CONFIG = globalThis.CONFIG ?? {};
globalThis.CONFIG.SWSE = { ...(globalThis.CONFIG.SWSE ?? {}), skills: { ...(globalThis.CONFIG.SWSE?.skills ?? {}), useTheForce: { label: 'Use the Force', untrained: false } } };
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');

const actor = (rawTrained, derivedTrained) => ({ id: 'a', system: { skills: { useTheForce: { trained: rawTrained } }, derived: { skills: { useTheForce: { trained: derivedTrained } } } } });
assert.equal(SkillEnforcementEngine.evaluate({ actor: actor(false, false), skillKey: 'useTheForce', context: { isTrained: false } }).allowed, false, 'precondition: untrained character is refused a trained-only skill');
assert.equal(SkillEnforcementEngine.evaluate({ actor: actor(true, true), skillKey: 'useTheForce', context: { isTrained: true } }).allowed, true, 'precondition: trained character is allowed');
assert.equal(SkillEnforcementEngine.evaluate({ actor: actor(false, true), skillKey: 'useTheForce', context: { isTrained: true } }).allowed, true, 'considered trained (derived trained, isTrained passed) is allowed the trained-only check (SE-R3)');
console.log('S2 considered-trained gate OK');
