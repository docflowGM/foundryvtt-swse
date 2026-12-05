/**
 * Dice formula support for the SWSE Dice Console. Syntax validity is decided by Foundry's native Roll parser (Roll.validate); this module adds only
 * (a) hard input limits, (b) a character whitelist, (c) the narrow `!` exploding alias, (d) a guided builder that emits native syntax, and
 * (e) a display-only breakdown. It never evaluates an expression and never predicts a result.
 */
export const MAX_FORMULA_LENGTH = 200;
export const MAX_DICE_PER_TERM = 100;
export const MAX_TOTAL_DICE = 200;
export const MAX_FACES = 1000;

// digits, d, native modifiers (k kh kl d dh dl x xo r rr cs cf), comparison and arithmetic operators, grouping and pools. No '@' data references, no letters beyond these.
const ALLOWED = /^[0-9dDkKhHlLrRxXoOcCsSfF+\-*/()<>=!.,{}\s%]*$/;
const TERM = /(\d*)d(\d+)/gi;

/** `3d4!` -> `3d4x`. Only a `!` that directly follows a die term is rewritten; `!=` (comparison) is left alone. */
export function normalizeExplodingAlias(formula) {
  return String(formula).replace(/(\d*d\d+)!(?!=)/gi, '$1x');
}

/**
 * @param {string} raw
 * @param {{ Roll?: {validate:(f:string)=>boolean} }} [deps]
 * @returns {{ok:true, formula:string, aliased:boolean, breakdown:Array}|{ok:false, error:string}}
 */
export function validateDiceFormula(raw, { Roll = globalThis.Roll } = {}) {
  const input = String(raw ?? '').trim();
  if (!input) return { ok: false, error: 'Enter a dice formula.' };
  if (input.length > MAX_FORMULA_LENGTH) return { ok: false, error: `Formula is longer than ${MAX_FORMULA_LENGTH} characters.` };
  if (!ALLOWED.test(input)) return { ok: false, error: 'Formula contains characters that are not dice syntax (data references and scripts are not allowed).' };
  const formula = normalizeExplodingAlias(input);
  let total = 0;
  for (const [, qty, faces] of formula.matchAll(TERM)) {
    const q = qty === '' ? 1 : Number(qty); const f = Number(faces);
    if (q > MAX_DICE_PER_TERM) return { ok: false, error: `A single term may roll at most ${MAX_DICE_PER_TERM} dice.` };
    if (f < 1 || f > MAX_FACES) return { ok: false, error: `Dice must have between 1 and ${MAX_FACES} faces.` };
    total += q;
  }
  if (total > MAX_TOTAL_DICE) return { ok: false, error: `A formula may roll at most ${MAX_TOTAL_DICE} dice in total.` };
  if (typeof Roll?.validate !== 'function') return { ok: false, error: 'The Foundry dice parser is unavailable.' };
  let valid = false;
  try { valid = Roll.validate(formula) === true; } catch { valid = false; }
  if (!valid) return { ok: false, error: `"${input}" is not valid dice syntax.` };
  return { ok: true, formula, aliased: formula !== input, breakdown: describeFormula(formula) };
}

/** Display-only description of each dice term (quantity, faces, modifiers). Never a result prediction. */
export function describeFormula(formula) {
  const parts = [];
  for (const m of String(formula).matchAll(/(\d*)d(\d+)((?:kh|kl|dh|dl|k|d(?![0-9])|xo|x|rr|r|cs|cf)[0-9<>=]*)*/gi)) {
    const [whole, qty, faces] = m;
    const mods = whole.slice(m[1].length + 1 + faces.length);
    parts.push({ term: whole, quantity: qty === '' ? 1 : Number(qty), faces: Number(faces), modifiers: mods });
  }
  return parts;
}

const KEEP = { highest: 'kh', lowest: 'kl' };
const DROP = { highest: 'dh', lowest: 'dl' };

/**
 * Guided builder: emits native Foundry syntax. Options are validated individually; the result must still pass validateDiceFormula.
 * @param {{quantity?:number, die?:number, keep?:{mode:'highest'|'lowest', count?:number}, drop?:{mode:'highest'|'lowest', count?:number},
 *   explode?:boolean, rerollOnce?:number, rerollRepeat?:number, successAtLeast?:number, modifier?:number}} opts
 */
export function buildGuidedFormula({ quantity = 1, die = 20, keep = null, drop = null, explode = false, rerollOnce = null, rerollRepeat = null, successAtLeast = null, modifier = 0 } = {}) {
  const q = Math.trunc(Number(quantity)); const f = Math.trunc(Number(die));
  if (!Number.isFinite(q) || q < 1) throw new Error('Quantity must be at least 1.');
  if (![4, 6, 8, 10, 12, 20, 100].includes(f)) throw new Error('Choose d4, d6, d8, d10, d12, d20 or d100.');
  if (keep && drop) throw new Error('Choose either keep or drop, not both.');
  let out = `${q}d${f}`;
  if (keep) out += `${KEEP[keep.mode] ?? (() => { throw new Error('Keep mode must be highest or lowest.'); })()}${keep.count ?? ''}`;
  if (drop) out += `${DROP[drop.mode] ?? (() => { throw new Error('Drop mode must be highest or lowest.'); })()}${drop.count ?? ''}`;
  if (explode) out += 'x';
  if (rerollOnce !== null && rerollOnce !== undefined) out += `r${Math.trunc(Number(rerollOnce))}`;
  if (rerollRepeat !== null && rerollRepeat !== undefined) out += `rr${Math.trunc(Number(rerollRepeat))}`;
  if (successAtLeast !== null && successAtLeast !== undefined) out += `cs>=${Math.trunc(Number(successAtLeast))}`;
  const m = Math.trunc(Number(modifier) || 0);
  if (m) out += m > 0 ? ` + ${m}` : ` - ${Math.abs(m)}`;
  return out;
}
