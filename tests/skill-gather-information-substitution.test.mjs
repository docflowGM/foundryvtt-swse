// Feat workstream (skill substitutions): Informer (Force Unleashed CG p.33) and Cut the Red Tape (Galaxy of Intrigue p.27). Certified shape:
// Perception / Knowledge (Bureaucracy) is used in place of Gather Information. Verifies the real production substitution consumer against the
// real skill-use pack, and documents which registered Gather Information uses the declarations cover.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
const { SkillFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const rd = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feats = rd('packs/feats.db'); const uses = rd('packs/extraskilluses.db');
const actorWith = (name) => ({ id: 'a', items: name ? [{ id: 'f', type: 'feat', ...structuredClone(feats.find((d) => d.name === name)) }] : [], system: { skills: {} } });
const gi = uses.filter((u) => u.system.skill === 'gatherInformation');
const asUse = (u) => ({ ...u.system, key: u._id, label: u.system.application, _source: u });
const sub = (a, u) => SkillFeatResolver.resolveSkillUseSubstitution(a, asUse(u), 'gatherInformation', {});
const covered = (name) => gi.filter((u) => sub(actorWith(name), u)).map((u) => u.system.application);

for (const [feat, key] of [['Informer', 'perception'], ['Cut the Red Tape', 'knowledgeBureaucracy']]) {
  const c = covered(feat);
  assert.ok(c.includes('Gather Information (general)'), `${feat}: ordinary Gather Information is substituted`);
  assert.deepEqual(c.sort(), gi.map((u) => u.system.application).sort(), `${feat}: every registered Gather Information use is substituted (certified shape: Gather Information checks, no per-use limit)`);
  assert.equal(sub(actorWith(feat), gi.find((u) => u.system.application.startsWith('Gather Information')))?.skillKey, key);
  assert.equal(sub(actorWith(null), gi[0]), null, `${feat}: no substitution without the feat`);
  // never leaks to other skills
  const other = uses.find((u) => u.system.skill === 'useComputer');
  assert.equal(SkillFeatResolver.resolveSkillUseSubstitution(actorWith(feat), asUse(other), 'useComputer', {}), null, `${feat}: other skills untouched`);
  console.log(feat, 'covers:', c.join(' | '), '| not covered:', gi.map((u) => u.system.application).filter((a) => !c.includes(a)).join(' | '));
}
console.log('skill-gather-information-substitution: ok');
