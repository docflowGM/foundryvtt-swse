// Historical talent certification evidence (Talent Certification Amendment 01, owner decision 2026-12-08: Option A, forward
// recertification).
//
// The talent certification ladder (Phase 3B ... Phase 12 final) certified a specific state of packs/talents.db: the Phase 12 final
// postState, git blob 17e62815f67a42d0b7dca67bca9d75328a4a7f7f of the certified legacy view. That state is archived, byte for byte, as
// data/audits/talent-certification/talents.phase12-certified.db.gz. Its D-4 canonical flag scope is gzipped deterministically with no
// timestamp.
//
// Historical verifiers evaluate that archived evidence; they never evaluate the live production pack:
// - the certified view (certified-talent-pack-view.mjs) installs this binding first;
// - every repository read of packs/talents.db then returns the archived certified bytes.
// This is not a conversion. Nothing is derived from, or reversed out of, the live file.
//
// The live production pack is certified against its own current rules contract by the amendment chain in
// data/audits/talent-certification/amendments.json (tools/verify-talent-certification-amendments.mjs).
//
// Only the repository's own packs/talents.db is bound. A pack written into a scratch directory as a test fixture is read as written.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const LIVE_TALENTS_PATH = path.join(ROOT, 'packs', 'talents.db');
export const CERTIFIED_SNAPSHOT_PATH = path.join(ROOT, 'data', 'audits', 'talent-certification', 'talents.phase12-certified.db.gz');
/** sha256 of the uncompressed archived bytes (the D-4 canonical form of the Phase 12 certified pack). */
export const CERTIFIED_SNAPSHOT_SHA256 = '6528414864ccdafe518b25a404459949bc9e32b3afdb1bf648b64a3b458c2edb';

let cached = null;
/** The archived Phase 12 certified talent pack bytes, integrity-checked. */
export function readCertifiedTalentSnapshot(readFile = fs.readFileSync) {
  if (cached) return cached;
  const bytes = zlib.gunzipSync(readFile(CERTIFIED_SNAPSHOT_PATH));
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');
  if (sha !== CERTIFIED_SNAPSHOT_SHA256) throw new Error(`talent certification evidence corrupted: ${CERTIFIED_SNAPSHOT_PATH} sha256 ${sha}`);
  cached = bytes;
  return cached;
}

function boundPath(file) {
  const name = typeof file === 'string' ? file : (file instanceof URL ? fileURLToPath(file) : null);
  if (!name) return false;
  return path.resolve(name) === LIVE_TALENTS_PATH;
}

export function installTalentCertificationEvidence() {
  if (fs.__swseTalentCertificationEvidence) return;
  const original = fs.readFileSync;
  fs.readFileSync = function readFileSyncCertifiedEvidence(file, ...rest) {
    if (!boundPath(file)) return original.call(this, file, ...rest);
    const bytes = readCertifiedTalentSnapshot(original);
    const options = rest[0];
    const encoding = typeof options === 'string' ? options : options?.encoding;
    return encoding ? bytes.toString(encoding) : Buffer.from(bytes);
  };
  Object.defineProperty(fs, '__swseLiveReadFileSync', { value: original }); // the unbound reader, for checks of the live production files
  Object.defineProperty(fs, '__swseTalentCertificationEvidence', { value: true });
}
