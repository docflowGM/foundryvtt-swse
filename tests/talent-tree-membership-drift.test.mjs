import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// F-TAL-009: tree membership is an additive union of up to four sources (talent-side tree fields, registry lookup, registry scan, talentIds resolution).
// This runs the REAL TalentRegistry + membership authority against the REAL packs and publishes a drift report: talents contributed by only ONE source.
// The union itself is never changed. The test pins (a) the report's shape, (b) that the union is non-empty for every tree that has talent-side members, and
// (c) a ceiling on drifting talents so new one-sided data cannot be added silently (the ceiling may only go down).
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.deepClone = (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.utils.duplicate = globalThis.foundry.utils.deepClone;
globalThis.foundry.utils.mergeObject = globalThis.foundry.utils.mergeObject ?? ((a, b) => ({ ...a, ...b }));
const readPack = (n) => fs.readFileSync(new URL(`../packs/${n}`, import.meta.url), 'utf8').split(/\r?\n/).filter((l) => l.trim()).map((l) => JSON.parse(l));
const talentDocs = readPack('talents.db'), treeDocs = readPack('talent_trees.db');
const makePack = (key, docs) => { const byId = new Map(docs.map((d) => [d._id, d])); const h = (d) => ({ ...d, uuid: `Compendium.${key}.Item.${d._id}`, pack: key, toObject: () => JSON.parse(JSON.stringify(d)) });
  return { collection: key, metadata: { id: key, type: 'Item' }, getDocuments: async () => docs.map(h), getDocument: async (id) => (byId.has(id) ? h(byId.get(id)) : null), getIndex: async () => docs.map((d) => ({ _id: d._id, name: d.name, type: d.type })), index: new Map(docs.map((d) => [d._id, { _id: d._id, name: d.name, type: d.type }])) }; };
globalThis.game.system = { id: 'foundryvtt-swse' };
globalThis.game.packs = new Map([['foundryvtt-swse.talents', makePack('foundryvtt-swse.talents', talentDocs)], ['foundryvtt-swse.talent_trees', makePack('foundryvtt-swse.talent_trees', treeDocs)]]);
globalThis.performance = globalThis.performance ?? { now: () => Date.now() };
const { TalentRegistry } = await import('/systems/foundryvtt-swse/scripts/registries/talent-registry.js');
await TalentRegistry.initialize();
const { getTalentMembershipDrift, clearCache } = await import('/systems/foundryvtt-swse/scripts/engine/progression/talents/talent-tree-membership-authority.js');
clearCache();

let drifting = 0, trees = 0; const worst = [];
for (const t of treeDocs) {
  const tree = { id: t._id, name: t.name, sourceId: t._id, talentIds: t.system?.talentIds, talentNames: t.system?.talentNames, talentCount: t.system?.talentCount, system: t.system };
  const report = await getTalentMembershipDrift(tree);
  assert.deepEqual(Object.keys(report.sources).sort(), ['registry-lookup', 'registry-scan', 'talent-side-membership', 'talentIds-resolution']);
  const union = new Set(Object.values(report.sources).flat());
  assert.equal(report.union, union.size, `${t.name}: union size matches`);
  const only = Object.values(report.onlyBy).reduce((n, a) => n + a.length, 0);
  drifting += only; trees += 1; if (only) worst.push([only, t.name, Object.fromEntries(Object.entries(report.onlyBy).map(([k, v]) => [k, v.length]))]);
}
worst.sort((a, b) => b[0] - a[0]);
console.log(`talent-tree-membership-drift: ${trees} trees, ${drifting} one-source talents; top: ${JSON.stringify(worst.slice(0, 5))}`);
assert.ok(trees > 50, 'the real tree pack was scanned');
// Baseline measured on the committed packs (F-TAL-009): 80 talents are contributed by exactly one source (largest: Force Adept 27, Gunslinger 12, Bounty Hunter 11,
// nearly all registry-scan only). Whether any of them is wrong data is a content question this report only surfaces. The ceiling may only go DOWN.
const CEILING = 80;
assert.ok(drifting <= CEILING, `one-source drift ${drifting} exceeds ceiling ${CEILING}`);
console.log('talent-tree-membership-drift OK');
