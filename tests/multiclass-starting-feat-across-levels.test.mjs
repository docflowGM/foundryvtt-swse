// Soldier takes Jedi: one free starting feat, reload, then the next level still knows which starting feats were never taken.
import assert from 'node:assert/strict';
import { levelUp, sessionFor, startingActor } from './helpers/level-chain.mjs';

const S = '/systems/foundryvtt-swse/scripts/';
const { PrerequisiteChecker: P } = await import(`${S}data/prerequisite-checker.js`);
const { extractActorEntitlements } = await import(`${S}items/weapon-runtime/proficiency-resolver.js`);
const { buildLevelUpEntitlementManifest } = await import(`${S}engine/progression/utils/levelup-entitlement-manifest.js`);

const soldier = startingActor({ classes: [['Soldier', 1]] });
const first = await sessionFor(soldier, 'Jedi', {});
const manifest = buildLevelUpEntitlementManifest(soldier, first.progressionSession, { selectedClass: first.progressionSession.draftSelections.class });
const option = manifest.multiclassStartingFeat.availableOptions.find((o) => /Lightsabers/.test(o.name));
assert.ok(option, JSON.stringify(manifest.multiclassStartingFeat.availableOptions));
const pick = { ...option, slotType: 'class', multiclassStartingFeat: true, source: 'multiclass-starting-feat',
  system: { ...(option.system || {}), multiclassStartingFeat: true, selectedChoice: { id: 'lightsabers', value: 'lightsabers', label: 'Lightsabers' } } };
const jedi = await levelUp(await sessionFor(soldier, 'Jedi', { feats: [pick], talents: [{ name: 'Block' }] }));

const classFeatures = new Set(manifest.automaticClassFeatures.map((f) => f.name)); // e.g. the Jedi "Lightsaber" feature
const feats = (a) => a.items.filter((i) => i.type === 'feat' && !classFeatures.has(i.name)).map((i) => i.name);
assert.deepEqual(jedi.audit.errors, []);
assert.equal(feats(jedi.actor).length, 1, `exactly the one pick: ${feats(jedi.actor)}`);
assert.ok([...extractActorEntitlements(jedi.actor).groups].includes('lightsabers'), 'combat reads the proficiency');
assert.equal(P._actorHasNamedItem(jedi.actor, {}, 'feat', 'Force Sensitivity'), false);

// Character level 3 (Jedi 2): its general feat and class feat are separate from the free pick, and nothing is granted again.
const next = await sessionFor(jedi.actor, 'Jedi', { feats: [{ name: 'Toughness', slotType: 'heroic' }, { name: 'Weapon Finesse', slotType: 'class' }] });
const m2 = buildLevelUpEntitlementManifest(jedi.actor, next.progressionSession, { selectedClass: next.progressionSession.draftSelections.class });
assert.equal(m2.multiclassStartingFeat.required, false);
assert.equal(m2.generalFeat.count, 1);
const third = await levelUp(next);
assert.deepEqual(third.audit.errors, []);
assert.deepEqual(feats(third.actor).filter((n) => /Weapon Proficiency|Force Sensitivity/.test(n)).length, 1, 'no regrant');
assert.equal(P._actorHasNamedItem(third.actor, { selectedClass: { name: 'Jedi' } }, 'feat', 'Force Sensitivity'), false, 'still not owned');
process.stdout.write('PASS multiclass starting feat across levels\n');
