// Feat workstream 1: Recall (Force Unleashed CG p.35): "Once per day, reroll any Knowledge skill check in which you are trained and keep the better result."
// Real pack record, real SkillFeatResolver. The once-per-day limit is labelled for the table to track (owner direction 2026-12-07), never claimed as enforced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const recall = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((d) => d.name === 'Recall');
const KNOWLEDGE = ['knowledgeBureaucracy', 'knowledgeGalacticLore', 'knowledgeLifeSciences', 'knowledgePhysicalSciences', 'knowledgeSocialSciences', 'knowledgeTactics', 'knowledgeTechnology'];
const actor = (trainedKeys) => ({ id: 'a', items: [{ id: 'f', type: 'feat', ...structuredClone(recall) }], system: { skills: Object.fromEntries([...KNOWLEDGE, 'acrobatics'].map((k) => [k, { trained: trainedKeys.includes(k) }])) } });
const opts = (a, k) => S.getSkillRerollOptions(a, k, {});
for (const k of KNOWLEDGE) {
  const a = actor([k]);
  const o = opts(a, k);
  assert.equal(o.length, 1, `${k}: trained Knowledge check offers the reroll`);
  assert.equal(o[0].outcome, 'keepBetter'); assert.equal(o[0].oncePer, 'day'); assert.equal(o[0].id, 'recall');
}
assert.deepEqual(opts(actor([]), 'knowledgeTactics'), [], 'untrained Knowledge skill: no reroll');
assert.deepEqual(opts(actor(['knowledgeTactics']), 'knowledgeBureaucracy'), [], 'trained in one Knowledge skill does not cover another');
assert.deepEqual(opts(actor(['acrobatics']), 'acrobatics'), [], 'non-Knowledge skill: no reroll');
assert.match(String(recall.system.prerequisites), /Trained in at least one Knowledge skill/);
console.log('recall-knowledge-reroll: ok');
