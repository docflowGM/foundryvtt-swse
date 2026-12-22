/**
 * Replacing a background on a finished character: what only the old background granted goes, everything acquired elsewhere stays, and the
 * new background's grants arrive. Real Background step, chargen plan, single-step plan and ModifierEngine; updates merge objects as Foundry
 * does. Offline: nothing here is FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  BackgroundRegistry, F, FLAG, S, SETTINGS, answer, character, foundryUpdate, levelUp, open, replaceBackground,
} from './helpers/background-step-harness.mjs';

const { ModifierEngine } = await import(`${S}engine/effects/modifiers/ModifierEngine.js`);
const { ProgressionContentAuthority } = await import(`${S}engine/progression/content/progression-content-authority.js`);
const { reconcileBackgroundLanguages, staleBackgroundResets } = await import(`${S}engine/progression/backgrounds/background-reconciliation.js`);

/** The records as the game loads them: from the compendium, which has no `languages` or `bonusLanguage` field. */
const packed = new Map(fs.readFileSync(new URL('../packs/backgrounds.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((line) => {
  const doc = JSON.parse(line);
  return [doc.system.id, { ...doc.system, _id: doc._id, internalId: doc._id, name: doc.name }];
}));
BackgroundRegistry.getById = async (id) => [...packed.values()].find((r) => r._id === id) || null;
BackgroundRegistry.getBySlug = async (slug) => packed.get(slug) || null;

async function create(id, { languages = [], answers = [] } = {}) {
  const ctx = open();
  answer(...answers);
  await ctx.step.onItemCommitted(id, ctx.shell);
  ctx.session.draftSelections.languages = languages.map((name) => ({ id: name, name }));
  const plan = await F._compileMutationPlan({ mode: 'chargen', actor: ctx.actor, progressionSession: ctx.session, sessionId: id }, ctx.actor, {});
  const actor = JSON.parse(JSON.stringify(foundryUpdate(ctx.actor, plan.set)));
  actor.items = character({ classes: [['Soldier', 1]], items: [] }).items;
  return actor;
}
const flags = (actor) => actor.flags[FLAG];
const grapple = (actor) => ModifierEngine._getBackgroundModifiers(actor).filter((m) => m.target === 'grapple').map((m) => m.value);

test('character creation saves the homeworld language the Languages step shows', async () => {
  const actor = await create('alderaan', { answers: [['Persuasion', 'Treat Injury']] });
  assert.deepEqual(actor.system.languages, ['High Galactic']);
  assert.deepEqual(flags(actor).backgroundGrantedLanguages, ['High Galactic']);
  assert.deepEqual(await ProgressionContentAuthority.getBackgroundLanguageNames({ id: 'alderaan' }), ['High Galactic'], 'also from the bare record');
});

test('every homeworld record grants one language or asks for one', async () => {
  let fixed = 0; let choice = 0;
  for (const record of packed.values()) {
    const names = await ProgressionContentAuthority.getBackgroundLanguageNames({ id: record.id });
    if (record.category !== 'planet') { assert.deepEqual(names, [], record.name); continue; }
    if (names.length) fixed += 1; else choice += 1;
  }
  assert.deepEqual([fixed, choice], [52, 6]);
});

test('backgrounds switched off grant no language', async () => {
  SETTINGS.enableBackgrounds = false;
  try {
    const actor = await create('alderaan', { answers: [['Persuasion', 'Treat Injury']] });
    const { ChargenRules } = await import(`${S}engine/chargen/ChargenRules.js`);
    assert.equal(ChargenRules.backgroundsEnabled(), false);
    assert.deepEqual(actor.system.languages, []);
  } finally { delete SETTINGS.enableBackgrounds; }
});

test('Enslaved to Alderaan: the +2 Grapple, label and class skill go; the language arrives', async () => {
  const actor = await create('enslaved', { answers: [['Survival']] });
  assert.deepEqual(grapple(actor), [2]);
  await replaceBackground(actor, 'alderaan', ['Persuasion', 'Treat Injury']);
  assert.deepEqual(grapple(actor), []);
  assert.equal(actor.system.event, '');
  assert.equal(actor.system.background, 'Alderaan Origin');
  assert.equal(actor.system.skills.survival.classSkill, false);
  assert.equal(actor.system.skills.persuasion.classSkill, true);
  assert.deepEqual(actor.system.languages, ['High Galactic']);
});

test('Enslaved to Academic: a new bonus record does not carry the old one along', async () => {
  const actor = await create('enslaved', { answers: [['Survival']] });
  await replaceBackground(actor, 'academic', ['Persuasion'], ['Knowledge (Technology)']);
  assert.deepEqual(grapple(actor), []);
  assert.deepEqual(flags(actor).backgroundBonuses.flat, []);
});

test('applying the same background again changes nothing and never doubles', async () => {
  const actor = await create('enslaved', { answers: [['Survival']] });
  await replaceBackground(actor, 'enslaved', ['Survival']);
  assert.deepEqual(grapple(actor), [2]);
  const homeworld = await create('alderaan', { answers: [['Persuasion', 'Treat Injury']] });
  await replaceBackground(homeworld, 'alderaan', ['Persuasion', 'Treat Injury']);
  assert.deepEqual(homeworld.system.languages, ['High Galactic']);
  assert.deepEqual(flags(homeworld).backgroundGrantedLanguages, ['High Galactic']);
});

test('homeworld to homeworld swaps only the language the homeworld added', async () => {
  const actor = await create('alderaan', { languages: ['Huttese'], answers: [['Persuasion', 'Treat Injury']] });
  actor.system.languages.push('Shyriiwook'); // added by hand later
  await replaceBackground(actor, 'bothawui', ['Deception', 'Gather Information']);
  assert.deepEqual([...actor.system.languages].sort(), ['Bothese', 'Huttese', 'Shyriiwook']);
  assert.ok(!actor.system.languageIds.includes('High Galactic'));
  await replaceBackground(actor, 'enslaved', ['Survival']);
  assert.deepEqual([...actor.system.languages].sort(), ['Huttese', 'Shyriiwook']);
  assert.deepEqual(flags(actor).backgroundLanguages, []);
});

test('a language the character also chose is kept when the homeworld goes', async () => {
  const actor = await create('alderaan', { languages: ['High Galactic'], answers: [['Persuasion', 'Treat Injury']] });
  assert.equal(flags(actor).backgroundGrantedLanguages, undefined);
  await replaceBackground(actor, 'enslaved', ['Survival']);
  assert.deepEqual(actor.system.languages, ['High Galactic']);
});

test('a character saved before languages were recorded loses none', async () => {
  const actor = await create('alderaan', { answers: [['Persuasion', 'Treat Injury']] });
  delete flags(actor).backgroundGrantedLanguages;
  await replaceBackground(actor, 'enslaved', ['Survival']);
  assert.deepEqual(actor.system.languages, ['High Galactic']);
});

test('the old event ability goes; a label typed by hand stays', async () => {
  const actor = await create('conspiracy', { answers: [['Deception']] });
  assert.equal(flags(actor).backgroundPassiveEffects.length, 1);
  actor.system.profession = 'Bounty hunter';
  await replaceBackground(actor, 'alderaan', ['Persuasion', 'Treat Injury']);
  assert.deepEqual(flags(actor).backgroundPassiveEffects, []);
  assert.equal(actor.system.event, '');
  assert.equal(actor.system.profession, 'Bounty hunter');
});

test('class skills held by the class, or of unknown origin, are kept', async () => {
  const actor = await create('military', { answers: [['Endurance']] }); // Soldier has Endurance too
  await replaceBackground(actor, 'enslaved', ['Survival']);
  assert.equal(actor.system.skills.endurance.classSkill, true);

  const old = await create('military', { answers: [['Endurance']] });
  old.system.progression.classSkillSources = [];
  await replaceBackground(old, 'enslaved', ['Survival']);
  assert.equal(old.system.skills.endurance.classSkill, true, 'nothing proves only the background granted it');
});

test('training is never removed with a class skill', async () => {
  const actor = await create('enslaved', { answers: [['Survival']] });
  actor.system.skills.survival = { ...actor.system.skills.survival, trained: true };
  await replaceBackground(actor, 'alderaan', ['Persuasion', 'Treat Injury']);
  assert.equal(actor.system.skills.survival.classSkill, false);
  assert.equal(actor.system.skills.survival.trained, true);
});

test('level-ups never reconcile a background on their own', async () => {
  const actor = await create('enslaved', { answers: [['Survival']] });
  actor.system.event = 'Enslaved'; flags(actor).backgroundPassiveEffects = [{ name: 'left over' }];
  const before = JSON.stringify([flags(actor), actor.system.languages, actor.system.event]);
  await levelUp(actor, 'Soldier');
  assert.equal(JSON.stringify([flags(actor), actor.system.languages, actor.system.event]).includes('left over'), true);
  assert.deepEqual(JSON.parse(before)[1], actor.system.languages);
  assert.deepEqual(grapple(actor), [2]);
});

test('pure helpers: a first background resets nothing; language names match in any case', () => {
  assert.deepEqual(staleBackgroundResets({ system: {}, flags: {} }, {}), {});
  assert.deepEqual(reconcileBackgroundLanguages({ known: ['basic', 'Huttese'], owned: ['huttese'], granted: ['Basic', 'Bocce'] }),
    { languages: ['basic', 'Bocce'], owned: ['Bocce'], added: ['Bocce'], removed: ['Huttese'] });
});
