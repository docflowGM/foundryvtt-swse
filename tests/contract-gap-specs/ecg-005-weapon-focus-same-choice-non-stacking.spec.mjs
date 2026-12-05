// ECG-005 failure-first SPECIFICATION (general architectural workstream; not a rolling-suite file until the consumer change lands).
// Owner ruling 2026-12-05: Weapon Focus (Core Rulebook p.89) may be repeated only for different weapons/groups and its benefits do not
// stack. Acquisition already rejects a same-choice duplicate (FeatChoiceResolver.isDuplicateChoice), but the CALCULATION must also give
// at most +1 when duplicate records reach the engine (GM grant, import, unexpected item state). Do NOT change global untyped stacking:
// dedupe by canonical feat identity + selected-choice key at the contribution boundary (CombatOptionResolver roll-path modifier reader
// and the legacy ScopedCombatFeatResolver branch together).
// Expected today: FAILS at "two same-choice records => +1" (+2 is applied). Guard: tests/feat-ecg005-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/core-attack-option-runtime-patches.js')).registerCoreAttackOptionRuntimePatches();
(await import('/systems/foundryvtt-swse/scripts/engine/feats/combat-feat-damage-runtime-patches.js')).registerCombatFeatDamageRuntimePatches();

let seq = 0;
const wf = (choice, { legacy = false } = {}) => { const f = P.packFeat('Weapon Focus'); f.system.selectedChoice = choice; if (legacy) delete f.system.abilityMeta; f.id = `wf${seq++}`; return f; };
const atk = (feats, w) => { const r = P.math.resolveAttackBonus(P.makeActor({ feats }), w, null, {}); return Number(r?.total ?? r); };
const pistol = P.ranged({ weaponGroup: 'Pistols' });
const rifle = P.ranged({ weaponGroup: 'Rifles', proficiency: 'rifles', damage: '3d8', name: 'Blaster Rifle' });
const base = atk([], pistol); const baseRifle = atk([], rifle);

assert.equal(atk([wf('Pistols'), wf('Pistols')], pistol), base + 1, 'two same-choice records => +1');
assert.equal(atk([wf('Pistols'), wf('Pistols'), wf('Pistols')], pistol), base + 1, 'three same-choice records => +1');
assert.equal(atk([wf('Pistols'), wf('Pistols', { legacy: true })], pistol), base + 1, 'data-driven + legacy copy of the same choice => +1');
assert.equal(atk([wf('Pistols'), wf('pistols')], pistol), base + 1, 'choice keys compare canonically (case)');
// Unchanged behavior that must be preserved:
assert.equal(atk([wf('Pistols')], pistol), base + 1, 'single selection +1');
assert.equal(atk([wf('Pistols'), wf('Rifles')], pistol), base + 1, 'different selections stay independent (pistol)');
assert.equal(atk([wf('Pistols'), wf('Rifles')], rifle), baseRifle + 1, 'different selections stay independent (rifle)');
assert.equal(atk([wf('Pistols'), wf('Pistols')], rifle), baseRifle, 'no bonus off-choice');
console.log('ECG-005 Weapon Focus same-choice non-stacking specification satisfied');
