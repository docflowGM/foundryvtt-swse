/**
 * Normalized draft and mutation-plan equivalence (offline; production path, not FOUNDRY_TESTED).
 *
 * Scope: the manual side receives the already-compiled, normalized selections through ordinary commitSelection calls; it
 * does not drive the step UIs. This proves the same selections yield the same mechanical plan, not that every selection
 * is reachable and valid through each manual step interface (a live Foundry acceptance item).
 *
 * Contract: applying a Galactic Profile must have the same mechanical result as a player making those exact choices
 * through ordinary chargen. For every profile the production GalacticProfileService can apply, this builds:
 *   A. the profile path: applyForShell -> real ProgressionSession -> ProgressionFinalizer._compileMutationPlan
 *   B. a manual path: a fresh ProgressionSession receiving the SAME choices through ordinary step commits
 *      (normal commit semantics, no profile bookkeeping) -> the same finalizer plan compiler
 * and compares the plans. Allowed, intentional differences only:
 *   - the profile's economy: its authored kit items and exact final wallet (a manual player would buy gear/credits
 *     through the Store instead), and the class starter lightsaber that a kit lightsaber supersedes (never two);
 *   - nondeterministic timestamps and per-session settlement records.
 * Everything else — class, species, attributes, skills, feats incl. automatic grants, talents, Force powers,
 * languages, background, droid build — must be identical. Profiles with player-completable gaps are compared on the
 * portion they apply and are labelled PARTIAL (their pending codes are listed), never certified as fully canned.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from './helpers/session-harness.mjs';
import { installPackShim, installFetchShim } from './helpers/pack-shim.mjs';
import { loadProfilesDoc, loadSchema } from './helpers/galactic-profile-fixtures.mjs';

installPackShim();
installFetchShim();
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const { GalacticProfileRegistry } = await import('../scripts/engine/progression/profile/galactic-profile-registry.js');
const { GalacticProfileService } = await import('../scripts/engine/progression/profile/galactic-profile-service.js');
const { ProgressionFinalizer } = await import('../scripts/apps/progression-framework/shell/progression-finalizer.js');
const { DroidSubtypeAdapter } = await import('../scripts/apps/progression-framework/adapters/default-subtypes.js');

const doc = loadProfilesDoc();
GalacticProfileRegistry._loaded = GalacticProfileRegistry.validateDocument(JSON.parse(JSON.stringify(doc)), loadSchema());
const clone = v => JSON.parse(JSON.stringify(v));
/** The step that owns each draft key in ordinary chargen (what a manual player's commit would come from). */
const STEP_FOR = { species: 'species', attributes: 'attribute', class: 'class', background: 'background', skills: 'skills', feats: 'general-feat', talents: 'class-talent', languages: 'languages', forcePowers: 'force-powers', droid: 'droid-builder' };
const UNSUPPORTED = ['beast-wolf', 'beast-bear'];
const GP_RD_013 = new Set(['scoundrel_brigand::Clips x2', 'soldier_rifleman::Clips x10', 'scout_pistoleer::FC-20 Speeder Bike (Used)']);
const NONDETERMINISTIC = /(At$|lastReconciled$|timestamp$|^flags\.foundryvtt-swse\.progressionCreditSettlements\.)/;

async function boot(subtype) {
  const actor = { id: 'a', name: 'New', type: subtype === 'droid' ? 'droid' : 'character', items: [], system: { level: 0, credits: 0, skills: {}, attributes: {}, abilities: {}, ...(subtype === 'droid' ? { isDroid: true } : {}) }, flags: {}, img: 'x' };
  const session = await createSession(subtype);
  if (subtype === 'droid') session.droidContext = { creationMode: 'standard-model', degree: '1st-degree', size: 'medium' };
  return { actor, session, shell: { actor, progressionSession: session, steps: [], currentStepIndex: 0, _initializeSteps: async () => {}, _persistSessionSnapshot: async () => {} } };
}
async function planOf({ actor, session }, subtype) {
  let plan = await ProgressionFinalizer._compileMutationPlan({ mode: 'chargen', sessionId: 'S', actor, progressionSession: session }, actor);
  if (subtype === 'droid') plan = await new DroidSubtypeAdapter().contributeMutationPlan(plan, session, actor);
  return plan;
}
const flat = (d, p = '', o = {}) => { for (const [k, v] of Object.entries(d ?? {})) { const path = p ? `${p}.${k}` : k; if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) flat(v, path, o); else o[path] = JSON.stringify(v); } return o; };
const selectionKeyOf = i => i.flags?.['foundryvtt-swse']?.progression?.selectionKey ?? '';
const itemKey = i => `${i.type}|${i.name}|${JSON.stringify(i.system?.selectedChoice ?? null)}|${i.system?.quantity ?? ''}`;

const results = [];
for (const profile of doc.profiles) {
  test(`equivalence — ${profile.profileId}`, async () => {
    const A = await boot(profile.subtype);
    const applied = await GalacticProfileService.applyForShell(A.shell, profile.profileId);
    if (UNSUPPORTED.includes(profile.profileId)) {
      assert.equal(applied.ok, false, 'unsupported profile must not apply');
      assert.equal(JSON.stringify(A.session.draftSelections), JSON.stringify((await boot(profile.subtype)).session.draftSelections), 'session untouched');
      results.push({ id: profile.profileId, status: 'UNSUPPORTED' });
      return;
    }
    assert.equal(applied.ok, true, `${profile.profileId}: ${applied.code} ${JSON.stringify(applied.compiled?.blocked || [])}`);

    const B = await boot(profile.subtype);
    if (profile.subtype === 'droid') B.session.droidContext = clone(A.session.droidContext);
    for (const [key, value] of Object.entries(applied.compiled.draft)) {
      assert.equal(B.session.commitSelection(STEP_FOR[key] || key, key, clone(value)), true, `manual commit ${key}`);
    }
    const [pa, pb] = [await planOf(A, profile.subtype), await planOf(B, profile.subtype)];

    // Mechanical items: identical once the profile kit and the superseded class starter lightsaber are set aside.
    const mech = (plan, drop) => plan.add.items.filter(i => !drop.includes(selectionKeyOf(i))).map(itemKey).sort();
    assert.deepEqual(mech(pa, ['galactic-profile-equipment']), mech(pb, ['class-starter-equipment']), 'class/species/feats/talents/Force powers/languages items');
    // The class starter lightsaber is replaced, never doubled: present manually exactly when the kit carries a lightsaber.
    const kit = pa.add.items.filter(i => selectionKeyOf(i) === 'galactic-profile-equipment');
    const kitSaber = kit.some(i => /lightsaber/i.test(i.name));
    const starter = pb.add.items.filter(i => selectionKeyOf(i) === 'class-starter-equipment');
    assert.equal(pa.add.items.filter(i => selectionKeyOf(i) === 'class-starter-equipment').length, 0, 'no class starter item beside a profile kit');
    if (starter.length) assert.ok(kitSaber, 'a manual starter lightsaber only differs where the kit supplies the lightsaber');

    // Actor field writes: identical except nondeterministic timestamps / settlement records.
    const fa = flat(pa.set), fb = flat(pb.set);
    const diff = [...new Set([...Object.keys(fa), ...Object.keys(fb)])].filter(k => !NONDETERMINISTIC.test(k) && fa[k] !== fb[k]);
    assert.deepEqual(diff, [], 'no unexplained actor-field difference');

    // The intentional economy: exactly the authored kit (minus GP-RD-013) and the authored final wallet.
    const authoredKit = profile.choices.equipment.filter(e => !GP_RD_013.has(`${profile.profileId}::${e.name}`));
    // Identity is the canonical document id (the item carries the pack document's own name, not the authored label).
    assert.deepEqual(kit.map(i => [i.flags['foundryvtt-swse'].progression.selectionId, i.system.quantity]).sort(), authoredKit.map(e => [e.sourceId, e.qty]).sort(), 'kit identity + quantity');
    assert.equal(pa.creditSettlement ? pa.creditSettlement.targetBalance : A.actor.system.credits, profile.choices.wallet.credits, 'exact final wallet');

    const pending = [...new Set((applied.compiled.pending || []).map(p => p.code))].sort();
    results.push({ id: profile.profileId, status: pending.length ? 'PARTIAL' : 'CANNED', pending });
  });
}

test('summary — every supported profile is equivalent; partial presets are labelled, not certified', () => {
  assert.equal(results.length, doc.profiles.length);
  assert.deepEqual(results.filter(r => r.status === 'UNSUPPORTED').map(r => r.id).sort(), [...UNSUPPORTED].sort());
  for (const r of results.filter(r => r.status === 'PARTIAL')) assert.ok(r.pending.length > 0, `${r.id} lists what the player must still choose`);
  assert.equal(results.filter(r => r.status !== 'UNSUPPORTED').length, 39);
});
