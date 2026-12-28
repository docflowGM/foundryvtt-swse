import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// WP-06 (FC-114). Foundry's prepareData() re-run on an already-prepared actor re-applies active effects on top of
// the prepared values. Re-preparation must go through Document#reset() (once, from source) or ActorEngine.recalcAll.
// The Foundry semantics themselves are confirmed live (check L3); this test locks the two production call sites.
const read = rel => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('post-registry actor re-preparation uses reset(), not prepareData()', () => {
  const src = code(read('scripts/engine/progression/hooks/system-init-hooks.js'));
  assert.ok(!/\.prepareData\??\.?\(/.test(src), 'no direct prepareData() call');
  assert.match(src, /for \(const actor of game\.actors\?\.contents \?\? \[\]\) actor\.reset\?\.\(\)/);
});

test('sheet Refresh recalculates through ActorEngine.recalcAll only', () => {
  const src = code(read('scripts/sheets/v2/character-like-sheet.js'));
  assert.ok(!/\.prepareData\??\.?\(/.test(src), 'no direct prepareData() call');
  const refresh = src.slice(src.indexOf('[data-action="refresh-sheet"]'), src.indexOf('manual-sheet-refresh') + 40);
  assert.match(refresh, /ActorEngine\.recalcAll\(this\.actor\)/);
});

test('no production script calls actor.prepareData() directly', () => {
  const hits = [];
  const walk = dir => {
    for (const e of fs.readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (e.name.endsWith('.js') && /\.prepareData\??\.?\(/.test(code(read(rel)))) hits.push(rel);
    }
  };
  walk('scripts');
  assert.deepEqual(hits, []);
});
