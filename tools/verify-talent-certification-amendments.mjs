#!/usr/bin/env node
// Certifies the live production talent pack (packs/talents.db) against the talent certification amendment chain
// (data/audits/talent-certification/amendments.json; owner decision 2026-12-08, Option A, forward recertification).
//
// The check:
// - the base is the archived Phase 12 certified pack; its integrity and its link to the Phase 12 final postState blob are checked;
// - each amendment declares, per record, the previous and current value of every changed system.abilityMeta key;
// - the live pack must equal the base with exactly those declared changes applied: every other line is byte-identical, and each amended
//   record differs only in the declared keys;
// - the live pack's sha256 must equal the last amendment's resultingPackSha256.
// Document ids are compared as they were before the owner-authorized document-id migration (2026-12-22); that migration is verified on its
// own by tools/compendium-identity-map.mjs, so it is not a content amendment here.
// Any undeclared production change fails, and so does a declared change that is not present.
//
// The chain only moves forward. A later correction is a new amendment entry; existing entries are never rewritten.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { preMigrationText } from './lib/pre-migration-view.mjs';
import { toCertifiedLegacyView } from './lib/certified-talent-pack-view-core.mjs';
import { readCertifiedTalentSnapshot, CERTIFIED_SNAPSHOT_SHA256 } from './lib/talent-certification-evidence.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AMENDMENTS_PATH = path.join(ROOT, 'data', 'audits', 'talent-certification', 'amendments.json');
const readLive = fs.__swseLiveReadFileSync ?? fs.readFileSync; // never the archived-evidence binding

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const gitBlob = (text) => execFileSync('git', ['hash-object', '--stdin'], { input: text, cwd: ROOT }).toString().trim();

export function verifyTalentCertificationAmendments({ livePath = path.join(ROOT, 'packs', 'talents.db'), amendments = null } = {}) {
  const chain = amendments ?? JSON.parse(fs.readFileSync(AMENDMENTS_PATH, 'utf8'));
  const base = readCertifiedTalentSnapshot();
  assert.equal(chain.base.snapshotSha256, CERTIFIED_SNAPSHOT_SHA256, 'amendment base names the archived certified snapshot');
  assert.equal(sha256(base), chain.base.snapshotSha256, 'archived snapshot integrity');
  // the archive is the Phase 12 final certified state (that phase pinned the legacy-view git blob)
  assert.equal(gitBlob(toCertifiedLegacyView(base.toString('utf8'))), chain.base.legacyViewGitBlob, 'archived snapshot is the Phase 12 final postState');

  const baseLines = base.toString('utf8').split('\n');
  const liveBytes = preMigrationText(readLive(livePath).toString('utf8'));
  const liveLines = liveBytes.split('\n');
  assert.equal(liveLines.length, baseLines.length, 'amendments change records in place; no record is added or removed');

  const expected = baseLines.map((line) => ({ line, record: null }));
  const ids = new Set();
  for (const amendment of chain.amendments) {
    assert.match(amendment.id, /^TCA-\d{2}$/); assert.ok(amendment.authorization, `${amendment.id}: authorization recorded`);
    for (const change of amendment.records) {
      assert.equal(change.field, 'system.abilityMeta', `${amendment.id} ${change.name}: only abilityMeta amendments are defined`);
      assert.ok(change.source?.book && Number.isFinite(change.source?.page), `${amendment.id} ${change.name}: source authority recorded`);
      const index = change.line - 1;
      const slot = expected[index];
      const record = slot.record ?? JSON.parse(slot.line);
      assert.equal(record._id, change._id, `${amendment.id}: line ${change.line} is ${change.name}`);
      const meta = record.system.abilityMeta;
      for (const [key, value] of Object.entries(change.previous)) {
        assert.deepEqual(meta[key], value, `${amendment.id} ${change.name}: previous ${key} matches the certified state`);
        delete meta[key];
      }
      for (const [key, value] of Object.entries(change.current)) meta[key] = structuredClone(value);
      slot.record = record; ids.add(change._id);
    }
  }

  const undeclared = [];
  for (let i = 0; i < liveLines.length; i++) {
    const slot = expected[i];
    if (!slot.record) { if (liveLines[i] !== slot.line) undeclared.push(i + 1); continue; }
    assert.deepEqual(JSON.parse(liveLines[i]), slot.record, `line ${i + 1} (${slot.record.name}): live record equals the certified record plus its declared amendments`);
  }
  assert.deepEqual(undeclared, [], `undeclared production changes to packs/talents.db at lines: ${undeclared.join(', ')}`);
  const last = chain.amendments.at(-1);
  assert.equal(sha256(liveBytes), last.resultingPackSha256, `live pack sha256 equals ${last.id}.resultingPackSha256`);
  return { amendments: chain.amendments.length, amendedRecords: ids.size, packSha256: last.resultingPackSha256 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = verifyTalentCertificationAmendments();
  console.log(`talent certification amendments OK: ${r.amendments} amendment(s), ${r.amendedRecords} amended record(s); live pack sha256 ${r.packSha256}`);
}
