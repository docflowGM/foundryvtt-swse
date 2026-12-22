/**
 * BG-RQ-001 (owner ruling 2026-12-22): "Knowledge (Any)" in a background is ONE Knowledge skill the player names, not all seven.
 * Real Background step, ledger builder, legality gate, plan compiler and Skills step resolver; only the choice dialog is answered by
 * the test. Offline: nothing here is FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANY, BackgroundRegistry, BackgroundStep, F, FLAG, KNOWLEDGE_SKILL_KEYS, OWN, S, SETTINGS, SkillState, all, answer, apply, applyBg,
  assessChargenLegality, character, finish, knowledge, levelUp, offered, open, prompts,
} from './helpers/background-step-harness.mjs';

test('Academic: choosing Knowledge asks which one, and only that skill becomes a class skill', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.equal(prompts.length, 2);
  assert.equal(prompts[1].choices.length, 7);
  assert.equal(prompts[1].requiredCount, 1);
  assert.equal(prompts[1].inputType, 'radio');
  assert.ok(prompts[1].choices.every((c) => c.checked === false), 'no Knowledge skill is picked for the player');
  assert.deepEqual(offered(ctx.shell), ['Knowledge (Physical Sciences)'], 'the Skills step is offered one skill');
  assert.equal(ctx.step.validate().isValid, true);
  await finish(ctx);
  assert.deepEqual(knowledge(ctx.actor), ['knowledgePhysicalSciences']);
  assert.deepEqual(ctx.actor.flags[FLAG].backgroundClassSkills, ['knowledgePhysicalSciences']);
  assert.notEqual(ctx.actor.system.skills.knowledgePhysicalSciences.trained, true, 'a class skill is not a trained skill');
  assert.deepEqual(ctx.actor.system.progression.classSkillSources.filter((e) => e.source === 'background').map((e) => [e.key, e.backgroundName]), [['knowledgePhysicalSciences', 'Academic']]);
});

test('every Knowledge skill can be named', async () => {
  const { skillDisplayLabel } = await import(`${S}utils/skill-normalization.js`);
  for (const key of KNOWLEDGE_SKILL_KEYS) {
    const ctx = open();
    answer([ANY], [skillDisplayLabel(key)]);
    await ctx.step.onItemCommitted('academic', ctx.shell);
    await finish(ctx);
    assert.deepEqual(ctx.actor.flags[FLAG].backgroundClassSkills, [key]);
    assert.equal(ctx.actor.system.skills[key].classSkill, true);
  }
});

test('Alderaan: Knowledge is one of the two picks', async () => {
  const ctx = open();
  answer([ANY, 'Treat Injury'], ['Knowledge (Galactic Lore)']);
  await ctx.step.onItemCommitted('alderaan', ctx.shell);
  await finish(ctx);
  assert.deepEqual([...ctx.actor.flags[FLAG].backgroundClassSkills].sort(), ['knowledgeGalacticLore', 'treatInjury']);
  assert.deepEqual(knowledge(ctx.actor), ['knowledgeGalacticLore']);
});

test('a pick without Knowledge grants no Knowledge class skill', async () => {
  const ctx = open();
  answer(['Persuasion'], ['Knowledge (Technology)']); // the second answer is for the untrained +2 only (BG-RQ-002)
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.deepEqual(knowledge(await finish(ctx)), []);
  const planet = open();
  answer(['Treat Injury', 'Persuasion']);
  await planet.step.onItemCommitted('alderaan', planet.shell);
  assert.equal(prompts.length, 1, 'a homeworld has no occupation bonus to ask about');
});

test('cancelling the Knowledge prompt changes nothing', async () => {
  const ctx = open();
  answer([ANY], null);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.ok(!ctx.session.draftSelections.background);
  answer([ANY], ['Knowledge (Physical Sciences)'], [ANY], null);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.deepEqual(offered(ctx.shell), ['Knowledge (Physical Sciences)'], 'the earlier pick stands');
});

test('changing the named skill or the background recalculates', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Physical Sciences)'], [ANY], ['Knowledge (Technology)'], ['Treat Injury']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.equal(prompts[3].choices.find((c) => c.checked)?.value, 'Knowledge (Physical Sciences)', 'the previous pick is shown');
  assert.deepEqual(offered(ctx.shell), ['Knowledge (Technology)']);
  await ctx.step.onItemCommitted('military', ctx.shell);
  assert.deepEqual(offered(ctx.shell), ['Treat Injury']);
  assert.deepEqual(knowledge(await finish(ctx)), []);
});

test('the named skill survives reopening the step, reload and later level-ups', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Life Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  const again = new BackgroundStep({ stepId: 'background' });
  BackgroundRegistry.getAll = async () => all;
  again._getSuggestedBackgrounds = async () => {}; again._restoreCustomBackgrounds = async () => {};
  ctx.session.draftSelections = JSON.parse(JSON.stringify(ctx.session.draftSelections));
  await again.onStepEnter(ctx.shell);
  assert.deepEqual(again._backgroundSkillChoices.academic, ['Knowledge (Life Sciences)']);
  assert.equal(again.validate().isValid, true);

  let actor = JSON.parse(JSON.stringify(await finish(ctx)));
  actor.items = character({ classes: [['Soldier', 1]], items: [] }).items;
  assert.deepEqual(SkillState.getBackgroundClassSkills(actor), ['knowledgeLifeSciences']);
  await levelUp(actor, 'Soldier'); await levelUp(actor, 'Soldier');
  assert.deepEqual(knowledge(actor), ['knowledgeLifeSciences']);
  assert.equal(actor.system.progression.classSkillSources.filter((e) => e.source === 'background').length, 1);
});

test('a draft that still holds the unnamed choice is stopped, never applied as seven or as none', async () => {
  const ctx = open();
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  const stale = JSON.parse(JSON.stringify(ctx.session.draftSelections).replaceAll('Knowledge (Physical Sciences)', ANY));
  ctx.step._backgroundSkillChoices.academic = [ANY];
  assert.equal(ctx.step.validate().isValid, false);
  assert.match(ctx.step.getBlockingIssues()[0], /Select Academic again and name one Knowledge skill/);
  const gate = assessChargenLegality({ draft: stale, actor: ctx.actor, subtype: 'actor', facts: {} });
  assert.ok(gate.issues.some((i) => i.code === 'CHARGEN_BACKGROUND_KNOWLEDGE_UNNAMED' && i.stepId === 'background'));
  const direct = await applyBg(ctx.actor, stale.pendingBackgroundContext);
  assert.equal(direct.success, false);
  assert.deepEqual(offered({ actor: ctx.actor, progressionSession: { currentPendingBackgroundContext: stale.pendingBackgroundContext } }), []);
  const nonheroic = await F._assessChargenEntitlements({ progressionSession: { draftSelections: stale, subtype: 'nonheroic' } }, ctx.actor);
  assert.equal(nonheroic.ok, false);
});

test('grant-all house rule: every listed skill, with the Knowledge skill still named', async () => {
  SETTINGS.backgroundSkillGrantMode = 'grant_all_listed_skills';
  try {
    const ctx = open();
    answer(['Knowledge (Bureaucracy)']);
    await ctx.step.onItemCommitted('academic', ctx.shell);
    assert.equal(prompts.length, 1, 'nothing to pick from the list');
    await finish(ctx);
    assert.deepEqual([...ctx.actor.flags[FLAG].backgroundClassSkills].sort(), ['knowledgeBureaucracy', 'persuasion', 'useComputer']);
    const military = open();
    answer();
    await military.step.onItemCommitted('military', military.shell);
    assert.deepEqual([...(await finish(military)).flags[FLAG].backgroundClassSkills].sort(), ['endurance', 'ride', 'treatInjury']);
  } finally { delete SETTINGS.backgroundSkillGrantMode; }
});

test('a character saved before the ruling keeps its Knowledge skills until its background is chosen again', async () => {
  const actor = Object.assign(character({ classes: [['Soldier', 1]], items: [] }), { flags: { [FLAG]: { backgroundLedger: { classSkills: { granted: [ANY] } }, backgroundClassSkills: [...KNOWLEDGE_SKILL_KEYS] } } });
  actor.system.skills = Object.fromEntries(KNOWLEDGE_SKILL_KEYS.map((k) => [k, { classSkill: true }])); actor.system.progression = {};
  await levelUp(actor, 'Soldier');
  assert.equal(knowledge(actor).length, 6, 'all but the one Soldier has anyway');
  const ctx = open({ actor });
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  const { mutations } = await applyBg(actor, ctx.session.draftSelections.pendingBackgroundContext);
  apply(actor, mutations);
  assert.deepEqual(knowledge(actor), ['knowledgePhysicalSciences']);
  assert.equal(actor.system.skills[OWN].classSkill, true, 'the class keeps its own');
});

test('a class that lists every Knowledge skill still grants all seven', async () => {
  const ctx = open({ cls: 'Scoundrel' });
  answer([ANY], ['Knowledge (Physical Sciences)']);
  await ctx.step.onItemCommitted('academic', ctx.shell);
  assert.ok(prompts[1].choices.every((c) => c.hint === 'Already a class skill'));
  await finish(ctx);
  for (const key of KNOWLEDGE_SKILL_KEYS) assert.equal(ctx.actor.system.skills[key].classSkill, true, key);
});
