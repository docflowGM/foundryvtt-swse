// The Xyra'tek sequence end to end: Skill Training (Use the Force) at one level, reload, then Skill Focus at a later level.
import assert from 'node:assert/strict';
import { levelUp, sessionFor, startingActor } from './helpers/level-chain.mjs';

const { FeatChoiceResolver: R } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-choice-resolver.js');
const pick = (name, skill, slotType) => ({ name, slotType, system: { selectedChoice: { id: skill, value: skill } } });
const focusable = (actor) => R._resolveSkillChoiceOptions(actor, { pending: {} }, { trainedOnly: true }).map((o) => String(o.id).toLowerCase());

const jedi = startingActor({ classes: [['Jedi', 2]], skills: { stealth: { trained: true }, endurance: { trained: true } } });
assert.ok(!focusable(jedi).includes('usetheforce'));

const third = await levelUp(await sessionFor(jedi, 'Jedi', { feats: [pick('Skill Training', 'useTheForce', 'heroic')], talents: [{ name: 'Block' }] }));
assert.deepEqual(third.audit.errors, []);
assert.equal(third.actor.system.skills.useTheForce.trained, true);
assert.notEqual(third.actor.system.skills.useTheForce.focused, true);
assert.equal(third.actor.items.filter((i) => i.name.startsWith('Skill Training')).length, 1);
assert.ok(focusable(third.actor).includes('usetheforce'), 'recognised after reload');

const fourth = await levelUp(await sessionFor(third.actor, 'Jedi', { feats: [pick('Skill Focus', 'useTheForce', 'class')], attributes: { mode: 'levelup-ability-increase', increases: { str: 1, wis: 1 }, abilityIncreaseLevel: 4 } }));
assert.deepEqual(fourth.audit.errors, []);
assert.equal(fourth.actor.system.skills.useTheForce.trained, true);
assert.equal(fourth.actor.system.skills.useTheForce.focused, true);
assert.equal(fourth.actor.system.skills.stealth.trained, true, 'other training is untouched');
process.stdout.write('PASS skill training across levels\n');
