// AMEND-33 (D9): GM-adjudicated ship fire at a declared target with no map or token. Production rollAttack under the weapon-ecosystem world.
// OFFLINE VERIFIED, LIVE VALIDATION PENDING. Run from the repo root: node tests/vehicle-gm-adjudicated-fire.test.mjs
import assert from 'node:assert/strict';
import { world, install, shoot, targetAt, log, state, restoreChat } from './helpers/vehicle-weapon-world.mjs';

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };

world();
const weapon = await install('laser-cannon-light');
const gm = globalThis.game.user;
const noToken = () => ({ ...targetAt(3), getActiveTokens: () => [] });
const declared = (extra = {}) => ({ gmAdjudication: { band: 'short', firingArc: 'in-arc', lineOfSight: 'clear', targetLabel: 'Imperial frigate', ...extra } });
const chat = [];
const { SWSEChat } = await import('../scripts/chat/swse-chat.js');
SWSEChat.postRoll = async (m) => { chat.push(m); return { id: 'm' }; };
const rangeOf = r => (r?.componentLedger ?? []).filter(e => e.id === 'range');

// control: the automatic path with no token is still refused
{
  const r = await shoot(weapon, noToken());
  check('G0 automatic token-less attack stays refused', r === null && log.some(m => /blocked/i.test(m)), JSON.stringify(log));
}
// published profile, label only
{
  chat.length = 0;
  const r = await shoot(weapon, null, declared());
  check('G1a label-only declared attack rolls', !!r, JSON.stringify(log));
  check('G1b exactly one range entry, canonical short = -2', rangeOf(r).length === 1 && rangeOf(r)[0].value === -2, JSON.stringify(rangeOf(r)));
  check('G1c result is adjudicated and labelled', r?.automation === 'gm-adjudicated' && r?.outcomeStatus === 'adjudicated' && r?.adjudicated === true);
  check('G1d provenance gm-declared with authenticated GM', r?.adjudication?.declared?.band?.source === 'gm-declared' && r.adjudication.declared.band.authenticatedGm === true && r.adjudication.declared.rangeProfile.profile === 'published-table-10-2');
  check('G1e no hit or miss claimed without any defense', r?.isHit === null && r?.target === null, `isHit=${r?.isHit}`);
  check('G1f chat carries the GM-ADJUDICATED flag and flavor, not measured', chat[0]?.flags?.['foundryvtt-swse']?.gmAdjudicated === true && /GM-ADJUDICATED, not measured/.test(chat[0]?.flavor ?? '') && chat[0]?.context?.outcomeLabel === 'GM adjudicates');
  check('G1g cover unknown, damage and hit left to the GM', r?.adjudication?.declared?.cover?.value === 'unknown' && r.gmDecides.includes('damage application'));
  check('G1h a declared label never becomes a target actor or target id', r?.workflowContext?.targetId == null && !r?.resolvedTarget?.target);
}
// declared Reflex applies with no authoritative actor
{
  const r = await shoot(weapon, null, declared({ reflex: 15 }));
  check('G2a declared Reflex gives a hit/miss against the declared value', typeof r?.isHit === 'boolean' && r.targetReflex === 15 && r.resolvedTarget.mode === 'manual', JSON.stringify({ hit: r?.isHit, refl: r?.targetReflex }));
  check('G2b declared Reflex recorded as applied with provenance', r?.adjudication?.declared?.reflex?.applied === true && r.adjudication.declared.reflex.source === 'gm-declared');
  check('G2c a declared name still selects no actor', r?.target === null && r?.workflowContext?.targetId == null);
}
// real target actor wins over declared Reflex
{
  const t = { ...targetAt(0, { reflex: 22 }), getActiveTokens: () => [] };
  const r = await shoot(weapon, t, declared({ reflex: 5, targetLabel: 'ignored name' }));
  check('G3a an authoritative actor with no token is rolled against', !!r, JSON.stringify(log));
  check('G3b the actor Reflex Defense (22) is used, not the declared 5', r?.targetReflex === 22 && r.target?.id === 'tgt', `refl=${r?.targetReflex}`);
  check('G3c declared Reflex recorded as audit only, not applied', r?.adjudication?.declared?.reflex?.applied === false && r.adjudication.authoritativeTargetActorId === 'tgt');
  const mallory = await shoot(weapon, t, { ...declared({ reflex: 5 }), targetContext: { mode: 'manual', defenseValue: 1, defenseType: 'reflex' } });
  check('G3d a caller-supplied manual defense cannot override the actor', mallory?.targetReflex === 22, `refl=${mallory?.targetReflex}`);
}
// range profile rulings
{
  const unidentified = { ...weapon, name: 'Mystery projector' };
  const vehicle = state().vehicle;
  const real = vehicle.items;   // weapon registry is keyed by the installed item; make a copy with no identified range row
  const orig = structuredClone(weapon.flags?.['foundryvtt-swse']);
  const r1 = await shoot(weapon, null, declared({ rangeProfile: { gmAuthorized: true, label: 'Table-house custom' } }));
  check('G4a a published profile wins; a custom profile is not needed or recorded as the source', r1?.adjudication?.declared?.rangeProfile?.profile === 'published-table-10-2');
  // unknown profile: exercise the helper directly with a weapon whose type identifies no row
  const { resolveGmAdjudicatedVehicleFire, GM_ADJUDICATION_REASONS } = await import('../scripts/engine/vehicles/vehicle-gm-adjudication.js');
  const noRowWeapon = { id: 'x', name: 'Mystery projector', type: 'weapon', system: {}, flags: {}, actor: null };
  const bad = await resolveGmAdjudicatedVehicleFire({ declaration: declared().gmAdjudication, weapon: noRowWeapon, vehicle, target: null });
  check('G4b a band for a weapon with no identified range profile is refused', bad.ok === false && bad.reason === GM_ADJUDICATION_REASONS.PROFILE_UNKNOWN, JSON.stringify(bad));
  const bad2 = await resolveGmAdjudicatedVehicleFire({ declaration: declared({ rangeProfile: { gmAuthorized: false, label: 'x' } }).gmAdjudication, weapon: noRowWeapon, vehicle, target: null });
  check('G4c a custom profile without explicit GM authorization is refused', bad2.ok === false && bad2.reason === GM_ADJUDICATION_REASONS.PROFILE_UNKNOWN);
  const ok = await resolveGmAdjudicatedVehicleFire({ declaration: declared({ rangeProfile: { gmAuthorized: true, label: 'Custom heavy pod' } }).gmAdjudication, weapon: noRowWeapon, vehicle, target: null });
  check('G4d an explicitly GM-authorized custom profile is accepted with provenance', ok.ok === true && ok.range.profileSource === 'gm-authorized-custom' && ok.range.profileLabel === 'Custom heavy pod' && ok.adjudication.declared.rangeProfile.profile === 'gm-authorized-custom' && ok.adjudication.declared.rangeProfile.authenticatedGm === true, JSON.stringify(ok));
  void unidentified; void real; void orig;
}
// refusals
{
  const before = JSON.stringify(state().vehicle.system?.hp ?? null);
  for (const [name, decl] of [
    ['missing band', { band: undefined }], ['beyond long', { band: 'beyond long' }], ['unknown band', { band: 'extreme' }],
    ['arc not confirmed', { firingArc: undefined }], ['arc out', { firingArc: 'out-of-arc' }], ['line of sight blocked', { lineOfSight: 'blocked' }],
    ['line of sight missing', { lineOfSight: undefined }], ['no target at all', { targetLabel: '' }], ['invalid cover', { cover: 'half' }], ['invalid reflex', { reflex: 'high' }]
  ]) {
    const r = await shoot(weapon, null, declared(decl));
    check(`G5 ${name} refused with nothing rolled`, r === null && log.some(m => /GM-adjudicated vehicle attack refused/.test(m)), JSON.stringify(log));
  }
  check('G5z no HP of the attacker or any actor written by refusals', JSON.stringify(state().vehicle.system?.hp ?? null) === before);
}
// authority: non-GM cannot elevate
{
  gm.isGM = false;
  const viaOptions = await shoot(weapon, null, { ...declared({ gm: true, isGM: true, user: { isGM: true }, source: 'gm-confirmed' }), isGM: true, gm: true, user: { isGM: true } });
  check('G6a non-GM refused even with isGM/gm/user inside the declaration and options', viaOptions === null && log.some(m => /AUTHENTICATED_GM/.test(m)), JSON.stringify(log));
  gm.isGM = true;
  const gmOk = await shoot(weapon, null, declared({ source: 'player-declared' }));
  check('G6b provenance is set by the engine, not by the declaration', gmOk?.adjudication?.declared?.band?.source === 'gm-declared');
}
// declared name never damages: attack result exposes no applied damage and no HP write
{
  const { vehicle } = state();
  const before = JSON.stringify(vehicle.system?.hp ?? null);
  const r = await shoot(weapon, null, declared({ reflex: 1 }));
  check('G7 declared-only hit leaves every actor HP untouched and no target for the damage step', !!r && JSON.stringify(vehicle.system?.hp ?? null) === before && r.workflowContext?.targetId == null && r.damageApplied === undefined);
}
restoreChat();
console.log(failures ? `\n${failures} check(s) FAIL` : '\nall checks pass');
process.exit(failures ? 1 : 0);
