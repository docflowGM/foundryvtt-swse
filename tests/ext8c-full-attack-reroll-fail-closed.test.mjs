// EXT-8c (P5C-RATCHET-AMEND-13): the REAL full-attack reroll handler never substitutes a button-supplied original total for a missing recorded one.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.HTMLElement = globalThis.HTMLElement || class {};
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), error() {} } };

const weapon = { id: 'W1', uuid: 'Actor.A1.Item.W1', name: 'Pistol' };
const feat = { id: 'F1', type: 'feat', name: 'Reroller', system: { abilityMeta: { attackRerolls: [{ id: 'r1', cost: 'none', outcome: 'keepBetter' }] } } };
const actor = { id: 'A1', uuid: 'Actor.A1', type: 'character', isOwner: true, system: { forcePoints: { value: 0 } }, items: Object.assign([feat], { get: (id) => (id === 'W1' ? weapon : undefined) }), getRollData: () => ({}) };
weapon.parent = actor;
globalThis.game = { actors: { get: () => actor }, settings: { get: () => null }, user: { isGM: false } };
const rolls = [];
globalThis.SWSE = { RollEngine: { safeRoll: async (f) => { rolls.push(f); return { total: 19, formula: f, dice: [{ results: [{ result: 12 }] }], toJSON() { return { total: 19 }; } }; } } };

const mkMessage = (recordedTotal) => {
  const updates = [];
  const attack = { attackInstanceId: 'S-0', activeRevision: 1, weaponId: 'W1', revisions: [{ revision: 1, authoritative: true, rollResult: { naturalD20: 10, total: recordedTotal, formula: '1d20 + 7' }, outcome: { targetDefense: 20 } }] };
  const message = { id: 'MSG', flags: { 'foundryvtt-swse': { fullAttack: true, attacks: [attack] } }, getFlag(s, k) { return this.flags[s]?.[k]; }, async update(d) { updates.push(d); return this; } };
  return { message, updates };
};
const btn = () => Object.assign(new globalThis.HTMLElement(), { disabled: false, innerHTML: '', dataset: { actorId: 'A1', attackInstanceId: 'S-0', expectedRevision: '1', ruleId: 'r1', sourceId: 'F1', sourceName: 'Reroller', weaponId: 'W1', cost: 'none', outcome: 'keepBetter', formula: '1d20 + 7', originalTotal: '999', originalNaturalD20: '10', targetDefense: '20' } });

// Missing / untrusted recorded totals: nothing rolls, nothing posts, no revision is appended, the forged 999 is never used.
for (const [label, recorded] of [['null', null], ['undefined', undefined], ['non-numeric', 'abc']]) {
  rolls.length = 0; warnings.length = 0;
  const { message, updates } = mkMessage(recorded);
  const result = await M.resolveFullAttackRerollButton(btn(), { message });
  assert.equal(result, null, `${label}: refused`);
  assert.equal(rolls.length, 0, `${label}: nothing rolled`);
  assert.equal(updates.length, 0, `${label}: no revision persisted`);
  assert.ok(warnings.some((w) => /could not be verified/.test(w)), `${label}: reported`);
}
// Positive control: with a recorded total the same handler rolls and compares against it (21 kept over 19), never 999.
{
  rolls.length = 0;
  const { message, updates } = mkMessage(21);
  await M.resolveFullAttackRerollButton(btn(), { message });
  assert.equal(rolls.length, 1, 'a recorded total lets the reroll proceed');
  const stored = message.flags['foundryvtt-swse'].attacks[0];
  const finalRev = stored.revisions.at(-1);
  assert.equal(finalRev.rollResult.total, 21, 'original 21 kept over reroll 19; the forged 999 was ignored');
}
console.log('ext8c-full-attack-reroll-fail-closed: ok');
