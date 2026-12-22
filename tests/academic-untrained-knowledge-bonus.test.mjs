/**
 * BG-RQ-002 (owner ruling 2026-12-22): Academic's +2 competence on untrained checks covers Persuasion, Use Computer and ONE named Knowledge
 * skill. The Knowledge class-skill pick is that skill; with another pick the player names one, which grants no class skill.
 * Real Background step, plan compiler, materializer and DerivedCalculator totals. Offline: nothing here is FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANY, BackgroundRegistry, BackgroundStep, FLAG, KNOWLEDGE_SKILL_KEYS, S, SETTINGS, all, answer, apply, applyBg, assessChargenLegality,
  character, finish, knowledge, levelUp, open, prompts,
} from './helpers/background-step-harness.mjs';

const { DerivedCalculator } = await import(`${S}actors/derived/derived-calculator.js`);
const COVERED = ['persuasion', 'useComputer'];

/** Canonical keys whose total really includes the occupation +2. */
async function bonusSkills(actor) {
  const skills = (await DerivedCalculator.computeAll(actor))['system.derived.skills'];
  return Object.entries(skills).filter(([, row]) => row.occupationBonus !== 0 && row.occupationBonus !== undefined)
    .map(([key, row]) => { assert.equal(row.occupationBonus, 2, key); return key; }).sort();
}
const withKnowledge = (...keys) => [...COVERED, ...keys].sort();
async function academic(ctx, ...answers) { answer(...answers); await ctx.step.onItemCommitted('academic', ctx.shell); return ctx; }
let revision = 0;
const saved = async (ctx) => {
  const actor = JSON.parse(JSON.stringify(await finish(ctx)));
  actor.items = character({ classes: [['Soldier', 1]], items: [] }).items;
  return touch(actor);
};
const touch = (actor) => { actor.id = `academic-${++revision}`; actor._stats = { modifiedTime: revision }; return actor; };

test('Knowledge as the class skill: the +2 covers that same skill, without a second question', async () => {
  const ctx = await academic(open(), [ANY], ['Knowledge (Galactic Lore)']);
  assert.equal(prompts.length, 2);
  const actor = await saved(ctx);
  assert.deepEqual(await bonusSkills(actor), withKnowledge('knowledgeGalacticLore'));
  assert.deepEqual(knowledge(actor), ['knowledgeGalacticLore']);
});

for (const [pick, key] of [['Persuasion', 'persuasion'], ['Use Computer', 'useComputer']]) {
  test(`${pick} as the class skill: a Knowledge skill is named for the +2 and is not a class skill`, async () => {
    const ctx = await academic(open(), [pick], ['Knowledge (Galactic Lore)']);
    assert.equal(prompts.length, 2);
    assert.match(prompts[1].prompt, /does not become a class skill/);
    assert.ok(prompts[1].choices.every((choice) => choice.checked === false), 'nothing is picked for the player');
    const actor = await saved(ctx);
    assert.deepEqual(actor.flags[FLAG].backgroundClassSkills, [key]);
    assert.deepEqual(knowledge(actor), [], 'no Knowledge class skill');
    assert.ok(!actor.system.progression.classSkillSources.some((entry) => entry.key === 'knowledgeGalacticLore'));
    assert.notEqual(actor.system.skills.knowledgeGalacticLore?.trained, true);
    assert.deepEqual(await bonusSkills(actor), withKnowledge('knowledgeGalacticLore'));
  });
}

test('training a covered skill removes its +2, and losing the training restores it', async () => {
  const actor = await saved(await academic(open(), ['Persuasion'], ['Knowledge (Galactic Lore)']));
  const total = async () => (await DerivedCalculator.computeAll(touch(actor)))['system.derived.skills'].knowledgeGalacticLore.total;
  const untrained = await total();
  actor.system.skills.knowledgeGalacticLore = { ...actor.system.skills.knowledgeGalacticLore, trained: true };
  assert.equal(await total(), untrained - 2 + 5, 'trained: +5 and no occupation bonus');
  assert.deepEqual(await bonusSkills(actor), COVERED);
  actor.system.skills.knowledgeGalacticLore.trained = false;
  assert.equal(await total(), untrained);
});

test('the named skill survives reopening the step, reload and level-ups', async () => {
  const ctx = await academic(open(), ['Persuasion'], ['Knowledge (Life Sciences)']);
  ctx.session.draftSelections = JSON.parse(JSON.stringify(ctx.session.draftSelections));
  const again = new BackgroundStep({ stepId: 'background' });
  BackgroundRegistry.getAll = async () => all;
  again._getSuggestedBackgrounds = async () => {}; again._restoreCustomBackgrounds = async () => {};
  await again.onStepEnter(ctx.shell);
  assert.equal(again.validate().isValid, true);
  assert.equal(again._occupationKnowledge.academic, 'Knowledge (Life Sciences)');
  const actor = await saved(ctx);
  await levelUp(actor, 'Soldier'); await levelUp(actor, 'Soldier');
  assert.deepEqual(await bonusSkills(touch(actor)), withKnowledge('knowledgeLifeSciences'));
  assert.deepEqual(knowledge(actor), []);
});

test('naming another skill for the same occupation replaces the saved one', async () => {
  const actor = await saved(await academic(open(), ['Persuasion'], ['Knowledge (Life Sciences)']));
  const ctx = await academic(open({ actor }), ['Persuasion'], ['Knowledge (Technology)']);
  apply(actor, (await applyBg(actor, ctx.session.draftSelections.pendingBackgroundContext)).mutations);
  assert.equal(actor.flags[FLAG].occupationUntrainedBonuses.length, 1);
  assert.deepEqual(await bonusSkills(touch(actor)), withKnowledge('knowledgeTechnology'));
});

test('changing background: Alderaan removes the occupation bonus, another occupation replaces it', async () => {
  const actor = await saved(await academic(open(), ['Persuasion'], ['Knowledge (Life Sciences)']));
  const toMilitary = open({ actor: structuredClone(actor) });
  answer(['Ride']);
  await toMilitary.step.onItemCommitted('military', toMilitary.shell);
  assert.equal(prompts.length, 1, 'an occupation without "Knowledge (Any)" asks nothing more');
  apply(toMilitary.actor, (await applyBg(toMilitary.actor, toMilitary.session.draftSelections.pendingBackgroundContext)).mutations);
  assert.deepEqual(await bonusSkills(touch(toMilitary.actor)), ['endurance', 'ride', 'treatInjury']);

  const toAlderaan = open({ actor });
  answer([ANY, 'Persuasion'], ['Knowledge (Technology)']);
  await toAlderaan.step.onItemCommitted('alderaan', toAlderaan.shell);
  apply(actor, (await applyBg(actor, toAlderaan.session.draftSelections.pendingBackgroundContext)).mutations);
  assert.deepEqual(await bonusSkills(touch(actor)), []);
});

test('cancelling the bonus question changes nothing', async () => {
  const ctx = await academic(open(), ['Persuasion'], null);
  assert.ok(!ctx.session.draftSelections.background);
  await academic(ctx, ['Persuasion'], ['Knowledge (Technology)']);
  await academic(ctx, ['Use Computer'], null);
  assert.equal(prompts[1].choices.find((choice) => choice.checked)?.value, 'Knowledge (Technology)', 'the earlier answer is shown');
  assert.deepEqual((await finish(ctx)).flags[FLAG].backgroundClassSkills, ['persuasion']);
});

test('a draft without a named skill is stopped; one that took Knowledge as the class skill uses it', async () => {
  const ctx = await academic(open(), ['Persuasion'], ['Knowledge (Technology)']);
  const older = JSON.parse(JSON.stringify(ctx.session.draftSelections).replaceAll('Knowledge (Technology)', ANY));
  delete ctx.step._occupationKnowledge.academic;
  assert.match(ctx.step.getBlockingIssues()[0], /Select Academic again and name one Knowledge skill/);
  const gate = assessChargenLegality({ draft: older, actor: ctx.actor, subtype: 'actor', facts: {} });
  assert.ok(gate.issues.some((issue) => issue.code === 'CHARGEN_BACKGROUND_KNOWLEDGE_UNNAMED'));
  assert.equal((await applyBg(ctx.actor, older.pendingBackgroundContext)).success, false);

  const context = older.pendingBackgroundContext;
  context.classSkills = ['Knowledge (Tactics)']; context.pendingChoices[0].resolved = ['Knowledge (Tactics)'];
  context.ledger.classSkills = { ...context.ledger.classSkills, granted: ['Knowledge (Tactics)'] };
  const { success, mutations } = await applyBg(ctx.actor, context);
  assert.equal(success, true);
  assert.deepEqual(mutations[`flags.${FLAG}.occupationUntrainedBonuses`][0].applicableSkills, ['Knowledge (Tactics)', 'Persuasion', 'Use Computer']);
});

test('grant-all house rule: the one named Knowledge skill serves both, and trained skills still get no +2', async () => {
  SETTINGS.backgroundSkillGrantMode = 'grant_all_listed_skills';
  try {
    const actor = await saved(await academic(open(), ['Knowledge (Technology)']));
    assert.equal(prompts.length, 1);
    assert.deepEqual(await bonusSkills(actor), withKnowledge('knowledgeTechnology'));
    assert.deepEqual(knowledge(actor), ['knowledgeTechnology']);
  } finally { delete SETTINGS.backgroundSkillGrantMode; }
});

test('with several backgrounds allowed, removing one asks nothing and takes its bonus with it', async () => {
  const ctx = open();
  ctx.step._maxBackgrounds = 2;
  await academic(ctx, ['Persuasion'], ['Knowledge (Technology)']);
  answer(['Ride']);
  await ctx.step.onItemCommitted('military', ctx.shell);
  answer();
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.equal(prompts.length, 0);
  assert.deepEqual(ctx.step._committedBackgroundIds, ['military']);
  assert.deepEqual(ctx.session.draftSelections.pendingBackgroundContext.pendingChoices.map((c) => c.occupationUntrainedBonus.applicableSkills), [['Endurance', 'Ride', 'Treat Injury']]);
});

test('a character saved before the ruling is unchanged until its background is chosen again', async () => {
  const actor = touch(character({ classes: [['Soldier', 1]], items: [] }));
  actor.system.skills = {}; actor.system.progression = {};
  actor.flags = { [FLAG]: { occupationUntrainedBonuses: [{ value: 2, applicableSkills: [ANY, 'Persuasion', 'Use Computer'], type: 'untrained_competence' }] } };
  const before = JSON.stringify(actor.flags[FLAG].occupationUntrainedBonuses);
  await levelUp(actor, 'Soldier');
  assert.equal(JSON.stringify(actor.flags[FLAG].occupationUntrainedBonuses), before);
  assert.deepEqual(await bonusSkills(touch(actor)), COVERED);
  assert.equal(KNOWLEDGE_SKILL_KEYS.length, 7);
});
