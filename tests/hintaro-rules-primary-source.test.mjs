import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateHintaroRoll, getHintaroRegularDieFaces, getHintaroDieFaces, rollHintaroRegularDie, rollHintaroPlayerDice, rollHintaroDie, HINTARO_RANKS } from '../scripts/games/games/hintaro/hintaro-rules.js';
// Owner rulings HIN-RD-001/002/003: the printed Fantasy Flight "Fly Casual" (pp. 87-88) dice faces and exact ranking.
const T = 'tukar', K = 'kulro';
const count = (arr, f) => arr.filter(f).length;
// HIN-RD-001: six equally likely regular faces: two blank, Tukar, Tukar+Kulro, Kulro, Kulro+Kulro
const regular = getHintaroRegularDieFaces();
assert.equal(regular.length, 6); assert.equal(count(regular, (f) => f.length === 0), 2, 'two blank faces');
assert.deepEqual(regular.map((f) => [...f].sort().join('+')), ['', '', 'tukar', 'kulro+tukar', 'kulro', 'kulro+kulro'].map((x) => x.split('+').sort().join('+')));
assert(regular.every((f) => f.length <= 2), '0-2 symbols per die');
// HIN-RD-002: six equally likely special faces: two blank, two Hin, two Taro, and NO combined face
const special = getHintaroDieFaces();
assert.equal(special.length, 6); assert.equal(count(special, (f) => !f.hin && !f.taro), 2); assert.equal(count(special, (f) => f.hin === 1 && !f.taro), 2); assert.equal(count(special, (f) => f.taro === 1 && !f.hin), 2);
assert.equal(count(special, (f) => f.hin && f.taro), 0, 'no combined Hin/Taro face');
// each roll picks ONE face (never two independent single symbols): stub Math.random across all six faces
const real = Math.random; try {
  const seen = []; for (let i = 0; i < 6; i += 1) { Math.random = () => (i + 0.5) / 6; seen.push(rollHintaroRegularDie()); }
  assert.deepEqual(seen.map((f) => f.length), [0, 0, 1, 2, 1, 2], 'each face index maps to its printed face');
  const specialSeen = []; for (let i = 0; i < 6; i += 1) { Math.random = () => (i + 0.5) / 6; specialSeen.push(rollHintaroDie().label); }
  assert.deepEqual(specialSeen, ['Blank', 'Blank', 'Hin', 'Hin', 'Taro', 'Taro']);
  Math.random = () => 0.1; const blank = rollHintaroPlayerDice(); assert.deepEqual(blank, { dice: [[], []], symbols: [] }, 'blank dice stay blank (a blank is an ordinary result, never re-rolled)');
} finally { Math.random = real; }
const rolled = rollHintaroPlayerDice(); assert.equal(rolled.dice.length, 2, 'two regular dice per player'); assert.deepEqual(rolled.symbols, rolled.dice.flat());
// HIN-RD-003: exact final multisets only
const rank = (symbols, h = null) => evaluateHintaroRoll(symbols, h).rank;
assert.equal(rank([T, T, K, K]), HINTARO_RANKS.TUKAR_TO_KULRO); assert.equal(rank([K, K, K, K]), HINTARO_RANKS.QUAD_KULRO); assert.equal(rank([T, T]), HINTARO_RANKS.TUKAR_TUKAR); assert.equal(rank([K, K]), HINTARO_RANKS.KULRO_KULRO);
for (const none of [[T, T, K], [T, K, K], [T, T, T], [K, K, K], [T, T, T, T], [T, K], [T], [K], []]) assert.equal(rank(none), HINTARO_RANKS.NONE, `${none.join(',') || 'blank'} cannot win`);
// cancellation examples (Hin cancels at most one Tukar, Taro at most one Kulro, never negative)
assert.equal(rank([T, T, K, K], { hin: 1, taro: 0 }), HINTARO_RANKS.NONE, 'T,T,K,K + Hin -> T,K,K -> no rank');
assert.equal(rank([T, T, K], { hin: 0, taro: 1 }), HINTARO_RANKS.TUKAR_TUKAR, 'T,T,K + Taro -> T,T');
assert.equal(rank([K, K, K, K], { hin: 1, taro: 0 }), HINTARO_RANKS.QUAD_KULRO, 'Hin finds no Tukar to cancel');
assert.equal(rank([K, K], { hin: 0, taro: 1 }), HINTARO_RANKS.NONE, 'K,K + Taro -> K');
assert.deepEqual(evaluateHintaroRoll([T], { hin: 1, taro: 1 }).modified, { tukar: 0, kulro: 0 }, 'counts never go negative');
// the single special roll applies to every active player alike
const hin = { hin: 1, taro: 0 }; assert.equal(rank([T, T, T], hin), HINTARO_RANKS.TUKAR_TUKAR); assert.equal(rank([T, T, K, K], hin), HINTARO_RANKS.NONE);
// the audit's exhaustive oracle: 216 single-player pre-reroll outcomes
const dist = {}; for (const a of regular) for (const b of regular) for (const h of special) { const r = evaluateHintaroRoll([...a, ...b], h).rankLabel; dist[r] = (dist[r] || 0) + 1; }
assert.deepEqual(dist, { 'No Rank': 170, 'Kulro Kulro': 32, 'Tukar Tukar': 8, 'Quad Kulro': 4, 'Tukar to Kulro': 2 }, JSON.stringify(dist));
// consumers: the AI enumerates the printed faces through the one evaluator; the view model/UI show blanks and exact rank text
const eng = readFileSync('scripts/games/games/hintaro/hintaro-engine.js', 'utf8'); const vm = readFileSync('scripts/games/games/hintaro/hintaro-view-model.js', 'utf8'); const hbs = readFileSync('templates/shell/partials/games/surface-games-hintaro-table.hbs', 'utf8');
const aiSrc = readFileSync('scripts/games/games/hintaro/hintaro-ai.js', 'utf8');
assert.match(aiSrc, /getHintaroRegularDieFaces\(\)/); assert.match(aiSrc, /getHintaroDieFaces\(\)/); assert.doesNotMatch(eng + aiSrc, /\[\['tukar', 'tukar'\], \['tukar', 'kulro'\]/, 'the invented four-face list is gone');
assert.match(eng, /hintaro-ai\.js/, 'the engine consumes the AI module');
assert.match(vm, /safeArray\(player\.dice\)\.length > 0/, 'blank dice still count as rolled'); assert.doesNotMatch(vm, /At least one (Tukar|Kulro) pair/);
assert.equal((hbs.match(/isBlank/g) || []).length, 3, 'blank cubes are labelled in every cube display');
console.log('hintaro rules primary source: ok');
