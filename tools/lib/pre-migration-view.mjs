/**
 * Compendium text as it was before the document-id migration (data/migrations/compendium-id-map.json): new ids mapped back, `legacyId` removed.
 * Certifications and frozen audits pin content by hash or name records by their old id; they compare content through this view, so an id
 * change is never a content change and any real content change still fails. The migration itself is verified by compendium-identity-map.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NS = 'foundryvtt-swse';
let oldByNew = null;
const oldIds = () => (oldByNew ??= new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/migrations/compendium-id-map.json'), 'utf8')).mappings.map((m) => [m.newId, m.oldId])));

function dropLegacyId(line) {
  if (line[0] !== '{' || !line.includes('"legacyId"')) return line;
  const doc = JSON.parse(line);
  if (doc.flags?.[NS]?.legacyId !== doc._id) return line;
  delete doc.flags[NS].legacyId;
  if (!Object.keys(doc.flags[NS]).length) delete doc.flags[NS];
  return JSON.stringify(doc);
}

/** New ids are unique across all packs, so mapping them back needs no pack context. */
export function preMigrationText(text) {
  const map = oldIds();
  return text.replace(/(?<![A-Za-z0-9])[A-Za-z0-9]{16}(?![A-Za-z0-9])/g, (id) => map.get(id) ?? id).split('\n').map(dropLegacyId).join('\n');
}
