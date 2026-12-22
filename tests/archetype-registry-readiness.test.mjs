/**
 * The archetype data is loaded once at system ready and before any suggestion is scored. Real registry, startup hooks and suggestion
 * engine; only fetch and the logger are controlled. Not FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
registerFoundryPathLoader(); installFoundryShimGlobals({ game: { items: [] } });
globalThis.window ??= globalThis;
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} } }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class AppV2 { static DEFAULT_OPTIONS = {}; static PARTS = {}; }
globalThis.foundry.applications ??= { api: { ApplicationV2: AppV2, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {}, DocumentSheetV2: class {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, ux: {}, handlebars: {} };
const S = '/systems/foundryvtt-swse/scripts/';
const { SWSELogger } = await import(`${S}utils/logger.js`);
const warnings = [];
for (const l of ['log', 'info', 'debug', 'error']) { console[l] = () => {}; if (SWSELogger[l]) SWSELogger[l] = () => {}; }
console.warn = () => {}; SWSELogger.warn = (...a) => warnings.push(a.map(String).join(' '));

const net = { calls: [], down: new Set() };
globalThis.fetch = async (url) => {
  const rel = String(url).replace('/systems/foundryvtt-swse/', ''); net.calls.push(rel);
  if (net.down.has(rel)) return { ok: false, status: 503, json: async () => ({}) };
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) } : { ok: false, status: 404, json: async () => ({}) };
};
const LEGACY = 'data/class-archetypes.json', SSOT = 'data/archetypes.json';
const loads = (rel) => net.calls.filter((c) => c === rel).length;
const reset = (...down) => { net.calls.length = 0; net.down = new Set(down); warnings.length = 0; };
let n = 0;
const fresh = async () => (await import(`${pathToFileURL(path.join(ROOT, 'scripts/engine/archetype/archetype-registry.js')).href}?case=${++n}`)).ArchetypeRegistry;
const clock = Date.now; let skew = 0; Date.now = () => clock() + skew;

test('concurrent requests share one load and both datasets are complete', async () => {
  reset(); const R = await fresh();
  assert.equal(R.getReadiness().status, 'uninitialized');
  const states = await Promise.all([R.initialize(), R.ensureReady(), R.ensureReady(), R.initialize()]);
  assert.deepEqual(states.map((s) => s.status), Array(4).fill('ready'));
  await R.ensureReady(); await R.initialize();
  assert.equal(loads(LEGACY), 1); assert.equal(loads(SSOT), 1);
  assert.ok(R.getStats().count > 100); assert.equal(R.getStats().ssot.count, 297);
  assert.equal(R.getParents().length, 97); assert.equal(R.getSpecializations().length, 200);
});

test('the two datasets keep separate identities', async () => {
  reset(); const R = await fresh(); await R.initialize();
  const legacy = R.getAll()[0];
  assert.equal(R.get(legacy.id).name, legacy.name); assert.equal(R.get('jedi_shadow'), null, 'a canonical id is not a legacy id');
  assert.equal(R.getArchetype('jedi_shadow').name, 'Jedi Shadow'); assert.ok(R.getByClassRoute('scoundrel').length > 0);
  for (const id of [undefined, null, '', 'nope']) assert.equal(R.get(id), null);
  assert.deepEqual(warnings, []);
});

test('an unreadable file is a failure, not an empty success; retries are limited; recovery works', async () => {
  reset(LEGACY); const R = await fresh();
  const failed = await R.ensureReady();
  assert.equal(failed.status, 'failed'); assert.match(failed.error, /class-archetypes\.json: HTTP 503/); assert.equal(R.isInitialized(), false);
  assert.equal(failed.ssot, true, 'the other dataset still loads');
  for (let i = 0; i < 20; i++) await R.ensureReady();
  assert.equal(loads(LEGACY), 1, 'no reload per request');
  net.down.clear(); assert.equal((await R.ensureReady()).status, 'failed');
  skew += 31000; assert.equal((await R.ensureReady()).status, 'ready');
  assert.equal(loads(LEGACY), 2); assert.equal(loads(SSOT), 1, 'a loaded dataset is not loaded again');
});

test('missing canonical data is degraded, and a lookup before loading warns once, only for a real id', async () => {
  reset(SSOT); const R = await fresh();
  for (let i = 0; i < 50; i++) R.get(undefined);
  assert.equal(warnings.length, 0);
  for (let i = 0; i < 50; i++) R.get('jedi-x');
  assert.equal(warnings.length, 1);
  const s = await R.ensureReady(); assert.equal(s.status, 'degraded'); assert.equal(R.isInitialized(), true);
});

// ---- real suggestion path, on the shared registry instance ----
const { ArchetypeRegistry: Live } = await import(`${S}engine/archetype/archetype-registry.js`);
const { SuggestionEngine } = await import(`${S}engine/suggestion/SuggestionEngine.js`);
const { SuggestionService } = await import(`${S}engine/suggestion/SuggestionService.js`);
const pack = (f) => fs.readFileSync(path.join(ROOT, 'packs', f), 'utf8').split('\n').filter(Boolean).map(JSON.parse).map((d) => ({ ...d, id: d._id }));
const feats = pack('feats.db').slice(0, 60); const talents = pack('talents.db').slice(0, 60);
const actor = (over = {}) => {
  const items = [{ id: 'c', type: 'class', name: 'Scoundrel', system: { level: 4, classId: 'scoundrel' } }];
  items.get = (id) => items.find((i) => i.id === id);
  return { id: 'yarek', name: 'Yarek', type: 'character', flags: {}, getFlag: () => undefined, items,
    system: { level: 4, details: {}, attributes: Object.fromEntries(Object.entries({ str: 9, dex: 18, con: 14, int: 13, wis: 15, cha: 16 }).map(([k, base]) => [k, { base, racial: 0, enhancement: 0, temp: 0 }])), skills: {}, ...over } };
};
const rank = (list) => list.map((x) => [x.name, x.suggestion?.tier ?? null, x.suggestion?.confidence ?? null, x.archetypeEvidence ?? null]);
const OPT = { buildIntent: { themes: {}, primaryThemes: [], prestigeAffinities: [], priorityPrereqs: [], signals: {}, mentorBiases: {} } };
const run = async (a = actor()) => ({ f: rank(await SuggestionEngine.suggestFeats(feats, a, {}, OPT)), t: rank(await SuggestionEngine.suggestTalents(talents, a, {}, OPT)) });

let baseline;
test('unavailable archetype data: advice still works, says so, warns once and changes no legality', async () => {
  reset(LEGACY);
  const r = await run();
  assert.equal(r.f.length, feats.length, 'every candidate is still returned');
  assert.ok(r.f.every(([, tier, , e]) => tier === null || e === 'unavailable'));
  assert.equal(loads(LEGACY), 1); assert.equal(warnings.filter((w) => w.includes('ArchetypeRegistry')).length, 0);
  baseline = r;
});

test('cold start: suggestions wait for the data and match an already loaded registry', async () => {
  reset(); skew += 31000;
  const [a, b] = await Promise.all([run(), run()]);
  assert.equal(Live.getReadiness().status, 'ready'); assert.equal(loads(LEGACY), 1);
  assert.deepEqual(a, b); assert.deepEqual(await run(), a, 'repeated level-ups are deterministic');
  assert.ok(a.f.every(([, , , e]) => e === null));
  // This actor records no archetype and has no system.details.class (nothing writes it), so archetype evidence never applied to it.
  assert.deepEqual(a.f.map((x) => x.slice(0, 3)), baseline.f.map((x) => x.slice(0, 3)), 'rankings of a real character are unchanged');
  assert.deepEqual(a.f.map((x) => x[0]), baseline.f.map((x) => x[0]), 'the candidate list does not depend on archetypes');
  assert.equal(warnings.filter((w) => w.includes('ArchetypeRegistry')).length, 0);
});

test('archetype evidence is applied once when the actor has an archetype route', async () => {
  const { FeatRegistry } = await import(`${S}registries/feat-registry.js`);
  const arch = Live.getByClass('scoundrel').find((x) => x.recommended.feats.length);
  const target = feats[0]; const real = FeatRegistry.getAll; const resolve = Live.resolveFeatKeywords;
  Live.resolveFeatKeywords = async () => [target.id]; let lookups = 0; const get = Live.get; Live.get = function (id) { lookups += id ? 1 : 0; return get.call(this, id); };
  try {
    const out = await SuggestionEngine.suggestFeats([target, feats[1]], actor({ details: { class: 'scoundrel' }, buildIntent: { archetypeId: arch.id } }), {}, OPT);
    const one = lookups; lookups = 0;
    await SuggestionEngine.suggestFeats(feats, actor({ details: { class: 'scoundrel' }, buildIntent: { archetypeId: arch.id } }), {}, OPT);
    assert.equal(lookups, one, 'lookups do not grow with the number of candidates');
    assert.ok(out[0].suggestion.tier >= out[1].suggestion.tier);
  } finally { Live.resolveFeatKeywords = resolve; Live.get = get; FeatRegistry.getAll = real; }
});

test('an answer cached without archetype data is not reused after it loads', () => {
  const real = Live.getReadiness; const key = () => SuggestionService.describeRequest(actor(), 'sheet', { domain: 'feats' }).key;
  const ready = key(); Live.getReadiness = () => ({ legacy: false }); const without = key(); Live.getReadiness = real;
  assert.notEqual(ready, without); assert.equal(key(), ready);
});

test('system ready loads the archetypes before it announces readiness', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/engine/progression/hooks/system-init-hooks.js'), 'utf8');
  const start = src.indexOf('ArchetypeRegistry.ensureReady()'), awaited = src.indexOf('await archetypesLoading'), announced = src.indexOf("callAll('swse:progression:initialized'");
  assert.ok(start > 0 && start < src.indexOf('StableKeyMigration.runFullMigration') && start < awaited && awaited < announced);
});
