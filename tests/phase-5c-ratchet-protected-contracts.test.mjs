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

// Enforcement is universal (not branch-name based); the baseline-update label waives ONLY governance-file edits (CODEOWNER review gates them).
assert.equal(manifest.scope.enforcement, 'universal');
assert.ok(!('enforceOnBranches' in manifest.scope), 'no branch-name scoping');
assert.deepEqual(manifest.scope, { ...L.SCOPE }, 'manifest scope equals the checker scope');
const gov = { kind: 'GOVERNANCE_FILE_CHANGED_IN_FEAT_WORKSTREAM', path: L.MANIFEST_PATH };
const mod = { kind: 'PROTECTED_FILE_MODIFIED', path: RES };
assert.deepEqual(L.classifyViolations([gov, mod], []).fatal, [gov, mod], 'unlabelled: everything fatal');
const lab = L.classifyViolations([gov, mod], [L.BASELINE_UPDATE_LABEL]);
assert.deepEqual(lab.waived, [gov]); assert.deepEqual(lab.fatal, [mod], 'label never excuses a protected-file change');
const evDir = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'p5c-ev-'));
const evPath = path.join(evDir, 'event.json');
fs.writeFileSync(evPath, JSON.stringify({ pull_request: { labels: [{ name: L.BASELINE_UPDATE_LABEL }, { name: 'other' }] } }));
assert.deepEqual(L.prLabels({ GITHUB_EVENT_PATH: evPath }), [L.BASELINE_UPDATE_LABEL, 'other'], 'labels read from the event payload');
assert.deepEqual(L.prLabels({ GITHUB_HEAD_REF: `feature/phase-5c-x-${L.BASELINE_UPDATE_LABEL}` }), [], 'a branch name never acts as a label');
fs.rmSync(evDir, { recursive: true, force: true });

// Goldens change only with a complete, approved, failure-first goldenUpdates record whose from/to match exactly.
const g0 = { invariants: { a: 1, b: 2 }, goldenUpdates: [] };
const exists = () => true;
assert.deepEqual(L.goldenUpdateProblems(g0, { invariants: { a: 1, b: 2 }, goldenUpdates: [] }, exists), []);
assert.deepEqual(L.goldenUpdateProblems(g0, { invariants: { a: 1, b: 3 }, goldenUpdates: [] }, exists).map((v) => v.kind), ['GOLDEN_CHANGED_WITHOUT_APPROVED_UPDATE']);
const rec = { invariant: 'b', from: 2, to: 3, approvalRef: 'ECG-X', approvedBy: 'project owner', sourceOrRuling: 'Core p.1', failureFirstTest: 'tests/x.test.mjs' };
assert.deepEqual(L.goldenUpdateProblems(g0, { invariants: { a: 1, b: 3 }, goldenUpdates: [rec] }, exists), [], 'approved update accepted');
assert.deepEqual(L.goldenUpdateProblems(g0, { invariants: { a: 1, b: 4 }, goldenUpdates: [rec] }, exists).map((v) => v.kind), ['GOLDEN_CHANGED_WITHOUT_APPROVED_UPDATE'], 'to must match');
assert.deepEqual(L.goldenUpdateProblems(g0, { invariants: { a: 1, b: 3 }, goldenUpdates: [{ ...rec, approvedBy: '' }] }, exists).map((v) => v.kind).sort(), ['GOLDEN_CHANGED_WITHOUT_APPROVED_UPDATE', 'GOLDEN_UPDATE_RECORD_INCOMPLETE']);
assert.deepEqual(L.goldenUpdateProblems(g0, { invariants: { a: 1, b: 3 }, goldenUpdates: [rec] }, () => false).map((v) => v.kind), ['GOLDEN_UPDATE_TEST_MISSING']);
assert.deepEqual(L.goldenUpdateProblems({ ...g0, invariants: { a: 1, b: 3 }, goldenUpdates: [rec] }, { invariants: { a: 1, b: 3 }, goldenUpdates: [] }, exists).map((v) => v.kind), ['GOLDEN_UPDATE_RECORD_REMOVED_OR_CHANGED'], 'records are append-only');

// CODEOWNERS requests general-authority review on every protected glob, every governance file and the CI step; the step stays wired.
const owners = fs.readFileSync('.github/CODEOWNERS', 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().split(/\s+/));
const ownerPatterns = owners.map(([pat]) => pat.replace(/^\//, ''));
assert.ok(owners.every((o) => o.length >= 2 && o.slice(1).every((h) => h.startsWith('@'))), 'every CODEOWNERS line names an owner');
const covered = (f) => ownerPatterns.some((pat) => pat.endsWith('/') ? f.startsWith(pat) : pat.includes('*') ? new RegExp(`^${pat.replace(/[.]/g, '\\.').replace(/\*/g, '[^/]*')}$`).test(f) : f === pat);
for (const glob of L.PROTECTED_GLOBS) assert.ok(covered(glob.replace(/\*\*$/, 'x.js')), `CODEOWNERS covers protected ${glob}`);
for (const f of manifest.governanceFiles) assert.ok(covered(f), `CODEOWNERS covers governance ${f}`);
assert.ok(covered(L.REGISTRY_PATH) && covered('.github/workflows/rolling-system-validation.yml'));
const wf = fs.readFileSync('.github/workflows/rolling-system-validation.yml', 'utf8');
assert.match(wf, /ARGS="--check --verify-baseline"/, 'CI runs the ratchet with baseline verification');
assert.match(wf, /--base-ref origin\/\$GITHUB_BASE_REF/, 'CI compares governance files with the PR base');
assert.match(wf, /node tools\/phase-5c-ratchet\/protected-contracts\.mjs \$ARGS/);
assert.match(wf, /node tools\/phase-5c-ratchet\/feat-contract-validator\.mjs --check/);
assert.doesNotMatch(wf, /protected-contracts\.mjs[^\n]*--report/, 'CI never runs the ratchet report-only');

// Interface inventory lists the reviewed public surface of the core authorities.
assert.ok(manifest.interfaceInventory['scripts/engine/combat/combat-option-resolver.js'].includes('static collectAttackModifiers'));
assert.ok(manifest.interfaceInventory['scripts/engine/combat/combat-roll-math.js'].includes('export resolveDamageComposition'));
assert.ok(manifest.interfaceInventory['scripts/engine/combat/damage-packet-rules.js'].includes('export applyTargetDamagePacketRules'));

console.log(`phase-5c ratchet Layer A OK (${Object.keys(manifest.protectedFiles).length} protected files, baseline ${manifest.baselineCommit.slice(0, 12)})`);
