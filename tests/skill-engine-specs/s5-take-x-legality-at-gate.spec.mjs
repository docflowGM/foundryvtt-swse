// Skill Engine — failure-first spec S5 (Take 10 / Take 20 legality at the canonical permission gate; AUD-RQ-SKL-001 ruling).
// Owner ruling 2026-12-08 from Core Rulebook p.60 (Take 10) and p.77 (Use the Force, Special): Take 10 is not allowed when threatened,
// distracted or rushed, or when using a skill untrained, unless a specific published rule makes an exception. Use the Force checks may
// take 10 under those normal conditions; Use the Force may never take 20. Circumstances may be player- or GM-declared (Hybrid Tabletop
// Adjudication Policy). Today the gate (SkillEnforcementEngine) does not decide Take X at all; rollSkill() accepts any requested mode.
// NOT in the rolling suite: guarded by tests/skill-engine-stage-a-specs-are-failure-first.test.mjs. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
// Use the Force may be checked untrained (Core Table 4-2, with Force Sensitivity), so an untrained refusal below is about Take 10 only.
globalThis.CONFIG = globalThis.CONFIG ?? {};
globalThis.CONFIG.SWSE = { ...(globalThis.CONFIG.SWSE ?? {}), skills: { ...(globalThis.CONFIG.SWSE?.skills ?? {}), useTheForce: { label: 'Use the Force', untrained: true } } };
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');

const actor = (trained) => ({ id: 'a', system: { skills: { useTheForce: { trained } }, derived: { skills: { useTheForce: { trained } } } } });
const fact = (value) => ({ value, provenance: 'player-declared' });
const gate = (a, actionType, facts = {}) => SkillEnforcementEngine.evaluate({ actor: a, skillKey: 'useTheForce', actionType, context: { isTrained: a.system.skills.useTheForce.trained, facts } }).allowed;

assert.equal(gate(actor(true), 'check'), true, 'precondition: a trained character may make a Use the Force check');
assert.equal(gate(actor(true), 'take10'), true, 'Use the Force may take 10 under normal conditions (Core p.77; no blanket restriction)');
assert.equal(gate(actor(true), 'take10', { threatened: fact(true) }), false, 'Take 10 is refused while threatened (Core p.60)');
assert.equal(gate(actor(true), 'take10', { distracted: fact(true) }), false, 'Take 10 is refused while distracted (Core p.60)');
assert.equal(gate(actor(true), 'take10', { rushed: fact(true) }), false, 'Take 10 is refused while rushed (Core p.60)');
assert.equal(gate(actor(false), 'take10'), false, 'Take 10 is refused for an untrained skill use (Core p.60)');
assert.equal(gate(actor(true), 'take20'), false, 'Use the Force may never take 20 (Core p.77)');
console.log('S5 Take X legality OK');
