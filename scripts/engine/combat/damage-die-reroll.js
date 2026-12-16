/**
 * Damage-die reroll executor (Phase 5C Amendment 02, Part 1; owner-approved 2026-12-11; ownership and eligibility corrected per the owner review of
 * PR #1199). Lives in the protected damage domain next to the damage packet and roll-math authorities it serves.
 *
 * Executes declared `damageRerolls[]` entries `{ type: 'DAMAGE_DIE_REROLL', trigger: 'successfulAttack', target: 'lowestDie', outcome: 'keepSecond' }`
 * (Assured Attack, Rebellion Era Campaign Guide p.28: when you deal damage and roll multiple damage dice, you CAN reroll the lowest damage die, but
 * must keep the second result, even if worse). It is a post-roll selection over individual dice, which a formula modifier (the existing value reroll,
 * Sport Hunter's `rerollWeaponDiceResults`) cannot express; that path is untouched.
 *
 * Contract:
 *  - OPTIONAL: nothing is rerolled unless the player/GM chooses it. `choose({ dice, lowest, ... })` must resolve exactly `true`; absence, `false`,
 *    cancellation, a thrown error or a non-boolean all mean "keep the original", and nothing is rolled. The decision is recorded on the roll
 *    (`swseDamageDieReroll`) so a re-entry or chat re-render never asks or rerolls again.
 *  - ELIGIBLE DICE: every die rolled in the damage roll (the certified text says "damage dice", not "weapon dice"). The roll must contain at least two.
 *    Separate damage events (damage riders posted as their own roll) are other rolls and are not part of this roll.
 *  - the trigger `successfulAttack` is a verified/declared context input: `hit === false` / `isHit === false` refuses; no canvas or token is needed.
 *  - both results are preserved: `roll.swseDamageDiceOriginal` holds the original dice and the replaced die, and the replacement is recorded.
 *  - FAIL CLOSED: if the roll cannot recompute its own total (`_evaluateTotal` unavailable) nothing is changed. Live Foundry v13 confirmation of the
 *    in-place recomputation, the chat card and Apply Damage is a separate acceptance gate (docs/audits/post-merge-foundry-acceptance-register.md).
 * The new die is rolled through the injected `rollDie` (RollEngine / RollCore at the call site), never `Math.random`.
 */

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
      term._total = term.roll._total ?? term._total;
    }
  }
  if (owner) owner._total = owner._evaluateTotal();
}

function canRecompute(roll) {
  if (typeof roll?._evaluateTotal !== 'function') return false;
  for (const term of roll.terms ?? []) if (term?.roll?.terms && !canRecompute(term.roll)) return false;
  return true;
}

/**
 * @param {Roll} roll evaluated damage roll
 * @param {object} args { declarations, choose({dice,lowest,source,faces})->Promise<boolean>, rollDie(faces)->Promise<number>, context }
 * @returns {Promise<{applied:boolean, declined?:boolean, reason?:string, source?:string, original?:object, replacement?:object}>}
 */
export async function rerollDamageDice(roll, { declarations = [], choose, rollDie, context = {} } = {}) {
  if (!roll || !declarations.length) return { applied: false, reason: 'no-declaration' };
  if (roll.swseDamageDieReroll) return { applied: false, reason: 'already-decided' };
  if (context?.hit === false || context?.isHit === false) return { applied: false, reason: 'attack-not-successful' };
  const rule = declarations[0]; // one decision per roll; the declarations carry the same printed outcome
  // keepSecond (printed): the reroll is kept even if worse. Only that outcome is executable; an unknown outcome is not guessed (nothing is asked or rolled).
  if (rule.outcome !== 'keepSecond') return { applied: false, reason: 'unsupported-outcome' };
  if (typeof rollDie !== 'function' || typeof choose !== 'function') return { applied: false, reason: 'no-decision-input' };

  const dice = [];
  for (const term of diceTermsInOrder(roll.terms)) {
    for (const result of term.results) if (result.active !== false) dice.push({ term, result });
  }
  if (dice.length < 2) return { applied: false, reason: 'not-multiple-damage-dice' };
  if (!canRecompute(roll)) return { applied: false, reason: 'roll-api-unavailable' };

  const lowest = dice.reduce((best, d) => (Number(d.result.result) < Number(best.result.result) ? d : best), dice[0]);
  const originalValue = Number(lowest.result.result);
  const source = rule.sourceName ?? rule.id ?? null;
  let chosen = false;
  try { chosen = (await choose({ dice: dice.map((d) => Number(d.result.result)), lowest: originalValue, faces: lowest.term.faces, source })) === true; } catch (_err) { chosen = false; }
  if (!chosen) {
    roll.swseDamageDieReroll = { decision: 'kept-original', source };
    return { applied: false, declined: true, reason: 'declined' };
  }

  const replacementValue = Number(await rollDie(lowest.term.faces));
  if (!Number.isFinite(replacementValue)) return { applied: false, reason: 'reroll-failed' }; // undecided: the player may choose again
  const diceBefore = dice.map((d) => Number(d.result.result));
  const totalBefore = roll._total;
  lowest.result.swseRerolledFrom = originalValue;
  lowest.result.result = replacementValue;
  try { recompute(roll.terms, roll); } catch (_err) {
    lowest.result.result = originalValue; delete lowest.result.swseRerolledFrom; roll._total = totalBefore;
    return { applied: false, reason: 'recompute-failed' };
  }
  roll.swseDamageDiceOriginal = { faces: lowest.term.faces, original: originalValue, replacement: replacementValue, diceBefore, totalBefore, source };
  roll.swseDamageDieReroll = { decision: 'rerolled', source };
  return { applied: true, source, original: roll.swseDamageDiceOriginal, replacement: { faces: lowest.term.faces, value: replacementValue } };
}
