/**
 * Hintaro rules helpers.
 *
 * Proper Symbolic Hintaro uses two Tukar/Kulro regular cubes per player plus
 * the hintaron's Hin/Taro cancellation die. This implementation intentionally
 * does not expose the simplified standard chance-cube variant yet.
 */

export const HINTARO_SYMBOLS = Object.freeze({
  TUKAR: 'tukar',
  KULRO: 'kulro',
  HIN: 'hin',
  TARO: 'taro',
  BLANK: 'blank'
});

export const HINTARO_RANKS = Object.freeze({
  NONE: 0,
  KULRO_KULRO: 1,
  TUKAR_TUKAR: 2,
  QUAD_KULRO: 3,
  TUKAR_TO_KULRO: 4
});

export const HINTARO_RANK_LABELS = Object.freeze({
  [HINTARO_RANKS.NONE]: 'No Rank',
  [HINTARO_RANKS.KULRO_KULRO]: 'Kulro Kulro',
  [HINTARO_RANKS.TUKAR_TUKAR]: 'Tukar Tukar',
  [HINTARO_RANKS.QUAD_KULRO]: 'Quad Kulro',
  [HINTARO_RANKS.TUKAR_TO_KULRO]: 'Tukar to Kulro'
});


export const HINTARO_CANCELLATION_RULES = Object.freeze([
  { face: 'Hin', faceSymbol: HINTARO_SYMBOLS.HIN, cancels: 'Tukar', cancelsSymbol: HINTARO_SYMBOLS.TUKAR, description: 'Hin cancels one Tukar symbol from each player roll.' },
  { face: 'Taro', faceSymbol: HINTARO_SYMBOLS.TARO, cancels: 'Kulro', cancelsSymbol: HINTARO_SYMBOLS.KULRO, description: 'Taro cancels one Kulro symbol from each player roll.' }
]);

export const HINTARO_LIFECYCLE_STEPS = Object.freeze([
  { step: 1, label: 'Hintaron', description: 'Designate the hintaron/dealer for this round.' },
  { step: 2, label: 'Ante', description: "Players ante, beginning to the hintaron\'s left." },
  { step: 3, label: 'Cast Cubes', description: 'Each player rolls two regular Tukar/Kulro chance cubes.' },
  { step: 4, label: 'Wager', description: "Betting begins to the hintaron\'s right; players meet, raise, or drop." },
  { step: 5, label: 'Reroll', description: "Players may reroll one regular cube, beginning to the hintaron\'s left." },
  { step: 6, label: 'Hintaro Die', description: 'The hintaron rolls the special die; Hin/Taro cancellations modify all rolls before ranking.' }
]);

export const HINTARO_MODE_LABELS = Object.freeze({
  rotating: 'Rotating table hintaron',
  casino: 'Fixed casino hintaron'
});

export function normalizeHintaronMode(mode = 'rotating') {
  return String(mode || '').trim().toLowerCase() === 'casino' ? 'casino' : 'rotating';
}

export function getHintaroCancellationRules() {
  return HINTARO_CANCELLATION_RULES.map(rule => ({ ...rule }));
}

export function getHintaroLifecycleSteps() {
  return HINTARO_LIFECYCLE_STEPS.map(step => ({ ...step }));
}

// Owner rulings HIN-RD-001/002 (2026-11-29): the printed Fantasy Flight "Fly Casual" (pp. 87-88) faces.
// Regular (player) die: two blanks, Tukar, Tukar+Kulro, Kulro, Kulro+Kulro (0-2 symbols per die, each face equally likely).
const REGULAR_FACES = Object.freeze([
  Object.freeze([]),
  Object.freeze([]),
  Object.freeze([HINTARO_SYMBOLS.TUKAR]),
  Object.freeze([HINTARO_SYMBOLS.TUKAR, HINTARO_SYMBOLS.KULRO]),
  Object.freeze([HINTARO_SYMBOLS.KULRO]),
  Object.freeze([HINTARO_SYMBOLS.KULRO, HINTARO_SYMBOLS.KULRO])
]);

// Special Hintaro die: two blanks, two Hin, two Taro; there is NO combined Hin/Taro face.
const HINTARO_FACES = Object.freeze([
  { label: 'Blank', hin: 0, taro: 0, symbols: [] },
  { label: 'Blank', hin: 0, taro: 0, symbols: [] },
  { label: 'Hin', hin: 1, taro: 0, symbols: [HINTARO_SYMBOLS.HIN] },
  { label: 'Hin', hin: 1, taro: 0, symbols: [HINTARO_SYMBOLS.HIN] },
  { label: 'Taro', hin: 0, taro: 1, symbols: [HINTARO_SYMBOLS.TARO] },
  { label: 'Taro', hin: 0, taro: 1, symbols: [HINTARO_SYMBOLS.TARO] }
]);

/**
 * HIN-RD-008 (owner-approved 2026-11-29): a hand finishes under the rules it started with. `HINTARO_RULES_VERSION` is stamped on a
 * round when it is dealt; a saved round with no stamp predates the printed-faces ruling (HIN-RD-001..003) and is "version 1".
 * The version-1 tables below exist ONLY so such in-flight hands finish unchanged (their saved dice are never re-rolled); no new
 * round is ever dealt under them.
 */
export const HINTARO_RULES_VERSION = 2;
const LEGACY_V1_REGULAR_SYMBOLS = Object.freeze([HINTARO_SYMBOLS.TUKAR, HINTARO_SYMBOLS.TUKAR, HINTARO_SYMBOLS.TUKAR, HINTARO_SYMBOLS.KULRO, HINTARO_SYMBOLS.KULRO, HINTARO_SYMBOLS.KULRO]);
const LEGACY_V1_HINTARO_FACES = Object.freeze([
  { label: 'Blank', hin: 0, taro: 0, symbols: [] },
  { label: 'Hin', hin: 1, taro: 0, symbols: [HINTARO_SYMBOLS.HIN] },
  { label: 'Hin', hin: 1, taro: 0, symbols: [HINTARO_SYMBOLS.HIN] },
  { label: 'Taro', hin: 0, taro: 1, symbols: [HINTARO_SYMBOLS.TARO] },
  { label: 'Taro', hin: 0, taro: 1, symbols: [HINTARO_SYMBOLS.TARO] },
  { label: 'Hin/Taro', hin: 1, taro: 1, symbols: [HINTARO_SYMBOLS.HIN, HINTARO_SYMBOLS.TARO] }
]);

/** The six equally likely regular-die faces (copies; each is an array of 0-2 symbols). For the AI's expectation and for tests. */
export function getHintaroRegularDieFaces(version = HINTARO_RULES_VERSION) {
  // Version 1 (saved in-flight hands): a die was two single-symbol cubes, so four equally likely two-symbol outcomes.
  if (version < 2) return [[HINTARO_SYMBOLS.TUKAR, HINTARO_SYMBOLS.TUKAR], [HINTARO_SYMBOLS.TUKAR, HINTARO_SYMBOLS.KULRO], [HINTARO_SYMBOLS.KULRO, HINTARO_SYMBOLS.TUKAR], [HINTARO_SYMBOLS.KULRO, HINTARO_SYMBOLS.KULRO]];
  return REGULAR_FACES.map(face => [...face]);
}

/** The six equally likely special-die faces (copies). */
export function getHintaroDieFaces(version = HINTARO_RULES_VERSION) {
  return (version < 2 ? LEGACY_V1_HINTARO_FACES : HINTARO_FACES).map(face => ({ ...face, symbols: [...face.symbols] }));
}

function randomIndex(length) {
  return Math.floor(Math.random() * Math.max(1, length));
}

/** One regular die: ONE equally likely face (an array of 0-2 symbols). A blank is an ordinary result and is never re-rolled automatically. */
export function rollHintaroRegularDie(version = HINTARO_RULES_VERSION) {
  // Version 1 (in-flight saved hands only): a "die" was two single-symbol cubes.
  if (version < 2) return [LEGACY_V1_REGULAR_SYMBOLS[randomIndex(6)], LEGACY_V1_REGULAR_SYMBOLS[randomIndex(6)]];
  return [...REGULAR_FACES[randomIndex(REGULAR_FACES.length)]];
}

/** Alias kept for the reroll path: one whole die is rerolled and its result accepted. */
export function rollHintaroRegularDieSymbols(version = HINTARO_RULES_VERSION) {
  return rollHintaroRegularDie(version);
}

export function rollHintaroPlayerDice(version = HINTARO_RULES_VERSION) {
  const dice = [rollHintaroRegularDie(version), rollHintaroRegularDie(version)];
  return { dice, symbols: dice.flat() };
}

export function rollHintaroDie(version = HINTARO_RULES_VERSION) {
  const faces = version < 2 ? LEGACY_V1_HINTARO_FACES : HINTARO_FACES;
  const face = faces[randomIndex(faces.length)];
  return { ...face, symbols: [...face.symbols] };
}

export function countHintaroSymbols(symbols = []) {
  return symbols.reduce((counts, symbol) => {
    if (symbol === HINTARO_SYMBOLS.TUKAR) counts.tukar += 1;
    if (symbol === HINTARO_SYMBOLS.KULRO) counts.kulro += 1;
    return counts;
  }, { tukar: 0, kulro: 0 });
}

/**
 * Hintaro cancellation mapping used by the Holopad ruleset:
 * Hin cancels Tukar; Taro cancels Kulro.
 */
export function evaluateHintaroRoll(symbols = [], hintaro = null, version = HINTARO_RULES_VERSION) {
  const base = countHintaroSymbols(symbols);
  const hin = Math.max(0, Number(hintaro?.hin || 0));
  const taro = Math.max(0, Number(hintaro?.taro || 0));
  const tukar = Math.max(0, base.tukar - hin);
  const kulro = Math.max(0, base.kulro - taro);
  let rank = HINTARO_RANKS.NONE;

  if (version < 2) {
    // Version 1 (in-flight saved hands only): the earlier threshold ranking.
    if (tukar === 2 && kulro === 2) rank = HINTARO_RANKS.TUKAR_TO_KULRO;
    else if (kulro === 4) rank = HINTARO_RANKS.QUAD_KULRO;
    else if (tukar >= 2) rank = HINTARO_RANKS.TUKAR_TUKAR;
    else if (kulro >= 2) rank = HINTARO_RANKS.KULRO_KULRO;
    return { rank, rankLabel: HINTARO_RANK_LABELS[rank] || 'No Rank', base, modified: { tukar, kulro }, cancelled: { tukar: Math.min(base.tukar, hin), kulro: Math.min(base.kulro, taro) }, canWin: rank > HINTARO_RANKS.NONE };
  }
  // HIN-RD-003: exact final multisets only. A result that is not one of the four listed patterns cannot win
  // (so T,T,K / T,K,K / T,T,T / K,K,K / T,T,T,T rank as No Rank).
  if (tukar === 2 && kulro === 2) rank = HINTARO_RANKS.TUKAR_TO_KULRO;
  else if (tukar === 0 && kulro === 4) rank = HINTARO_RANKS.QUAD_KULRO;
  else if (tukar === 2 && kulro === 0) rank = HINTARO_RANKS.TUKAR_TUKAR;
  else if (tukar === 0 && kulro === 2) rank = HINTARO_RANKS.KULRO_KULRO;

  return {
    rank,
    rankLabel: HINTARO_RANK_LABELS[rank] || 'No Rank',
    base,
    modified: { tukar, kulro },
    cancelled: { tukar: Math.min(base.tukar, hin), kulro: Math.min(base.kulro, taro) },
    canWin: rank > HINTARO_RANKS.NONE
  };
}

export function compareHintaroEvaluations(a = {}, b = {}) {
  const ar = Number(a.rank || 0);
  const br = Number(b.rank || 0);
  if (ar !== br) return ar > br ? 1 : -1;
  return 0;
}

export function getHintaroRankLabel(rank) {
  return HINTARO_RANK_LABELS[Number(rank || 0)] || 'No Rank';
}
