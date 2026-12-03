import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// F-SKL-002 (table half): every real skill name in data/skills.json is fed through each skill-key normalizer that is reachable from a test, and compared with
// canonicalizeSkillKey. A normalizer that claims the canonical space must agree on EVERY skill; the report of disagreements is pinned as a ceiling that may only
// go DOWN (each migration to a delegate removes entries). This does not migrate anything: it makes drift visible and ratcheted.
const { canonicalizeSkillKey: canon } = await import('/systems/foundryvtt-swse/scripts/utils/skill-normalization.js');
const { SkillFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const { ExtraSkillUseRegistry } = await import('/systems/foundryvtt-swse/scripts/utils/extra-skill-use-registry.js');
const { SpeciesGrantLedgerBuilder } = await import('/systems/foundryvtt-swse/scripts/species/species-grant-ledger-builder.js');
const raw = JSON.parse(fs.readFileSync(new URL('../data/skills.json', import.meta.url), 'utf8'));
const names = (Array.isArray(raw) ? raw : Object.values(raw)).map((s) => (typeof s === 'string' ? s : s?.name ?? s?.label)).filter(Boolean);
assert.ok(names.length >= 20, `skills.json yielded ${names.length} names`);
const NORMALIZERS = {
  'SkillFeatResolver.normalizeSkillKey': (v) => SkillFeatResolver.normalizeSkillKey(v),
  'ExtraSkillUseRegistry._normalizeSkillKey': (v) => ExtraSkillUseRegistry._normalizeSkillKey(v),
  'SpeciesGrantLedgerBuilder._normalizeSkillKey': (v) => SpeciesGrantLedgerBuilder._normalizeSkillKey(v),
};
// Alias spellings seen in packs/prerequisites/UI (display, snake_case, case, Knowledge variants). Differences here are PINNED, not fixed: they show where delegation to
// canonicalizeSkillKey would change behavior and must be reviewed per normalizer.
const ALIAS_INPUTS = ['Use the Force', 'use_the_force', 'Gather Information', 'gatherInformation', 'Treat Injury', 'Knowledge (Galactic Lore)', 'Knowledge (Life Sciences)', ' acrobatics ', 'ACROBATICS'];
const report = {}; let total = 0;
for (const [label, fn] of Object.entries(NORMALIZERS)) {
  report[label] = [];
  for (const name of [...names, ...ALIAS_INPUTS]) {
    let got; try { got = fn(name); } catch (e) { got = `THROWS:${e.message}`; }
    if (got !== canon(name)) report[label].push(`${name} => ${got} (canonical ${canon(name)})`);
  }
  total += report[label].length;
}
for (const [label, list] of Object.entries(report)) console.log(`  ${label}: ${list.length} of ${names.length} inputs differ${list.length ? ' e.g. ' + list.slice(0, 3).join('; ') : ''}`);
// Ceiling measured on the committed tree (see console report above); may only go down.
// After the species-ledger delegation (F-SKL-002) only the all-caps ACROBATICS spelling differs (canonicalizeSkillKey leaves it as 'aCROBATICS'; the local readers
// lowercase first). That is a quirk of the canonical reader, pinned here and NOT changed because stored keys flow through it. Earlier: 0 differences on every real skill name; 5 on alias spellings (upper-case ACROBATICS for two; snake_case / camelCase for the species ledger builder, which
// slugifies to kebab/lowercase). Migrating a normalizer to delegate to canonicalizeSkillKey removes entries; the ceiling only goes down.
const CEILING = 3;
assert.ok(total <= CEILING, `skill-key drift ${total} exceeds ceiling ${CEILING}`);
console.log(`skill-key-normalizer-drift: ${total} total differences over ${names.length} skills OK`);
