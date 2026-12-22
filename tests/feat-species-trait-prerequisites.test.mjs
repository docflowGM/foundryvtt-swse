/**
 * Feats with a species, species-trait, size or droid prerequisite (owner directive 2026-12-22; Yarek, a Twi'lek Scoundrel, was offered Dreadful
 * Rage and Metamorph). Real FeatStep, AbilityEngine, PrerequisiteChecker and finalization validator over the real packs; species are applied by the
 * production species materializer.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './helpers/session-harness.mjs';
import { installPackShim, installFetchShim } from './helpers/pack-shim.mjs';
import { makeActor, selectSpecies } from './helpers/species-actor-sim.mjs';

installPackShim(); installFetchShim();
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
globalThis.foundry.applications = {
  ...(globalThis.foundry.applications || {}),
  api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {}, DialogV2: class {} },
  handlebars: { renderTemplate: async () => '' },
  ux: { TextEditor: { implementation: { enrichHTML: async (v) => v } } },
};
const refusals = [];
globalThis.ui = { notifications: { warn: (m) => refusals.push(m), info() {}, error() {} } };

const base = '/systems/foundryvtt-swse/scripts/';
const { FeatRegistry } = await import(`${base}registries/feat-registry.js`);
const { TalentRegistry } = await import(`${base}registries/talent-registry.js`);
await FeatRegistry.initialize(); await TalentRegistry.initialize();
const { installCanonicalPrerequisiteIndex } = await import(`${base}engine/progression/prerequisites/canonical-prerequisite-index.js`);
const index = JSON.parse(fs.readFileSync(new URL('../data/generated/canonical-prerequisite-index.json', import.meta.url), 'utf8'));
installCanonicalPrerequisiteIndex(index);
const { PrerequisiteChecker } = await import(`${base}data/prerequisite-checker.js`);
const { AbilityEngine } = await import(`${base}engine/abilities/AbilityEngine.js`);
const { FeatStep } = await import(`${base}apps/progression-framework/steps/feat-step.js`);
const { buildPendingSpeciesContext } = await import(`${base}engine/progression/helpers/build-pending-species-context.js`);
const { validateFinalProgressionPrerequisites } = await import(`${base}engine/progression/validation/finalization-prerequisite-validator.js`);
const { SpeciesRegistry } = await import(`${base}engine/registries/species-registry.js`);

const FEATS = fs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse)
  .map((f) => ({ ...f, id: f._id, uuid: `Compendium.foundryvtt-swse.feats.Item.${f._id}` }));
const feat = (name) => { const f = FEATS.find((x) => x.name === name); assert.ok(f, name); return structuredClone(f); };

let n = 0;
/** An actor with every ability at `score`, the given BAB and trained skills, and a species applied by the production materializer. */
async function character(species, { score = 18, con = score, bab = 15, trained = ['deception', 'mechanics'], ownedFeats = [] } = {}) {
  const a = makeActor();
  a.id = `sp-${++n}`; a.name = 'Yarek';
  if (species) await selectSpecies(a, species);
  for (const [k, v] of Object.entries(a.system.attributes)) { v.base = k === 'con' ? con : score; v.racial = 0; }
  a.system.bab = bab; a.system.baseAttackBonus = bab; a.system.level = Math.max(1, bab);
  for (const s of trained) a.system.skills[s] = { trained: true };
  a.items.push(...ownedFeats.map((name) => ({ id: `f-${name}`, type: 'feat', name, system: {} })));
  return a;
}
const flags = (a) => a.flags['foundryvtt-swse'];
const legal = (a, name, pending = {}) => AbilityEngine.evaluateAcquisition(a, feat(name), pending).legal;
const missing = (a, name, pending = {}) => AbilityEngine.evaluateAcquisition(a, feat(name), pending).missingPrereqs.join('; ');
const finalize = (a, feats, draft = {}, mode = 'levelup') => validateFinalProgressionPrerequisites({
  actor: a, mode, progressionSession: { mode, actor: a, draftSelections: { feats, ...draft }, getSelection: (k) => ({ feats, ...draft })[k] },
});

test('Yarek: a Twi\'lek with everything but the species trait is refused Dreadful Rage and Metamorph, with the reason', async () => {
  const yarek = await character("Twi'lek");
  assert.equal(legal(yarek, 'Dreadful Rage'), false);
  assert.match(missing(yarek, 'Dreadful Rage'), /species trait: Rage/);
  assert.equal(legal(yarek, 'Metamorph'), false);
  assert.match(missing(yarek, 'Metamorph'), /species trait: Shapeshift/);
});

test('legitimate owners qualify, and every other clause still applies', async () => {
  assert.equal(legal(await character('Wookiee'), 'Dreadful Rage'), true, missing(await character('Wookiee'), 'Dreadful Rage'));
  assert.equal(legal(await character('Wookiee', { bab: 0 }), 'Dreadful Rage'), false, 'Rage without BAB +1');
  assert.equal(legal(await character('Clawdite'), 'Metamorph'), true, missing(await character('Clawdite'), 'Metamorph'));
  assert.equal(legal(await character('Clawdite', { con: 12 }), 'Metamorph'), false, 'Shapeshift, Constitution 12');
  assert.equal(legal(await character('Clawdite', { trained: [] }), 'Metamorph'), false, 'Shapeshift, untrained in Deception');
  for (const species of ['Chistori', 'Mantellian Savrip', 'Rakata']) assert.equal(legal(await character(species), 'Extra Rage'), true, species);
});

test('stale, revoked or suppressed metadata is not ownership; an owned but inactive trait is', async () => {
  for (const record of [false, null, { id: 'rage', revoked: true }, { id: 'rage', suppressed: true }]) {
    const a = await character("Twi'lek");
    flags(a).speciesTraits.Rage = record;
    assert.equal(legal(a, 'Dreadful Rage'), false, JSON.stringify(record));
  }
  const revoked = await character('Wookiee');
  for (const key of ['hasRage', 'rageUnlocked']) flags(revoked)[key] = false;
  flags(revoked).speciesTraits.Rage.revoked = true;
  assert.equal(legal(revoked, 'Dreadful Rage'), false, 'a revoked trait stays revoked although its id is still listed');
  const resting = await character('Wookiee');
  flags(resting).rageActive = false; flags(resting).rageUsesSpent = 1;
  assert.equal(legal(resting, 'Dreadful Rage'), true, 'not raging and out of uses is still ownership');
});

test('a GM-granted trait with provenance counts without the native species', async () => {
  const trait = await character("Twi'lek");
  flags(trait).speciesTraits.Shapeshift = { id: 'shapeshift', source: 'gm-grant', grantedBy: 'GM' };
  assert.equal(legal(trait, 'Metamorph'), true);
  const rage = await character("Twi'lek");
  flags(rage).hasRage = true;
  assert.equal(legal(rage, 'Dreadful Rage'), true, 'RageEngine actor-level unlock that the species did not write');
});

test('chargen: the pending species decides, a change refreshes legality, and it replaces the species already on the actor', async () => {
  const blank = await character(null);
  const wookiee = { pendingSpeciesContext: await buildPendingSpeciesContext(null, 'Wookiee') };
  const twilek = { pendingSpeciesContext: await buildPendingSpeciesContext(null, "Twi'lek") };
  assert.ok(wookiee.pendingSpeciesContext && twilek.pendingSpeciesContext);
  assert.equal(legal(blank, 'Dreadful Rage'), false, 'no species yet');
  assert.equal(legal(blank, 'Dreadful Rage', wookiee), true);
  assert.equal(legal(blank, 'Bowcaster Marksman', wookiee), true, 'named species from the draft');
  assert.equal(legal(blank, 'Dreadful Rage', twilek), false, 'changed to Twi\'lek');
  assert.equal(legal(blank, 'Bowcaster Marksman', twilek), false);
  const former = await character('Wookiee');
  assert.equal(legal(former, 'Dreadful Rage', twilek), false, 'the former species no longer counts');
  assert.equal(legal(former, 'Bowcaster Marksman', twilek), false);
});

test('switching the applied species removes eligibility; a reloaded actor evaluates the same', async () => {
  const a = await character('Wookiee');
  assert.equal(legal(a, 'Extra Rage'), true);
  await selectSpecies(a, 'Human');
  assert.equal(legal(a, 'Extra Rage'), false, 'the acquisition cache does not keep the old verdict');
  for (const [species, name, expected] of [['Wookiee', 'Dreadful Rage', true], ["Twi'lek", 'Dreadful Rage', false], ['Clawdite', 'Metamorph', true]]) {
    const reloaded = JSON.parse(JSON.stringify(await character(species)));
    AbilityEngine.clearAcquisitionCache();
    assert.equal(legal(reloaded, name), expected, `${species} ${name}`);
  }
});

test('an actor older than the species entitlement records is read from its species record', async () => {
  const old = await character(null); old.system.species = 'Wookiee';
  assert.equal(legal(old, 'Extra Rage'), true);
  const other = await character(null); other.system.species = "Twi'lek";
  assert.equal(legal(other, 'Extra Rage'), false);
});

/** The real FeatStep over the real feats, with only the slot/draft lookups that need a rendered shell supplied. */
function featStep(actor, pending = {}) {
  const step = new FeatStep({ stepId: 'general-feat', slotType: 'heroic' });
  step._allFeats = FEATS.map((f) => structuredClone(f));
  step._buildPendingAbilityData = () => structuredClone(pending);
  const shell = { actor, mode: 'levelup', progressionSession: { draftSelections: {}, getSelection: () => null }, committedSelections: new Map() };
  return { step, shell };
}

test('FeatStep: neither feat is in Available Only for Yarek; both appear for legitimate owners; Show All gives the reason', async () => {
  const names = async (species) => { const { step, shell } = featStep(await character(species)); return { step, set: new Set((await step._getLegalFeats(shell.actor, shell)).map((f) => f.name)) }; };
  const yarek = await names("Twi'lek");
  assert.equal(yarek.set.has('Dreadful Rage'), false); assert.equal(yarek.set.has('Metamorph'), false);
  assert.ok(yarek.set.has('Survivor of Ryloth'), 'a Twi\'lek feat he does qualify for');
  assert.match(yarek.step._allFeats.find((f) => f.name === 'Dreadful Rage').unavailabilityReason, /Rage/);
  assert.ok((await names('Wookiee')).set.has('Dreadful Rage'));
  assert.ok((await names('Clawdite')).set.has('Metamorph'));
});

test('FeatStep: clicking an illegal card commits nothing, even with a stale isAvailable flag', async () => {
  const { step, shell } = featStep(await character("Twi'lek"));
  const stale = { ...feat('Dreadful Rage'), isAvailable: true };
  step._getFeat = () => stale; step._getCommittedFeatSelections = () => []; step._getRequiredFeatCount = () => 1;
  let built = 0; step._buildCanonicalFeatSelection = () => { built += 1; return null; };
  refusals.length = 0;
  await step._onItemCommittedBase({ id: stale._id }, shell);
  assert.equal(built, 0);
  assert.ok(refusals.some((m) => /Rage/.test(m)), JSON.stringify(refusals));
  shell.actor = await character('Wookiee');
  await step._onItemCommittedBase({ id: stale._id }, shell).catch(() => {});
  assert.equal(built, 1, 'the same click works for a Wookiee');
});

test('finalization blocks a forged or orphaned selection and passes a legitimate one', async () => {
  const forged = await finalize(await character("Twi'lek"), [{ id: feat('Dreadful Rage')._id, name: 'Dreadful Rage', isAvailable: true }]);
  assert.equal(forged.ok, false); assert.match(forged.errors.join(), /Dreadful Rage.*Rage/);
  const unresolvable = await finalize(await character("Twi'lek"), [{ id: 'no-such-id', uuid: 'Compendium.none.none.Item.none', name: 'Metamorph' }]);
  assert.equal(unresolvable.ok, false, 'never downgraded to a warning');
  const fine = await finalize(await character('Wookiee'), [{ id: feat('Dreadful Rage')._id, name: 'Dreadful Rage' }]);
  assert.deepEqual(fine.errors, []);
  const blank = await character(null);
  const chosen = [{ id: feat('Extra Rage')._id, name: 'Extra Rage' }];
  assert.equal((await finalize(blank, chosen, { pendingSpeciesContext: await buildPendingSpeciesContext(null, 'Wookiee') }, 'chargen')).ok, true);
  assert.equal((await finalize(blank, chosen, { pendingSpeciesContext: await buildPendingSpeciesContext(null, "Twi'lek") }, 'chargen')).ok, false, 'species changed after the feat was picked');
});

test('finalization blocks a species requirement even when the feat document cannot be loaded', async () => {
  const { ProgressionContentAuthority } = await import(`${base}engine/progression/content/progression-content-authority.js`);
  const real = ProgressionContentAuthority.getFeatDocument;
  ProgressionContentAuthority.getFeatDocument = async () => null;
  try {
    const r = await finalize(await character("Twi'lek"), [{ name: 'Metamorph' }]);
    assert.equal(r.ok, false); assert.match(r.errors.join(), /Shapeshift/);
  } finally { ProgressionContentAuthority.getFeatDocument = real; }
});

test('a species name cannot pass as an unknown phrase while the species registry is not loaded', async () => {
  const a = await character("Twi'lek");
  SpeciesRegistry._initialized = false;
  const entries = SpeciesRegistry._entries; SpeciesRegistry._entries = [];
  try { AbilityEngine.clearAcquisitionCache(); assert.equal(legal(a, 'Bowcaster Marksman'), false); }
  finally { SpeciesRegistry._entries = entries; SpeciesRegistry._initialized = true; AbilityEngine.clearAcquisitionCache(); }
});

const SPECIES_TYPES = new Set(['species', 'species_trait', 'isDroid', 'non_droid', 'cyborg_or_implant', 'droid_system', 'droid_system_any', 'droid_system_count', 'droid_system_slot_count', 'size_at_least']);
const RESTRICTED = /species trait|\bdroid\b|cyborg|wookiee|gungan|twi'lek|or larger/i;
const flat = (list) => list.flatMap((p) => (p.groups ? p.groups.flatMap(flat) : [p]));
const textOf = (f) => PrerequisiteChecker._getCanonicalPrerequisiteText('feat', f) || f.system.prerequisite || f.system.prerequisites || '';

test('every feat with a species, trait, size or droid clause has only executable predicates, and is never evaluated from an incomplete structure', () => {
  const restricted = FEATS.filter((f) => RESTRICTED.test(textOf(f)));
  assert.equal(restricted.length, 41, restricted.map((f) => f.name).join(', '));
  for (const f of restricted) {
    const parsed = flat(PrerequisiteChecker._parseLegacyPrerequisites(textOf(f), 'feat'));
    assert.ok(parsed.some((p) => SPECIES_TYPES.has(p.type)), `${f.name}: ${JSON.stringify(parsed)}`);
    assert.deepEqual(parsed.filter((p) => /advisory|unresolved/.test(p.type)), [], f.name);
    const entry = index.entries[f.uuid];
    if (entry.state === 'COMPILED') assert.ok(JSON.stringify(entry.structure).includes('"species"'), `${f.name} is COMPILED without its species clause`);
  }
});

test('a strong Human qualifies for none of the restricted feats except the ones closed only to droids or by size', async () => {
  const human = await character('Human', { ownedFeats: ['Pin', 'Crush', 'Martial Arts I', 'Dodge', 'Point-Blank Shot', 'Precise Shot', 'Aiming Accuracy', 'Controlled Rage', 'Skill Focus (Deception)', 'Force Sensitivity'] });
  const allowed = FEATS.filter((f) => RESTRICTED.test(textOf(f)) && legal(human, f.name)).map((f) => f.name).sort();
  assert.deepEqual(allowed, ['Force Sensitivity', 'Instinctive Attack', 'Instinctive Defense', 'Powerful Charge']);
});

test('alternatives and size are enforced: Ion Shielding, Shield Surge, Tool Frenzy, Powerful Charge', async () => {
  const droid = async (opts = {}, size = 'medium') => { const a = await character(null, opts); a.type = 'droid'; a.system.isDroid = true; a.system.size = size; return a; };
  assert.equal(legal(await droid({ score: 14 }), 'Ion Shielding'), true, missing(await droid({ score: 14 }), 'Ion Shielding'));
  assert.equal(legal(await droid({ score: 10 }), 'Ion Shielding'), false, 'droid, Strength 10');
  assert.equal(legal(await droid(), 'Shield Surge'), true);
  assert.equal(legal(await droid({ trained: [] }), 'Shield Surge'), false, 'untrained droid');
  assert.match(missing(await droid({}, 'tiny'), 'Tool Frenzy'), /Small/i);
  assert.equal(legal(await character('Human', { bab: 0 }), 'Powerful Charge'), false, 'Medium but BAB +0');
});
