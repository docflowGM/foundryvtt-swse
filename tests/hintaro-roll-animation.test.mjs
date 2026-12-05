import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diffRollKeys } from '../scripts/games/games/hintaro/hintaro-roll-animation.js';
// Hintaro cube roll animation: only cubes whose rolled content changed since the previous render animate; presentation only.
const cube = (id, key) => ({ id, key });
// first render of a table: nothing animates (opening a table is not a roll)
let r = diffRollKeys(null, [cube('p:s:0', 'tukar-kulro'), cube('p:s:1', 'kulro')]);
assert.deepEqual(r.animate, []); assert.equal(r.next.size, 2);
// an unrelated re-render with identical content: nothing animates
r = diffRollKeys(r.next, [cube('p:s:0', 'tukar-kulro'), cube('p:s:1', 'kulro')]); assert.deepEqual(r.animate, []);
// one cube is rerolled to a different face: only that cube animates
r = diffRollKeys(r.next, [cube('p:s:0', 'tukar-kulro'), cube('p:s:1', 'tukar')]); assert.deepEqual(r.animate, ['p:s:1']);
// a reroll that lands on the same face is indistinguishable and does not animate (no phantom animation)
r = diffRollKeys(r.next, [cube('p:s:0', 'tukar-kulro'), cube('p:s:1', 'tukar')]); assert.deepEqual(r.animate, []);
// a new round: every cube shows new content and a cube appears -> they animate
r = diffRollKeys(r.next, [cube('p:s:0', 'kulro-kulro'), cube('p:s:1', 'tukar-tukar'), cube('p:s:2', 'tukar')]); assert.deepEqual(r.animate, ['p:s:0', 'p:s:1', 'p:s:2']);
// robustness: junk entries are ignored, inputs are not mutated
const prev = new Map([['a', 'x']]); const before = [...prev.entries()];
r = diffRollKeys(prev, [null, { key: 'y' }, cube('a', 'x')]); assert.deepEqual(r.animate, []); assert.deepEqual([...prev.entries()], before);
assert.deepEqual(diffRollKeys(undefined, undefined).animate, []);
// wiring: view model key, template attributes (both cube sets), controller hook, CSS keyframes with a reduced-motion override
const vm = readFileSync('scripts/games/games/hintaro/hintaro-view-model.js', 'utf8'); const hbs = readFileSync('templates/shell/partials/games/surface-games-hintaro-table.hbs', 'utf8');
const ctl = readFileSync('scripts/ui/shell/GamesSurfaceController.js', 'utf8'); const css = readFileSync('styles/system/games-hintaro-table.css', 'utf8');
assert.match(vm, /rollId: `\$\{seatId\}:\$\{dieIndex\}`/); assert.match(vm, /rollKey: dieSymbols\.join\('-'\)/);
assert.equal((hbs.match(/data-hintaro-roll-id="[tp]:\{\{this\.rollId\}\}" data-hintaro-roll-key="\{\{this\.rollKey\}\}"/g) || []).length, 2, 'table cubes and private cubes carry the ids');
assert.match(ctl, /this\._paintHintaroRolls\(surface\)/); assert.match(ctl, /diffRollKeys\(/); assert.match(ctl, /animationend/);
assert.match(css, /@keyframes swse-hintaro-cube-roll/); assert.match(css, /prefers-reduced-motion: reduce\)[\s\S]*?is-rolling \{ animation: none; \}/);
// every CSS selector stays Hintaro-scoped (the Hintaro layout contract)
for (const sel of css.replace(/\/\*[\s\S]*?\*\//g, '').split('{').map((x) => x.split('}').pop().trim()).filter((x) => x && !x.startsWith('@') && !/^(0%|55%|100%)/.test(x))) for (const one of sel.split(',')) assert.match(one.trim(), /hintaro/, `Hintaro-scoped: ${one.trim()}`);
console.log('hintaro roll animation: ok');
