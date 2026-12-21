#!/usr/bin/env node
/**
 * Real-browser check of mentor dialogue typography (Chromium via Playwright; NOT a Foundry run).
 *
 *   node tools/verify-mentor-dialogue-typography.mjs [--out <dir>]
 *
 * Serves the repository at /systems/foundryvtt-swse/, loads the production stylesheets (rails, mentor-rail,
 * mentor-rail-stability, dialogue-effects) and the production AurebeshTranslator, decodes a sentence, and compares
 * every decoded word's position and width with the SAME sentence rendered as one continuous run inside the same
 * wrapper. Fails if a word moves or stretches by more than 1px, line breaks differ, blur/letter-spacing/glow remain
 * on the finished text, the Aurebesh layer is still displayed, or the paragraph sweep animation runs. Checks a
 * normal (900px) and a compact (420px) width and writes screenshots to --out (default: os tmpdir).
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outArg = process.argv.indexOf('--out');
const OUT = outArg > 0 ? process.argv[outArg + 1] : fs.mkdtempSync(path.join(os.tmpdir(), 'swse-mentor-typography-'));
fs.mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');

const TEXT = 'Scoundrel connects to what you already have. Keep your options open — the galaxy rewards the quick, the bold, and the well-prepared. Naïve café, Ω!';
const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/systems/foundryvtt-swse/styles/progression-framework/shell/rails.css">
<link rel="stylesheet" href="/systems/foundryvtt-swse/styles/progression-framework/mentor-rail.css">
<link rel="stylesheet" href="/systems/foundryvtt-swse/styles/progression-framework/mentor-rail-stability.css">
<link rel="stylesheet" href="/systems/foundryvtt-swse/scripts/ui/dialogue/dialogue-effects.css">
<style>body{margin:0;background:#06121c;font-family:Signika,Arial,sans-serif}.progression-shell{--prog-text-mentor:#d6efff;--prog-mentor-text-shadow:0 0 6px rgba(72,219,255,.35);--swse-primary:#9ed0ff;padding:16px}.row{border:1px solid rgba(72,184,225,.4);border-radius:6px;padding:10px 14px;margin:0 0 14px}</style>
</head><body><div class="progression-shell"><div class="prog-mentor-rail swse-prog-mentor-rail" data-region="mentor-rail" style="display:block !important;height:auto;max-height:none">
<div class="row"><div class="prog-mentor__dialogue" data-mood="neutral"><p class="prog-mentor__text" id="ref"></p></div></div>
<div class="row"><div class="prog-mentor__dialogue" data-mood="neutral"><p class="prog-mentor__text" id="dec"></p></div></div>
<div class="row"><div class="prog-mentor__dialogue" data-mood="neutral"><p class="prog-mentor__text" id="mid"></p></div></div>
</div></div><script type="module">
import { AurebeshTranslator } from '/systems/foundryvtt-swse/scripts/ui/dialogue/aurebesh-translator.js';
const TEXT = ${JSON.stringify(TEXT)};
window.__run = async () => {
  const w = document.createElement('span'); w.className = 'aurebesh-dialogue-wrapper aurebesh-dialogue-wrapper--stable'; w.dataset.revealState = 'complete';
  const v = document.createElement('span'); v.className = 'aurebesh-reveal-visual';
  const t = document.createElement('span'); t.className = 'aurebesh-reveal-target revealed-text revealed-mentor'; t.style.opacity = '1'; t.textContent = TEXT;
  v.appendChild(t); w.appendChild(v); document.getElementById('ref').appendChild(w);
  await AurebeshTranslator.render({ text: TEXT, container: document.getElementById('dec'), preset: 'mentor' });
  AurebeshTranslator.render({ text: TEXT, container: document.getElementById('mid'), preset: 'mentor', enableSkip: false });
  await new Promise(r => setTimeout(r, 900));
};
</script></body></html>`;

const types = { '.js': 'text/javascript', '.css': 'text/css', '.otf': 'font/otf', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PAGE); }
  if (!p.startsWith('/systems/foundryvtt-swse/')) { res.writeHead(404); return res.end(); }
  const file = path.join(ROOT, p.slice('/systems/foundryvtt-swse/'.length));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data); });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch();
const failures = [];
const report = {};
try {
  for (const [label, width] of [['normal', 900], ['compact', 420]]) {
    const page = await browser.newPage({ viewport: { width, height: 560 }, deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.__run());
    const r = await page.evaluate(() => {
      const ref = document.getElementById('ref'), dec = document.getElementById('dec');
      const rr = ref.getBoundingClientRect(), dr = dec.getBoundingClientRect();
      const refNode = ref.querySelector('.aurebesh-reveal-target').firstChild; const txt = refNode.textContent;
      let cursor = 0, dx = 0, dy = 0, dw = 0;
      for (const w of dec.querySelectorAll('.aurebesh-reveal-word')) {
        const t = [...w.querySelectorAll('.aurebesh-reveal-target')].map(x => x.textContent).join('');
        const at = txt.indexOf(t, cursor); cursor = at + t.length;
        const range = document.createRange(); range.setStart(refNode, at); range.setEnd(refNode, at + t.length);
        const a = range.getBoundingClientRect(), b = w.getBoundingClientRect();
        dx = Math.max(dx, Math.abs((a.left - rr.left) - (b.left - dr.left)));
        dy = Math.max(dy, Math.abs((a.top - rr.top) - (b.top - dr.top)));
        dw = Math.max(dw, Math.abs(a.width - b.width));
      }
      const cs = getComputedStyle(dec.querySelector('.aurebesh-reveal-target')), ps = getComputedStyle(dec);
      return { heights: [rr.height, dr.height], dx, dy, dw, filter: cs.filter, letterSpacing: cs.letterSpacing, textShadow: cs.textShadow,
        sourceDisplay: getComputedStyle(dec.querySelector('.aurebesh-reveal-source')).display, parentAnimation: ps.animationName };
    });
    report[label] = r;
    if (Math.abs(r.heights[0] - r.heights[1]) > 1) failures.push(`${label}: line breaks differ (${r.heights})`);
    if (r.dx > 1 || r.dy > 1 || r.dw > 1) failures.push(`${label}: word geometry differs (dx ${r.dx.toFixed(2)}, dy ${r.dy.toFixed(2)}, dw ${r.dw.toFixed(2)} px)`);
    if (r.filter !== 'none') failures.push(`${label}: filter ${r.filter}`);
    if (r.letterSpacing !== 'normal') failures.push(`${label}: letter-spacing ${r.letterSpacing}`);
    if (r.textShadow !== 'none') failures.push(`${label}: text-shadow ${r.textShadow}`);
    if (r.sourceDisplay !== 'none') failures.push(`${label}: Aurebesh layer still displayed`);
    if (r.parentAnimation !== 'none') failures.push(`${label}: paragraph animation ${r.parentAnimation}`);
    await page.screenshot({ path: path.join(OUT, `mentor-dialogue-${label}.png`) });
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(JSON.stringify({ out: OUT, report }, null, 1));
if (failures.length) { console.error(`FAIL\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log('OK: decoded mentor dialogue matches plain-text typography at normal and compact widths (Chromium; not Foundry).');
