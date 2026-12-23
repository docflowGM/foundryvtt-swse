/**
 * BG-RQ-003: before a character is finished, a trained skill must still be legal after a background change; after it is finished, training
 * stays and no replacement is granted. Real Background step, Skills step derivation, finalizer gate and single-step plan. Offline only.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { F, S, answer, character, finish, open, replaceBackground } from './helpers/background-step-harness.mjs';

const { SkillRegistry } = await import(`${S}engine/progression/skills/skill-registry.js`);
// As the game builds it: compendium records (class lists name their ids) plus the split Knowledge skills.
const json = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
const skillRecords = [
  ...fs.readFileSync(new URL('../packs/skills.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
    .filter((doc) => doc.name !== 'Knowledge').map((doc) => ({ id: doc._id, _id: doc._id, name: doc.name, system: doc.system })),
  ...json('../data/skills.json').filter((skill) => skill.key.startsWith('knowledge')).map((skill) => ({ ...skill, id: skill.key, _id: skill.key })),
];
SkillRegistry.isBuilt = true;
SkillRegistry.list = () => skillRecords;
SkillRegistry.getById = (id) => skillRecords.find((skill) => skill.id === id) || null;

const CODE = 'CHARGEN_SKILL_NOT_TRAINABLE';
const gate = async (ctx) => (await F._assessChargenEntitlements({ mode: 'chargen', actor: ctx.actor, progressionSession: ctx.session }, ctx.actor))
  .issues.filter((i) => i.code === CODE);

async function draft(background, answers, skills) {
  const ctx = open();
  answer(...answers);
  await ctx.step.onItemCommitted(background, ctx.shell);
  ctx.session.draftSelections.skills = skills;
  return ctx;
}
const switchTo = async (ctx, background, ...answers) => { answer(...answers); await ctx.step.onItemCommitted(background, ctx.shell); };

test('a background-only trained skill blocks finalization once the background changes', async () => {
  const ctx = await draft('enslaved', [['Survival']], ['survival', 'pilot']);
  assert.deepEqual(await gate(ctx), []);
  await switchTo(ctx, 'alderaan', ['Persuasion', 'Treat Injury']);
  const [issue] = await gate(ctx);
  assert.equal(issue.stepId, 'skills');
  assert.match(issue.message, /Survival/);
  assert.doesNotMatch(issue.message, /Pilot/);
});

test('a legal replacement clears it, including the object form of a draft pick', async () => {
  const ctx = await draft('enslaved', [['Survival']], [{ key: 'survival', trained: true }]);
  await switchTo(ctx, 'alderaan', ['Persuasion', 'Treat Injury']);
  assert.equal((await gate(ctx)).length, 1);
  ctx.session.draftSelections.skills = [{ key: 'persuasion', trained: true }];
  assert.deepEqual(await gate(ctx), []);
});

test('a skill the class also grants stays legal', async () => {
  const ctx = await draft('military', [['Endurance']], ['endurance', 'knowledgeTactics']);
  await switchTo(ctx, 'enslaved', ['Survival']);
  assert.deepEqual(await gate(ctx), []);
});

test('a finished character keeps the training and its bonus and gets no replacement pick', async () => {
  const ctx = await draft('enslaved', [['Survival']], ['survival']);
  const actor = await finish(ctx);
  assert.equal(actor.system.skills.survival.trained, true);
  actor.items = character({ classes: [['Soldier', 1]], items: [] }).items;
  const trainedBefore = Object.keys(actor.system.skills).filter((k) => actor.system.skills[k].trained === true);
  await replaceBackground(actor, 'alderaan', ['Persuasion', 'Treat Injury']);
  assert.equal(actor.system.skills.survival.classSkill, false);
  assert.equal(actor.system.skills.survival.trained, true);
  assert.deepEqual(Object.keys(actor.system.skills).filter((k) => actor.system.skills[k].trained === true), trainedBefore);
});
