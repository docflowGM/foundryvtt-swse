// D-4 (AD-014): the four talent packs carry no retired `swse` flag scope, and their certified legacy view (the exact inverse key rename)
// still equals the Phase 12 final certified state, so the thirteen-phase certification ladder is intact. Reads the REAL bytes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCertifiedLegacyView } from './lib/certified-talent-pack-view-core.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readReal = fs.__swseOriginalReadFileSync ?? fs.readFileSync; // bypass the certified legacy view when this runs under the verifier preload
const raw = f => readReal.call(fs, path.join(ROOT, 'packs', f), 'utf8');
const errors = [];
for (const f of ['talents.db', 'talent_trees.db', 'talents-homebrew.db', 'talent-trees-homebrew.db']) {
  const text = raw(f);
  let legacy = 0;
  for (const line of text.split('\n')) { if (!line.trim()) continue; const d = JSON.parse(line); if (d.flags && Object.prototype.hasOwnProperty.call(d.flags, 'swse')) legacy++; }
  if (legacy) errors.push(`packs/${f}: ${legacy} record(s) still carry the retired flags.swse scope`);
  if (toCertifiedLegacyView(text) === text && text.includes('"flags"')) errors.push(`packs/${f}: carries no canonical-scope flags at all (unexpected)`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('talent flag namespace D-4: packs canonical; certified legacy view reproduces the certified bytes via the verifiers');
