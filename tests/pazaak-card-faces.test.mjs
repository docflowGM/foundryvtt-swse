import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const { pazaakFaceKind, pazaakFaceLabel } = await import('../scripts/games/games/pazaak/pazaak-view-model.js');
const { getPazaakSideCardCatalog } = await import('../scripts/games/games/pazaak/pazaak-deck.js');
const cat = getPazaakSideCardCatalog();

// Reference look: plus = blue, minus = red, +/- = split, everything else printed = gold, main deck = green
const kinds = Object.fromEntries(cat.map((c) => [c.id, pazaakFaceKind(c)]));
for (const c of cat) {
  const expected = { plus: 'plus', minus: 'minus', plusMinus: 'split' }[c.type] ?? 'special';
  assert.equal(kinds[c.id], expected, `${c.id} (${c.type})`);
}
assert.equal(pazaakFaceKind({ source: 'main', value: 7 }), 'main'); assert.equal(pazaakFaceKind({}), 'main');

// Face text matches the reference deck builder: +1, -2, ±3, D, 2&4, 3&6, 1±2, ±1T
const faces = Object.fromEntries(cat.map((c) => [c.id, pazaakFaceLabel(c)]));
assert.equal(faces['plus-1'], '+1'); assert.equal(faces['minus-2'], '-2'); assert.equal(faces['plus-minus-3'], '±3');
assert.equal(faces['double'], 'D'); assert.equal(faces['flip-2-4'], '2&4'); assert.equal(faces['flip-3-6'], '3&6');
assert.equal(faces['plus-minus-1-2'], '1±2'); assert.equal(faces['tiebreaker'], '±1T');
assert.equal(pazaakFaceLabel({ source: 'main', value: 7 }, '7'), '7');
assert(cat.every((c) => c.id && c.type), 'presentation only: ids and types are untouched');

// Artwork: one SVG per face kind; coloured parts translucent (holographic), card border solid
const assets = {};
for (const kind of ['plus', 'minus', 'split', 'special', 'main']) {
  const svg = readFileSync(`assets/cards/pazaak/face-${kind}.svg`, 'utf8');
  assets[kind] = svg;
  assert.match(svg, /viewBox='0 0 100 140'/);
  const stops = [...svg.matchAll(/<stop offset='[^']+' stop-color='#([0-9a-f]{6})' stop-opacity='([0-9.]+)'/g)];
  const colored = stops.filter(([, hex]) => hex !== '000000');
  assert(colored.length >= 3, `${kind}: coloured band gradients present`);
  assert(colored.every(([, , op]) => Number(op) > 0.5 && Number(op) < 1), `${kind}: bands are translucent, not opaque`);
  const border = svg.match(/<rect x='1' y='1' width='98' height='138'[^>]*>/)[0];
  assert.match(border, /stroke='#4a402c' stroke-width='2'/); assert.doesNotMatch(border, /opacity/, `${kind}: the border is solid`);
  assert.match(svg, /<polygon points='50,31 37,43 63,43'/, `${kind}: tan triangles overlap the bands`);
}
assert.match(assets.plus, /#2150c8/); assert.match(assets.minus, /#d03a2c/); assert.match(assets.special, /#c9a21f/); assert.match(assets.main, /#2f9e44/);
assert(assets.plus.includes("rect x='83.2' y='13'") && !assets.minus.includes("rect x='83.2' y='13'"), '+ badge has the vertical bar, - badge does not');
assert(!assets.special.includes("rect x='83.2'") && !assets.special.includes("x='78.3'"), 'gold special cards have a plain nub, no glyph');
assert(!assets.main.includes('<circle'), 'main-deck cards carry no badge');
assert(assets.split.includes("id='botR'") && assets.split.includes("clip-path='url(#bc)'"), '+/- bottom band is split red | blue');
assert(assets.split.includes("fill='#2b0a08'") && assets.split.includes("fill='#0b1a44'"), '+/- has the dark - and + marks');

// Stylesheet: registered after the shared layer, uses the face art per kind, no old tint/img dependency, white text box area
const css = readFileSync('styles/system/games-pazaak-cards.css', 'utf8');
const styles = JSON.parse(readFileSync('system.json', 'utf8')).styles;
assert(styles.indexOf('styles/system/games-pazaak-cards.css') > styles.indexOf('styles/system/games-table-unification.css'));
for (const kind of ['plus', 'minus', 'split', 'special', 'main']) assert(css.includes(`.tone-${kind} { --pz-face: url('../../assets/cards/pazaak/face-${kind}.svg'); }`), `style maps ${kind}`);
assert.match(css, /> img,[\s\S]*?display: none/); assert.match(css, /clip: rect\(0 0 0 0\)/);
assert.match(css, /color: #fff;/);
// templates still render faces with the tone class the CSS targets
const hbs = readFileSync('templates/shell/partials/games/surface-games-pazaak-table.hbs', 'utf8');
assert((hbs.match(/swse-pazaak-template-card tone-\{\{this\.visualTone\}\}/g) || []).length >= 3);
// Opponent hand: face-down backs, one per card held, carrying no card data; sits in the opponent's row, before the midline
const backSvg = readFileSync('assets/cards/pazaak/card-back-opponent.svg', 'utf8');
assert.match(backSvg, /viewBox='0 0 100 140'/); assert.match(backSvg, /<polygon points='50,12 34,27 66,27'/, 'embossed diamond top');
const vmSrc = readFileSync('scripts/games/games/pazaak/pazaak-view-model.js', 'utf8');
assert.match(vmSrc, /hiddenHand: isViewer \? \[\] : hand\.map\(\(_, i\) => \(\{ index: i \+ 1 \}\)\)/, 'only an index per card: no card data reaches the opponent row');
const iOppBox = hbs.indexOf('swse-pazaak-handbox--opponent'), iBacks = hbs.indexOf('swse-pazaak-hand-backs'), iInfo = hbs.indexOf('swse-pazaak-arcade__info');
assert(iOppBox > 0 && iOppBox < iBacks && iBacks < iInfo, 'backs are in the Opponent Hand box');
assert.match(hbs, /holds \{\{vm\.activeTable\.pazaak\.opponentSeat\.handCount\}\} side cards/, 'accessible name states the count');
assert.match(css, /\.swse-pazaak-card-back \{[\s\S]*?card-back-opponent\.svg/);
// Empty play spaces are dark recessed voids
assert.match(css, /\.swse-pazaak-slot:not\(\.is-filled\) \{[\s\S]*?inset 0 4px 10px rgba\(0, 0, 0, 0\.95\)/);
console.log('pazaak card faces: ok');
