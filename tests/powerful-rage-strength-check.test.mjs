// Feat workstream 1 (Skill feats): Powerful Rage (Force Unleashed CG p.34): "+4 bonus to Strength checks and Strength-based skill checks when Raging."
// Climb/Jump/Swim already receive +4 through skillCheckBonuses. A PLAIN Strength ability check resolves through RollCore -> ModifierEngine
// domain 'ability.str'; the feat must contribute there too, only while raging, once, and only to Strength. Real pack record, real engines.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui ??= { notifications: { warn() {}, error() {}, info() {} } };
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
game.swse ??= {}; game.swse.utils ??= {};
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const PACK = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

const mk = ({ feats = ['Powerful Rage'], raging = false }) => {
  const items = feats.map((n, i) => ({ id: `f${i}`, type: 'feat', ...structuredClone(PACK.find((d) => d.name === n)) }));
  items.get = (id) => items.find((x) => x.id === id);
  const actor = { id: 'pr', uuid: 'Actor.pr', name: 'Rager', type: 'character', effects: [], items,
    flags: { 'foundryvtt-swse': raging ? { rageActive: true } : {} }, getFlag(s, k) { return this.flags[s]?.[k]; },
    system: { level: 2, attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 14 }])), skills: {} } };
  items.forEach((x) => { x.actor = actor; });
  actor._passiveModifiers = {}; for (const it of items) PassiveAdapter.register(actor, it);
  return actor;
};
const total = async (a, key) => (await ModifierEngine.resolveTarget(a, `ability.${key}`, { context: {} })).total;

assert.equal(await total(mk({ raging: true }), 'str'), 4, 'Powerful Rage: +4 on a Strength check while raging');
assert.equal(await total(mk({ raging: false }), 'str'), 0, 'Powerful Rage: nothing when not raging');
assert.equal(await total(mk({ raging: true }), 'dex'), 0, 'Powerful Rage: Strength only');
assert.equal(await total(mk({ raging: true }), 'con'), 0, 'Powerful Rage: Constitution checks get nothing');
assert.equal(await total(mk({ feats: [], raging: true }), 'str'), 0, 'baseline: raging without the feat gets nothing');

// Focused Rage (Force Unleashed CG p.33) - NOT Powerful Rage - allows skills requiring patience and concentration while raging at -5.
// Which skills need patience is a table/GM call, so the penalty applies when the check is declared as requiring patience (context flag).
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const { RageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js');
const bonus = (a, skill, flags) => S.getSkillCheckBonuses(a, skill, { contextFlags: flags }).bonuses.reduce((s, b) => s + Number(b.value ?? 0), 0);
const fr = mk({ feats: ['Focused Rage'], raging: true });
assert.equal(bonus(fr, 'perception', ['raging', 'requiresPatience']), -5, 'Focused Rage: -5 on a declared patience/concentration check while raging');
assert.equal(bonus(fr, 'perception', ['raging']), 0, 'Focused Rage: no penalty on an ordinary check');
assert.equal(bonus(fr, 'perception', ['requiresPatience']), 0, 'Focused Rage: nothing unless raging');
const note = (a) => RageEngine.getCurrentRageConditionNotes(a).find((n) => n.id === 'rage-active')?.text ?? '';
assert.match(note(mk({ feats: ['Powerful Rage'], raging: true })), /Cannot use skills requiring patience or concentration/, 'Powerful Rage does not lift the patience restriction');
assert.match(note(fr), /Focused Rage: skills requiring patience and concentration can be used at a -5 penalty/, 'Focused Rage note');
assert.equal(typeof RageEngine.getStrengthCheckBonus, 'undefined', 'the dead duplicate Strength helper is retired (the modifier path is the one authority)');
console.log('powerful-rage-strength-check OK');
