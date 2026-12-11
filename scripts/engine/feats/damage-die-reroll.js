/**
 * Damage-die reroll executor (Phase 5C Amendment 02, Part 1; owner-approved 2026-12-11).
 *
 * Executes declared `damageRerolls[]` entries `{ type: 'DAMAGE_DIE_REROLL', trigger: 'successfulAttack', target: 'lowestDie', outcome: 'keepSecond' }`
 * (Assured Attack, Rebellion Era Campaign Guide p.28: "when you deal damage and roll multiple damage dice, reroll the lowest damage die and keep
 * the second result, even if worse"). It is a post-roll SELECTION over individual dice, which a formula modifier (the existing value reroll, Sport
 * Hunter's `rerollWeaponDiceResults`) cannot express; that path is untouched.
 *
 * Scope rules (from the approved design):
 *  - only the WEAPON dice (stepped base die plus extra weapon dice) are eligible; talent, Force Point, conditional and rider dice never are;
 *  - at most once per roll (idempotence marker on the roll); a single weapon die is never rerolled ("multiple damage dice");
 *  - the trigger `successfulAttack` is a verified/declared context input: a damage roll implies a hit unless the workflow says otherwise
 *    (`hit === false` / `isHit === false` refuses); no canvas, token or combat tracker is required;
 *  - the original dice are preserved on `roll.swseDamageDiceOriginal` for the card; totals are recomputed from the replaced die only.
 * The new die is rolled through the injected `rollDie` (RollEngine / RollCore at the call site), never `Math.random`.
 */
import { stepDamageDieFormula } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js";

const asArray = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

/** Declarations from the actor's enabled feats/talents (the carrier the feat records already ship). */
export function collectDamageDieRerollDeclarations(actor, { trigger = 'successfulAttack' } = {}) {
  const out = [];
  try {
    for (const item of Array.from(actor?.items ?? [])) {
      if (!['feat', 'talent'].includes(item?.type) || item?.system?.disabled === true) continue;
      for (const rule of asArray(item?.system?.abilityMeta?.damageRerolls)) {
        if (String(rule?.type ?? '').toUpperCase() !== 'DAMAGE_DIE_REROLL') continue;
        if (rule.trigger && rule.trigger !== trigger) continue;
        if (rule.target !== 'lowestDie') continue; // only the printed selection is executable; anything else is not guessed
        out.push({ ...rule, sourceName: item.name, sourceId: item.id });
      }
    }
  } catch (_err) { /* malformed items contribute nothing */ }
  return out;
}

/** Number of weapon dice in the composed damage: stepped base dice plus extra weapon dice. */
export function weaponDiceCountOf(composition) {
  const dice = composition?.dice ?? {};
  const stepped = stepDamageDieFormula(dice.base, dice.dieStepIncreases || 0);
  const match = /(\d*)d\d+/i.exec(String(stepped));
  const base = match ? (match[1] === '' ? 1 : Number(match[1])) : 0;
  return base + (Number(dice.extraWeaponDice) || 0);
}

function* diceTermsInOrder(terms) {
  for (const term of terms ?? []) {
    if (Array.isArray(term?.results) && Number.isFinite(term?.faces)) yield term;
    const inner = term?.roll?.terms ?? term?.terms;
    if (inner) yield* diceTermsInOrder(inner);
  }
}

function recompute(terms, owner) {
  for (const term of terms ?? []) {
    if (Array.isArray(term?.results) && Number.isFinite(term?.faces)) {
      term._total = term.results.reduce((sum, r) => (r.active === false ? sum : sum + (Number(r.result) || 0)), 0);
    } else if (term?.roll?.terms) {
      recompute(term.roll.terms, term.roll);
      if (typeof term.roll._evaluateTotal === 'function') term.roll._total = term.roll._evaluateTotal();
      term._total = term.roll._total ?? term._total;
    }
  }
  if (owner && typeof owner._evaluateTotal === 'function') owner._total = owner._evaluateTotal();
}

/**
 * @param {Roll} roll evaluated damage roll
 * @param {object} args { declarations, weaponDiceCount, rollDie(faces)->Promise<number>, context }
 * @returns {Promise<{applied:boolean, reason?:string, source?:string, original?:object, replacement?:object}>}
 */
export async function rerollDamageDice(roll, { declarations = [], weaponDiceCount = 0, rollDie, context = {} } = {}) {
  if (!roll || !declarations.length) return { applied: false, reason: 'no-declaration' };
  if (roll.swseDamageDiceOriginal) return { applied: false, reason: 'already-applied' };
  if (context?.hit === false || context?.isHit === false) return { applied: false, reason: 'attack-not-successful' };
  if (typeof rollDie !== 'function') return { applied: false, reason: 'no-roller' };

  // Weapon dice are the leading dice terms of the formula (stepped base die, then extra weapon dice); count them off in order.
  const weaponDice = [];
  for (const term of diceTermsInOrder(roll.terms)) {
    for (const result of term.results) {
      if (weaponDice.length >= weaponDiceCount) break;
      if (result.active === false) continue;
      weaponDice.push({ term, result });
    }
    if (weaponDice.length >= weaponDiceCount) break;
  }
  if (weaponDiceCount < 2 || weaponDice.length < 2) return { applied: false, reason: 'not-multiple-weapon-dice' };

  const rule = declarations[0]; // one executor application per roll; the declarations carry the same printed outcome
  // keepSecond (printed): the reroll is kept even if worse. Only that outcome is executable; an unknown outcome is not guessed (and nothing is rolled).
  if (rule.outcome !== 'keepSecond') return { applied: false, reason: 'unsupported-outcome' };
  const lowest = weaponDice.reduce((best, d) => (Number(d.result.result) < Number(best.result.result) ? d : best), weaponDice[0]);
  const originalValue = Number(lowest.result.result);
  const replacementValue = Number(await rollDie(lowest.term.faces));
  if (!Number.isFinite(replacementValue)) return { applied: false, reason: 'reroll-failed' };

  roll.swseDamageDiceOriginal = { faces: lowest.term.faces, original: originalValue, weaponDice: weaponDice.map((d) => Number(d.result.result)), source: rule.sourceName ?? rule.id ?? null };
  lowest.result.swseRerolledFrom = originalValue;
  lowest.result.result = replacementValue;
  recompute(roll.terms, roll);
  return { applied: true, source: rule.sourceName ?? rule.id ?? null, original: roll.swseDamageDiceOriginal, replacement: { faces: lowest.term.faces, value: replacementValue } };
}
