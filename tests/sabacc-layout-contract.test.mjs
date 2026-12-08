import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const hbs = readFileSync('templates/shell/partials/games/surface-games-sabacc-table.hbs', 'utf8');
const css = readFileSync('styles/system/games-sabacc-table.css', 'utf8');
const sys = JSON.parse(readFileSync('system.json', 'utf8'));
// registered after the shared unification layer so scoped rules win
assert(sys.styles.includes('styles/system/games-sabacc-table.css'));
assert(sys.styles.indexOf('styles/system/games-sabacc-table.css') > sys.styles.indexOf('styles/system/games-table-unification.css'));
// every selector is Sabacc-scoped so other games are unaffected
for (const sel of css.replace(/\/\*[\s\S]*?\*\//g, '').split('{').map((p) => p.split('}').pop().trim()).filter((p) => p && !p.startsWith('@media'))) {
  for (const one of sel.split(',')) assert.match(one.trim(), /sabacc/, `selector must be Sabacc-scoped: ${one.trim()}`);
}
// the dock is in normal flow and is never an overflow:hidden clip target; the felt scrolls instead
const dockRule = css.match(/\.swse-sabacc-player-dock \{[\s\S]*?\}/)[0];
assert.match(dockRule, /position: static/); assert.doesNotMatch(dockRule, /overflow:\s*hidden/);
assert.match(css, /\.swse-sabacc-felt \{[\s\S]*?overflow: auto/);
assert.match(css, /width: 40px;[\s\S]*?height: 40px;/, 'avatar is a bounded icon');
// the dock follows the felt and holds every live action
const dockAt = hbs.indexOf('<section class="swse-sabacc-player-dock">');
assert(dockAt > hbs.indexOf('</section>', hbs.indexOf('<section class="swse-sabacc-felt">')), 'dock follows the felt');
for (const action of ['sabacc-check', 'sabacc-bet', 'sabacc-call-bet', 'sabacc-raise', 'sabacc-fold', 'sabacc-draw-card', 'sabacc-call-hand', 'sabacc-next-hand', 'sabacc-cash-out']) {
  assert(hbs.indexOf(`data-games-action="${action}"`) > dockAt, `${action} is in the dock`);
}
console.log('sabacc layout contract: ok');
