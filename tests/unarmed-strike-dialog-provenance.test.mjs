import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// The attack dialog's combat corrections must not alter the authenticated virtual unarmed strike.
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {} };
const notes = { error: [], warn: [], info: [] };
globalThis.ui = { notifications: { warn: (m) => notes.warn.push(m), info: (m) => notes.info.push(m), error: (m) => notes.error.push(m) } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };

const F = await import('./helpers/ready-weapon-fixture.mjs');
const { SpeciesRegistry } = await F.installReadinessEnvironment();
const A_ = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js');
const FS = await import('/systems/foundryvtt-swse/scripts/engine/combat/fire-state-store.js');
const CR = await import('/systems/foundryvtt-swse/scripts/engine/equipment/combat-readiness.js');
const J = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-transaction-journal.js');
const { fingerprintIntent } = await import('/systems/foundryvtt-swse/scripts/engine/equipment/intent-fingerprint.js');
const Unarmed = await import('/systems/foundryvtt-swse/scripts/engine/combat/unarmed-attack-helper.js');
const { AmmoSystem } = await import('/systems/foundryvtt-swse/scripts/engine/inventory/ammo-system.js');
const { RollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');

let n = 0;
const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const ab = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
const col = (list) => { const a = [...list]; a.get = (id) => a.find((i) => i.id === id); a.filter = Array.prototype.filter.bind(a); return a; };
const PROF = ['Weapon Proficiency (Pistols)', 'Weapon Proficiency (Simple Weapons)', 'Weapon Proficiency (Advanced Melee Weapons)'].map((name, i) => ({ id: `pf${i}`, type: 'feat', name, flags: {}, system: {} }));
const makeActor = (weapons, extra = {}) => {
  const actor = {
    id: 'a1', name: 'Tester', type: 'character', flags: { 'foundryvtt-swse': {} }, effects: [], getFlag() { return undefined; }, getRollData() { return {}; },
    items: col([...PROF, ...weapons]),
    system: { species: 'Human', size: 'Medium', bab: 6, level: 6, attributes: { str: ab(3), dex: ab(4), con: ab(0), int: ab(0), wis: ab(0), cha: ab(0) }, abilities: {}, skills: {}, derived: {}, forcePoints: { value: 1, max: 5 }, weaponProficiencies: ['pistols', 'simple', 'advanced-melee'] },
    ...extra,
  };
  for (const w of weapons) w.actor = actor;
  return actor;
};
const target = () => ({ id: 't1', name: 'Dummy', type: 'npc', flags: { 'foundryvtt-swse': {} }, effects: [], items: col([]), getFlag() { return undefined; }, system: { size: 'medium', hp: { value: 30, max: 30 }, conditionTrack: { current: 0 }, derived: { defenses: { reflex: { total: 12 }, fortitude: { total: 12 }, will: { total: 10 } } } } });

// ---- counters: every expenditure / roll / write / message ------------------------------------------------------------------------------------
globalThis.document = { readyState: 'loading', addEventListener() {} };
const { CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');
const { registerAttackDialogCombatCorrectionsHotfix } = await import('/systems/foundryvtt-swse/scripts/patches/attack-dialog-combat-corrections-hotfix.js');
registerAttackDialogCombatCorrectionsHotfix();

const a = makeActor([]);
const strike = Unarmed.buildVirtualUnarmedWeapon(a);
CombatOptionResolver.getAttackOptionsWithState(a, strike, {});
CombatOptionResolver.resolveAttackModifiers?.(a, strike, {});
assert.equal(Unarmed.isGenuineVirtualUnarmed(a, strike), true, 'dialog option evaluation leaves the strike authentic');
assert.equal(A_.checkAttackSourceReadiness(a, strike).path, 'virtual-unarmed');

// An owned weapon still receives the branch normalization.
const real = F.readiedWeapon('w1', { key: F.PISTOL_KEY });
CombatOptionResolver.getAttackOptionsWithState(makeActor([real]), real, {});
assert.ok(real.system.weaponRangeType, 'owned weapons are still normalized');

// The sheet checks readiness before it spends the action.
const sheet = (await import('node:fs')).readFileSync(new URL('../scripts/sheets/v2/actor-sheet-base.js', import.meta.url), 'utf8');
const attack = sheet.slice(sheet.indexOf('  async _runCanonicalAttack(weapon'), sheet.indexOf('return await SWSERoll.rollAttack(this.actor, weapon'));
assert.ok(attack.indexOf('checkAttackSourceReadiness') < attack.indexOf('_applyActionEconomy("standard"'));
console.log('PASS unarmed strike provenance survives the attack dialog');
