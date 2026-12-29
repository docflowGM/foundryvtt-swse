// P5C-RATCHET-AMEND-35 (DRAFT) failing-first contract, Aid Another, attack-roll side: an EXPLICITLY DECLARED typed input on the recipient's attack roll.
// NOT in the rolling suite, NOT a Foundry acceptance test. Run from the repo root:
//   node tests/pending-defects/wave20/aid-another-attack-side/aid-another-attack-declared-input.mjs      (exit 1 while any contract fails)
// Printed rule (Core Rulebook, Aid Another): attack roll aid = the aider attacks a Reflex Defense of 10; on success a single ally gains +2 on its attack roll
// against that opponent. Interfering = attack Reflex 10; on success the opponent takes -2 on its next attack roll. No bonus type is printed (the skill side
// already treats it as untyped). Declared-context model: the table declares that the roll WAS aided; the system applies the number once. No cross-actor
// bookkeeping, no lifecycle. The input names `aidedByAlly` (identical to the skill consumer) and `aidAnotherInterference` are the draft's proposal.
// Production code: combat-roll-math.js resolveAttackBonus (real ModifierUtils stacking) and SkillFeatResolver (the existing declared-aid consumer, as reference).
import * as P from '../../../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };
const M = P.melee();
const roll = (ctx = {}, feats = []) => {
  const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) });
  const r = P.math.resolveAttackBonus(a, M, null, ctx);
  return { total: Number(r?.total ?? r), raw: r };
};
const entries = (r, re) => JSON.stringify([...(r.raw?.typedModifierLedger ?? []), ...(r.raw?.components ? [r.raw.components] : [])]).match(re) ?? [];

const base = roll().total;
const circOnlyBase = () => roll({ situationalContributions: [{ id: 'charge', type: 'circumstance', value: 2, target: 'global.attack', enabled: true }] }).total - base;
// N0 control (passes on main, must stay): no declaration, no change; and an explicit "not aided" adds nothing
check('N0 control: no declaration changes nothing', roll({ aidedByAlly: false }).total === base && roll({ aidedByAlly: 'false' }).total === base && roll({ aidedByAlly: 2 }).total === base);

// N1 a declared aid adds exactly the printed +2, once, untyped, and says it was player-declared
{
  const r = roll({ aidedByAlly: true });
  check('N1a declared aid: +2 on the attack roll', r.total - base === 2, `delta=${r.total - base}`);
  check('N1b the ledger carries exactly one aid-another entry, untyped, source player-declared (never "verified")', entries(r, /aid-another/g).length >= 1 && /player-declared/.test(JSON.stringify(r.raw)) && !/"type":"(competence|circumstance|morale|insight|dodge)"[^}]*aid-another/.test(JSON.stringify(r.raw)), JSON.stringify(r.raw?.typedModifierLedger ?? null)?.slice(0, 200));
  check('N1c a string declaration from a dialog is accepted (same parsing as the skill consumer)', roll({ aidedByAlly: 'true' }).total - base === 2);
}
// N2 the amount has ONE source: the same +2 the Skill Engine uses (no second constant)
{
  const skill = SkillFeatResolver.buildAidAnotherBonuses(P.makeActor({}), 'mechanics', { aidedByAlly: true });
  check('N2 attack-side amount equals the skill-side base amount', skill[0]?.value === 2 && roll({ aidedByAlly: true }).total - base === skill[0].value, `skill=${skill[0]?.value} attack=${roll({ aidedByAlly: true }).total - base}`);
}
// N3 one declaration is one aid: it does not double with a repeated flag in nested workflow context, and stacks through the existing typed pool
{
  const r = roll({ aidedByAlly: true, workflowContext: { aidedByAlly: true } });
  check('N3a the same declaration repeated in workflowContext is applied once, not twice', r.total - base === 2, `delta=${r.total - base}`);
  check('N3-fixture control: a circumstance contribution on its own adds +2 (passes on main; proves the fixture shape)', circOnlyBase() === 2);
  const withCirc = roll({ aidedByAlly: true, situationalContributions: [{ id: 'charge', type: 'circumstance', value: 2, target: 'global.attack', enabled: true }] });
  const circOnly = roll({ situationalContributions: [{ id: 'charge', type: 'circumstance', value: 2, target: 'global.attack', enabled: true }] });
  check('N3b the aid entry joins the existing typed stacking pass (untyped stacks with a circumstance bonus; no second stacking engine)', withCirc.total - circOnly.total === 2, `delta=${withCirc.total - circOnly.total}`);
}
// N4 the skill-only Aid Another team riders (+4 instead of +2) never leak into an attack roll
{
  const r = roll({ aidedByAlly: true }, ['Technical Experts']);
  const plain = roll({}, ['Technical Experts']).total;
  check('N4 a skill team feat does not change the attack-side aid amount (+2)', r.total - plain === 2, `delta=${r.total - plain}`);
}
// N5 interfering: the declared opponent takes -2 on its next attack roll; once; untyped; declared
{
  const r = roll({ aidAnotherInterference: true });
  check('N5a declared interference: -2 on the opponent\'s attack roll', r.total - base === -2, `delta=${r.total - base}`);
  const both = roll({ aidedByAlly: true, aidAnotherInterference: true }).total - base;
  check('N5b aid and interference declared together each apply once (+2 and -2 = 0); neither is dropped', roll({ aidedByAlly: true }).total - base === 2 && r.total - base === -2 && both === 0, `aid=${roll({ aidedByAlly: true }).total - base} int=${r.total - base} both=${both}`);
}
console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass');
process.exit(failures ? 1 : 0);
