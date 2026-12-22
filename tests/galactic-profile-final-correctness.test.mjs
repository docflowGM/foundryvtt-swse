/**
 * Galactic Profiles — final static correctness pass (offline; production GalacticProfileService + real ProgressionSession +
 * real ProgressionFinalizer plan compilation, V2 registries from the repository packs via the pack shim). Not FOUNDRY_TESTED.
 *
 *   1. Profile switching: a retained player edit is never hidden behind the new profile's lock, and retained edits are
 *      revalidated against the new character with the compiler's own V2 authorities.
 *   2. Apply is one selection transaction: no observer or autosave sees an intermediate state; a failed commit or a
 *      failed step rebuild restores the previous draft and reports the outcome honestly.
 *   3. Equipment identity is (pack, id) with no cross-pack fallback; a Jedi kit yields exactly one lightsaber.
 *   4. An unavailable Force entitlement authority is never read as zero.
 */
import test from 'node:test';
import { nativeId } from '../tools/lib/compendium-document-id.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSession } from './helpers/session-harness.mjs';
import { installPackShim, installFetchShim } from './helpers/pack-shim.mjs';
import { loadProfilesDoc, loadSchema, createOfflineResolvers } from './helpers/galactic-profile-fixtures.mjs';

installPackShim();
installFetchShim();
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const { GalacticProfileRegistry } = await import('../scripts/engine/progression/profile/galactic-profile-registry.js');
const { GalacticProfileService } = await import('../scripts/engine/progression/profile/galactic-profile-service.js');
const { ProgressionFinalizer } = await import('../scripts/apps/progression-framework/shell/progression-finalizer.js');
const { SessionStorage } = await import('../scripts/apps/progression-framework/shell/session-storage.js');
const { getProfileApplication, filterActiveStepsForProfile } = await import('../scripts/engine/progression/profile/galactic-profile-apply.js');
const { FeatGrantEntitlementResolver } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-grant-entitlement-resolver.js');
const { AUTHORING_CORRECTIONS } = await import('../tools/build-galactic-profiles.mjs');

const doc = loadProfilesDoc(); const schema = loadSchema();
const clone = v => JSON.parse(JSON.stringify(v));
const byId = id => clone(doc.profiles.find(p => p.profileId === id));
GalacticProfileRegistry._loaded = GalacticProfileRegistry.validateDocument(clone(doc), schema);
const ALL_STEPS = ['intro', 'species', 'attribute', 'class', 'l1-survey', 'background', 'skills', 'general-feat', 'class-talent', 'languages', 'summary'];

async function boot(subtype = 'actor', overrides = {}) {
  const actor = { id: 'a', name: 'New', type: subtype === 'droid' ? 'droid' : 'character', items: [], system: { level: 0, credits: 0, skills: {}, attributes: {}, abilities: {} }, flags: {}, img: 'x' };
  const session = await createSession(subtype);
  const notes = { watchers: [], persists: 0, inits: 0 };
  for (const key of ['class', 'species', 'attributes', 'skills', 'feats', 'talents', 'profileApplication']) session.observeSelection(key, (n, o, k) => notes.watchers.push(k));
  session.onPersist(() => { notes.persists += 1; });
  const shell = { actor, progressionSession: session, steps: [], currentStepIndex: 0, _initializeSteps: async () => { notes.inits += 1; }, _persistSessionSnapshot: async () => {}, ...overrides };
  return { actor, session, shell, notes };
}
const apply = (shell, id) => GalacticProfileService.applyForShell(shell, id);

// ---------------------------------------------------------------------------------------------------------------------------
// 1. Profile switching
// ---------------------------------------------------------------------------------------------------------------------------
test('1a. edited attributes survive a switch, are revalidated, and their step is visible (lock released)', async () => {
  const { session, shell } = await boot();
  assert.equal((await apply(shell, 'noble_leader')).ok, true);
  assert.equal(filterActiveStepsForProfile(ALL_STEPS, session).includes('attribute'), false, 'profile-satisfied step hidden');
  const edited = { ...session.draftSelections.attributes.values, cha: 17 };
  session.commitSelection('attribute', 'attributes', { values: edited }, { replace: true });
  const r = await apply(shell, 'scoundrel_pistoleer');
  assert.equal(r.ok, true);
  assert.ok(r.kept.includes('attributes'));
  assert.deepEqual(session.draftSelections.attributes.values, edited, 'the player edit is the draft value');
  const app = getProfileApplication(session);
  assert.equal(app.profileId, 'scoundrel_pistoleer');
  assert.equal(app.locks.includes('attribute'), false, 'the new profile does not lock a retained edit');
  assert.equal(filterActiveStepsForProfile(ALL_STEPS, session).includes('attribute'), true, 'the edited step is shown');
  assert.equal(r.revalidation.attributes.legal, true);
});

test('1b. edited skills: kept and visible when legal for the new class; replaced when over its allowance', async () => {
  const legal = await boot();
  await apply(legal.shell, 'noble_leader');
  legal.session.commitSelection('skills', 'skills', { trained: ['perception'], source: 'player' }, { replace: true });
  const r1 = await apply(legal.shell, 'scoundrel_pistoleer');
  assert.ok(r1.kept.includes('skills'), JSON.stringify(r1.revalidation));
  assert.deepEqual(legal.session.draftSelections.skills.trained, ['perception']);
  assert.equal(filterActiveStepsForProfile(ALL_STEPS, legal.session).includes('skills'), true);

  const over = await boot();
  await apply(over.shell, 'noble_leader');
  const many = ['acrobatics', 'climb', 'deception', 'gatherInformation', 'initiative', 'jump', 'mechanics', 'perception', 'persuasion', 'pilot', 'stealth', 'survival', 'swim'];
  over.session.commitSelection('skills', 'skills', { trained: many, source: 'player' }, { replace: true });
  const r2 = await apply(over.shell, 'scoundrel_pistoleer');
  assert.equal(r2.revalidation.skills.legal, false);
  assert.match(r2.revalidation.skills.reasons.join(' '), /allowance/);
  assert.ok(r2.replaced.some(x => x.key === 'skills' && x.reason === 'EDITED_VALUE_NO_LONGER_LEGAL'));
  assert.notDeepEqual(over.session.draftSelections.skills.trained, many, 'the illegal edit did not survive');
});

test('1c. edited feats: a feat the new character cannot take is replaced, never merged', async () => {
  const { session, shell } = await boot();
  await apply(shell, 'noble_leader');
  const nobleFeats = clone(session.draftSelections.feats);
  // Force Training needs Force Sensitivity (and trained Use the Force): the Scoundrel preset has neither.
  session.commitSelection('general-feat', 'feats', [...nobleFeats, { id: '9b7b869a86f39190', name: 'Force Training', type: 'feat', system: {} }], { replace: true });
  const r = await apply(shell, 'scoundrel_pistoleer');
  assert.equal(r.revalidation.feats.legal, false);
  assert.match(r.revalidation.feats.reasons.join(' '), /Force Training/);
  const ids = session.draftSelections.feats.map(f => f.id);
  assert.equal(ids.includes('9b7b869a86f39190'), false, 'illegal retained feat dropped');
  for (const f of nobleFeats) assert.equal(ids.includes(f.id) && !(r.compiled.draft.feats || []).some(x => x.id === f.id), false, `no stale Noble feat ${f.name}`);
});

test('1d. edited talents outside the new class trees are replaced; class edits are replaced by the new preset', async () => {
  const { session, shell } = await boot();
  await apply(shell, 'noble_leader');
  session.commitSelection('class-talent', 'talents', [...clone(session.draftSelections.talents)], { replace: true });
  session.commitSelection('class-talent', 'talents', [{ ...clone(session.draftSelections.talents[0]), system: { note: 'player-touched' } }], { replace: true });
  const r = await apply(shell, 'scoundrel_pistoleer');
  assert.equal(r.revalidation.talents.legal, false, 'a Noble talent is not in the Scoundrel trees');
  assert.deepEqual(session.draftSelections.talents.map(t => t.id), r.compiled.draft.talents.map(t => t.id));

  const c = await boot();
  await apply(c.shell, 'noble_leader');
  const soldier = (await GalacticProfileService.compileForShell(c.shell, 'soldier_gunner')).draft.class;
  c.session.commitSelection('class', 'class', soldier, { replace: true });
  const r2 = await apply(c.shell, 'scoundrel_pistoleer');
  assert.equal(r2.revalidation.class.legal, false);
  assert.equal(c.session.draftSelections.class.id, r2.compiled.draft.class.id, 'the preset identity wins');
});

// ---------------------------------------------------------------------------------------------------------------------------
// 2. Transactional Apply
// ---------------------------------------------------------------------------------------------------------------------------
test('2.1 a rejected selection commit leaves the draft exact, notifies no observer and queues no save', async () => {
  const { session, shell, notes } = await boot();
  await apply(shell, 'noble_leader');
  const before = JSON.stringify(session.draftSelections);
  notes.watchers.length = 0; notes.persists = 0;
  const real = session.commitSelection.bind(session);
  session.commitSelection = (step, key, value, opts) => (key === 'talents' ? false : real(step, key, value, opts));
  const r = await apply(shell, 'scoundrel_pistoleer');
  session.commitSelection = real;
  assert.equal(r.ok, false); assert.equal(r.code, 'COMMIT_REJECTED'); assert.equal(r.changed, false);
  assert.equal(JSON.stringify(session.draftSelections), before);
  assert.deepEqual(notes.watchers, [], 'observers never saw the intermediate class/species/attribute writes');
  assert.equal(notes.persists, 0, 'no intermediate snapshot was queued for save');
  assert.equal(session.isInSelectionTransaction(), false);
});

test('2.2 a failed step rebuild after a successful draft write rolls everything back and says so', async () => {
  let calls = 0;
  const { session, shell, notes } = await boot('actor', { _initializeSteps: async () => { calls += 1; if (calls === 1) throw new Error('step init exploded'); } });
  const before = JSON.stringify(session.draftSelections);
  const flags = { a: session.profilePickerMode, b: session.profileStepsComplete };
  const r = await apply(shell, 'noble_leader');
  assert.equal(r.ok, false); assert.equal(r.code, 'STEP_INIT_FAILED');
  assert.deepEqual([r.draftRestored, r.stepsRestored, r.changed], [true, true, false]);
  assert.match(r.error, /previous selections are unchanged/);
  assert.equal(JSON.stringify(session.draftSelections), before, 'draft restored exactly');
  assert.deepEqual([session.profilePickerMode, session.profileStepsComplete], [flags.a, flags.b], 'shell flags restored');
  assert.deepEqual(notes.watchers, []); assert.equal(notes.persists, 0);
  assert.equal(calls, 2, 'steps rebuilt once more for the restored draft');
});

test('2.3 when the step list cannot be rebuilt either, the result is honest (draft restored, steps not)', async () => {
  const { session, shell } = await boot('actor', { _initializeSteps: async () => { throw new Error('always'); } });
  const before = JSON.stringify(session.draftSelections);
  const r = await apply(shell, 'noble_leader');
  assert.deepEqual([r.ok, r.code, r.draftRestored, r.stepsRestored], [false, 'STEP_INIT_FAILED', true, false]);
  assert.match(r.error, /could not be rebuilt/);
  assert.equal(JSON.stringify(session.draftSelections), before);
});

test('2.4 a successful Apply notifies each changed key once and queues exactly one save', async () => {
  const { session, shell, notes } = await boot();
  const r = await apply(shell, 'noble_leader');
  assert.equal(r.ok, true); assert.equal(r.changed, true);
  assert.equal(notes.persists, 1);
  const counts = notes.watchers.reduce((m, k) => ({ ...m, [k]: (m[k] || 0) + 1 }), {});
  for (const [k, n] of Object.entries(counts)) assert.equal(n, 1, `${k} notified once`);
  assert.ok(counts.class && counts.profileApplication);
  assert.equal(session.isInSelectionTransaction(), false);
});

test('2.5 repeated Apply is a no-op: no write, no notification, no save', async () => {
  const { session, shell, notes } = await boot();
  await apply(shell, 'noble_leader');
  const snap = JSON.stringify(session.draftSelections);
  notes.watchers.length = 0; notes.persists = 0;
  const r = await apply(shell, 'noble_leader');
  assert.deepEqual([r.ok, r.changed], [true, false]);
  assert.equal(JSON.stringify(session.draftSelections), snap);
  assert.deepEqual(notes.watchers, []); assert.equal(notes.persists, 0);
});

test('2.6 save and reload keep the application, released locks and visibility', async () => {
  const { session, shell } = await boot();
  await apply(shell, 'noble_leader');
  session.commitSelection('attribute', 'attributes', { values: { ...session.draftSelections.attributes.values, cha: 17 } }, { replace: true });
  await apply(shell, 'scoundrel_pistoleer');
  const fresh = await createSession('actor');
  assert.equal(SessionStorage.restoreIntoSession(fresh, clone(SessionStorage._compileSessionData(session, 'chargen'))), true);
  assert.deepEqual(getProfileApplication(fresh).locks, getProfileApplication(session).locks);
  assert.deepEqual(filterActiveStepsForProfile(ALL_STEPS, fresh), filterActiveStepsForProfile(ALL_STEPS, session));
});

test('2.7 a snapshot persistence failure is recoverable and is not reported as a mechanical failure', async () => {
  const { session, shell } = await boot('actor', { _persistSessionSnapshot: async () => { throw new Error('disk'); } });
  const r = await apply(shell, 'noble_leader');
  assert.equal(r.ok, true); assert.equal(r.persisted, false);
  assert.equal(getProfileApplication(session).profileId, 'noble_leader');
});

// ---------------------------------------------------------------------------------------------------------------------------
// 3. Equipment identity
// ---------------------------------------------------------------------------------------------------------------------------
const DECLARED = new Set(JSON.parse(fs.readFileSync(new URL('../system.json', import.meta.url), 'utf8')).packs.map(p => p.name));
const packIds = (name) => new Set(fs.readFileSync(new URL(`../packs/${name}.db`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)._id));
const GP_RD_013 = new Set(['scoundrel_brigand::Clips x2', 'soldier_rifleman::Clips x10', 'scout_pistoleer::FC-20 Speeder Bike (Used)']);

test('3a. every authored equipment reference exists in its declared pack (exceptions: GP-RD-013 only)', () => {
  const unresolved = [];
  for (const p of doc.profiles) for (const e of p.choices.equipment || []) {
    const name = String(e.pack || '').replace('foundryvtt-swse.', '');
    const ok = !!(e.pack && e.sourceId && DECLARED.has(name) && packIds(name).has(e.sourceId));
    if (!ok) unresolved.push(`${p.profileId}::${e.name}`);
  }
  assert.deepEqual(new Set(unresolved), GP_RD_013);
});

const SABER = nativeId('weapons-lightsabers', 'weapon-lightsaber'); // the document id profiles load
test('3b. the lightsaber pack correction is verified against the canonical corpus, not a guess', () => {
  const corr = AUTHORING_CORRECTIONS.itemPacks['weapon-lightsaber'];
  assert.equal(corr.pack, 'foundryvtt-swse.weapons-lightsabers');
  assert.equal(packIds('weapons-lightsabers').has(SABER), true);
  assert.equal(packIds('weapons-simple').has(nativeId('weapons-simple', 'weapon-lightsaber')), false, 'the authored pack really lacks it');
  const corpus = JSON.parse(fs.readFileSync(new URL('../data/canonical/weapons.json', import.meta.url), 'utf8'));
  let record = null;
  const walk = (o) => { if (record || !o || typeof o !== 'object') return; if (o.production?.id === 'weapon-lightsaber') { record = o; return; } for (const v of Object.values(o)) walk(v); };
  walk(corpus);
  assert.equal(record?.production?.categoryPack, 'lightsabers', 'canonical categoryPack for weapon-lightsaber');
  for (const id of ['jedi_guardian', 'jedi_consular', 'jedi_defender', 'jedi_sentinel']) {
    assert.equal(byId(id).choices.equipment.find(e => e.sourceId === SABER).pack, corr.pack, id);
  }
});

test('3c. the resolver requires the declared pack: wrong pack -> ITEM_PACK_MISMATCH, no pack -> ITEM_PACK_MISSING', async () => {
  const { resolvers } = await createOfflineResolvers();
  assert.deepEqual(await resolvers.item({ sourceId: SABER, pack: 'foundryvtt-swse.weapons-lightsabers' }), { status: 'resolved', id: SABER, pack: 'foundryvtt-swse.weapons-lightsabers' });
  const wrong = await resolvers.item({ sourceId: SABER, pack: 'foundryvtt-swse.weapons-simple' });
  assert.equal(wrong.status, 'packMismatch'); assert.ok(wrong.foundIn.includes('foundryvtt-swse.weapons-lightsabers'));
  assert.equal((await resolvers.item({ sourceId: SABER })).status, 'packMissing');
  const { compileProfile } = await import('../scripts/engine/progression/profile/galactic-profile-compiler.js');
  const p = byId('jedi_defender'); p.choices.equipment.find(e => e.sourceId === SABER).pack = 'foundryvtt-swse.weapons-simple';
  const c = await compileProfile(p, { sessionSubtype: 'actor', resolvers, settings: { droidConstructionCredits: 1000 } });
  assert.ok(c.pending.some(x => x.code === 'ITEM_PACK_MISMATCH'));
  assert.equal((c.economy?.equipment || []).some(i => i.itemId === SABER), false, 'never re-homed into the kit');
});

test('3d. the finalizer loads profile items from their compiled pack only (no cross-pack fallback)', async () => {
  const good = await ProgressionFinalizer._loadCanonicalItemData({ itemId: SABER, pack: 'foundryvtt-swse.weapons-lightsabers', name: 'Lightsaber' });
  assert.equal(good?.name, 'Lightsaber');
  assert.equal(await ProgressionFinalizer._loadCanonicalItemData({ itemId: SABER, pack: 'foundryvtt-swse.weapons-simple', name: 'Lightsaber' }), null, 'a wrong pack is not rescued by searching other packs');
  assert.equal(await ProgressionFinalizer._loadCanonicalItemData({ itemId: SABER, name: 'Lightsaber' }), null);
});

test('3e. a Jedi profile plan has exactly one lightsaber, from the kit, with the authored quantity and no duplicate kit items', async () => {
  for (const id of ['jedi_guardian', 'jedi_consular', 'jedi_defender', 'jedi_sentinel']) {
    const { session, shell, actor } = await boot();
    assert.equal((await apply(shell, id)).ok, true, id);
    const plan = await ProgressionFinalizer._compileMutationPlan({ mode: 'chargen', sessionId: `S-${id}`, actor, progressionSession: session }, actor);
    const sabers = plan.add.items.filter(i => /lightsaber/i.test(i.name) && i.type === 'weapon');
    assert.equal(sabers.length, 1, `${id}: one lightsaber`);
    assert.equal(sabers[0].flags['foundryvtt-swse'].progression.selectionKey, 'galactic-profile-equipment');
    const kit = plan.add.items.filter(i => i.flags?.['foundryvtt-swse']?.progression?.selectionKey === 'galactic-profile-equipment');
    const authored = byId(id).choices.equipment.filter(e => !GP_RD_013.has(`${id}::${e.name}`));
    assert.deepEqual(kit.map(i => [i.flags['foundryvtt-swse'].progression.selectionId, i.system.quantity]).sort(), authored.map(e => [e.sourceId, e.qty]).sort(), `${id}: kit identity + quantity`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------------
// 4. Force entitlement fails closed
// ---------------------------------------------------------------------------------------------------------------------------
test('4. an unavailable Force entitlement authority is not zero: powers are held, flagged and never granted', async () => {
  const ok = await GalacticProfileService.compileForShell((await boot()).shell, 'jedi_defender');
  assert.equal(ok.pending.some(p => p.code === 'FORCE_ENTITLEMENT_UNAVAILABLE'), false);
  const realResolve = FeatGrantEntitlementResolver.resolve;
  FeatGrantEntitlementResolver.resolve = () => { throw new Error('registry not ready'); };
  try {
    const p = byId('jedi_guardian');
    const c = await GalacticProfileService.compileForShell((await boot()).shell, p.profileId);
    if (p.choices.forcePowers.length) {
      assert.ok(c.pending.some(x => x.code === 'FORCE_ENTITLEMENT_UNAVAILABLE'), JSON.stringify(c.pending.map(x => x.code)));
      assert.equal((c.draft.forcePowers || []).length, 0, 'nothing granted on an unverifiable entitlement');
      assert.equal(c.pending.some(x => x.code === 'FORCE_TRAINING_REQUIRED'), false, 'not misreported as a zero entitlement');
    }
  } finally { FeatGrantEntitlementResolver.resolve = realResolve; }
});
