import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { choiceModeFor, selectionState, nextHandCardId, canDragCard, dropAction, performDrop, PAZAAK_DRAG_MIME } from '../scripts/games/games/pazaak/pazaak-hand-selection.js';

// --- Player Hand selection logic (pure) ---
assert.equal(choiceModeFor({}), 'plain'); assert.equal(choiceModeFor({ signOnly: true }), 'sign'); assert.equal(choiceModeFor({ signAndValue: true }), 'range');
const hand = [
  { id: 'a', label: '+4', canPlay: true, preview: 'Total after playing: 23' },
  { id: 'b', label: '±2', canPlay: true, signOnly: true },
  { id: 'c', label: '1/2', canPlay: true, signAndValue: true },
  { id: 'd', label: '-1', canPlay: false, disabledReason: 'You already used your one action this turn.' }
];
let st = selectionState(hand, null);
assert.equal(st.selectedId, null); assert.equal(st.canPlay, false); assert.equal(st.mode, null);
st = selectionState(hand, 'a'); assert.equal(st.selectedId, 'a'); assert.equal(st.mode, 'plain'); assert.equal(st.canPlay, true); assert.match(st.preview, /23/);
assert.equal(selectionState(hand, 'b').mode, 'sign'); assert.equal(selectionState(hand, 'c').mode, 'range');
st = selectionState(hand, 'd'); assert.equal(st.canPlay, false, 'an unplayable card can be inspected but not played'); assert.match(st.reason, /one action/); assert.match(st.label, /cannot be played/);
assert.equal(selectionState(hand, 'zzz').selectedId, null, 'unknown id clears the selection');
assert.equal(nextHandCardId(hand, 'a', 'ArrowRight'), 'b'); assert.equal(nextHandCardId(hand, 'd', 'ArrowRight'), 'a', 'wraps'); assert.equal(nextHandCardId(hand, 'a', 'ArrowLeft'), 'd');
assert.equal(nextHandCardId(hand, 'b', 'Home'), 'a'); assert.equal(nextHandCardId(hand, 'b', 'End'), 'd'); assert.equal(nextHandCardId(hand, 'b', 'x'), null); assert.equal(nextHandCardId([], 'a', 'Home'), null);

// --- Template: arcade structure ---
const hbs = readFileSync('templates/shell/partials/games/surface-games-pazaak-table.hbs', 'utf8');
assert(!hbs.includes('swse-pazaak-board-shell') && !hbs.includes('swse-pazaak-midline'), 'old rail/board shell is gone');
for (const cls of ['swse-pazaak-arcade__top', 'swse-pazaak-arcade__scores', 'swse-pazaak-half--viewer', 'swse-pazaak-half--opponent', 'swse-pazaak-set-lights', 'swse-pazaak-grid', 'swse-pazaak-handbox--viewer', 'swse-pazaak-handbox--opponent']) assert(hbs.includes(cls), cls);
assert.match(hbs, /role="heading" aria-level="3">Player Hand</); assert.match(hbs, /role="heading" aria-level="3">Opponent Hand</);
assert.equal((hbs.match(/tableCardSlots/g) || []).length, 2, '3x3 table grids for both players');
assert.match(hbs, /data-pazaak-hand role="radiogroup" aria-label="Your dealt side cards"/);
assert.match(hbs, /role="radio" aria-checked="false"[^>]*data-pazaak-hand-card[^>]*data-card-id="\{\{this\.id\}\}"/);
for (const attr of ['data-card-label', 'data-can-play', 'data-sign-only', 'data-sign-and-value', 'data-preview', 'data-disabled-reason']) assert(hbs.includes(attr), attr);
// one play panel with the choice groups the engine contract needs
const playForm = hbs.match(/<form class="swse-pazaak-play-selected"[\s\S]*?<\/form>/)[0];
assert.match(playForm, /data-games-action="pazaak-play-side-card"/); assert.match(playForm, /name="cardInstanceId" value=""/);
for (const g of ['plain', 'sign', 'range']) assert(playForm.includes(`data-pazaak-choices="${g}"`), g);
assert.equal((playForm.match(/name="sign"/g) || []).length, 6, 'sign (2) + range (4) choice buttons');
assert.match(playForm, /name="sign" value="plus" data-pazaak-choice-value="2"/); assert.match(playForm, /name="sign" value="minus" data-pazaak-choice-value="2"/);
// no per-card forms any more: the hand cards are buttons only
assert.doesNotMatch(hbs.match(/data-pazaak-hand role[\s\S]*?<\/div>/)[0], /<form/);
// every action the old table offered is still present
const actions = new Set([...hbs.matchAll(/data-games-action="([^"]+)"/g)].map((m) => m[1]));
for (const a of ['pazaak-play-side-card', 'pazaak-stand', 'pazaak-end-turn', 'pazaak-forfeit', 'lock-pazaak-side-deck']) assert(actions.has(a), `${a} still wired`);
// frame: forfeit only moves into the arcade while a match is playing
const frame = readFileSync('templates/shell/partials/games/surface-games-table-frame.hbs', 'utf8');
assert.match(frame, /\{\{#if vm\.activeTable\.pazaak\.canForfeit\}\}\{\{#unless vm\.activeTable\.pazaak\.showPlaying\}\}/);
// opponent hand and hand places
const vm = readFileSync('scripts/games/games/pazaak/pazaak-view-model.js', 'utf8');
assert.match(vm, /handVoids: Array\.from\(\{ length: Math\.max\(0, PAZAAK_HAND_SIZE - hand\.length\) \}/);

// --- Controller wiring ---
const ctl = readFileSync('scripts/ui/shell/GamesSurfaceController.js', 'utf8');
assert.match(ctl, /this\._bindPazaakHandSelection\(surface, signal\);/); assert.match(ctl, /selectionState\(cards\(\), id\)/); assert.match(ctl, /idInput\.value = selected \?\? ''/);
// the play panel submits through the existing handler, which reads the clicked choice from the submitter
assert.match(ctl, /form\[data-games-action="pazaak-play-side-card"\]/);

// --- Stylesheet ---
const sys = JSON.parse(readFileSync('system.json', 'utf8')).styles;
assert(sys.indexOf('styles/system/games-pazaak-arcade.css') > sys.indexOf('styles/system/games-pazaak-cards.css'));
const css = readFileSync('styles/system/games-pazaak-arcade.css', 'utf8');
assert.match(css, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); grid-template-rows: repeat\(3, minmax\(0, 1fr\)\)/, '3x3 grids that fit the available height');
assert.match(css, /\.is-selected \{[^}]*0 0 0 3px var\(--gold\)/); assert.match(css, /@media \(max-width: 900px\)/);
// --- Drag and drop (pure drop logic with injected effects) ---
assert.equal(PAZAAK_DRAG_MIME, 'application/x-swse-pazaak-card');
assert.equal(canDragCard(hand[0]), true); assert.equal(canDragCard(hand[3]), false, 'unplayable cards are not draggable'); assert.equal(canDragCard({}), false);
assert.deepEqual(dropAction(hand[0]), { action: 'play', mode: 'plain' });
assert.deepEqual(dropAction(hand[1]), { action: 'choose', mode: 'sign' }); assert.deepEqual(dropAction(hand[2]), { action: 'choose', mode: 'range' });
assert.equal(dropAction(hand[3]).action, 'refuse'); assert.match(dropAction(hand[3]).reason, /one action/); assert.equal(dropAction(undefined).action, 'ignore');
const run = (id, extra = {}) => { const log = []; const out = performDrop({ cards: hand, id, select: (i) => log.push(['select', i]), submitPlain: () => log.push(['submit']), focusChoices: (m) => log.push(['choices', m]), warn: (m) => log.push(['warn', m]), ...extra }); return { out, log }; };
let r = run('a'); assert.equal(r.out, 'played'); assert.deepEqual(r.log, [['select', 'a'], ['submit']], 'plain card: select then play');
r = run('b'); assert.equal(r.out, 'choose'); assert.deepEqual(r.log, [['select', 'b'], ['choices', 'sign']], 'choice card is NOT submitted: the player picks the sign');
r = run('c'); assert.deepEqual(r.log, [['select', 'c'], ['choices', 'range']]);
r = run('d'); assert.equal(r.out, 'refused'); assert(r.log.some(([k]) => k === 'warn') && !r.log.some(([k]) => k === 'submit'), 'refused cards never submit');
r = run('nope'); assert.equal(r.out, 'ignored'); assert.deepEqual(r.log, []);
r = run('a', { busy: () => true }); assert.equal(r.out, 'ignored'); assert.deepEqual(r.log, [], 'a drop while a play is pending does nothing (no double play)');
// template + controller + styles
assert.match(hbs, /data-pazaak-hand-card draggable="\{\{#if this\.canPlay\}\}true\{\{else\}\}false\{\{\/if\}\}" data-card-id=/);
assert.match(ctl, /addEventListener\('dragstart'/); assert.match(ctl, /addEventListener\('dragend'/); assert.match(ctl, /half\.addEventListener\('drop'/);
assert.match(ctl, /ev\.dataTransfer\.setData\(PAZAAK_DRAG_MIME, card\.id\)/); assert.match(ctl, /performDrop\(\{/); assert.match(ctl, /form\.requestSubmit\(/);
assert.match(ctl, /if \(!canDragCard\(card\) \|\| !ev\.dataTransfer\) \{ ev\.preventDefault\(\); return; \}/, 'unplayable cards cannot start a drag');
assert.match(css, /\[draggable="true"\] \{ cursor: grab; \}/); assert.match(css, /\.swse-pazaak-half--viewer\.is-drop-ready \{ outline: 2px dashed var\(--gold\)/);
console.log('pazaak arcade layout: ok');
