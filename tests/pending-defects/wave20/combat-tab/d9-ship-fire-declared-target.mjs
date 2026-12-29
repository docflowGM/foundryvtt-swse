// D9 (owner decision 2026-12-29) failing-first contract: a ship may fire at a DECLARED target with no map / token, through an explicit
// GM-adjudicated workflow. NOT in the rolling suite, NOT a Foundry test. Run from repo root:
//   node tests/pending-defects/wave20/combat-tab/d9-ship-fire-declared-target.mjs        (exit 1 while any contract fails)
// Production code: rollAttack (scripts/combat/rolls/attacks.js) with the weapon-ecosystem world (real install service, real range authority).
// The option name `gmAdjudication` below is an ILLUSTRATIVE proposed contract (see the amendment draft, section D9); the point of each case is
// the behaviour, so G0, G3 and G4 (refusals) pass on main and must stay green after the fix; G3/G4 pass today only because every no-token attack is refused.
import { world, install, shoot, targetAt, log, state, restoreChat, setGrid } from '../../../helpers/vehicle-weapon-world.mjs';

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };

world();
const weapon = await install('laser-cannon-light');
const gm = globalThis.game.user;
const noToken = () => ({ ...targetAt(3), getActiveTokens: () => [] });            // an actor with no token on any scene
const declared = (extra = {}) => ({ gmAdjudication: { gm: true, band: 'short', reflex: 15, cover: 'none', lineOfSight: 'clear', ...extra } });

// control (passes on main): the automatic path refuses an unmeasurable distance and never defaults to point blank
{
  const r = await shoot(weapon, noToken());
  // NOTE: on main the FIRST refusal is the firing-arc gate (isTargetWithinVehicleArc needs both tokens: TARGET_OUTSIDE_CERTIFIED_MOUNT_ARC), before the
  // range gate ("distance cannot be measured") is even reached. A D9 workflow must therefore also take the arc / line of sight from the GM.
  check('G0 control: automatic attack with no tokens is refused before any cost, not treated as point blank', r === null && log.some((m) => /blocked/i.test(m)), `r=${!!r} log=${JSON.stringify(log)}`);
}
// G1 a GM who supplies the range band and defense resolves the attack with canonical vehicle math (range penalty -2 at short), labelled adjudicated
{
  const r = await shoot(weapon, noToken(), declared());
  const range = r?.componentLedger?.filter((e) => e.id === 'range') ?? [];
  check('G1a the attack is rolled', !!r, `refusal=${JSON.stringify(log)}`);
  check('G1b the declared band applies the canonical Table 10-2 penalty exactly once (short = -2)', range.length === 1 && range[0].value === -2, `range=${JSON.stringify(range)}`);
  check('G1c the result is labelled GM-adjudicated, not automated', r?.adjudicated === true || r?.automation === 'gm-adjudicated' || /adjudicated/i.test(JSON.stringify(r?.flags ?? r?.meta ?? {})), `keys=${r ? Object.keys(r) : 'null'}`);
}
// G2 no authoritative target actor: roll recorded, no HP mutation of anything
{
  const { vehicle } = state();
  const before = JSON.stringify(vehicle.system?.hp ?? null);
  const r = await shoot(weapon, null, declared({ targetLabel: 'Imperial frigate, fore shields' }));
  check('G2a an attack at a named but unidentified target rolls and is recorded', !!r, `refusal=${JSON.stringify(log)}`);
  check('G2b no actor HP is mutated for an unidentified target', JSON.stringify(vehicle.system?.hp ?? null) === before);
}
// G3 unknown facts never default favorably: no band declared -> refused (passes on main for the wrong reason; must stay refused after the fix)
{
  const r = await shoot(weapon, noToken(), { gmAdjudication: { gm: true, reflex: 15 } });
  check('G3 a declaration with no range band is refused, never treated as point blank', r === null);
}
// G4 only the GM may declare: a player-supplied declaration is ignored (must stay refused)
{
  gm.isGM = false;
  const r = await shoot(weapon, noToken(), declared({ gm: true }));
  gm.isGM = true;
  check('G4 a non-GM cannot self-declare range/defense for a ship attack', r === null);
}
restoreChat();
console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass');
process.exit(failures ? 1 : 0);
