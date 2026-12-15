// EXT-6 follow-up: records compiled into nested all/any structures are evaluated through the PRODUCTION compiled path
// (PrerequisiteChecker -> canonical index -> PrerequisiteEvaluator). Per record: alternative A, alternative B, an alternative without the shared
// requirement, the shared requirement without either alternative, and an unresolved/unsupported element (fails closed).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
const say = console.log.bind(console);
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.deepClone = (v) => JSON.parse(JSON.stringify(v)); globalThis.foundry.utils.duplicate = globalThis.foundry.utils.deepClone;
globalThis.foundry.applications = { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {} } };
globalThis.window = globalThis.window ?? { addEventListener() {}, removeEventListener() {}, __SWSE_CONTRACT_INITIALIZED__: false };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = globalThis.document ?? { readyState: 'complete', addEventListener() {}, removeEventListener() {}, activeElement: null };
globalThis.fetch = async () => ({ ok: false, json: async () => { throw new Error('x'); } });
const { PrerequisiteChecker } = await import('/systems/foundryvtt-swse/scripts/data/prerequisite-checker.js');
const { installCanonicalPrerequisiteIndex } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/canonical-prerequisite-index.js');

const indexJson = JSON.parse(fs.readFileSync('data/generated/canonical-prerequisite-index.json', 'utf8'));
installCanonicalPrerequisiteIndex(indexJson);
const feats = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const featNamed = (n) => feats.find((r) => r.name === n);
const uuidOf = (r) => `Compendium.foundryvtt-swse.feats.Item.${r._id}`;
const ownedFeat = (name, display = name) => { const r = featNamed(name); return { type: 'feat', name: display, _id: `own-${r._id}`, system: {}, flags: { core: { sourceId: uuidOf(r) } } }; };
const actor = (bab, ...items) => ({ id: 'a', type: 'character', system: { attributes: {}, skills: {}, abilities: {}, bab, level: 20 }, items, flags: {} });
const meets = (a, name) => PrerequisiteChecker.checkFeatPrerequisites(a, { ...featNamed(name), uuid: uuidOf(featNamed(name)), flags: { core: { sourceId: uuidOf(featNamed(name)) } } }, {}).met;

// The index entry is COMPILED from the nested structure (never prose).
const entry = Object.values(indexJson.entries).find((e) => e.name === 'Rapid Assault' && e.domain === 'feat');
assert.equal(entry.state, 'COMPILED');
assert.equal(entry.structure.conditions[0].type, 'any');
assert.equal(entry.structure.conditions[1].type, 'bab');

// Rapid Assault: (Double Attack OR Dual Weapon Mastery I) AND BAB >= 6 (owner authorization 2026-12-11).
assert.equal(meets(actor(6, ownedFeat('Double Attack')), 'Rapid Assault'), true, 'alternative A with the shared BAB');
assert.equal(meets(actor(6, ownedFeat('Double Attack', 'Double Attack (Pistols)')), 'Rapid Assault'), true, 'a scoped Double Attack item (canonical source id) satisfies alternative A');
assert.equal(meets(actor(6, ownedFeat('Dual Weapon Mastery I')), 'Rapid Assault'), true, 'alternative B with the shared BAB');
assert.equal(meets(actor(5, ownedFeat('Double Attack')), 'Rapid Assault'), false, 'alternative A without BAB +6');
assert.equal(meets(actor(5, ownedFeat('Dual Weapon Mastery I')), 'Rapid Assault'), false, 'alternative B without BAB +6');
assert.equal(meets(actor(6), 'Rapid Assault'), false, 'BAB +6 with neither alternative');
assert.equal(meets(actor(20, ownedFeat('Weapon Finesse')), 'Rapid Assault'), false, 'an unrelated feat satisfies neither alternative');

// Unsupported/unresolved element inside the nested structure fails closed (never a pass).
const broken = JSON.parse(JSON.stringify(indexJson));
const be = Object.values(broken.entries).find((e) => e.name === 'Rapid Assault' && e.domain === 'feat');
be.structure.conditions[0].conditions.push({ type: 'mystery' });
installCanonicalPrerequisiteIndex(broken);
assert.equal(meets(actor(6, ownedFeat('Double Attack')), 'Rapid Assault'), false, 'a group with an unsupported member is rejected as a whole');
assert.equal(meets(actor(6), 'Rapid Assault'), false);
installCanonicalPrerequisiteIndex(indexJson);

// Records whose structure was NOT compiled stay uncompiled (no unauthorized or unverifiable compilation): unsupported leaf types, held source conflicts.
for (const name of ['Shield Surge', 'Sensor Link', 'Ion Shielding', 'Pincer', 'Tool Frenzy', 'Turn and Burn', 'Erratic Target', 'Slammer', 'Powerful Charge']) {
  const e = Object.values(indexJson.entries).find((x) => x.name === name && x.domain === 'feat');
  assert.notEqual(e?.state, 'COMPILED', `${name} must stay uncompiled until its unsupported element has an authority`);
}
// The legacy structured interpreter (used for non-compiled paths) handles the same nested grammar with the same rule.
const nestedCond = entry.structure.conditions;
const legacy = (a) => PrerequisiteChecker._evaluateStructuredPrerequisites(nestedCond, a, {}, 'Rapid Assault').met;
assert.equal(legacy(actor(6, ownedFeat('Dual Weapon Mastery I'))), true);
assert.equal(legacy(actor(5, ownedFeat('Dual Weapon Mastery I'))), false);
assert.equal(legacy(actor(6)), false);
assert.equal(PrerequisiteChecker._evaluateStructuredPrerequisites([{ type: 'any', conditions: [] }], actor(6), {}, 'X').met, false, 'empty group fails closed');
say('prerequisite nested compiled records: PASS');
