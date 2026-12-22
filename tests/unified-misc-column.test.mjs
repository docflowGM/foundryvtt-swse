// Unified Misc display contract (owner, 2026-12-21): every applicable modifier without a dedicated column is shown in Misc, for
// attributes, skills and defenses; Misc is a projection of the authoritative calculation (skill ledger / DefenseCalculator / derived
// attributes), the manual value stays separately editable, and dedicated columns + Misc reconcile exactly to the total (never balanced).
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { createLedgerEntry, resolveSkillLedger } = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js');
const M = await import('/systems/foundryvtt-swse/scripts/sheets/v2/context/misc-column.js');

let uid = 0;
const yarek = ({ trained = [], miscMods = {}, fortMisc = 0, effects = [] } = {}) => ({
  id: `um${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects,
  flags: { 'foundryvtt-swse': { occupationUntrainedBonuses: [{ value: 2, applicableSkills: ['Endurance', 'Ride', 'Treat Injury'], type: 'untrained_competence' }] } },
  items: [{ type: 'class', name: 'Scoundrel', system: { level: 1, isNonheroic: false } },
    { type: 'species', name: "Twi'lek", system: { structuralTraits: [{ name: 'Great Fortitude', rules: [{ type: 'defenseModifier', defense: 'fortitude', value: 2 }] }] } }],
  system: { level: 1, size: 'medium', species: "Twi'lek", profession: 'Military', hp: { max: 20, value: 20 }, progression: {}, conditionTrack: { current: 0 },
    defenses: { fortitude: { misc: { user: { extra: fortMisc } } } },
    attributes: { str: { base: 8 }, dex: { base: 14 }, con: { base: 14 }, int: { base: 8 }, wis: { base: 11, racial: -2 }, cha: { base: 16, racial: 2 } },
    skills: Object.fromEntries([...new Set([...trained, ...Object.keys(miscMods)])].map((k) => [k, { trained: trained.includes(k), focused: false, miscMod: miscMods[k] ?? 0 }])) },
});
const derive = (a) => DerivedCalculator.computeAll(a);
// Mirror of the PanelContextBuilder defense row fields the projector reads (authoritative DefenseCalculator output).
const defenseRow = (d, systemKey) => ({ systemKey, total: d.total, levelContribution: d.levelContribution ?? d.heroicLevel, armorBonus: d.armorBonus ?? 0,
  abilityMod: d.abilityMod, classDef: d.classBonus ?? 0, speciesBonus: d.speciesBonus, speciesSource: d.speciesSource,
  rulesBonus: (d.stateBonus ?? 0) + (d.adjustment ?? 0), sizeModifier: d.sizeModifier ?? 0, conditionPenalty: d.conditionPenalty ?? 0,
  implantWillPenalty: d.implantWillPenalty ?? 0, miscMod: d.miscBonus ?? 0 });

test('skill: untrained Ride = DEX +2, Level 0, Trained 0, Focus 0, Misc +2 (Military — Occupation, competence, untrained only)', async () => {
  const u = await derive(yarek());
  const ride = u['system.derived.skills'].ride;
  const misc = M.buildSkillMiscColumn(ride);
  assert.equal(ride.total, 4);
  assert.equal(misc.value, 2); assert.equal(misc.dedicatedSum, 2); assert.equal(misc.reconciled, true);
  assert.deepEqual(misc.entries.map((e) => [e.label, e.value, e.type, e.note]), [['Military — Occupation', 2, 'competence', 'untrained only']]);
  assert.equal(misc.manual, 0, 'automatic bonus is not the manual value');
});

test('skill: trained Treat Injury drops the occupation bonus from Misc; manual and negative adjustments stay distinct', async () => {
  const u = await derive(yarek({ trained: ['treatInjury'], miscMods: { stealth: -3 } }));
  const ti = M.buildSkillMiscColumn(u['system.derived.skills'].treatInjury);
  assert.equal(ti.value, 0); assert.equal(ti.reconciled, true);
  const st = M.buildSkillMiscColumn(u['system.derived.skills'].stealth);
  assert.equal(st.value, -3); assert.equal(st.manual, -3);
  assert.deepEqual(st.entries.map((e) => e.label), ['Manual adjustment']);
  assert.equal(st.dedicatedSum + st.value, u['system.derived.skills'].stealth.total);
});

test('skill: stacking suppression is shown, not counted (two competence bonuses -> Misc +2, one suppressed)', () => {
  const t = 'skill.ride';
  const resolved = resolveSkillLedger([
    createLedgerEntry({ sourceId: 'ability', sourceName: 'DEX modifier', type: 'untyped', value: 2, origin: 'ability', target: t }),
    createLedgerEntry({ sourceId: 'background.occupation', sourceName: 'Military — Occupation', type: 'competence', value: 2, origin: 'occupation', target: t }),
    createLedgerEntry({ sourceId: 'item.saddle', sourceName: 'Riding Rig', type: 'competence', value: 2, origin: 'modifierEngine', target: t }),
  ]);
  const misc = M.buildSkillMiscColumn({ total: resolved.total, contributions: resolved.entries });
  assert.equal(resolved.total, 4);
  assert.equal(misc.value, 2); assert.equal(misc.reconciled, true);
  assert.equal(misc.entries.filter((e) => e.applied === false).length, 1, 'one competence bonus suppressed and listed');
});

test('defense: Fortitude 15 = Base 10, Level +1, CON +2, Class 0, Misc +2 (Twi\'lek — Great Fortitude); manual adjustment separate', async () => {
  const u = await derive(yarek());
  const fort = defenseRow(u['system.derived.defenses'].fortitude, 'fortitude');
  const misc = M.buildDefenseMiscColumn(fort);
  assert.equal(fort.total, 15);
  assert.equal(misc.value, 2); assert.equal(misc.reconciled, true);
  assert.deepEqual(misc.entries.map((e) => [e.label, e.value]), [["Twi'lek — Great Fortitude", 2]]);
  const withManual = M.buildDefenseMiscColumn(defenseRow((await derive(yarek({ fortMisc: 1 })))['system.derived.defenses'].fortitude, 'fortitude'));
  assert.equal(withManual.value, 3); assert.equal(withManual.manual, 1); assert.equal(withManual.reconciled, true);
});

test('attributes: Base + Misc = score; permanent species adjustment and active temporary effect are named separately', async () => {
  const u = await derive(yarek());
  const wis = { key: 'wis', ...u['system.derived.attributes'].wis };
  const misc = M.buildAttributeMiscColumn(wis, { speciesLabel: "Twi'lek" });
  assert.equal(wis.total, 9); assert.equal(misc.value, -2); assert.equal(misc.reconciled, true);
  assert.deepEqual(misc.entries.map((e) => [e.label, e.value, e.note]), [["Twi'lek adjustment", -2, 'permanent']]);
  const str = { key: 'str', base: 8, racial: 0, enhancement: 0, temp: 4, total: 12 };
  const effects = [{ name: 'Example Strength effect', changes: [{ key: 'system.attributes.str.temp', value: 4 }] }, { name: 'Expired', disabled: true, changes: [{ key: 'system.attributes.str.temp', value: 4 }] }];
  const sm = M.buildAttributeMiscColumn(str, { effects });
  assert.equal(sm.value, 4);
  assert.deepEqual(sm.entries.map((e) => e.note), ['while active · from Example Strength effect'], 'only active effects are named');
});

test('reconciliation is reported, never balanced: a missing contribution is flagged', () => {
  const misc = M.buildDefenseMiscColumn({ systemKey: 'will', total: 14, levelContribution: 1, abilityMod: 1, classDef: 0 });
  assert.equal(misc.reconciled, false);
  assert.equal(misc.value, 0, 'no filler entry');
  assert.equal(misc.entries.length, 0);
});

test('attack / damage: dedicated components stay separate, everything else is Misc (e.g. Rage +2 while active)', () => {
  const atk = M.buildComponentMiscColumn([{ label: 'BAB', value: 1 }, { label: 'Ability (STR)', value: 2 }, { label: 'Rage', value: 2 }, { label: 'CT Penalty', value: -1 }], { kind: 'attack', total: 4 });
  assert.equal(atk.value, 1); assert.equal(atk.dedicatedSum, 3); assert.equal(atk.reconciled, true);
  assert.deepEqual(atk.entries.map((e) => [e.label, e.value]), [['Rage', 2], ['CT Penalty', -1]]);
  assert.match(atk.summary, /^BAB \+1 · Ability \(STR\) \+2 · Misc \+1 \(Rage \+2, CT Penalty -1\)$/);
  const dmg = M.buildComponentMiscColumn([{ label: 'Weapon dice', value: '2d8' }, { label: '½ Level', value: 0 }, { label: 'Ability', value: 2 }, { label: 'Rage', value: 2 }], { kind: 'damage' });
  assert.equal(dmg.value, 2); assert.deepEqual(dmg.entries.map((e) => e.label), ['Rage']);
  const off = M.buildComponentMiscColumn([{ label: 'BAB', value: 1 }], { kind: 'attack', total: 3 });
  assert.equal(off.reconciled, false, 'a missing component is flagged, not balanced');
});

test('damage threshold: Fortitude basis dedicated; size, typed modifiers, feat flat and house rule in Misc; reconciles', async () => {
  const u = await derive(yarek());
  const parts = u['system.derived.damageThresholdParts'];
  assert.equal(parts.basisLabel, 'Fortitude'); assert.equal(parts.basis, 15); assert.equal(parts.total, u['system.derived.damageThreshold']);
  const dt = M.buildDamageThresholdMiscColumn(parts, u['system.derived.modifiers']?.breakdown?.['defense.damageThreshold'] ?? null, u['system.derived.damageThreshold']);
  assert.equal(dt.reconciled, true); assert.equal(dt.dedicatedSum + dt.value, u['system.derived.damageThreshold']);
  const big = M.buildDamageThresholdMiscColumn({ basisLabel: 'Fortitude', basis: 15, size: 5, modifiers: 2, featFlat: 5, houseRuleLevel: 0, total: 27 }, { applied: [{ sourceName: 'Improved Damage Threshold', value: 2, type: 'untyped' }] }, 27);
  assert.equal(big.value, 12); assert.equal(big.reconciled, true);
  assert.deepEqual(big.entries.map((e) => e.label), ['Size', 'Improved Damage Threshold', 'Feats and talents']);
  assert.match(big.summary, /^Fortitude 15 · Misc \+12/);
});

test('speed: base dedicated; movement restrictions and ability overrides in Misc; a non-stacking restriction is listed, not counted', () => {
  const s = M.buildSpeedMiscColumn({ base: 6, total: 8, contributions: [{ label: 'Long Stride', value: 2 }] });
  assert.equal(s.value, 2); assert.equal(s.reconciled, true); assert.match(s.summary, /Long Stride \+2/);
  const armored = M.buildSpeedMiscColumn({ base: 6, total: 4, contributions: [
    { label: 'Battle Armor (medium armor)', value: -2, applied: true }, { label: 'Heavy Load', value: -2, applied: false, note: 'already represented by the armor restriction (does not stack)' }] });
  assert.equal(armored.value, -2); assert.equal(armored.reconciled, true);
  assert.match(armored.summary, /Heavy Load \(already represented by the armor restriction \(does not stack\)\)/);
  assert.equal(M.buildSpeedMiscColumn({ base: 6, total: 4, contributions: [] }).reconciled, false, 'unexplained difference flagged');
});

test('speed: a real DERIVED_OVERRIDE speed bonus is recorded with its source by DerivedCalculator', async () => {
  const a = yarek();
  a.items.push({ type: 'talent', name: 'Fleet Footed Test', id: 'tff', system: { executionModel: 'PASSIVE', subType: 'DERIVED_OVERRIDE', abilityMeta: { overrides: [{ target: 'speed.base', operation: 'ADD', value: { type: 'STATIC', amount: 2 }, sourceName: 'Fleet Footed Test' }] } } });
  const u = await derive(a);
  assert.deepEqual(u['system.derived.speedContributions'], [{ label: 'Fleet Footed Test', value: 2 }]);
});

test('speed provenance resets every computation: removing the speed-granting talent leaves no stale contribution', async () => {
  const a = yarek();
  a.items.push({ type: 'talent', name: 'Fleet Footed Test', id: 'tff2', system: { executionModel: 'PASSIVE', subType: 'DERIVED_OVERRIDE', abilityMeta: { overrides: [{ target: 'speed.base', operation: 'ADD', value: { type: 'STATIC', amount: 2 }, sourceName: 'Fleet Footed Test' }] } } });
  assert.equal((await derive(a))['system.derived.speedContributions'].length, 1);
  a.items = a.items.filter((i) => i.id !== 'tff2'); a._stats = { modifiedTime: ++uid }; a.id = `um${uid}`;
  assert.deepEqual((await derive(a))['system.derived.speedContributions'], [], 'explicitly reset to [] with no overrides');
});

test('speed provenance reports the EFFECTIVE change after the zero floor (Speed 1, -3 requested -> -1 applied)', async () => {
  const { DerivedOverrideEngine } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/derived-override-engine.js');
  const updates = { 'system.derived.speed.total': 1 };
  const seen = [];
  DerivedOverrideEngine.apply({ system: {} }, [{ target: 'speed.base', operation: 'ADD', value: { type: 'STATIC', amount: -3 }, sourceName: 'Heavy Burden Test' }], updates, { onApplied: (e) => seen.push(e) });
  assert.equal(updates['system.derived.speed.total'], 0, 'movement rule unchanged: floored at 0');
  assert.deepEqual(seen.map((e) => [e.label, e.value, e.requested]), [['Heavy Burden Test', -1, -3]]);
  const misc = M.buildSpeedMiscColumn({ base: 1, total: 0, contributions: seen.map(({ label, value }) => ({ label, value })) });
  assert.equal(misc.reconciled, true, 'Misc reconciles with the displayed total');
});
