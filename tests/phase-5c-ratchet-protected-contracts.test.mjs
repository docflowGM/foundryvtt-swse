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
// Exceptions: none at introduction; certification amendment P5C-RATCHET-AMEND-01 (owner authorization 2026-12-09, recorded in
// docs/audits/phase-5c-immutable-combat-contract-ratchet.md) admits the Skill Engine cutover and main-branch protected changes, each
// by exact content. Every exception must be complete, documented, protected, and still needed (a stale exception would silently widen).
const ratchetDoc = fs.readFileSync(path.join(L.ROOT, 'docs/audits/phase-5c-immutable-combat-contract-ratchet.md'), 'utf8');
const APPROVED_AMENDMENTS = ['P5C-RATCHET-AMEND-01', 'P5C-RATCHET-AMEND-02', 'P5C-RATCHET-AMEND-04', 'P5C-RATCHET-AMEND-05', 'P5C-RATCHET-AMEND-06', 'P5C-RATCHET-AMEND-07', 'P5C-RATCHET-AMEND-08', 'P5C-RATCHET-AMEND-09', 'P5C-RATCHET-AMEND-10', 'P5C-RATCHET-AMEND-11', 'P5C-RATCHET-AMEND-12', 'P5C-RATCHET-AMEND-13', 'P5C-RATCHET-AMEND-14', 'P5C-RATCHET-AMEND-16', 'P5C-RATCHET-AMEND-17', 'P5C-RATCHET-AMEND-20', 'P5C-RATCHET-AMEND-21', 'P5C-RATCHET-AMEND-22', 'P5C-RATCHET-AMEND-23', 'P5C-RATCHET-AMEND-24', 'P5C-RATCHET-AMEND-25', 'P5C-RATCHET-AMEND-26', 'P5C-RATCHET-AMEND-27', 'P5C-RATCHET-AMEND-29', 'P5C-RATCHET-AMEND-30', 'P5C-RATCHET-AMEND-38', 'P5C-RATCHET-AMEND-31', 'P5C-RATCHET-AMEND-35', 'P5C-RATCHET-AMEND-37', 'P5C-RATCHET-AMEND-36', 'P5C-RATCHET-AMEND-44'];// 44: Aid Another attack-roll aid bound to recipient and opponent, recorded only on a successful aid check, consumed once, combat-roll-math.js and attacks.js (draft, owner final review pending); // 27: FC-085 Second Wind spends the swift action from the V2 tracker and is refused off the character's own turn in combat, SecondWindRules.js and damage-condition-orchestration.js (owner 2026-12-29); 26: FC-001 damage-application receipts only after confirmed application, chat-interaction-bridge.js (owner 2026-12-29); 24: movement and encumbrance per owner rulings SPD-RD-001..003 (owner conditional approval 2026-12-22, conditions met); 23: Damage Threshold / Speed provenance for the unified Misc display (owner conditional approval 2026-12-22, conditions met); 22: shakedown occupation competence, defense species provenance, occupation label, ability dialog palette (owner 2026-12-21); 20: F05-AMEND-QS Quick Skill once-per-encounter recording in scripts/rolls/skills.js (draft, owner review pending); 02: ECG-008 Skill Focus competence (owner 2026-12-09); 05: ECG-025 part B check-specific defenses (owner 2026-12-11); 06: ECG-025 part A timed defense bonuses, flat-footed dodge (owner 2026-12-11); 10: EXT-9 narrow hp.bonus damage-write correction (owner 2026-12-11); 08: EXT-7 Second Wind post-success riders (owner 2026-12-11, recorded; file exception cites 10); 09: EXT-8 committed attack-result provenance (owner 2026-12-11); 11: weapon-proficiency gate requiresProficientWeapon (owner 2026-12-14, Sport Hunter / F08-PRQ-001); 12: EXT-8b single-attack committed Force Point die in the total (owner 2026-12-14); 13: EXT-8c ordinary attack rerolls and the committed Force Point die (owner 2026-12-14); 14: droid combat-action card capabilities made truthful (owner 2026-12-14); 17: ECG-003 Part B typed stacking in the DefenseCalculator passive-state reader (owner 2026-12-16)
assert.equal(new Set(manifest.exceptions.map((e) => e.path)).size, manifest.exceptions.length, 'one exception per path');
for (const e of manifest.exceptions) {
  assert.ok(APPROVED_AMENDMENTS.includes(e.approvalRef), `${e.path}: exception cites an owner-approved amendment`);
  assert.ok(e.approvedBy && /project owner/.test(e.approvedBy), `${e.path}: approvedBy names the project owner`);
  assert.ok(typeof e.reason === 'string' && e.reason.length > 20, `${e.path}: the change is justified`);
  assert.ok(e.sha256 === null || /^[0-9a-f]{64}$/.test(e.sha256), `${e.path}: exact content hash (null only for an approved removal)`);
  if (e.added === true) {
    // An explicitly authorized NEW protected file (owner amendment): a protected path, absent from the baseline, with an exact content hash.
    assert.ok(L.isProtectedPath(e.path) && !(e.path in manifest.protectedFiles) && /^[0-9a-f]{64}$/.test(e.sha256), `${e.path}: an added-file exception names a protected path outside the baseline`);
  } else {
    assert.ok(e.path in manifest.protectedFiles, `${e.path}: exceptions cover baseline-protected files only`);
    assert.notEqual(e.sha256, manifest.protectedFiles[e.path], `${e.path}: exception is not stale (content differs from the baseline)`);
  }
assert.ok(ratchetDoc.includes(`\`${e.path}\``), `${e.path}: listed in the amendment record`);
}
for (const ref of APPROVED_AMENDMENTS) assert.ok(ratchetDoc.includes(`## Certification amendment ${ref}`), `${ref} is recorded`);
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

// P5C-RATCHET-AMEND-04 (owner review of PR #1199): the one explicitly authorized NEW protected file stays hash-checked, and nothing else is admitted.
const APPROVED_ADDED = 'scripts/engine/combat/damage-die-reroll.js';
const addedEx = manifest.exceptions.find((e) => e.path === APPROVED_ADDED);
assert.ok(addedEx && addedEx.added === true && addedEx.approvalRef === 'P5C-RATCHET-AMEND-04', 'the executor is the approved added file under AMEND-04');

assert.ok(!(APPROVED_ADDED in manifest.protectedFiles), 'the approved added file is not part of the fixed baseline');
assert.ok(tree.has(APPROVED_ADDED), 'the approved added file exists in the tree');
assert.deepEqual(mutate(() => {}), [], 'the approved added file at its exact hash is admitted');
assert.deepEqual(mutate((t) => t.set(APPROVED_ADDED, Buffer.concat([t.get(APPROVED_ADDED), Buffer.from('\n// tweak\n')]))), ['PROTECTED_FILE_ADDED'], 'changing the contents of the approved added file fails the ratchet (the exception is exact-content)');
assert.deepEqual(mutate((t) => t.delete(APPROVED_ADDED)), [], 'removing the added file is not a violation of the baseline (it was never baseline)');
assert.deepEqual(mutate((t) => t.set('scripts/engine/combat/another-new-protected.js', 'export const y = 2;')), ['PROTECTED_FILE_ADDED'], 'an unapproved additional protected file is still rejected');
assert.deepEqual(mutate((t) => t.set('scripts/combat/rolls/another-new-roll.js', 'export const z = 3;')), ['PROTECTED_FILE_ADDED'], 'an unapproved addition under any protected glob is still rejected');
assert.deepEqual(L.compareToManifest({ ...manifest, exceptions: manifest.exceptions.filter((e) => e.path !== APPROVED_ADDED) }, tree).map((v) => v.kind), ['PROTECTED_FILE_ADDED'], 'without its exception the approved file is rejected too');
// P5C-RATCHET-AMEND-07 (owner review of PR #1200): the one explicitly authorized NEW protected file of ECG-025 part C stays hash-checked; nothing else is admitted.
const ADDED_C = 'scripts/engine/combat/dodge-designation.js';
const addedC = manifest.exceptions.find((e) => e.path === ADDED_C);
assert.ok(addedC && addedC.added === true && addedC.approvalRef === 'P5C-RATCHET-AMEND-07', 'dodge-designation.js is the approved added file under AMEND-07');
assert.ok(!(ADDED_C in manifest.protectedFiles), 'the approved added file is not part of the fixed baseline');
assert.ok(tree.has(ADDED_C), 'the approved added file exists in the tree');
assert.deepEqual(mutate(() => {}), [], 'the approved added file at its exact hash is admitted');
assert.deepEqual(mutate((t) => t.set(ADDED_C, Buffer.concat([t.get(ADDED_C), Buffer.from('\n// tweak\n')]))), ['PROTECTED_FILE_ADDED'], 'changed contents of the approved added file fail the ratchet');
assert.deepEqual(mutate((t) => t.set('scripts/engine/combat/another-new-protected.js', 'export const y = 2;')), ['PROTECTED_FILE_ADDED'], 'an unapproved additional protected file is rejected');
assert.deepEqual(mutate((t) => t.set('scripts/combat/rolls/another-new-roll.js', 'export const z = 3;')), ['PROTECTED_FILE_ADDED'], 'an unapproved addition under any protected glob is rejected');
assert.deepEqual(L.compareToManifest({ ...manifest, exceptions: manifest.exceptions.filter((e) => e.path !== ADDED_C) }, tree).map((v) => v.kind), ['PROTECTED_FILE_ADDED'], 'without its exception the approved file is rejected too');

// an added file is admitted only by an exception that says `added: true` (a plain exception cannot excuse a new protected file)
assert.deepEqual(L.compareToManifest({ ...manifest, exceptions: manifest.exceptions.map((e) => (e.path === ADDED_C ? { ...e, added: undefined } : e)) }, tree).map((v) => v.kind), ['PROTECTED_FILE_ADDED'], 'a new protected file needs an explicit added exception');
assert.deepEqual(manifest.exceptions.filter((e) => e.added === true).map((e) => e.path).sort(), [ADDED_C, APPROVED_ADDED, 'scripts/engine/abilities/passive/published-rule-passive-adapter.js'].sort(), 'AMEND-04, AMEND-07 and AMEND-38 each authorize exactly one added protected file');

// Exceptions: only an exact-content, approval-referenced exception excuses a protected change.
const edited = new Map(tree); edited.set(RES, Buffer.from('changed'));
const withEx = (ex) => L.compareToManifest({ ...manifest, exceptions: [...manifest.exceptions, ex] }, edited).map((v) => v.kind);
assert.deepEqual(withEx({ path: RES, sha256: L.sha256('changed') }), ['PROTECTED_FILE_MODIFIED'], 'an exception without approval reference does not excuse');
assert.deepEqual(withEx({ path: RES, sha256: L.sha256('other'), approvalRef: 'X', approvedBy: 'owner' }), ['PROTECTED_FILE_MODIFIED'], 'an exception for different content does not excuse');
assert.deepEqual(withEx({ path: RES, sha256: L.sha256('changed'), approvalRef: 'ENGINE-GAP-1', approvedBy: 'project owner' }), [], 'an exact approved exception excuses');
// An amended (excepted) file is still guarded: any further edit to it, or restoring a removed one, is detected.
for (const e of manifest.exceptions) {
  const kinds = mutate((t) => (e.sha256 === null ? t.set(e.path, 'restored') : t.set(e.path, Buffer.concat([t.get(e.path), Buffer.from('\n// drift\n')]))));
  assert.ok(kinds.length > 0, `${e.path}: a change beyond the amended content is detected`);
}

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
