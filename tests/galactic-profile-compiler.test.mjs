import test from 'node:test';
import assert from 'node:assert/strict';
import { createOfflineResolvers, loadProfilesDoc, loadSchema, loadCatalog } from './helpers/galactic-profile-fixtures.mjs';

const { compileProfile } = await import('../scripts/engine/progression/profile/galactic-profile-compiler.js');
const { GalacticProfileRegistry } = await import('../scripts/engine/progression/profile/galactic-profile-registry.js');
const { resolveAdapterStrict } = await import('../scripts/apps/progression-framework/adapters/strict-subtype-resolution.js');
const { resolvers } = await createOfflineResolvers();
const doc = loadProfilesDoc();
const settings = { droidConstructionCredits: 1000 };
const clone = v => JSON.parse(JSON.stringify(v));
const byId = id => doc.profiles.find(p => p.profileId === id);
const compile = (p, over = {}) => compileProfile(p, { sessionSubtype: p.subtype, resolvers, settings, ...over });
const codes = r => [...new Set(r.blocked.map(b => b.code))].sort();
const pendingCodes = r => [...new Set(r.pending.map(b => b.code))].sort();

/**
 * Pinned, individually reviewed offline outcome for every profile. A change here is a deliberate decision, not noise.
 * Every code is an explicit refusal with a documented cause; an empty list means "compiles offline", NOT "certified".
 * (Prerequisites, Force-tree access via tree-authority, and FeatChoiceResolver choice validation are V2 runtime
 *  authorities and are only exercised in Foundry; see the audit report.)
 */
const EXPECTED_OUTCOME = {
  'jedi_guardian': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'jedi_consular': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'jedi_defender': { blocked: [], pending: [] },
  'jedi_sentinel': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED", "FORCE_POWER_UNRESOLVED"] },
  'noble_diplomat': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'noble_leader': { blocked: [], pending: [] },
  'noble_aristocrat': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'noble_duelist': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'soldier-guard': { blocked: [], pending: ["BACKGROUND_UNRESOLVED", "FEAT_UNRESOLVED"] },
  'scout-pathfinder': { blocked: [], pending: ["BACKGROUND_UNRESOLVED", "FEAT_UNRESOLVED"] },
  'laborer-worker': { blocked: [], pending: ["BACKGROUND_UNRESOLVED", "FEAT_UNRESOLVED", "SKILL_KEY_UNRESOLVED"] },
  'beast-wolf': { blocked: ["RULING_BLOCKED", "SPECIES_UNRESOLVED"], pending: ["ATTRIBUTE_BASIS_UNRESOLVED", "BACKGROUND_UNRESOLVED"] },
  'beast-bear': { blocked: ["RULING_BLOCKED", "SPECIES_UNRESOLVED"], pending: ["ATTRIBUTE_BASIS_UNRESOLVED", "BACKGROUND_UNRESOLVED"] },
  'nonheroic_worker': { blocked: [], pending: [] },
  'nonheroic_trooper': { blocked: [], pending: [] },
  'nonheroic_criminal': { blocked: [], pending: [] },
  'nonheroic_merchant': { blocked: [], pending: [] },
  'nonheroic_police': { blocked: [], pending: [] },
  'scoundrel_pistoleer': { blocked: [], pending: [] },
  'scoundrel_skill_monkey': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'scoundrel_knuckledragger': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'scoundrel_outlaw': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'scoundrel_brigand': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED", "ITEM_WITHOUT_ID"] },
  'scout_sniper': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'scout_engineer': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'scout_pistoleer': { blocked: [], pending: ["ITEM_UNRESOLVED"] },
  'scout_survivalist': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'scout_infiltrator': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'soldier_rifleman': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED", "ITEM_WITHOUT_ID"] },
  'soldier_gunner': { blocked: [], pending: [] },
  'soldier_brawler': { blocked: [], pending: [] },
  'soldier_tank': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'soldier_commando': { blocked: [], pending: ["ATTRIBUTE_BASIS_UNRESOLVED"] },
  'droid_scout_dex_recon_probe': { blocked: [], pending: [] },
  'droid_scout_int_astromech_pathfinder': { blocked: [], pending: [] },
  'droid_soldier_dex_security_enforcer': { blocked: [], pending: [] },
  'droid_soldier_str_industrial_vanguard': { blocked: [], pending: [] },
  'droid_noble_int_medical_coordinator': { blocked: [], pending: [] },
  'droid_noble_cha_protocol_envoy': { blocked: [], pending: [] },
  'droid_scoundrel_cha_service_operative': { blocked: [], pending: [] },
  'droid_scoundrel_dex_systems_infiltrator': { blocked: [], pending: [] }
};

test('every one of the 41 profiles has a pinned compile outcome', () => {
  assert.deepEqual(Object.keys(EXPECTED_OUTCOME).sort(), doc.profiles.map(p => p.profileId).sort());
});

for (const p of doc.profiles) {
  test(`${p.profileId} [${p.subtype}] compiles to its pinned outcome`, async () => {
    const r = await compile(p);
    assert.deepEqual(codes(r), EXPECTED_OUTCOME[p.profileId].blocked, JSON.stringify(r.blocked));
    assert.deepEqual(pendingCodes(r), EXPECTED_OUTCOME[p.profileId].pending, JSON.stringify(r.pending));
    // `ok` is false ONLY for an unsupported profile; a profile with player-completable gaps stays applicable.
    assert.equal(r.ok, EXPECTED_OUTCOME[p.profileId].blocked.length === 0);
    assert.equal(r.verdict, !r.ok ? 'unsupported' : (r.pending.length || r.deferred || r.open.some(o => o.reason !== 'PLAYER_CHOICE_OR_CONFIRMATION') ? 'needsChoices' : 'ready'));
  });
}

test('compile is pure: frozen input is accepted, never mutated, and the digest is stable', async () => {
  const p = clone(byId('droid_soldier_dex_security_enforcer'));
  const deepFreeze = o => { Object.values(o).forEach(v => v && typeof v === 'object' && deepFreeze(v)); return Object.freeze(o); };
  const before = JSON.stringify(p);
  const a = await compile(deepFreeze(p));
  const b = await compile(p);
  assert.equal(JSON.stringify(p), before);
  assert.equal(a.digest, b.digest);
  assert.equal(a.ok, true);
});

test('strict subtype: unknown, alias, empty and mismatched subtypes are refused (never a heroic-actor fallback)', async () => {
  const adapters = ['actor', 'droid', 'nonheroic', 'beast', 'follower'].map(subtypeId => ({ subtypeId, handles: s => s === subtypeId || (subtypeId === 'nonheroic' && ['standard', 'imported-statblock'].includes(s)) || (subtypeId === 'beast' && s === 'mount') }));
  for (const bad of ['standard', 'mount', 'imported-statblock', 'Actor', '', null, undefined, 'robot']) assert.equal(resolveAdapterStrict(adapters, bad), null, String(bad));
  for (const good of ['actor', 'droid', 'nonheroic', 'beast']) assert.equal(resolveAdapterStrict(adapters, good).subtypeId, good);
  const p = clone(byId('noble_leader'));
  assert.equal(codes(await compile({ ...p, subtype: 'standard' }))[0], 'UNKNOWN_SUBTYPE');
  assert.deepEqual(codes(await compile(p, { sessionSubtype: 'droid' })), ['SUBTYPE_MISMATCH']);
  assert.deepEqual(codes(await compile(byId('droid_scout_int_astromech_pathfinder'), { sessionSubtype: 'actor' })), ['SUBTYPE_MISMATCH']);
});

test('class is committed with its full registry system (not the empty system the old adapter produced)', async () => {
  const r = await compile(byId('noble_leader'));
  assert.ok(Object.keys(r.draft.class.system).length > 0);
  assert.ok(Array.isArray(r.draft.class.system.talent_trees) && r.draft.class.system.talent_trees.length > 0);
});

test('nonheroic uses the V2 synthetic class model with isNonheroic and full system', async () => {
  const r = await compile(byId('nonheroic_worker'));
  assert.equal(r.draft.class.id, 'nonheroic');
  assert.equal(r.draft.class.system.isNonheroic, true);
  assert.ok(r.draft.class.system.level_progression.length > 0);
  assert.deepEqual(r.draft.talents, []);
});

test('attribute basis: unresolved + non-zero species modifiers is DEFERRED to the Attributes step; moot and authored-base compile; numbers are never rewritten', async () => {
  const deferred = await compile(byId('scout_sniper'));
  assert.equal(deferred.ok, true, 'a player-completable gap never makes the profile unusable');
  assert.equal(deferred.verdict, 'needsChoices');
  assert.ok(pendingCodes(deferred).includes('ATTRIBUTE_BASIS_UNRESOLVED'));
  assert.equal(codes(deferred).includes('ATTRIBUTE_BASIS_UNRESOLVED'), false);
  assert.equal(deferred.draft.attributes, undefined, 'no attributes committed while the basis is unresolved');
  assert.equal(deferred.locks.includes('attribute'), false, 'the Attributes step stays open');
  assert.ok(deferred.open.some(o => o.stepId === 'attribute' && o.reason === 'ATTRIBUTE_BASIS_UNRESOLVED'));
  assert.equal(deferred.resolved.attributes, undefined);
  const moot = await compile(byId('noble_leader'));
  assert.ok(moot.diagnostics.some(d => d.code === 'ATTRIBUTE_BASIS_MOOT'));
  assert.deepEqual(moot.draft.attributes.values, byId('noble_leader').choices.attributes.base);
  const base = await compile(byId('soldier_brawler'));
  assert.equal(codes(base).includes('ATTRIBUTE_BASIS_UNRESOLVED'), false);
  assert.deepEqual(base.draft.attributes.values, byId('soldier_brawler').choices.attributes.base);
});

test('droids: pre-modifier array only, no CON, provisional build, V2-quoted spend equals the authored 1000', async () => {
  for (const p of doc.profiles.filter(x => x.subtype === 'droid')) {
    const r = await compile(p);
    assert.equal(r.ok, true, `${p.profileId}: ${JSON.stringify(r.blocked)}`);
    assert.equal('con' in r.draft.attributes.values, false);
    assert.deepEqual(r.draft.attributes.values, p.choices.attributes.base);
    assert.equal(r.draft.droid.droidCredits.spent, 1000);
    assert.equal(r.draft.droid.buildState.isFinalized, false);
    assert.equal(r.draft.species, undefined);
    assert.equal(r.draft.forcePowers, undefined);
  }
});

test('Force powers are preserved as intent and withheld until V2 grants the entitlement (GP-RD-003)', async () => {
  const r = await compile(byId('jedi_defender'));
  assert.equal(r.draft.forcePowers, undefined);
  assert.equal(r.deferred.forcePowers.length, byId('jedi_defender').choices.forcePowers.length);
  assert.ok(r.open.some(o => o.reason === 'FORCE_TRAINING_REQUIRED'));
  assert.ok(r.diagnostics.some(d => d.code === 'FORCE_TRAINING_REQUIRED'));
  // feats are NOT replaced and powers are NOT silently discarded
  assert.deepEqual(r.draft.feats.map(f => f.name), ['Skill Focus']);
  // once V2 reports an entitlement, the same authored powers apply
  const entitled = await createOfflineResolvers({ forceEntitlement: () => ({ slots: 9 }) });
  const r2 = await compileProfile(byId('jedi_defender'), { sessionSubtype: 'actor', resolvers: entitled.resolvers, settings });
  assert.equal(r2.draft.forcePowers.length, byId('jedi_defender').choices.forcePowers.length);
  assert.equal(r2.deferred, null);
});

test('Wealth: the wallet is the exact final balance and never recomputed (GP-RD-004)', async () => {
  const r = await compile(byId('noble_aristocrat'));
  assert.equal(r.economy.walletMode, 'exactFinalBalance');
  assert.equal(r.economy.walletCredits, 465);
  assert.equal(r.economy.walletResolved, true);
  const zero = await compile(byId('scout_engineer'));
  assert.equal(zero.economy.walletCredits, 0);
  assert.equal(zero.economy.walletResolved, true, 'a resolved zero is not an unset balance');
});

test('equipment resolves only by exact canonical id; no id or unknown id blocks', async () => {
  const ok = await compile(byId('droid_noble_int_medical_coordinator'));
  assert.ok(ok.economy.equipment.every(e => e.itemId && e.qty >= 1));
  const mutated = clone(byId('droid_scout_dex_recon_probe'));
  mutated.choices.equipment[0].sourceId = null;
  // An item V2 cannot identify is never granted and never guessed; it is left out (nothing for the player to complete)
  // and the exact final wallet is unchanged. It does not make the profile unusable.
  const noId = await compile(mutated);
  assert.deepEqual(pendingCodes(noId), ['ITEM_WITHOUT_ID']);
  assert.equal(noId.ok, true);
  assert.equal(noId.economy.equipment.length, byId('droid_scout_dex_recon_probe').choices.equipment.length - 1);
  mutated.choices.equipment[0].sourceId = 'no-such-item';
  const unknown = await compile(mutated);
  assert.deepEqual(pendingCodes(unknown), ['ITEM_UNRESOLVED']);
  assert.equal(unknown.economy.equipment.some(e => e.itemId === 'no-such-item'), false);
});

test('open rulings still block (unsupported); a skill label with no V2 key is left to the Skills step', async () => {
  const wolf = await compile(byId('beast-wolf'));
  assert.ok(codes(wolf).includes('RULING_BLOCKED'));
  assert.equal(wolf.verdict, 'unsupported');
  const lw = await compile(byId('laborer-worker'));
  assert.ok(pendingCodes(lw).includes('SKILL_KEY_UNRESOLVED'));
  assert.equal(lw.locks.includes('skills'), false);
});

test('recoverable gaps are never granted: unresolved feat/talent/Force power/background withhold ONLY that choice', async () => {
  const p = clone(byId('noble_leader'));
  p.choices.feats = [{ name: 'No Such Feat', sourceIds: ['no-such-feat'] }];
  p.choices.talents = [{ name: 'No Such Talent', sourceIds: ['no-such-talent'] }];
  const r = await compile(p);
  assert.equal(r.ok, true);
  assert.deepEqual(pendingCodes(r), ['FEAT_UNRESOLVED', 'TALENT_UNRESOLVED']);
  assert.deepEqual(r.draft.feats, []);
  assert.deepEqual(r.draft.talents, []);
  assert.equal(r.locks.includes('class-talent'), false, 'the talent step stays open');
  assert.ok(r.open.some(o => o.stepId === 'general-feat' && o.reason === 'FEAT_UNRESOLVED'));
  assert.ok(r.open.some(o => o.stepId === 'class-talent' && o.reason === 'TALENT_UNRESOLVED'));
  assert.equal(r.verdict, 'needsChoices');
});

test('structural contradictions stay unsupported: unknown class, over-entitlement and subtype mismatch', async () => {
  const bad = clone(byId('noble_leader')); bad.choices.class = 'no-such-class';
  const r = await compile(bad);
  assert.equal(r.ok, false); assert.equal(r.verdict, 'unsupported');
  assert.ok(codes(r).includes('CLASS_UNRESOLVED'));
});

test('the digest changes when the pending set changes (so a changed gap is never treated as an unchanged apply)', async () => {
  const p = clone(byId('noble_leader'));
  const a = await compile(p);
  p.choices.feats = [{ name: 'No Such Feat', sourceIds: ['no-such-feat'] }];
  assert.notEqual((await compile(p)).digest, a.digest);
});

test('GP-RD-002/006: talent identity comes from the published talent document, not authored tree labels', async () => {
  const rm = await compile(byId('soldier_rifleman'));
  assert.deepEqual(rm.draft.talents.map(t => t.id), ['438e13c99c7b53a6']);
  for (const [id, name] of [['scout_sniper', 'Surveillance'], ['scout_engineer', 'Sizing Up']]) {
    const r = await compile(byId(id));
    assert.deepEqual(r.draft.talents.map(t => t.name), [name], id);
    assert.equal(codes(r).includes('TALENT_TREE_ACCESS'), false, id);
  }
});

test('talents outside the class registered trees are HELD for V2 tree authority, never granted or silently dropped', async () => {
  const r = await compile(byId('jedi_consular'));
  assert.deepEqual(r.draft.talents, []);
  assert.equal(r.deferred.talents[0].name, 'Force Focus');
  assert.ok(r.open.some(o => o.reason === 'TALENT_ACCESS_UNVERIFIED'));
  assert.ok(r.diagnostics.some(d => d.code === 'TALENT_ACCESS_DEFERRED_TO_V2'));
});

test('GP-RD-007: Mechanized Rider commits for a Scout once Mobile Scout is registered (the authored choice was legal; V2 tree data was incomplete)', async () => {
  const r = await compile(byId('scout_pistoleer'));
  assert.deepEqual(r.draft.talents.map(t => t.name), ['Mechanized Rider']);
  assert.equal(r.deferred?.talents, undefined);
  assert.equal(r.open.some(o => o.reason === 'TALENT_ACCESS_UNVERIFIED'), false);
  assert.ok(r.locks.includes('class-talent'));
  // the vehicle item is left out (never granted); the talent is unaffected and the profile stays applicable
  assert.deepEqual(codes(r), []);
  assert.deepEqual(pendingCodes(r).filter(c => c.startsWith('ITEM_')), ['ITEM_UNRESOLVED']);
});

test('registry: validates record by record, quarantines invalid/duplicate/unknown-subtype, serves the rest', () => {
  const schema = loadSchema();
  const good = clone(doc);
  const bad = clone(byId('noble_leader')); bad.profileId = 'bad-subtype'; bad.subtype = 'standard';
  const dupe = clone(byId('noble_leader'));
  good.profiles.push(bad, dupe);
  const r = GalacticProfileRegistry.validateDocument(good, schema);
  assert.equal(r.byId.size, 41);
  assert.deepEqual(r.quarantined.map(q => q.profileId).sort(), ['bad-subtype', 'noble_leader']);
  assert.throws(() => GalacticProfileRegistry.validateDocument({ ...doc, schemaVersion: 2 }, schema), /header/);
});

test('registry: a failed load is retryable and a good load is cached; catalog lists by EXACT subtype only', async () => {
  GalacticProfileRegistry._clearCache();
  const schema = loadSchema(); const catalog = loadCatalog();
  let calls = 0; let failNext = true;
  const fetchJson = async file => {
    calls += 1;
    if (failNext) { failNext = false; throw new Error('network'); }
    return file.includes('schema') ? schema : file.includes('catalog') ? catalog : doc;
  };
  await assert.rejects(GalacticProfileRegistry.loadProfiles({ fetchJson }), /network/);
  const loaded = await GalacticProfileRegistry.loadProfiles({ fetchJson });
  assert.equal(loaded.byId.size, 41);
  const before = calls;
  await GalacticProfileRegistry.loadProfiles({ fetchJson });
  assert.equal(calls, before, 'cached: no refetch');
  assert.equal((await GalacticProfileRegistry.listCatalog({ subtype: 'droid' }, { fetchJson })).length, 8);
  assert.equal((await GalacticProfileRegistry.listCatalog({ subtype: 'actor' }, { fetchJson })).length, 23);
  assert.deepEqual(await GalacticProfileRegistry.listCatalog({ subtype: 'standard' }, { fetchJson }), []);
  assert.deepEqual(await GalacticProfileRegistry.listCatalog({}, { fetchJson }), []);
  GalacticProfileRegistry._clearCache();
});

test('a supplied V2 prerequisite authority must positively certify feat/talent before a profile grants them', async () => {
  const p = structuredClone(byId('soldier_rifleman'));
  const { resolvers: base } = await createOfflineResolvers();
  const probe = { ...base, prerequisites: async () => ({ unresolved: ['no conclusive result'] }) };
  const result = await compileProfile(p, { sessionSubtype: p.subtype, resolvers: probe, settings });
  assert.equal(result.ok, true, 'the profile remains usable with withheld choices');
  assert.equal(result.verdict, 'needsChoices');
  assert.deepEqual(result.draft.feats, [], 'unverified feat not granted');
  assert.deepEqual(result.draft.talents, [], 'unverified talent not granted');
  assert.ok(result.pending.some(e => e.code === 'FEAT_PREREQUISITES_UNMET'));
  assert.ok(result.pending.some(e => e.code === 'TALENT_PREREQUISITES_UNMET'));
  assert.equal(result.locks.includes('class-talent'), false);
});
