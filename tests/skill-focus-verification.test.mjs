// Feat workstream 1 (Skill feats), verification: Skill Focus.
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
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { rollSkill } = await import('/systems/foundryvtt-swse/scripts/rolls/skills.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
SWSEChat.postRoll = async () => ({});
const PACK = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
let n = 0; const check = (m) => console.log(`PASS ${++n}: ${m}`);


// Skill Focus (Core Rulebook p.88): "+5 competence bonus on checks with the selected skill"; the skill must be trained. Verified through the
// REAL DerivedCalculator (the one skill-total authority): the selected-choice modifier targets only the chosen skill, is typed competence,
// is one +5 per skill even when the sheet checkbox and the feat (or two feat copies) name it, and is repeatable for another skill.
let uid = 0;
const mk = async ({ focusChoices = [], checkbox = [], trained = ['perception', 'stealth'] }) => {
  const items = focusChoices.map((choice, i) => ({ id: `sf${i}`, type: 'feat', ...structuredClone(PACK.find((d) => d.name === 'Skill Focus')), _id: undefined }));
  items.forEach((it, i) => { it.system.selectedChoice = focusChoices[i]; });
  items.push({ type: 'class', name: 'Scout', system: { level: 2, isNonheroic: false } });
  items.get = (id) => items.find((x) => x.id === id);
  const skills = {};
  for (const k of ['perception', 'stealth', 'initiative', 'climb']) skills[k] = { trained: trained.includes(k), focused: checkbox.includes(k), miscMod: 0, selectedAbility: k === 'perception' ? 'wis' : 'dex' };
  const actor = { id: `sf${++uid}`, uuid: `Actor.sf${uid}`, name: 'Tester', isOwner: true, type: 'character', _stats: { modifiedTime: uid }, effects: [],
    flags: {}, items, system: { level: 2, size: 'medium', hp: { max: 20, value: 20 }, progression: {}, conditionTrack: { current: 0 }, activeEffects: [],
      attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 10 }])), skills } };
  items.forEach((x) => { x.actor = actor; });
  actor._passiveModifiers = {}; for (const it of items) if (it.type === 'feat') PassiveAdapter.register(actor, it); // the production registration the actor prepare step runs
  const derived = await DerivedCalculator.computeAll(actor);
  return derived['system.derived.skills'];
};
const total = (skills, k) => skills[k].total;
const baseSkills = await mk({});
const focusRows = (skills, k) => (skills[k].contributions ?? []).filter((c) => /focus/i.test(`${c.ruleId ?? ''} ${c.sourceName ?? ''}`) && Number(c.value) !== 0);

// 1. Feat with a selected skill: +5 on that skill only, typed competence.
const f1 = await mk({ focusChoices: ['perception'] });
assert.equal(total(f1, 'perception') - total(baseSkills, 'perception'), 5, 'Skill Focus (Perception): +5 on Perception');
assert.equal(total(f1, 'stealth'), total(baseSkills, 'stealth'), 'Skill Focus (Perception): no bonus on another skill');
assert.ok(focusRows(f1, 'perception').every((c) => c.type === 'competence'), 'the Skill Focus contribution is competence');
check('Skill Focus: +5 competence on the selected skill only');

// 2. No selected skill yet: nothing applies (the choice is required).
const f0 = await mk({ focusChoices: [undefined] });
assert.equal(total(f0, 'perception'), total(baseSkills, 'perception'), 'no selected skill: no bonus');
check('Skill Focus without a selected skill applies nothing');

// 3. Duplicates for one skill never give a second +5 (two feat copies; feat plus the sheet checkbox).
const dupFeat = await mk({ focusChoices: ['perception', 'perception'] });
assert.equal(total(dupFeat, 'perception') - total(baseSkills, 'perception'), 5, 'two Skill Focus (Perception): one +5');
const featAndBox = await mk({ focusChoices: ['perception'], checkbox: ['perception'] });
assert.equal(total(featAndBox, 'perception') - total(baseSkills, 'perception'), 5, 'feat plus sheet checkbox on one skill: one +5');
check('Skill Focus is one +5 per skill (feat copies and checkbox are the same contribution)');

// 4. Repeatable for a different skill.
const two = await mk({ focusChoices: ['perception', 'stealth'] });
assert.equal(total(two, 'perception') - total(baseSkills, 'perception'), 5, 'Skill Focus x2: Perception +5');
assert.equal(total(two, 'stealth') - total(baseSkills, 'stealth'), 5, 'Skill Focus x2: Stealth +5');
check('Skill Focus is repeatable for a different skill');

console.log('skill-focus-verification: ok');
