// ECG-008 (owner-approved 2026-12-05; a mandatory acceptance requirement of the V2 Skill Engine): only the highest competence bonus to a
// skill applies. Skill Focus is a +5 competence bonus (Core p.88, printed); Galaxy at War Team Feats are +3 competence, +1 per qualifying
// ally (player-declared count), maximum +7. Before the fix the derived Skill Focus contribution was typed untyped, so it stacked with a team
// feat (Skill Focus + Wary Sentries = +8). This file replaces tests/contract-gap-specs/ecg-008-team-competence-vs-skill-focus.spec.mjs and
// its failure-first guard. Its derived row comes from the real DerivedCalculator (the old spec's hand-built breakdown predates the ledger
// contributions, so it could not exercise the real stacking path), and the check from the real rollSkill (Take 10).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry ??= {}; globalThis.foundry.applications ??= {}; globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} };
globalThis.Roll ??= class Roll { constructor(f) { this.formula = String(f); this.total = Number(f); } async evaluate() { return this; } };
globalThis.CONFIG ??= { SWSE: { skills: {} } };
globalThis.ui ??= { notifications: { warn() {}, error() {}, info() {} } };
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
const { WeaponAuthorityRegistry, setSharedWeaponAuthorityRegistry } = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
setSharedWeaponAuthorityRegistry(new WeaponAuthorityRegistry(JSON.parse(fs.readFileSync('data/weapons/canonical-weapon-registry.json', 'utf8'))));
game.swse ??= {}; game.swse.utils ??= {};
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { rollSkill } = await import('/systems/foundryvtt-swse/scripts/rolls/skills.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
SWSEChat.postRoll = async () => ({});
const PACK = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
let n = 0; const check = (m) => console.log(`PASS ${++n}: ${m}`);

// Perception: Wis 14 (+2), trained (+5), level 2 (half level +1), optionally focused.
let uid = 0;
const mk = async (focused, ...names) => {
  const items = names.map((name, i) => ({ id: `f${i}`, type: 'feat', ...structuredClone(PACK.find((d) => d.name === name)), _id: undefined }));
  items.push({ type: 'class', name: 'Scout', system: { level: 2, isNonheroic: false } });
  items.get = (id) => items.find((x) => x.id === id);
  const actor = { id: `e8${++uid}`, uuid: `Actor.e8${uid}`, name: 'Tester', isOwner: true, type: 'character', _stats: { modifiedTime: uid }, effects: [],
    flags: {}, items, system: { level: 2, size: 'medium', hp: { max: 20, value: 20 }, progression: {}, conditionTrack: { current: 0 }, activeEffects: [],
      attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: k === 'wis' ? 14 : 10 }])),
      skills: { perception: { trained: true, focused, miscMod: 0, selectedAbility: 'wis' } } } };
  items.forEach((x) => { x.actor = actor; });
  const derived = await DerivedCalculator.computeAll(actor);
  actor.system.derived = { skills: derived['system.derived.skills'], identity: { halfLevel: 1 } };
  return actor;
};
const take10 = async (actor, allies = 0) => (await rollSkill(actor, 'perception', { take10: true, skipEquipmentSkillPrompt: true, skipTeamFeatPrompt: true, teamFeatAllyCount: allies }))?.total;

// 1. Fixtures: base and each bonus alone.
const base = await take10(await mk(false));
assert.equal(base, 10 + 2 + 5 + 1, 'Take 10 + Wis 2 + trained 5 + half level 1');
assert.equal(await take10(await mk(true, 'Skill Focus')), base + 5, 'Skill Focus alone: +5');
assert.equal(await take10(await mk(false, 'Wary Sentries')), base + 3, 'team feat alone: +3');
check('fixtures: base, Skill Focus +5 alone, team feat +3 alone');

// 2. The derived Skill Focus contribution carries its printed competence type.
const focusRow = (await mk(true, 'Skill Focus')).system.derived.skills.perception.contributions.find((c) => c.ruleId === 'skill-focus');
assert.equal(focusRow?.type, 'competence');
check('derived Skill Focus contribution is typed competence (Core p.88)');

// 3. The contract: only the highest competence applies.
assert.equal(await take10(await mk(true, 'Skill Focus', 'Wary Sentries')), base + 5, 'Skill Focus +5 and team +3 (no allies) => +5');
assert.equal(await take10(await mk(true, 'Skill Focus', 'Wary Sentries'), 2), base + 5, 'team +5 (two allies) ties Skill Focus => +5');
assert.equal(await take10(await mk(true, 'Skill Focus', 'Wary Sentries'), 4), base + 7, 'team +7 (four allies) exceeds Skill Focus => +7');
assert.equal(await take10(await mk(false, 'Wary Sentries'), 9), base + 7, 'team bonus capped at +7');
check('Skill Focus and team feat competence: highest only; team cap +7');

// 4. The superseded spec and guard are gone.
assert.ok(!fs.existsSync('tests/contract-gap-specs/ecg-008-team-competence-vs-skill-focus.spec.mjs'));
assert.ok(!fs.existsSync('tests/feat-ecg008-spec-is-failure-first.test.mjs'));
check('ECG-008 spec moved into the rolling suite; failure-first guard retired');
console.log('skill-engine-ecg008-competence-stacking: ok');
