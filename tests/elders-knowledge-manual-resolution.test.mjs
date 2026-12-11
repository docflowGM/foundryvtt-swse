// Elder's Knowledge (Unknown Regions p.24) is certified MANUAL_RESOLUTION: the substitution is made at the table. Proves Foundry claims nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const feat = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((d) => d.name === "Elder's Knowledge");
assert.match(feat.system.benefit, /Once per encounter.*substitute a Knowledge \(Galactic Lore\) or Knowledge \(Social Sciences\) check for a Wisdom or Wisdom -?related check/i, 'pack benefit matches the printed Benefit');
const actor = { id: 'a', items: [{ id: 'f', type: 'feat', ...structuredClone(feat) }], system: { skills: {} } };
for (const [skill, use] of [['perception', { application: 'Notice' }], ['survival', { application: 'Track' }], ['treatInjury', { application: 'First Aid' }]]) {
  assert.equal(S.resolveSkillUseSubstitution(actor, use, skill, {}), null, `${skill}: no automatic substitution is claimed`);
}
const src = fs.readFileSync('scripts/engine/skills/skill-feat-resolver.js', 'utf8');
assert.ok(!/toSkillOptions/.test(src), 'no consumer reads the Elder\'s Knowledge toSkillOptions field (the substitution carrier needs fromSkill/toSkill, which it lacks)');
console.log("elders-knowledge-manual-resolution: ok");
