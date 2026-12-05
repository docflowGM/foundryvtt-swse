#!/usr/bin/env node
/**
 * State-aware Phase 3C CI gate. Production writes never happen here; this only READS the checked-out repository and
 * runs the battery that is valid for the state the packs are in.
 *
 *   PRE_STATE  (packs == Phase 3B certified pre-state)
 *     1. Phase 3B global closeout (re-derives all 14 manifests from the certified pre-state packs)
 *     2. apply-talent-phase-3c.mjs --check        committed dry-run report is current (packs, registry, fingerprints)
 *     3. audit-talent-phase-3c-independent.mjs    independent reference model, 18 invariants incl. second-run zero diff
 *     4. audit-talent-tree-membership.mjs         membership audit on the current packs
 *   POST_STATE (packs == Phase 3C certified post-state)
 *     1. apply-talent-phase-3c.mjs --verify --exact   proves the state from the committed manifests; never runs the builder
 *     2. build-talent-tree-registry.mjs --check       runtime registry == fresh generation from the packs
 *     3. audit-talent-tree-membership.mjs
 *   POST_STATE also runs the Phase 3D pre-state battery (dry-run report freshness, disposition checker, census).
 *   POST_3D_STATE (packs == Phase 3D certified post-state): 3D --verify --exact, registry freshness, membership audit,
 *     homebrew-pack integrity audit.
 *     plus the Phase 3E completeness gates (Gunslinger census, authority addendum, discovery census, publication reconciliation).
 *   POST_3E4_STATE (packs == Phase 3E-4 certified post-state, the seven-record canonical repair): 3E-4 --verify --exact, registry,
 *     membership, homebrew and the Phase 3E completeness gates.
 *   POST_3E5_STATE (packs == Phase 3E-5 certified post-state, the canonical text-defect repair): 3E-5 --verify --exact, the 3E-4 seven-record
 *     check, registry, membership, homebrew and the Phase 3E completeness gates. This is the Phase 3E final state.
 *   POST_3F_STATE (packs == Phase 3F certified post-state: talent-tree identity normalization): 3F --verify --exact, the 3E-5 and 3E-4 repairs still
 *     intact (later-state mode), registry, membership, homebrew, the tree-identity census (frozen record) and the Phase 3E completeness gates. FINAL state.
 *   POST_3G_STATE (packs == Phase 3G certified post-state: structured talent-prerequisite identity): 3G --verify --exact, the 3F/3E-5/3E-4 repairs still intact
 *     (later-state mode), registry, membership, homebrew, frozen censuses and the Phase 3E completeness gates. FINAL state.
 *   POST_11_2A_STATE (packs == Phase 11-2A certified post-state: the 74 certified junk talent tags deleted): 11-2A --verify --exact, the 3G/3F/3E-5/3E-4 repairs still intact
 *     (later-state mode), registry, membership, homebrew, frozen censuses and the Phase 3E completeness gates. FINAL state.
 *   POST_11_2B_STATE (packs == Phase 11-2B certified post-state: certified Reconsider tag actions): 11-2B --verify --exact, the 11-2A/3G/3F/3E-5/3E-4 repairs still intact
 *     (later-state mode), registry, membership, homebrew, frozen censuses and the Phase 3E completeness gates. FINAL state.
 *   POST_11_2C_STATE (packs == Phase 11-2C certified post-state: Bespoke tag cleanup completed): 11-2C --verify --exact, the 11-2B/11-2A/3G/3F/3E-5/3E-4 repairs still intact
 *     (later-state mode), registry, membership, homebrew, frozen censuses and the Phase 3E completeness gates. FINAL state.
 *   POST_12_1_STATE (packs == Phase 12-1 certified post-state: 309 owner-certified orphan talents tagged): 12-1 --verify --exact, the 11-2C/11-2B/11-2A/3G/3F/3E-5/3E-4 repairs still intact
 *     (later-state mode), tree-credit audit, registry, membership, homebrew, frozen censuses and the Phase 3E completeness gates. FINAL state.
 *   POST_12_FINAL_STATE (packs == Phase 12 final owner-adjudication post-state: the two former deferrals certified with temporary-talent, 181-string vocabulary, 1,187 / 1,187 certified): 12-final --verify --exact, then the 12-2 / 12-1 / 11-2C … 3E-4 verifiers in later-state mode plus the same registry/membership/homebrew/reconciler checks.
 *   POST_12_2_STATE (packs == Phase 12-2 certified post-state: the 876 existing-tag talents set to their owner-certified arrays): 12-2 --verify --exact (full 1,187-record QA5 corpus
 *     contract), the 12-1/11-2C/11-2B/11-2A/3G/3F/3E-5/3E-4 repairs still intact (later-state mode), tree-credit audit, registry, membership, homebrew, frozen censuses and the Phase 3E
 *     completeness gates. FINAL state.
 *   UNKNOWN_STATE: fail (the packs are not a certified state).
 */
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
// D-4: the historical certification verifiers evaluate the certified legacy view of the talent packs (see tools/lib/certified-talent-pack-view.mjs).
import './lib/certified-talent-pack-view.mjs';
import { detectPackState } from './apply-talent-phase-3c.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { state } = detectPackState(ROOT);
console.log(`[talent-phase-3c-ci] pack state: ${state}`);

const battery = {
  PRE_STATE: [
    ['Phase 3B global closeout', 'tools/check-talent-phase-3b-global-closeout.mjs'],
    ['Phase 3C dry-run report freshness', 'tools/apply-talent-phase-3c.mjs', '--check'],
    ['Phase 3C independent audit', 'tools/audit-talent-phase-3c-independent.mjs'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs']
  ],
  POST_STATE: [
    ['Phase 3C post-state verification (exact)', 'tools/apply-talent-phase-3c.mjs', '--verify', '--exact'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['Phase 3D disposition manifest', 'tools/check-talent-phase-3d-dispositions.mjs'],
    ['Phase 3D census freshness', 'tools/build-talent-phase-3d-census.mjs', '--check'],
    ['Phase 3D dry-run report freshness', 'tools/apply-talent-phase-3d.mjs', '--check']
  ],
  POST_3D_STATE: [
    ['Phase 3D post-state verification (exact)', 'tools/apply-talent-phase-3d.mjs', '--verify', '--exact'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-4 dry-run report and manifest freshness', 'tools/apply-talent-phase-3e4.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_3E4_STATE: [
    ['Phase 3E-4 post-state verification (exact)', 'tools/apply-talent-phase-3e4.mjs', '--verify', '--exact'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    ['Phase 3E-5 text-repair dry-run freshness', 'tools/apply-talent-phase-3e5.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_3E5_STATE: [
    ['Phase 3E-5 post-state verification (exact)', 'tools/apply-talent-phase-3e5.mjs', '--verify', '--exact'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3F normalization manifest and dry-run freshness', 'tools/apply-talent-phase-3f.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_3F_STATE: [
    ['Phase 3F post-state verification (exact)', 'tools/apply-talent-phase-3f.mjs', '--verify', '--exact'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3G migration manifest and dry-run freshness', 'tools/apply-talent-phase-3g.mjs', '--check'],
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_3G_STATE: [
    ['Phase 3G post-state verification (exact)', 'tools/apply-talent-phase-3g.mjs', '--verify', '--exact'],
    ['Phase 3F tree-identity repair still intact', 'tools/apply-talent-phase-3f.mjs', '--verify'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_11_2A_STATE: [
    ['Phase 11-2A post-state verification (exact)', 'tools/apply-talent-phase-11-2a.mjs', '--verify', '--exact'],
    ['Phase 3G structured-prerequisite repair still intact', 'tools/apply-talent-phase-3g.mjs', '--verify'],
    ['Phase 3F tree-identity repair still intact', 'tools/apply-talent-phase-3f.mjs', '--verify'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_11_2B_STATE: [
    ['Phase 11-2B post-state verification (exact)', 'tools/apply-talent-phase-11-2b.mjs', '--verify', '--exact'],
    ['Phase 11-2A junk-tag deletion still intact', 'tools/apply-talent-phase-11-2a.mjs', '--verify'],
    ['Phase 3G structured-prerequisite repair still intact', 'tools/apply-talent-phase-3g.mjs', '--verify'],
    ['Phase 3F tree-identity repair still intact', 'tools/apply-talent-phase-3f.mjs', '--verify'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_11_2C_STATE: [
    ['Phase 11-2C post-state verification (exact)', 'tools/apply-talent-phase-11-2c.mjs', '--verify', '--exact'],
    ['Phase 11-2C tree-credit authority repair audit', 'tools/audit-talent-tree-credit-repair.mjs', '--check'],
    ['Phase 11-2B reconsider cleanup still intact', 'tools/apply-talent-phase-11-2b.mjs', '--verify'],
    ['Phase 11-2A junk-tag deletion still intact', 'tools/apply-talent-phase-11-2a.mjs', '--verify'],
    ['Phase 3G structured-prerequisite repair still intact', 'tools/apply-talent-phase-3g.mjs', '--verify'],
    ['Phase 3F tree-identity repair still intact', 'tools/apply-talent-phase-3f.mjs', '--verify'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_12_1_STATE: [
    ['Phase 12-1 post-state verification (exact)', 'tools/apply-talent-phase-12-1-tags.mjs', '--verify', '--exact'],
    ['Phase 11-2C bespoke cleanup still intact', 'tools/apply-talent-phase-11-2c.mjs', '--verify'],
    ['Phase 11-2C tree-credit authority repair audit', 'tools/audit-talent-tree-credit-repair.mjs', '--check'],
    ['Phase 11-2B reconsider cleanup still intact', 'tools/apply-talent-phase-11-2b.mjs', '--verify'],
    ['Phase 11-2A junk-tag deletion still intact', 'tools/apply-talent-phase-11-2a.mjs', '--verify'],
    ['Phase 3G structured-prerequisite repair still intact', 'tools/apply-talent-phase-3g.mjs', '--verify'],
    ['Phase 3F tree-identity repair still intact', 'tools/apply-talent-phase-3f.mjs', '--verify'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_12_2_STATE: [
    ['Phase 12-2 post-state verification (exact, full 1,187-record QA5 corpus)', 'tools/apply-talent-phase-12-2-tags.mjs', '--verify', '--exact'],
    ['Phase 12-1 orphan semantic tags still intact', 'tools/apply-talent-phase-12-1-tags.mjs', '--verify'],
    ['Phase 11-2C bespoke cleanup still intact', 'tools/apply-talent-phase-11-2c.mjs', '--verify'],
    ['Phase 11-2C tree-credit authority repair audit', 'tools/audit-talent-tree-credit-repair.mjs', '--check'],
    ['Phase 11-2B reconsider cleanup still intact', 'tools/apply-talent-phase-11-2b.mjs', '--verify'],
    ['Phase 11-2A junk-tag deletion still intact', 'tools/apply-talent-phase-11-2a.mjs', '--verify'],
    ['Phase 3G structured-prerequisite repair still intact', 'tools/apply-talent-phase-3g.mjs', '--verify'],
    ['Phase 3F tree-identity repair still intact', 'tools/apply-talent-phase-3f.mjs', '--verify'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  POST_12_FINAL_STATE: [
    ['Phase 12 final ontology adjudication post-state verification (exact; 1,187 / 1,187 certified, 181 / 181 vocabulary used)', 'tools/apply-talent-phase-12-final-ontology.mjs', '--verify', '--exact'],
    ['D-4 flag namespace (real bytes canonical; certified legacy view intact)', 'tools/check-talent-flag-namespace-d4.mjs'],
    ['Phase 12-2 existing-tag semantics still intact (later-state mode)', 'tools/apply-talent-phase-12-2-tags.mjs', '--verify'],
    ['Phase 12-1 orphan semantic tags still intact', 'tools/apply-talent-phase-12-1-tags.mjs', '--verify'],
    ['Phase 11-2C bespoke cleanup still intact', 'tools/apply-talent-phase-11-2c.mjs', '--verify'],
    ['Phase 11-2C tree-credit authority repair audit', 'tools/audit-talent-tree-credit-repair.mjs', '--check'],
    ['Phase 11-2B reconsider cleanup still intact', 'tools/apply-talent-phase-11-2b.mjs', '--verify'],
    ['Phase 11-2A junk-tag deletion still intact', 'tools/apply-talent-phase-11-2a.mjs', '--verify'],
    ['Phase 3G structured-prerequisite repair still intact', 'tools/apply-talent-phase-3g.mjs', '--verify'],
    ['Phase 3F tree-identity repair still intact', 'tools/apply-talent-phase-3f.mjs', '--verify'],
    ['Phase 3E-5 text repair still intact', 'tools/apply-talent-phase-3e5.mjs', '--verify'],
    ['Phase 3E-4 seven-record repair still intact', 'tools/apply-talent-phase-3e4.mjs', '--verify'],
    ['runtime registry freshness', 'tools/build-talent-tree-registry.mjs', '--check'],
    ['talent/tree membership audit', 'tools/audit-talent-tree-membership.mjs'],
    ['homebrew talent-pack integrity audit', 'tools/audit-talent-homebrew-pack.mjs'],
    ['Phase 3E-5 text-defect manifest', 'tools/build-talent-phase-3e5-defect-manifest.mjs', '--check'],
    // The 3G census is a FROZEN pre-3G-2 baseline (its runtime columns measured the old checker); tests pin the committed file. The dry-run is the live proof.
    ['Phase 3F tree identity census', 'tools/census-talent-tree-identity.mjs', '--check'],
    ['Phase 3E core Gunslinger census', 'tools/census-talent-core-gunslinger.mjs', '--check'],
    ['Phase 3E authority addendum', 'tools/check-talent-phase-3e-additions.mjs'],
    ['Phase 3E discovery census', 'tools/census-talent-source-discovery.mjs', '--check'],
    ['Phase 3E publication-to-production reconciliation', 'tools/reconcile-talent-publication-corpus.mjs', '--check']
  ],
  UNKNOWN_STATE: []
};

if (state === 'UNKNOWN_STATE') {
  console.error('[talent-phase-3c-ci] FAIL: packs/talents.db + packs/talent_trees.db are not a certified state (Phase 3B pre-state, Phase 3C post-state, Phase 3D post-state, Phase 3E-4 post-state, Phase 3E-5 post-state or Phase 3F post-state).');
  process.exit(1);
}
let failed = 0;
for (const [label, script, ...args] of battery[state]) {
  console.log(`\n[talent-phase-3c-ci] ==> ${label}`);
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(ROOT, 'tools/lib/certified-talent-pack-view.mjs')).href, path.join(ROOT, script), ...args], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) { failed++; console.error(`[talent-phase-3c-ci] FAIL: ${label} (exit ${r.status})`); }
}
if (failed) process.exit(1);
console.log(`\n[talent-phase-3c-ci] PASS: ${battery[state].length} checks (${state})`);
