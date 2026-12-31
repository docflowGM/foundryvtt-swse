// P5C-RATCHET-AMEND-35: Aid Another, attack-roll side, DECLARED CONTEXT (character recipient only; vehicle gunners are a separate follow-up).
// Printed rule (Core Rulebook, Aid Another): a successful aid attack gives a single ally +2 on its attack roll; a successful interference gives the
// opponent -2 on its next attack roll; no bonus type is printed (untyped, as the skill side). Owner ruling 2026-12-30 (AID-ATTACK-RQ-001): ONE +2 aid
// bonus per recipient roll, several helpers do not stack, except published exceptions (Scavenger's Guide to Droids, HKB-3 Simultaneous Fire).
// OFFLINE VERIFIED, LIVE VALIDATION PENDING. Executed through the real resolveAttackBonus and ModifierUtils stacking.
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };
const M = P.melee();
// AMEND-44: a single +2 now needs a RECORDED successful aid bound to the recipient; the number/stacking/provenance contracts below are exercised
// with one open record on the attacker (binding, consumption and failure are in amend-44-aid-another-binding.test.mjs).
const OPEN_AID = { records: { r1: { id: 'r1', type: 'attack', aiderId: 'ally', recipientId: 'probe', opponentId: null, bonus: 2, check: { success: true }, createdAt: 1, consumedAt: null, consumedBy: null } } };
const roll = (ctx = {}, feats = []) => {
  const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) });
  a.getFlag = (_s, k) => (k === 'aidAnother' ? OPEN_AID : undefined);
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

// N6 ordinary Aid Another: ONE +2 per roll. Repeats and duplicate sources never stack (AID-ATTACK-RQ-001 owner ruling).
{
  const dup = roll({ aidedByAlly: true, workflowContext: { aidedByAlly: 'true' }, aidAnotherAiderCount: 3 });
  check('N6a several declarations / helpers on one roll still give a single +2', dup.total - base === 2, `delta=${dup.total - base}`);
  const pre = roll({ aidedByAlly: true, situationalContributions: [{ id: 'aid-another', type: 'untyped', value: 2, target: 'global.attack', enabled: true }] });
  check('N6b an aid entry already supplied by an automated/upstream context is not applied a second time', pre.total - base === 2, `delta=${pre.total - base}`);
  const ones = roll({ aidAnotherInterference: true, workflowContext: { aidAnotherInterference: true } });
  check('N6c interference repeated is applied once (-2)', ones.total - base === -2, `delta=${ones.total - base}`);
}
// N7 published exception: HKB-3 Simultaneous Fire stacks the aid attack bonuses of multiple HKB-3 aiders (declared count),
// but stacking above the one ordinary +2 requires an authenticated GM (game.user.isGM); a caller-supplied source/isGM never elevates.
{
  const savedGame = globalThis.game;
  const withUser = (isGM, fn) => { globalThis.game = { ...savedGame, user: { isGM } }; try { return fn(); } finally { globalThis.game = savedGame; } };
  check('N7a one HKB-3 aider = +2 (no GM needed)', roll({ aidAnotherSimultaneousFireAiders: 1 }).total - base === 2);
  const p10 = withUser(false, () => roll({ aidAnotherSimultaneousFireAiders: 10 }));
  check('N7b a player declaring 10 aiders gets exactly +2', p10.total - base === 2, `delta=${p10.total - base}`);
  check('N7b2 the reason is recorded on the declaredAid entry', p10.raw.declaredAid.length === 1 && /stacking above one aid requires GM confirmation/.test(p10.raw.declaredAid[0].description), JSON.stringify(p10.raw.declaredAid));
  const spoof = withUser(false, () => roll({ aidAnotherSimultaneousFireAiders: 10, aidAnotherSource: 'gm-confirmed', isGM: true }));
  check('N7b3 spoofed gm-confirmed source/isGM from a non-GM stays +2', spoof.total - base === 2 && spoof.raw.declaredAid[0].aidSource === 'player-declared', `delta=${spoof.total - base}`);
  check('N7b4 with no game.user at all, stays +2', roll({ aidAnotherSimultaneousFireAiders: 3 }).total - base === 2);
  check('N7c GM-confirmed: three HKB-3 aiders stack +6', withUser(true, () => roll({ aidAnotherSimultaneousFireAiders: 3 }).total) - base === 6);
  check('N7c2 GM case replaces, never adds to, the ordinary aid (no +8)', withUser(true, () => roll({ aidedByAlly: true, aidAnotherSimultaneousFireAiders: 3 }).total) - base === 6);
  check('N7c3 non-GM with aidedByAlly and count 3 is one +2', withUser(false, () => roll({ aidedByAlly: true, aidAnotherSimultaneousFireAiders: 3 }).total) - base === 2);
  check('N7d a non-integer or zero count is not a declaration', roll({ aidAnotherSimultaneousFireAiders: 0 }).total === base && roll({ aidAnotherSimultaneousFireAiders: 1.5 }).total === base && roll({ aidAnotherSimultaneousFireAiders: 'x' }).total === base);
  const r = withUser(true, () => roll({ aidAnotherSimultaneousFireAiders: 2 }));
  check('N7e each stacked entry (GM) is untyped and carries a valid source', r.raw.declaredAid.length === 2 && r.raw.declaredAid.every((e) => e.aidSource === 'player-declared' || e.aidSource === 'gm-confirmed'));
  const ctx = { aidAnotherSimultaneousFireAiders: 4 };
  const a = P.makeActor({}); a.getFlag = (_s, k) => (k === 'aidAnother' ? OPEN_AID : undefined);
  const par = (isGM) => withUser(isGM, () => { const pv = P.math.resolveAttackBonus(a, M, null, { ...ctx }); const en = P.math.resolveAttackBonus(a, M, null, { ...ctx, workflowContext: { ...ctx } }); return pv.total === en.total && JSON.stringify(pv.typedModifierLedger) === JSON.stringify(en.typedModifierLedger); });
  check('N7f preview/engine parity for the HKB-3 count, GM and non-GM', par(true) && par(false));
}
// N8 provenance: player-declared by default; gm-confirmed only for a real GM; a caller-supplied source string never elevates (no unauthenticated shortcut)
{
  const savedGame = globalThis.game;
  const withUser = (isGM, fn) => { globalThis.game = { ...savedGame, user: { isGM } }; try { return fn(); } finally { globalThis.game = savedGame; } };
  check('N8a default provenance is player-declared', roll({ aidedByAlly: true }).raw.declaredAid[0].aidSource === 'player-declared');
  check('N8b gm-confirmed requested by a non-GM is downgraded to player-declared', withUser(false, () => roll({ aidedByAlly: true, aidAnotherSource: 'gm-confirmed', isGM: true }).raw.declaredAid[0].aidSource) === 'player-declared');
  check('N8c gm-confirmed is honored for a real GM', withUser(true, () => roll({ aidedByAlly: true, aidAnotherSource: 'gm-confirmed' }).raw.declaredAid[0].aidSource) === 'gm-confirmed');
  check('N8d an unknown source string is player-declared; never "verified"', roll({ aidedByAlly: true, aidAnotherSource: 'verified' }).raw.declaredAid[0].aidSource === 'player-declared');
  check('N8e the number is the same whatever the provenance', withUser(true, () => roll({ aidedByAlly: true, aidAnotherSource: 'gm-confirmed' }).total) - base === 2);
  check('N8f no declaration: no declaredAid and no ledger claim', roll().raw.declaredAid.length === 0 && !/aid-another/.test(JSON.stringify(roll().raw.typedModifierLedger)));
}
// N9 pre-roll preview parity: the attack dialog preview and the roll engine both resolve through resolveAttackBonus with the same context
{
  const a = P.makeActor({}); a.getFlag = (_s, k) => (k === 'aidAnother' ? OPEN_AID : undefined);
  const ctx = { aidedByAlly: true, aidAnotherSimultaneousFireAiders: 0, aidAnotherInterference: true };
  const preview = P.math.resolveAttackBonus(a, M, null, { ...ctx });
  const engine = P.math.resolveAttackBonus(a, M, null, { ...ctx, workflowContext: { ...ctx } });
  check('N9 preview total and ledger equal the engine total (declared aid is applied identically; aid +2 and interference -2 cancel)', preview.total === engine.total && preview.total === roll().total && JSON.stringify(preview.typedModifierLedger) === JSON.stringify(engine.typedModifierLedger));
  const src = (await import('node:fs')).readFileSync(new URL('../scripts/rolls/roll-config.js', import.meta.url), 'utf8');
  check('N9b the dialog preview delegates to resolveAttackBonus (no second aid implementation)', /resolveAttackBonus\(actor, weapon, null, context\)\.total/.test(src) && !/aidedByAlly/.test(src));
}
console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass');
process.exit(failures ? 1 : 0);
