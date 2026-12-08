import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { readFileSync } from 'node:fs';

// D-1 (narrow public-interface compatibility), PKG-A1: ActorEngine.applyDelta was a second plan-application surface for the never-wired
// ProgressionCompiler. It has zero callers, appears in no documented public contract (docs/architecture/v2-contracts/B-ACT-actor-core.md lists
// it as a conflicting parallel path, CR-ACT-05), and applyMutationPlan is the one canonical plan entry (C-ACT-3), so it was retired rather than
// kept as a second mutation authority. This test pins the retirement and the surviving canonical entry points.
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
assert.equal(typeof ActorEngine.applyDelta, 'undefined', 'applyDelta is retired');
for (const m of ['applyMutationPlan', 'apply', 'updateActor', 'updateEmbeddedDocuments', 'createEmbeddedDocuments', 'deleteEmbeddedDocuments']) {
  assert.equal(typeof ActorEngine[m], 'function', `${m} remains a public ActorEngine entry`);
}
const src = readFileSync(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url), 'utf8');
assert.doesNotMatch(src, /applyDelta/, 'no applyDelta references remain in the engine');
console.log('actor-engine applyDelta retirement: ok');
