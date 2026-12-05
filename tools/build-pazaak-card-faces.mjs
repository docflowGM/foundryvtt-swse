#!/usr/bin/env node
// Generates the Pazaak card face artwork (assets/cards/pazaak/face-<kind>.svg). Layout in a 100 x 140 box, modelled on the
// arcade-style reference: tan card, three glossy inset bands (above the value box, below it, and near the bottom), tan triangles
// overlapping the first two bands, a round badge top right. The value itself is live text drawn by CSS/HTML over the box area.
import { writeFileSync, mkdirSync } from 'node:fs';

const PALETTE = {
  blue:  { hi: '#5f8dff', mid: '#2150c8', lo: '#12318a', badge: '#16348f' },
  red:   { hi: '#ff7a6b', mid: '#d03a2c', lo: '#8f1f17', badge: '#8c1d17' },
  gold:  { hi: '#f4de72', mid: '#c9a21f', lo: '#7d6310', badge: '#a88416' },
  green: { hi: '#79e08e', mid: '#2f9e44', lo: '#17622a', badge: '#17622a' }
};
// Holographic look: the coloured parts are translucent (the tan card shows through); the card border below is fully opaque.
const HOLO = { hi: 0.9, mid: 0.8, lo: 0.86 };
const grad = (id, c) => `<linearGradient id='${id}' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${c.hi}' stop-opacity='${HOLO.hi}'/><stop offset='.45' stop-color='${c.mid}' stop-opacity='${HOLO.mid}'/><stop offset='1' stop-color='${c.lo}' stop-opacity='${HOLO.lo}'/></linearGradient>`;
const shade = `<linearGradient id='side' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#000' stop-opacity='.10'/><stop offset='.5' stop-color='#000' stop-opacity='0'/><stop offset='1' stop-color='#000' stop-opacity='.28'/></linearGradient>`;
const band = (y, h, fill) => `<rect x='12' y='${y}' width='78' height='${h}' rx='5' fill='url(#${fill})'/><rect x='12' y='${y}' width='78' height='${h}' rx='5' fill='url(#side)'/>`;

function face({ top, mid, bottom, badge, glyph, split }) {
  const defs = ['top', 'mid', 'bot'].map((k, i) => grad(k, [top, mid, bottom][i])).join('') + (split ? grad('botR', split) : '') + shade
    + `<linearGradient id='body' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#d6c8ac'/><stop offset='1' stop-color='#a99a7a'/></linearGradient>`;
  const parts = [
    `<rect x='1' y='1' width='98' height='138' rx='9' fill='url(#body)' stroke='#4a402c' stroke-width='2'/>`,
    `<rect x='3' y='3' width='94' height='134' rx='7.5' fill='none' stroke='#efe3c8' stroke-width='.9'/>`,
    band(12.5, 24, 'top'), band(78.5, 20.5, 'mid')
  ];
  if (split) {
    // bottom band: red | blue halves
    parts.push(`<clipPath id='bc'><rect x='12' y='113' width='78' height='21' rx='5'/></clipPath><g clip-path='url(#bc)'><rect x='12' y='113' width='39' height='21' fill='url(#bot)'/><rect x='51' y='113' width='39' height='21' fill='url(#botR)'/></g><rect x='12' y='113' width='78' height='21' rx='5' fill='url(#side)'/>`);
    parts.push(`<rect x='20' y='122' width='11' height='3.4' rx='1.2' fill='#2b0a08' fill-opacity='.85'/><rect x='66' y='122' width='11' height='3.4' rx='1.2' fill='#0b1a44' fill-opacity='.85'/><rect x='69.8' y='118.2' width='3.4' height='11' rx='1.2' fill='#0b1a44' fill-opacity='.85'/>`);
    parts.push(`<rect x='19' y='87.4' width='13' height='3.4' rx='1.2' fill='#2b0a08' fill-opacity='.8'/><rect x='70' y='87.4' width='13' height='3.4' rx='1.2' fill='#2b0a08' fill-opacity='.8'/>`);
  } else {
    parts.push(band(113, 21, 'bot'));
  }
  // triangles overlapping the first two bands
  parts.push(`<polygon points='50,31 37,43 63,43' fill='#b9a985' stroke='#8f805f' stroke-width='.6'/><polygon points='50,86 37,74 63,74' fill='#b9a985' stroke='#8f805f' stroke-width='.6'/>`);
  // value box frame (bevel); live text is positioned over it by CSS
  parts.push(`<rect x='12.5' y='40.5' width='75' height='36' rx='1.5' fill='#d9ccb0' stroke='#8f805f' stroke-width='.8'/><rect x='14.5' y='42.5' width='71' height='32' fill='#0a0a0a'/>`);
  // badge
  if (badge) {
    const g = badge.glyph === '+' ? `<rect x='83.2' y='13' width='3.2' height='13' rx='1' fill='#fff'/><rect x='78.3' y='17.9' width='13' height='3.2' rx='1' fill='#fff'/>`
      : badge.glyph === '-' ? `<rect x='78.3' y='17.9' width='13' height='3.2' rx='1' fill='#fff'/>` : '';
    parts.push(`<circle cx='84.8' cy='19.5' r='10.5' fill='${badge.color}' fill-opacity='.88' stroke='#e8eefc' stroke-width='1'/><circle cx='82' cy='16' r='4' fill='#fff' fill-opacity='.14'/>${g}`);
  }
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 140' preserveAspectRatio='none'><defs>${defs}</defs>${parts.join('')}</svg>\n`;
}

const out = {
  plus: face({ top: PALETTE.blue, mid: PALETTE.blue, bottom: PALETTE.blue, badge: { color: PALETTE.blue.badge, glyph: '+' } }),
  minus: face({ top: PALETTE.red, mid: PALETTE.red, bottom: PALETTE.red, badge: { color: PALETTE.red.badge, glyph: '-' } }),
  split: face({ top: PALETTE.blue, mid: PALETTE.red, bottom: PALETTE.red, split: PALETTE.blue, badge: { color: PALETTE.blue.badge, glyph: '+' } }),
  special: face({ top: PALETTE.gold, mid: PALETTE.gold, bottom: PALETTE.gold, badge: { color: PALETTE.gold.badge, glyph: '' } }),
  main: face({ top: PALETTE.green, mid: PALETTE.green, bottom: PALETTE.green, badge: null })
};
mkdirSync('assets/cards/pazaak', { recursive: true });
for (const [k, svg] of Object.entries(out)) writeFileSync(`assets/cards/pazaak/face-${k}.svg`, svg);
console.log('wrote', Object.keys(out).map((k) => `face-${k}.svg`).join(', '));

// Opponent side-hand card back: a recessed bronze frame holding an embossed grey card silhouette (diamond + panel, nub top right,
// small lower panel with a half-round notch). Matches the arcade reference's face-down cards.
const back = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 140' preserveAspectRatio='none'><defs>
<linearGradient id='plate' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#7d7568'/><stop offset='1' stop-color='#5b544a'/></linearGradient>
<linearGradient id='emb' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#4b453c'/><stop offset='1' stop-color='#6a6358'/></linearGradient>
</defs>
<rect x='1' y='1' width='98' height='138' rx='9' fill='#2a2621' stroke='#17140f' stroke-width='2'/>
<rect x='5' y='5' width='90' height='130' rx='6.5' fill='url(#plate)' stroke='#8d8576' stroke-width='.8'/>
<polygon points='50,12 34,27 66,27' fill='url(#emb)' stroke='#3d382f' stroke-width='.8'/>
<rect x='14' y='25' width='72' height='38' rx='5' fill='url(#emb)' stroke='#3d382f' stroke-width='.8'/>
<polygon points='50,76 34,61 66,61' fill='url(#emb)' stroke='#3d382f' stroke-width='.8'/>
<path d='M14 30 H86' stroke='#8d8576' stroke-opacity='.45' stroke-width='.8'/>
<rect x='14' y='88' width='72' height='38' rx='4' fill='url(#emb)' stroke='#3d382f' stroke-width='.8'/>
<path d='M38 88 a12 12 0 0 0 24 0 z' fill='#4a443a' stroke='#3d382f' stroke-width='.8'/>
<circle cx='86' cy='14' r='6' fill='#3f392f' stroke='#8d8576' stroke-opacity='.6' stroke-width='.8'/>
</svg>
`;
writeFileSync('assets/cards/pazaak/card-back-opponent.svg', back);
console.log('wrote card-back-opponent.svg');
