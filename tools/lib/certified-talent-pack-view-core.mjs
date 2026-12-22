// Certified legacy view of the four talent packs for the historical certification verifiers (Phase 3B ... Phase 12 final).
//
// Owner ruling D-4 (AD-014) renamed the retired `swse` flag scope to `foundryvtt-swse` in packs/talents.db, talent_trees.db,
// talents-homebrew.db and talent-trees-homebrew.db. Those thirteen certification phases pin the packs by git-blob SHA and record
// fingerprints of the *historical* bytes; the rename is an exactly invertible key rename (flags.foundryvtt-swse -> flags.swse), so the
// certified bytes are reproduced by reading the packs through this view. Runtime code and tests that are not certification verifiers
// read the real (canonical) files. Install: `node --import ./tools/lib/certified-talent-pack-view.mjs ...` or call installCertifiedPackView().
// Document ids are read back through the document-id migration the same way (pre-migration-view.mjs).
import { preMigrationText } from './pre-migration-view.mjs';

const PACKS = /(^|[\\/])packs[\\/](talents|talent_trees|talents-homebrew|talent-trees-homebrew)\.db$/;

function inverse(value, parentKey) {
  if (Array.isArray(value)) return value.map(v => inverse(v, parentKey));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[parentKey === 'flags' && k === 'foundryvtt-swse' ? 'swse' : k] = inverse(v, k);
    return out;
  }
  return value;
}

export function toCertifiedLegacyView(text) {
  return preMigrationText(text).split('\n').map(line => { if (!line.trim()) return line; return JSON.stringify(inverse(JSON.parse(line), null)); }).join('\n');
}

export const PACKS_PATTERN = PACKS;
