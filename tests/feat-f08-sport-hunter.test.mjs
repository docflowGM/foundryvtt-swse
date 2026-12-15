// F08 — Sport Hunter (Galaxy at War p.25). Printed rule (certified canonical shape): slugthrower pistol at point-blank +1 damage die;
// slugthrower rifle damage dice d8 -> d12; sporting blaster pistol rerolls damage-die 1s until not 1; sporting blaster rifle +1 attack when aiming.
// Probes the pack rules through the REAL CombatOptionResolver / combat-roll-math. Evidence only; no rules decisions.
import assert from 'node:assert/strict';
import { liveRulesByName } from './helpers/feat-live-simulation.mjs';
const root = new URL('../', import.meta.url).pathname;
const LIVE = await liveRulesByName(root, ['Sport Hunter']);
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const actor = (feats) => { const a = P.makeActor({ feats }); a.system.level = 6; a.system.heroicLevel = 6; return a; };
const atk = (a, w, c = {}) => Number(P.math.resolveAttackBonus(a, w, null, c)?.total ?? NaN);
const dmg = (a, w, c = {}) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, c));
const W = (name, sys) => ({ ...P.ranged(sys), name });
const none = actor([]);
const out = [];
const liveFeat = P.packFeat('Sport Hunter'); liveFeat.system.abilityMeta.rules = JSON.parse(JSON.stringify(LIVE['Sport Hunter']));
console.log('hook-normalized rule types:', LIVE['Sport Hunter'].map((r) => r.type).join(','));
for (const [state, feat] of [['pack', P.packFeat('Sport Hunter')], ['hook-normalized', liveFeat]]) {
const sh = actor([feat]);

const SLUG_PISTOL = W('Slugthrower Pistol', { weaponGroup: 'slugthrower-pistol', proficiency: 'pistols', damage: '2d4' });
const SLUG_RIFLE = W('Slugthrower Rifle', { weaponGroup: 'slugthrower-rifle', proficiency: 'rifles', damage: '2d8' });
const SPORT_PISTOL = W('Sporting Blaster Pistol', { weaponGroup: 'sporting-blaster-pistol', proficiency: 'pistols', damage: '3d6' });
const SPORT_RIFLE = W('Sporting Blaster Rifle', { weaponGroup: 'sporting-blaster-rifle', proficiency: 'rifles', damage: '3d8' });
const BP = W('Blaster Pistol', { proficiency: 'pistols', damage: '3d6' });

const check = (label0, fn) => { const label = `[${state}] ${label0}`; try { fn(); out.push(`ok   ${label}`); } catch (e) { out.push(`FAIL ${label}: ${e.message.split('\n')[0]}`); } };

check('slugthrower pistol point-blank: +1 weapon die', () => {
  assert.notEqual(dmg(sh, SLUG_PISTOL, { rangeBand: 'point-blank' }), dmg(none, SLUG_PISTOL, { rangeBand: 'point-blank' }));
  assert.match(dmg(sh, SLUG_PISTOL, { rangeBand: 'point-blank' }), /^2d4 \+ 1d4|^3d4/);
});
check('slugthrower pistol not point-blank: unchanged', () => assert.equal(dmg(sh, SLUG_PISTOL, { rangeBand: 'short' }), dmg(none, SLUG_PISTOL, { rangeBand: 'short' })));
check('slugthrower rifle: d8 -> d12', () => assert.match(dmg(sh, SLUG_RIFLE), /2d12/));
check('other blaster pistol untouched', () => assert.equal(dmg(sh, BP, { rangeBand: 'point-blank' }), dmg(none, BP, { rangeBand: 'point-blank' })));
check('sporting blaster rifle +1 attack when aiming', () => assert.equal(atk(sh, SPORT_RIFLE, { aim: true }), atk(none, SPORT_RIFLE, { aim: true }) + 1));
check('sporting blaster rifle no bonus without aiming', () => assert.equal(atk(sh, SPORT_RIFLE, {}), atk(none, SPORT_RIFLE, {})));
check('sporting blaster pistol: rerolls weapon-die 1s (marked in the damage formula, weapon dice only)', () => {
  const m = P.CombatOptionResolver.collectAttackModifiers(sh, SPORT_PISTOL, {});
  assert.deepEqual(m.flags?.weaponDiceRerollValues, [1]);
  assert.notEqual(dmg(sh, SPORT_PISTOL), dmg(none, SPORT_PISTOL), 'formula carries the reroll marker');
  assert.match(dmg(sh, SPORT_PISTOL), /^3d6/);
});
check('no reroll marker for a plain blaster pistol or a slugthrower', () => {
  for (const w of [BP, SLUG_PISTOL]) {
    const m = P.CombatOptionResolver.collectAttackModifiers(sh, w, {});
    assert.ok(!(m.flags?.weaponDiceRerollValues ?? []).length);
  }
});
}
console.log(out.join('\n'));
assert.ok(!out.some((l) => l.startsWith('FAIL')), 'Sport Hunter probes failed');
console.log('feat-f08-sport-hunter OK');
