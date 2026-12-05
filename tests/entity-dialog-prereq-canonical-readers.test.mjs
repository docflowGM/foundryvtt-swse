import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// F-UIS-006: the entity dialog's prerequisite evaluation reads ability scores, class levels, BAB and owned feats/talents through the canonical authorities
// (SchemaAdapters + the actor prerequisite snapshot) instead of its own readers, so the dialog and the progression evaluator cannot disagree.
const { PrereqEngine } = await import('/systems/foundryvtt-swse/scripts/dialogs/entity-dialog/prereq-engine.js');
const { SchemaAdapters } = await import('/systems/foundryvtt-swse/scripts/utils/schema-adapters.js');
const { buildActorPrerequisiteSnapshot } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/actor-prerequisite-snapshot.js');
const item = (type, name, system = {}) => ({ id: name.toLowerCase().replace(/\W+/g, '-'), type, name, system });
const actor = {
  id: 'A1', name: 'T', type: 'character',
  system: {
    level: 3,
    // the stale mirror says Dex 8; the canonical components say 12 + 4 temp = 16
    abilities: { dex: { value: 8 } },
    attributes: { str: { base: 10 }, dex: { base: 12, racial: 0, enhancement: 0, temp: 4 }, con: { base: 10 }, int: { base: 10 }, wis: { base: 10 }, cha: { base: 10 } }
  },
  items: [item('feat', 'Weapon Focus (Lightsabers)'), item('class', 'Jedi', { level: 3 })]
};
actor.items.filter = Array.prototype.filter.bind(actor.items);
const canonical = { abilityScore: (k) => SchemaAdapters.getAbilityScore(actor, k), snapshot: buildActorPrerequisiteSnapshot(actor) };
const legacy = PrereqEngine.subjectFromActor(actor);
const subject = PrereqEngine.subjectFromActor(actor, canonical);
assert.equal(legacy.abilities.dex, 8, 'without canonical readers the local (stale-mirror) reader applies');
assert.equal(subject.abilities.dex, 16, 'with them the canonical reader is used (components summed)');
const res = PrereqEngine.evaluatePrerequisites([{ kind: 'ability', key: 'dex', value: 15 }, { kind: 'feat', value: 'Weapon Focus (Lightsabers)' }, { kind: 'level', value: 3 }, { kind: 'feat', value: 'Weapon Focus (Blasters)' }], subject);
const byKind = res.results.map(r => r.status);
assert.deepEqual(byKind, ['met', 'met', 'met', 'unmet']);
const legacyRes = PrereqEngine.evaluatePrerequisites([{ kind: 'ability', key: 'dex', value: 15 }], legacy);
assert.equal(legacyRes.results[0].status, 'unmet', 'the divergence this finding describes: the legacy reader disagrees with the canonical one');
console.log('entity-dialog-prereq-canonical-readers OK');
