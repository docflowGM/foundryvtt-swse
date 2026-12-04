// Phase 5C ratchet — Layer A tests: the protected-source boundary accepts the reviewed baseline and DETECTS unauthorized changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as L from '../tools/phase-5c-ratchet/protected-contracts.mjs';

const manifest = L.loadManifest();

// Manifest shape and self-protection.
assert.equal(manifest.schema, 'phase-5c-protected-combat-contracts/1');
assert.match(manifest.baselineCommit, /^[0-9a-f]{40}$/, 'baseline is a fixed commit, not a moving ref');
assert.deepEqual(manifest.protectedGlobs, [...L.PROTECTED_GLOBS], 'manifest globs equal the checker globs');
assert.deepEqual(manifest.exceptions, [], 'no exceptions at introduction; an exception is owner-approved, never self-granted');
for (const f of ['data/audits/phase-5c-ratchet/protected-combat-contracts.json', 'data/audits/phase-5c-ratchet/combat-invariant-goldens.json',
  'tools/phase-5c-ratchet/protected-contracts.mjs', 'tools/phase-5c-ratchet/feat-contract-validator.mjs',
  'tests/helpers/phase-5c-combat-invariants.mjs', 'tests/phase-5c-ratchet-protected-contracts.test.mjs', 'tests/phase-5c-ratchet-feat-contracts.test.mjs',
  'tests/phase-5c-ratchet-combat-invariants.test.mjs']) {
  assert.ok(manifest.governanceFiles.includes(f), `${f} is a governance file (cannot change inside a feat-workstream PR)`);
  assert.ok(fs.existsSync(path.join(L.ROOT, f)), `${f} exists`);
}
for (const core of ['scripts/engine/combat/combat-option-resolver.js', 'scripts/engine/combat/combat-roll-math.js', 'scripts/engine/combat/damage-packet-rules.js',
  'scripts/engine/effects/modifiers/ModifierEngine.js', 'scripts/engine/effects/modifiers/ModifierTypes.js', 'scripts/engine/effects/modifiers/ModifierUtils.js',
  'scripts/actors/derived/defense-calculator.js', 'scripts/engine/combat/action/action-engine-v2.js', 'scripts/engine/combat/reactions/reaction-engine.js',
  'scripts/engine/combat/workflow/combat-context-builder.js', 'scripts/ui/chat/chat-interaction-bridge.js', 'scripts/governance/actor-engine/actor-engine.js']) {
  assert.match(manifest.protectedFiles[core] ?? '', /^[0-9a-f]{64}$/, `${core} is protected`);
}
assert.ok(!L.isProtectedPath('scripts/engine/feat/scoped-combat-feat-resolver.js'), 'feat-side fallbacks are not combat authorities');
assert.ok(!L.isProtectedPath('scripts/engine/feats/rage-feat-normalization-hooks.js'));

// The real tree conforms to the baseline (this commit modifies no protected file).
const tree = new Map();
(function walk(d) { for (const e of fs.readdirSync(path.join(L.ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else tree.set(p, fs.readFileSync(path.join(L.ROOT, p))); } })('scripts');
assert.deepEqual(L.compareToManifest(manifest, tree), [], 'current scripts/ matches the reviewed baseline');

// Baseline integrity: the recorded hashes are the baseline commit's blobs (they cannot be regenerated to hide a change).
let baselineAvailable = true;
try { execFileSync('git', ['cat-file', '-e', `${manifest.baselineCommit}^{commit}`], { cwd: L.ROOT, stdio: 'ignore' }); } catch { baselineAvailable = false; }
if (baselineAvailable) {
  assert.deepEqual(L.verifyBaseline(manifest), [], 'manifest hashes, registrations and patch lists equal the baseline commit');
  const tampered = structuredClone(manifest);
  tampered.protectedFiles['scripts/engine/combat/combat-option-resolver.js'] = L.sha256('regenerated to accommodate a change');
  assert.ok(L.verifyBaseline(tampered).some((p) => p.kind === 'BASELINE_HASH_DOES_NOT_MATCH_BASELINE_COMMIT'), 'a regenerated hash is detected');
  const dropped = structuredClone(manifest); delete dropped.protectedFiles['scripts/engine/combat/damage-packet-rules.js'];
  assert.ok(L.verifyBaseline(dropped).some((p) => p.kind === 'BASELINE_FILE_MISSING_FROM_MANIFEST'), 'removing a file from the manifest is detected');
  const regs = structuredClone(manifest); regs.middlewareRegistrations.push('scripts/engine/feats/x.js::registerAttackModifierMiddleware::smuggled');
  assert.ok(L.verifyBaseline(regs).some((p) => p.kind === 'BASELINE_REGISTRATIONS_DO_NOT_MATCH_BASELINE_COMMIT'), 'whitelisting a registration in the manifest is detected');
} else {
  console.log('baseline commit not in this clone; --verify-baseline runs in the dedicated CI step after fetching it');
}

// Detection on synthetic trees.
const mutate = (fn) => { const t = new Map(tree); fn(t); return L.compareToManifest(manifest, t).map((v) => v.kind); };
const RES = 'scripts/engine/combat/combat-option-resolver.js';
assert.deepEqual(mutate((t) => t.set(RES, Buffer.concat([t.get(RES), Buffer.from('\n// tweak\n')]))), ['PROTECTED_FILE_MODIFIED'], 'protected edit detected');
assert.deepEqual(mutate((t) => t.delete('scripts/engine/combat/damage-packet-rules.js')), ['PROTECTED_FILE_REMOVED']);
assert.deepEqual(mutate((t) => t.set('scripts/engine/combat/feat-damage-override.js', 'export const x = 1;')), ['PROTECTED_FILE_ADDED'], 'new file under a protected path detected');
assert.deepEqual(mutate((t) => t.set('scripts/engine/feats/new-patch.js', "CombatOptionResolver.registerAttackModifierMiddleware('new-feat', (n) => n);")), ['NEW_RESOLVER_MIDDLEWARE_OR_CONTRIBUTOR'], 'new resolver middleware from feat-side code detected');
assert.deepEqual(mutate((t) => t.set('scripts/engine/feats/new-contrib.js', "ModifierEngine.registerFeatModifierContributor('extra', () => []);")), ['NEW_RESOLVER_MIDDLEWARE_OR_CONTRIBUTOR']);
assert.deepEqual(mutate((t) => t.set('scripts/engine/feats/monkey.js', 'const o = CombatOptionResolver.collectAttackModifiers; CombatOptionResolver.collectAttackModifiers = (...a) => o(...a);')), ['NEW_PROTECTED_STATIC_REASSIGNMENT'], 'monkey patch of a protected resolver detected');
assert.deepEqual(mutate((t) => t.set('scripts/engine/feats/define.js', "Object.defineProperty(ModifierEngine, 'x', { value: 1 });")), ['NEW_PROTECTED_STATIC_REASSIGNMENT']);
assert.deepEqual(mutate((t) => t.set('scripts/engine/feats/ok.js', 'if (CombatOptionResolver.x === 1) {}')), [], 'comparisons are not reassignments');

// Exceptions: only an exact-content, approval-referenced exception excuses a protected change.
const edited = new Map(tree); edited.set(RES, Buffer.from('changed'));
const withEx = (ex) => L.compareToManifest({ ...manifest, exceptions: [ex] }, edited).map((v) => v.kind);
assert.deepEqual(withEx({ path: RES, sha256: L.sha256('changed') }), ['PROTECTED_FILE_MODIFIED'], 'an exception without approval reference does not excuse');
assert.deepEqual(withEx({ path: RES, sha256: L.sha256('other'), approvalRef: 'X', approvedBy: 'owner' }), ['PROTECTED_FILE_MODIFIED'], 'an exception for different content does not excuse');
assert.deepEqual(withEx({ path: RES, sha256: L.sha256('changed'), approvalRef: 'ENGINE-GAP-1', approvedBy: 'project owner' }), [], 'an exact approved exception excuses');

// The certified-executable registry is append-only (it grows with certifying corrections; nothing is withdrawn).
assert.ok(!manifest.governanceFiles.includes(L.REGISTRY_PATH), 'registry entries are added with the certifying correction');
const e1 = { feat: 'A', selector: { t: 1 } }; const e2 = { feat: 'B', selector: { t: 2 } };
assert.deepEqual(L.registryAppendOnly([e1], [e1, e2]), [], 'adding a certification is allowed');
assert.deepEqual(L.registryAppendOnly([e1, e2], [e2]).map((v) => v.kind), ['CERTIFIED_DECLARATION_REMOVED_OR_CHANGED'], 'removing one is detected');
assert.deepEqual(L.registryAppendOnly([e1], [{ ...e1, selector: { t: 9 } }]).map((v) => v.kind), ['CERTIFIED_DECLARATION_REMOVED_OR_CHANGED'], 'changing one is detected');

// Interface inventory lists the reviewed public surface of the core authorities.
assert.ok(manifest.interfaceInventory['scripts/engine/combat/combat-option-resolver.js'].includes('static collectAttackModifiers'));
assert.ok(manifest.interfaceInventory['scripts/engine/combat/combat-roll-math.js'].includes('export resolveDamageComposition'));
assert.ok(manifest.interfaceInventory['scripts/engine/combat/damage-packet-rules.js'].includes('export applyTargetDamagePacketRules'));

console.log(`phase-5c ratchet Layer A OK (${Object.keys(manifest.protectedFiles).length} protected files, baseline ${manifest.baselineCommit.slice(0, 12)})`);
