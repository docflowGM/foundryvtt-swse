// D-4 / AD-014: `foundryvtt-swse` is the only SWSE flag namespace. This scanner counts references to the retired `swse` scope so the
// architecture ratchet can fail on new ones and drive the count to zero. Pure text scan (no parser), deterministic.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const LEGACY_PATTERNS = [
  /\bflags\s*\??\.\s*swse\b/g,                     // x.flags.swse / x.flags?.swse
  /\bflags\s*\??\.\s*\[\s*['"]swse['"]\s*\]/g,   // flags['swse']
  /['"`]flags\.swse\b/g,                            // update paths: 'flags.swse.x'
  /\b(?:get|set|unset)Flag\(\s*['"]swse['"]/g,   // actor.getFlag('swse', ...)
  /\bflags\s*:\s*\{\s*['"]?swse['"]?\s*:/g,       // { flags: { swse: ... } }
  /\b(?:FLAG_SCOPE|FLAG_NAMESPACE|FLAG_NS|SCOPE)\s*=\s*['"]swse['"]/g, // scope constants
];
export const SCAN_ROOTS = ['index.js', 'scripts', 'templates'];

export function countLegacy(text) {
  let n = 0;
  for (const re of LEGACY_PATTERNS) n += (text.match(re) ?? []).length;
  return n;
}

export function scanLegacyFlagRefs(root, read = f => fs.readFileSync(path.join(root, f), 'utf8')) {
  const files = execFileSync('git', ['ls-files', ...SCAN_ROOTS], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(f => /\.(js|mjs|hbs|html)$/.test(f));
  const perFile = {};
  for (const f of files) { let t; try { t = read(f); } catch { continue; } const n = countLegacy(t); if (n) perFile[f] = n; }
  return perFile;
}
