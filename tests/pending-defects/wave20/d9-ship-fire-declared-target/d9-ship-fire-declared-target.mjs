// P5C-RATCHET-AMEND-33 (DRAFT) failing-first contract, D9: a ship may fire at a declared target with no map and no token, through an explicit
// GM-adjudicated workflow. NOT in the rolling suite, NOT a Foundry acceptance test (no FOUNDRY_TESTED claim). Run from the repo root:
//   node tests/pending-defects/wave20/d9-ship-fire-declared-target/d9-ship-fire-declared-target.mjs      (exit 1 while any contract fails)
// Production code: rollAttack (scripts/combat/rolls/attacks.js) with the shared weapon-ecosystem world (real install service, real range authority).
// The option name `gmAdjudication` and its field names are ILLUSTRATIVE (the amendment may rename them); each case pins a BEHAVIOUR.
// Binding rulings honoured here: no caller-controlled isGM flag establishes authority (game.user.isGM is read inside attacks.js);
// no relay of a player's request (WP-41); no optimistic default range, cover or arc; no HP mutation without an authoritative target actor.
import { world, install, shoot, targetAt, log, state, restoreChat, rangeEntry, SWSEChat, ActorEngine } from '../../../helpers/vehicle-weapon-world.mjs';

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };

world();
const weapon = await install('laser-cannon-light');
const gm = globalThis.game.user;
const noToken = () => ({ ...targetAt(3), getActiveTokens: () => [] });           // a real target actor that is on no scene
const FACTS = { band: 'short', arc: 'in-arc', lineOfSight: 'clear', reflex: 15 };  // explicit GM-declared facts (no `gm:true` self-assertion)
const declared = (extra = {}) => ({ gmAdjudication: { ...FACTS, ...extra } });
const cards = []; const realPost = SWSEChat.postRoll;
SWSEChat.postRoll = async (...a) => { cards.push(JSON.stringify(a, (_k, v) => (typeof v === 'function' ? undefined : v))); return { id: 'm' }; };
const writes = []; const realUpdate = ActorEngine.updateActor;
ActorEngine.updateActor = async (actor, data) => { writes.push({ id: actor?.id, keys: Object.keys(data ?? {}) }); return realUpdate(actor, data); };

// Cases that PASS on main (G0, G4, G6, G3c) pass only because every token-less attack is refused today; they must stay green after the fix.
// G0 control (passes on main, must stay): the automatic path refuses an unmeasurable distance and never defaults to point blank.
{
  const r = await shoot(weapon, noToken());
  check('G0 control: automatic attack with no tokens is refused before any cost, not treated as point blank', r === null && log.some((m) => /blocked/i.test(m)), `r=${!!r} log=${JSON.stringify(log)}`);
}
// G1 a GM who declares band, arc and line of sight resolves the attack with the canonical vehicle math, labelled GM-adjudicated.
{
  const auto = await shoot(weapon, targetAt(2));                                   // measured reference: 2 squares = short band
  cards.length = 0;
  const r = await shoot(weapon, noToken(), declared());
  const range = r ? rangeEntry(r) : [];
  check('G1a the attack is rolled with no map and no token', !!r, `refusal=${JSON.stringify(log)}`);
  check('G1b the declared band applies the canonical Table 10-2 penalty exactly once (short = -2)', range.length === 1 && range[0].value === -2, `range=${JSON.stringify(range)}`);
  check('G1c the attack bonus equals the measured attack at the same band (canonical modifiers, nothing duplicated or invented)', !!r && !!auto && r.atkBonus === auto.atkBonus, `declared=${r?.atkBonus} measured=${auto?.atkBonus}`);
  check('G1d the result is labelled GM-adjudicated, not measured', r?.adjudicated === true || r?.automation === 'gm-adjudicated' || /gm[- ]adjudicated/i.test(JSON.stringify(r?.flags ?? r?.meta ?? r?.attackProvenance ?? {})), `keys=${r ? Object.keys(r) : 'null'}`);
  check('G1e the declared facts are recorded with their source (band, arc, line of sight)', !!r && /gm-declared/.test(JSON.stringify(r)) && /short/.test(JSON.stringify(r)), 'no recorded declaration on the result');
  check('G1f the chat output identifies the result as GM-adjudicated', cards.some((c) => /gm[- ]adjudicated/i.test(c)), `cards=${cards.length}`);
}
// G2 target actor identity and its defense are recorded where available; the attack is a normal attack against that actor.
{
  const r = await shoot(weapon, noToken(), declared());
  check('G2 an authoritative target actor with no token has its identity and Reflex recorded on the result', (r?.resolvedTarget?.id === 'tgt' || r?.target?.id === 'tgt') && Number(r?.targetReflex) === 15, `target=${JSON.stringify(r?.target ?? null)} reflex=${r?.targetReflex}`);
}
// G3 no authoritative target actor (a label only): roll recorded, hit/miss against the declared defense, and NO actor is mutated.
{
  const { vehicle } = state();
  const hpBefore = JSON.stringify(vehicle.system?.hp ?? null); writes.length = 0;
  const r = await shoot(weapon, null, declared({ targetLabel: 'Imperial frigate, fore shields', reflex: 15 }));
  check('G3a an attack at a named but unidentified target rolls and is recorded', !!r, `refusal=${JSON.stringify(log)}`);
  check('G3b the card says the target is unidentified (label recorded, no actor claimed)', !!r && /Imperial frigate/.test(JSON.stringify(r)) && !r.resolvedTarget?.id, `target=${JSON.stringify(r?.resolvedTarget ?? null)}`);
  check('G3c no actor hit points or shields are written (no authoritative target actor)', JSON.stringify(vehicle.system?.hp ?? null) === hpBefore && !writes.some((w) => w.keys.some((k) => /hp|shield/i.test(k))), `writes=${JSON.stringify(writes)}`);
  check('G3d no target actor and no declared defense: roll recorded, hit/miss NOT claimed', await (async () => { const x = await shoot(weapon, null, declared({ targetLabel: 'bogey', reflex: undefined })); return !!x && x.isHit == null; })(), 'a hit/miss was claimed without a defense');
}
// G4 unknowns never default favorably: a missing band, arc or line-of-sight confirmation, or a beyond-long band, is refused with a reason before any cost.
for (const [label, extra] of [['range band missing', { band: undefined }], ['firing arc not confirmed', { arc: undefined }], ['line of sight not confirmed', { lineOfSight: undefined }], ['band beyond long range', { band: 'beyond-long' }], ['line of sight blocked', { lineOfSight: 'blocked' }]]) {
  const r = await shoot(weapon, noToken(), declared(extra));
  check(`G4 ${label}: refused, never defaulted`, r === null && log.length > 0, `r=${!!r} log=${JSON.stringify(log)}`);
}
// G5 cover is never assumed: GM silence on cover is recorded as unknown / not considered, not as "none", and adds no cover entry.
{
  const r = await shoot(weapon, noToken(), declared());
  const j = JSON.stringify(r ?? {});
  check('G5 cover left undeclared is not recorded as none and adds no cover modifier', !!r && !/"cover"\s*:\s*("none"|0)/i.test(j) && !(r.componentLedger ?? []).some((e) => /cover/i.test(e.id)), `ledger=${JSON.stringify((r?.componentLedger ?? []).map((e) => e.id))}`);
}
// G6 authority: only the GM may submit it; a caller-controlled flag never establishes authority (must stay refused; WP-41 relay is out of scope).
{
  gm.isGM = false;
  const r1 = await shoot(weapon, noToken(), declared());
  const r2 = await shoot(weapon, noToken(), { ...declared(), isGM: true, gm: true, userIsGM: true });
  const r3 = await shoot(weapon, noToken(), declared({ gm: true, isGM: true }));
  gm.isGM = true;
  check('G6a a non-GM cannot submit the declaration', r1 === null);
  check('G6b caller-supplied isGM/gm flags on the options do not grant authority', r2 === null);
  check('G6c caller-supplied isGM/gm flags inside the declaration do not grant authority', r3 === null);
  const r4 = await shoot(weapon, noToken(), { isGM: true });
  check('G6d an isGM flag with no declaration is still the refused automatic path', r4 === null);
}
SWSEChat.postRoll = realPost; ActorEngine.updateActor = realUpdate; restoreChat();
console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass');
process.exit(failures ? 1 : 0);
