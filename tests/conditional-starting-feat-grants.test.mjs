// Conditional "*" class starting feats (Noble: Linguist; Scout: Shake It Off) through the REAL offline chargen session,
// grant ledger, projection, entitlement resolver, finalizer plan and production projection onto the actor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installOfflineEnvironment } from '../tools/playtest-bot/offline/offline-env.mjs';
import { runOneChargen } from '../tools/playtest-bot/offline/run-offline.mjs';
import { installTemplateModel, projectAfter } from '../tools/playtest-bot/offline/levelup-chain.mjs';
import { buildCatalog } from '../tools/playtest-bot/core/catalog.mjs';
import { createCoverage } from '../tools/playtest-bot/core/picker.mjs';
import { SUITE } from '../tools/playtest-bot/core/scenario.mjs';

const env = await installOfflineEnvironment({ quiet: true });
installTemplateModel();
const { ProjectionEngine } = await import('../scripts/apps/progression-framework/shell/projection-engine.js');
const { LanguageEngine } = await import('../scripts/engine/progression/engine/language-engine.js');

const catalog = buildCatalog({ runSeed: '20261216', count: 5 });
const coverage = createCoverage();
const built = {};
for (const scenario of catalog.suites[SUITE.CHARGEN]) {
  const result = await runOneChargen({ env, scenario, coverage });
  built[result.startingClass] = result;
}

/** A fresh copy of a real chargen session's draft with chosen scores / skills / class. */
function fixture(className) {
  const { actor, session } = built[className].fixtureSource;
  return { actor, session, original: structuredClone(session.draftSelections) };
}
function setScore(session, key, score) {
  const a = structuredClone(session.draftSelections.attributes);
  const species = Number(a.speciesMods?.[key] || 0);
  a.values[key] = a.baseValues[key] = score - species;
  a.finalValues[key] = score;
  a.modifiers[key] = Math.floor((score - 10) / 2);
  session.commitSelection('attribute', 'attributes', a);
}
const setSkills = (session, trained) => session.commitSelection('skills', 'skills', { ...session.draftSelections.skills, trained });
const state = (actor, session) => ({ mode: 'chargen', actor, progressionSession: session, sessionId: session.sessionId });
const feats = (actor) => Array.from(actor.items).filter((i) => i.type === 'feat');
const named = (list, name) => list.filter((f) => f.name === name);
async function outcome(actor, session) {
  const projection = await ProjectionEngine.buildProjection(session, actor);
  const finalized = await projectAfter(actor, state(actor, session));
  return { rail: projection.abilities.feats, items: feats(finalized), finalized };
}

test('Noble: Linguist follows effective Intelligence 13+ in the preview rail and on the finalized actor', async () => {
  const { actor, session } = fixture('Noble');
  for (const [int, expected] of [[12, 0], [13, 1], [14, 1], [12, 0], [16, 1]]) { // includes going back and lowering INT
    setScore(session, 'int', int);
    const { rail, items } = await outcome(actor, session);
    assert.equal(named(rail, 'Linguist').length, expected, `rail at INT ${int}`);
    assert.equal(named(items, 'Linguist').length, expected, `items at INT ${int}`);
  }
});

test('Noble INT 14: Feats (3) before a general feat, class provenance, 3 Linguist languages plus 2 for Intelligence', async () => {
  const { actor, session, original } = fixture('Noble');
  setScore(session, 'int', 14);
  session.commitSelection('general-feat', 'feats', []);
  const { rail, items, finalized } = await outcome(actor, session);
  assert.deepEqual(rail.map((f) => f.name).sort(), ['Linguist', 'Weapon Proficiency (Pistols)', 'Weapon Proficiency (Simple Weapons)']);
  assert.equal(rail.find((f) => f.name === 'Linguist').sourceClass, 'Noble');
  const [linguist] = named(items, 'Linguist');
  assert.equal(linguist.system.grantedByClass, true);
  assert.equal(linguist.flags['foundryvtt-swse'].sourceClass, 'Noble');

  const shell = { actor, mode: 'chargen', progressionSession: session };
  assert.equal(globalThis.game.__swseActiveProgressionShell ?? null, null, 'no global active-shell fallback in play');
  assert.equal(LanguageEngine.calculateBonusLanguagesAvailable(actor, { shell, includePending: true }), 2 + 3);

  // confirming again on the finalized actor (retry / rehydration) adds no second copy
  const again = feats(await projectAfter(finalized, state(finalized, session)));
  for (const name of ['Linguist', 'Weapon Proficiency (Pistols)']) assert.equal(named(again, name).length, 1, name);

  // a checkpoint round trip of the draft gives the same answer
  session.draftSelections = JSON.parse(JSON.stringify(session.draftSelections));
  assert.equal(named((await outcome(actor, session)).items, 'Linguist').length, 1);
  Object.assign(session.draftSelections, original);
});

test('changing to another base class drops the provisional Linguist and keeps that class package', async () => {
  const { actor, session, original } = fixture('Noble');
  setScore(session, 'int', 14);
  for (const className of ['Soldier', 'Jedi', 'Scoundrel', 'Scout']) {
    session.commitSelection('class', 'class', structuredClone(fixture(className).session.draftSelections.class));
    const { rail, items } = await outcome(actor, session);
    assert.equal(named(rail, 'Linguist').length, 0, className);
    assert.equal(named(items, 'Linguist').length, 0, className);
  }
  Object.assign(session.draftSelections, original);
});

test('Scout: Shake It Off needs Constitution 13 and trained Endurance', async () => {
  const { actor, session } = fixture('Scout');
  for (const [con, trained, expected] of [[13, ['endurance', 'stealth'], 1], [12, ['endurance'], 0], [14, ['stealth'], 0], [13, ['endurance'], 1]]) {
    setScore(session, 'con', con);
    setSkills(session, trained);
    const { rail, items } = await outcome(actor, session);
    assert.equal(named(rail, 'Shake It Off').length, expected, `rail CON ${con} ${trained}`);
    assert.equal(named(items, 'Shake It Off').length, expected, `items CON ${con} ${trained}`);
  }
});

test('the other base classes keep their starting packages', () => {
  const names = async (c) => (await outcome(built[c].fixtureSource.actor, built[c].fixtureSource.session)).items.map((i) => i.name);
  return Promise.all(['Jedi', 'Scoundrel', 'Soldier'].map(names)).then(([jedi, scoundrel, soldier]) => {
    for (const n of ['Force Sensitivity', 'Weapon Proficiency (Lightsabers)', 'Weapon Proficiency (Simple Weapons)']) assert.ok(jedi.includes(n), n);
    for (const n of ['Point-Blank Shot', 'Weapon Proficiency (Pistols)', 'Weapon Proficiency (Simple Weapons)']) assert.ok(scoundrel.includes(n), n);
    for (const n of ['Armor Proficiency (Light)', 'Armor Proficiency (Medium)', 'Weapon Proficiency (Rifles)']) assert.ok(soldier.includes(n), n);
  });
});

const slots = (actor, session) => LanguageEngine.calculateBonusLanguagesAvailable(actor, { shell: { actor, mode: 'chargen', progressionSession: session }, includePending: true });

test('Noble language picks follow the same grant: INT bonus + Linguist, never doubled, with or without the global shell', async () => {
  const { actor, session, original } = fixture('Noble');
  session.commitSelection('general-feat', 'feats', []);
  const stale = { actor: { id: 'someone-else' }, progressionSession: { draftSelections: { attributes: { finalValues: { int: 8 } } } } };
  for (const fallback of [null, stale, { actor, progressionSession: session }]) {
    globalThis.game.__swseActiveProgressionShell = fallback;
    for (const [int, expected] of [[12, 1], [13, 1 + 2], [14, 2 + 3], [12, 1]]) {
      setScore(session, 'int', int);
      assert.equal(slots(actor, session), expected, `INT ${int}`);
      assert.equal(slots(actor, session), expected, 'repeated evaluation');
      assert.equal(named((await outcome(actor, session)).rail, 'Linguist').length, int >= 13 ? 1 : 0);
    }
  }
  globalThis.game.__swseActiveProgressionShell = null;

  // the finalized actor, reloaded from plain data with no progression session, still owns it and still counts five
  setScore(session, 'int', 14);
  const { finalized } = await outcome(actor, session);
  const reloaded = { ...finalized, id: finalized.id, system: JSON.parse(JSON.stringify(finalized.system)), items: Array.from(finalized.items) };
  assert.equal(named(feats(reloaded), 'Linguist').length, 1);
  assert.equal(LanguageEngine.calculateBonusLanguagesAvailable(reloaded, {}), 5);
  Object.assign(session.draftSelections, original);
});
