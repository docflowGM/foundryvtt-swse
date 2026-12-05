// Preload / side-effect module: installs the certified legacy view (see certified-talent-pack-view-core.mjs).
//   node --import ./tools/lib/certified-talent-pack-view.mjs tools/<historical verifier>.mjs
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';
import { toCertifiedLegacyView, PACKS_PATTERN } from './certified-talent-pack-view-core.mjs';

export function installCertifiedPackView() {
  if (fs.__swseCertifiedPackView) return;
  const original = fs.readFileSync;
  fs.readFileSync = function readFileSyncCertifiedView(file, ...rest) {
    const out = original.call(this, file, ...rest);
    const name = typeof file === 'string' ? file : (file instanceof URL ? fileURLToPath(file) : null);
    if (name && PACKS_PATTERN.test(name)) {
      const text = Buffer.isBuffer(out) ? out.toString('utf8') : out;
      if (text.includes('"foundryvtt-swse"')) { const view = toCertifiedLegacyView(text); return Buffer.isBuffer(out) ? Buffer.from(view) : view; }
    }
    return out;
  };
  syncBuiltinESMExports(); // `import { readFileSync } from 'node:fs'` consumers see the view too
  Object.defineProperty(fs, '__swseOriginalReadFileSync', { value: original });
  Object.defineProperty(fs, '__swseCertifiedPackView', { value: true });
}
installCertifiedPackView();
