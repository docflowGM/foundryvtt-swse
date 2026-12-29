// FC-028/FC-144 follow-up: an unresolved droid size stays unresolved through every unprotected consumer; GM override keeps provenance.
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ game: { packs: new Map(), user: { isGM: true, id: 'gm1', name: 'GM One' }, settings: { settings: { has: () => true }, get: () => 0, set: async () => {} } } });
for (const l of ['log', 'info', 'debug']) console[l] = () => {};
const R = await import('/systems/foundryvtt-swse/scripts/domain/droids/droid-size-rules.js');
const P = await import('/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js');
const T = await import('/systems/foundryvtt-swse/scripts/engine/progression/droids/droid-trait-rules.js');
const S = await import('/systems/foundryvtt-swse/scripts/data/droid-part-schema.js');
const { DROID_SYSTEMS } = await import('/systems/foundryvtt-swse/scripts/data/droid-systems.js');
const { quoteDroidBuild } = await import('/systems/foundryvtt-swse/scripts/domain/droids/droid-build-quote.js');
const { EncumbranceEngine } = await import('/systems/foundryvtt-swse/scripts/engine/encumbrance/EncumbranceEngine.js');
const O = await import('/systems/foundryvtt-swse/scripts/engine/droids/droid-size-override.js');

const UNKNOWN = ['', null, undefined, ' ', 'unknown', 'tall', 'N/A'];

test('size rules: only the nine published sizes are known; nothing defaults', () => {
  for (const v of UNKNOWN) assert.equal(R.normalizeDroidSizeOrNull(v), null);
  assert.equal(R.normalizeDroidSizeOrNull(' Large '), 'large');
  assert.equal(R.firstKnownDroidSize('', null, 'small', 'large'), 'small');
  assert.equal(R.firstKnownDroidSize('', undefined), null);
  assert.equal(R.DROID_NEW_PLAYER_DEFAULT_SIZE, 'medium');
});

test('locomotion speeds: Fine/Diminutive read the Core "Up to Small" column; unknown size gives null, never Medium speed', () => {
  const walking = DROID_SYSTEMS.locomotion.find(l => l.id === 'walking');
  const table = { walking: [4, 6, 8], wheeled: [6, 8, 10], tracked: [4, 6, 8], hovering: [6, 6, 6], flying: [9, 12, 12] };
  for (const [id, [upToSmall, medium, large]] of Object.entries(table)) {
    const def = DROID_SYSTEMS.locomotion.find(l => l.id === id);
    for (const s of ['fine', 'diminutive', 'tiny', 'small']) assert.equal(R.getPublishedLocomotionSpeed(def, s), upToSmall, `${id} ${s}`);
    assert.equal(R.getPublishedLocomotionSpeed(def, 'medium'), medium, `${id} medium`);
    for (const s of ['large', 'huge', 'gargantuan', 'colossal']) assert.equal(R.getPublishedLocomotionSpeed(def, s), large, `${id} ${s}`);
  }
  for (const v of UNKNOWN) assert.equal(R.getPublishedLocomotionSpeed(walking, v), null);
});

test('builder quote: Fine/Diminutive locomotion has a printed speed; unknown size blocks; chosen locomotion is kept on a size change', () => {
  const build = size => quoteDroidBuild({ droidSize: size, droidDegree: '2nd-degree', droidSystems: { locomotion: { id: 'wheeled' }, processor: { id: 'heuristic' }, appendages: [{ id: 'hand' }, { id: 'hand' }], accessories: [] } });
  const fine = build('fine').lines.find(l => l.group === 'locomotion');
  assert.equal(fine.speed, 6);
  assert.equal(build('diminutive').lines.find(l => l.group === 'locomotion').speed, 6);
  const med = build('medium'), large = build('large');
  assert.equal(med.lines.find(l => l.group === 'locomotion').id, 'wheeled');
  assert.equal(large.lines.find(l => l.group === 'locomotion').id, 'wheeled', 'size change does not replace the chosen locomotion');
  assert.equal(med.lines.find(l => l.group === 'locomotion').speed, 8);
  assert.equal(large.lines.find(l => l.group === 'locomotion').speed, 10);
  for (const v of ['', null, 'tall']) {
    const q = build(v);
    assert.notEqual(q.ok, true, `unknown size ${v} is not quotable`);
    assert.ok(q.reasons.some(r => /UNKNOWN_SIZE/.test(r)));
  }
});

test('trait rules: unknown size has no package, ability mods, locomotion or speed (never Medium)', () => {
  for (const v of UNKNOWN) {
    assert.equal(T.getDroidSizePackage(v), null);
    assert.equal(T.getDroidSizeAbilityMods(v), null);
    assert.equal(T.getDroidSizeDefaultLocomotion(v), null);
    assert.equal(T.getDroidSizeBaseSpeed(v), null);
    assert.equal(T.getPCDroidDefaultLocomotion(v), null);
  }
  assert.equal(T.getDroidSizePackage('medium').defaultLocomotion, 'walking');
  assert.equal(T.getDroidSizeDefaultLocomotion('small'), 'tracked');
  assert.equal(T.getPCDroidDefaultLocomotion('medium').id, 'walking');
  assert.equal(T.getPCDroidDefaultLocomotion('small').id, 'tracked');
  assert.equal(T.getPCDroidDefaultLocomotion('large'), null, 'other sizes are GM-controlled: no default');
  // The ONLY legitimate Medium default is a NEW player droid's starting selection.
  const cfg = T.getPCDroidStartingConfig('1st-degree', undefined);
  assert.equal(cfg.size, 'medium'); assert.equal(cfg.locomotion.id, 'walking');
  assert.equal(T.getPCDroidStartingConfig('1st-degree', 'small').locomotion.id, 'tracked');
});

test('self-destruct: unknown size has no damage or burst; published sizes unchanged', () => {
  for (const v of UNKNOWN) { assert.equal(S.getSelfDestructDamage(v), null); assert.equal(S.getSelfDestructBurstSquares(v), 0); }
  assert.equal(S.getSelfDestructDamage('medium'), '6d6');
  assert.equal(S.getSelfDestructDamage('large'), '8d6');
  assert.equal(S.getSelfDestructDamage('fine'), null, 'no printed standard self-destruct damage for Fine: not invented');
  assert.equal(S.getSelfDestructDamage('diminutive', { miniaturized: true }), '4d6');
});

const actor = (size, extra = {}) => ({ type: 'droid', name: 'D', system: { size, droidSystems: { size }, abilities: {}, attributes: { str: { total: 12 } } }, items: [], ...extra });

test('encumbrance: unresolved size computes no capacity and says so; published size still computes', () => {
  for (const v of ['', undefined, null]) {
    const e = EncumbranceEngine.calculateEncumbrance(actor(v));
    assert.equal(e.sizeUnresolved, true); assert.equal(e.label, 'Size Unresolved');
    assert.equal(e.capacity, null); assert.equal(e.heavyThreshold, null); assert.equal(e.normalLift, null);
  }
  const ok = EncumbranceEngine.calculateEncumbrance(actor('medium'));
  assert.notEqual(ok.sizeUnresolved, true); assert.ok(Number.isFinite(ok.heavyThreshold));
});

test('presentation: GM override is labelled as a GM determination, never as published', () => {
  const rec = { source: 'GM_OVERRIDE', size: 'large' };
  const r = P.resolveDroidSizePresentation('large', { override: rec });
  assert.equal(r.status, 'GM_OVERRIDE'); assert.equal(r.label, 'Large (GM override)'); assert.equal(r.source, 'GM_OVERRIDE');
  assert.equal(P.resolveDroidSizePresentation('large').source, 'PUBLISHED');
  assert.equal(P.resolveDroidSizePresentation('', { override: rec }).status, 'UNRESOLVED');
  assert.match(P.DROID_SIZE_UNRESOLVED_NOTICE, /^Size Unresolved — GM verification required for size-dependent mechanics\.$/);
});

const engineSpy = () => { const calls = []; return { calls, updateActor: async (a, data, opts) => { calls.push({ data, opts }); } }; };
const gm = { isGM: true, id: 'gm1', name: 'GM One' };

test('GM override: validation (GM only, droid only, size, reason, never over a published size)', () => {
  const a = actor('');
  assert.equal(O.validateDroidSizeOverride(a, { size: 'large', reason: 'p88' }, { user: { isGM: false } }).code, 'NOT_GM');
  assert.equal(O.validateDroidSizeOverride({ type: 'character', system: {} }, { size: 'large', reason: 'x' }, { user: gm }).code, 'NOT_A_DROID');
  assert.equal(O.validateDroidSizeOverride(a, { size: 'tall', reason: 'x' }, { user: gm }).code, 'INVALID_SIZE');
  assert.equal(O.validateDroidSizeOverride(a, { size: 'large', reason: '  ' }, { user: gm }).code, 'REASON_REQUIRED');
  assert.equal(O.validateDroidSizeOverride(actor('small'), { size: 'large', reason: 'x' }, { user: gm }).code, 'SIZE_ALREADY_PUBLISHED');
  assert.equal(O.validateDroidSizeOverride(a, { size: 'Large', reason: 'p88' }, { user: gm }).ok, true);
});

test('GM override: writes size + provenance through the mutation authority; refusals write nothing; re-override keeps history', async () => {
  const spy = engineSpy();
  const a = actor('');
  const refused = await O.applyDroidSizeOverride(a, { size: 'large', reason: 'p88' }, { user: { isGM: false }, actorEngine: spy });
  assert.equal(refused.ok, false); assert.equal(spy.calls.length, 0);

  const done = await O.applyDroidSizeOverride(a, { size: 'large', reason: 'Scavenger p88 reading' }, { user: gm, now: 1000, actorEngine: spy });
  assert.equal(done.ok, true); assert.equal(spy.calls.length, 1);
  const { data, opts } = spy.calls[0];
  assert.equal(data['system.size'], 'large'); assert.equal(data['system.droidSystems.size'], 'large');
  const rec = data['flags.foundryvtt-swse.droidSizeOverride'];
  assert.deepEqual({ ...rec }, { schema: 'swse-droid-size-override-v1', source: 'GM_OVERRIDE', size: 'large', previousSize: null, originalStatus: 'UNRESOLVED',
    setBy: { id: 'gm1', name: 'GM One' }, setAt: 1000, reason: 'Scavenger p88 reading', history: [] });
  assert.equal(opts.source, 'droid-size-override');

  const again = actor('large', { flags: { 'foundryvtt-swse': { droidSizeOverride: rec } } });
  const second = await O.applyDroidSizeOverride(again, { size: 'huge', reason: 'GM correction' }, { user: gm, now: 2000, actorEngine: spy });
  assert.equal(second.ok, true);
  const r2 = spy.calls[1].data['flags.foundryvtt-swse.droidSizeOverride'];
  assert.equal(r2.size, 'huge'); assert.equal(r2.previousSize, 'large'); assert.equal(r2.originalStatus, 'UNRESOLVED');
  assert.equal(r2.history.length, 1); assert.equal(r2.history[0].size, 'large'); assert.equal(r2.history[0].setAt, 1000);
});

test('combineDroidAbilityMods: an unknown size adds no size modifier and does not throw (galactic-profile droid prerequisites)', async () => {
  const rules = await import('/systems/foundryvtt-swse/scripts/engine/progression/droids/droid-trait-rules.js');
  const withSize = rules.combineDroidAbilityMods('3rd', 'medium');
  assert.deepEqual(rules.combineDroidAbilityMods('3rd', undefined), withSize);
  assert.deepEqual(rules.combineDroidAbilityMods('3rd', ''), withSize);
});

test('follower droid: a chassis with no chosen size is never given Medium (installation refuses; creator writes no size/speed)', async () => {
  const fs = await import('node:fs');
  const creator = fs.readFileSync(new URL('../scripts/apps/follower-creator.js', import.meta.url), 'utf8');
  assert.ok(!/droidConfig\.size \|\| 'medium'/.test(creator), 'follower creator must not default the size to medium');
  assert.ok(!/droidConfig\.speed \|\| 6/.test(creator), 'follower creator must not invent speed 6');
  const svc = fs.readFileSync(new URL('../scripts/domain/droids/droid-initial-installation-service.js', import.meta.url), 'utf8');
  assert.match(svc, /size: droidConfig\?\.size \?\? ''/);
  const confirm = fs.readFileSync(new URL('../scripts/apps/progression-framework/steps/follower-steps/follower-confirm-step.js', import.meta.url), 'utf8');
  assert.ok(!/droidConfig\.size \|\| 'medium'/.test(confirm));
  const { resolveFollowerDroidInstallation } = await import('/systems/foundryvtt-swse/scripts/domain/droids/droid-initial-installation-service.js');
  const withSystems = { droidDegree: '2nd-degree', droidSystems: { locomotion: { id: 'walking', speed: 6 } } };
  let sized = null, unsized = null;
  try { sized = resolveFollowerDroidInstallation({ id: 'f1', system: {} }, { ...withSystems, size: 'medium' }); } catch (e) { sized = e; }
  try { unsized = resolveFollowerDroidInstallation({ id: 'f1', system: {} }, { ...withSystems }); } catch (e) { unsized = e; }
  // Whatever a sized chassis does, an unsized one must never install as if Medium: it either throws or installs nothing new.
  assert.ok(unsized instanceof Error || unsized?.installedSystems == null, 'unsized chassis must not be seeded as Medium');
});
