import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildFeatNormalizationDiff } from './helpers/feat-normalization-diff.mjs';
import { checkPopulation } from './helpers/feat-normalization-population.mjs';
import { classifyFeat, loadRuntimeConsumerText, consumerPattern, hookOnlyCoverage, renderSemanticMarkdown, renderOwnerDecisionMarkdown } from './helpers/feat-semantic-reconcile.mjs';
// PKG-E2 / F-FEA-003 second pass: semantic reconciliation of the 93 differing feats (owner ruling on AUD-RQ-FEA-003). Classifies and cites; never changes a
// representation or decides a rule. `--write` regenerates the two reports under docs/audits/.
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const rep = await buildFeatNormalizationDiff(root);
const { DEFAULT_ATTACK_OPTIONS } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');
const identities = JSON.parse(fs.readFileSync(`${root}/data/canonical/feats.json`, 'utf8')).identities;
const ctx = { consumerText: loadRuntimeConsumerText(root), defaults: DEFAULT_ATTACK_OPTIONS, identities };
const results = rep.diverge.map((d) => ({ ...classifyFeat(d, d.packRules, d.hookRules, ctx) }));
for (const r of results) if (r.cls === 'RUNTIME_CONSUMER_CONFLICT') r.pattern = consumerPattern(r);
const hookOnly = hookOnlyCoverage(rep, ctx);
const semantic = renderSemanticMarkdown(results, rep, hookOnly);
const owner = renderOwnerDecisionMarkdown(results);
const docs = [['feat-normalization-semantic-reconciliation.md', semantic], ['feat-normalization-owner-decisions.md', owner]];
for (const [f, md] of docs) {
  const p = new URL(`../docs/audits/${f}`, import.meta.url);
  if (process.argv.includes('--write')) fs.writeFileSync(p, md);
  assert.equal(fs.readFileSync(p, 'utf8'), md, `docs/audits/${f} is stale: run node tests/feat-semantic-reconciliation.test.mjs --write`);
}
const n = (c) => results.filter((r) => r.cls === c).length;
assert.equal(results.length, rep.diverge.length, 'every raw difference is classified exactly once');
checkPopulation(assert, results.map((r) => r.name), 'semantic reconciliation');
assert.ok(results.every((r) => r.canonicalId), 'every differing feat has a certified canonical identity');
// Ceilings measured on the committed tree; they may only go down as the owner resolves questions.
assert.ok(n('MECHANICAL_CONFLICT') + n('SOURCE_VERIFICATION_REQUIRED') <= 28, 'open mechanical questions may only decrease');
console.log(`feat-semantic-reconciliation: equivalent ${n('SEMANTICALLY_EQUIVALENT')}, resolved ${n('CANONICALLY_RESOLVED')}, mechanical ${n('MECHANICAL_CONFLICT')}, source-verification ${n('SOURCE_VERIFICATION_REQUIRED')}, consumer ${n('RUNTIME_CONSUMER_CONFLICT')} OK`);
