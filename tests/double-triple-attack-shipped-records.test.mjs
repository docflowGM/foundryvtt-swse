// Double Attack / Triple Attack (Core Rulebook pp.84, 89, 154-155; owner ruling F-CMB-007): Double = two attacks at -5, Triple = three attacks at -10
// (Triple stacks with Double), each scoped to the chosen weapon group. tests/multiattack-single-sequence-authority.test.mjs covers the planner with
// hand-built feat items; this test builds the feats from the SHIPPED pack records (their canonical identity flag plus a stored weapon-group choice)
// and runs the real buildFullAttackSequence. The pack combatActions card is a manual action note; the planner is the executing authority.
// Not covered: the prerequisite line (the canonical record flags that proficiency with the chosen weapon is omitted) and the choice UI.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';


globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
const notes = { warn: [] };
globalThis.ui = { notifications: { warn: (m) => notes.warn.push(m), info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {} };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };

const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const ma = await import('/systems/foundryvtt-swse/scripts/combat/multi-attack.js');
const { readyAllDirected, installReadinessEnvironment } = await import('./helpers/ready-weapon-fixture.mjs');
await installReadinessEnvironment();
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { executeCombatFeatureMultiattack } = await import('/systems/foundryvtt-swse/scripts/engine/combat/features/combat-feature-handlers.js');

const ab = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
const col = (list) => { const a = [...list]; a.get = (id) => a.find((i) => i.id === id); return a; };
let uid = 0;
const feat = (name, extra = {}) => ({ id: `f${++uid}`, type: 'feat', name, flags: extra.flags ?? {}, system: { ...(extra.system ?? {}) } });
const canonFeat = (slug) => ({ 'foundryvtt-swse': { canonicalFeat: { identityKey: `feat::saga-edition-core-rulebook::p84::${slug}` } } });
const choiceFeat = (slug, name, choice) => feat(name, { flags: canonFeat(slug), system: { slug, selectedChoice: choice } });
const PROF = ['Weapon Proficiency (Pistols)', 'Weapon Proficiency (Rifles)', 'Weapon Proficiency (Simple Weapons)'];
const canon = (k) => ({ id: `w-${k}`, name: 'Renamed Thing', type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: k } } }, system: { damage: '3d6', damageType: 'energy', equipped: true, proficient: true } });
const makeActor = ({ feats = [], items = [] } = {}) => readyAllDirected({
  id: 'a1', name: 'Tester', type: 'character', flags: { 'foundryvtt-swse': {} }, effects: [], getFlag() { return undefined; }, getRollData() { return {}; },
  items: col([...PROF.map((n) => ({ id: n, type: 'feat', name: n, flags: {}, system: {} })), ...feats, ...items]),
  system: { species: 'Human', size: 'Medium', bab: 6, level: 6, attributes: { str: ab(3), dex: ab(4), con: ab(0), int: ab(0), wis: ab(0), cha: ab(0) }, abilities: {}, skills: {}, derived: {}, forcePoints: { value: 0, max: 0 } },
});

const D = ma.FULL_ATTACK_PACKAGES.DOUBLE_ATTACK, T = ma.FULL_ATTACK_PACKAGES.TRIPLE_ATTACK;
const plan = (a, pkg, w) => ma.buildFullAttackSequence(a, { requestedPackage: pkg, primaryWeapon: w });
const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const shipped = (name, group) => { const r = JSON.parse(JSON.stringify(pack.find((d) => d.name === name))); r.system.selectedChoice = { id: group, group }; return { id: `f${++uid}`, type: 'feat', name: r.name, flags: r.flags ?? {}, system: r.system }; };

const pistol = canon('weapon-blaster-pistol'), rifle = canon('weapon-blaster-rifle');
const A = makeActor({ feats: [shipped('Double Attack', 'pistols'), shipped('Triple Attack', 'pistols')], items: [pistol, rifle] });
const d = plan(A, D, pistol);
assert.equal(d.legal, true); assert.equal(d.attacks.length, 2, 'Double Attack: one additional attack'); assert.ok(d.attacks.every((x) => x.finalPenalty === -5), '-5 on each'); assert.equal(d.actionType, 'full-round');
const t = plan(A, T, pistol);
assert.equal(t.legal, true); assert.equal(t.attacks.length, 3, 'Triple Attack: another additional attack'); assert.ok(t.attacks.every((x) => x.finalPenalty === -10), 'penalties stack: -10');
assert.equal(plan(A, D, rifle).legal, false, 'the feat covers only the chosen weapon group');
assert.equal(plan(makeActor({ feats: [shipped('Triple Attack', 'pistols')], items: [pistol] }), T, pistol).legal, false, 'Triple Attack requires Double Attack for the same group');
assert.equal(plan(makeActor({ feats: [shipped('Double Attack', 'rifles'), shipped('Triple Attack', 'pistols')], items: [pistol] }), T, pistol).legal, false, 'Double must be for the same chosen group');
assert.equal(plan(makeActor({ items: [pistol] }), D, pistol).legal, false, 'no feat, no package');
// Repeatable: a second Double Attack selection covers a different group.
const B = makeActor({ feats: [shipped('Double Attack', 'pistols'), shipped('Double Attack', 'rifles')], items: [pistol, rifle] });
assert.equal(plan(B, D, pistol).legal, true); assert.equal(plan(B, D, rifle).legal, true);
console.log('Double/Triple Attack shipped records OK');
