// FC-085 failing-first executable contract (investigation, NOT in the rolling suite, NOT under tests/).
// Run from repo root: node tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs
// Executes PRODUCTION SecondWindRules.canUseSecondWind with a combat in which the actor is a combatant and the V2 action tracker
// (actor flag foundryvtt-swse/actionEconomy, via ActionEconomyPersistence.getTurnState) says a swift action remains / is spent.
// A = fresh turn, swift remaining       -> must be allowed (FAILS on main: guard reads combatant.resources.swift, which nothing sets)
// B = swift already spent this turn     -> must be refused (passes on main for the wrong reason)
// C = validateCombat:false bypass       -> allowed (control, must always pass)
// D = swift remaining but it is ANOTHER combatant's turn -> must be refused (owner ruling 2026-12-29: swift actions are taken on the character's own turn in combat)
// E = own turn, swift remaining         -> allowed
// F = no combat (outside initiative)    -> allowed, nothing read from the tracker
// Exit 1 while any assertion fails.
import { registerFoundryPathLoader } from '../../../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../../../helpers/foundry-shim/globals.mjs';
globalThis.window ??= {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { SecondWindRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/SecondWindRules.js');

const turn = (swift) => ({ combatId: 'c1', turnState: { remaining: { standard: 1, move: 1, swift }, degraded: { standard: 0, move: 0, swift: 0 }, fullRoundUsed: false } });
const actor = (swift) => ({
  id: 'a1', name: 'Probe', type: 'character', items: [], effects: [],
  system: { heroicLevel: 3, level: 3, hp: { value: 20, max: 50 }, secondWind: { uses: 1 } },
  getFlag: (scope, key) => (scope === 'foundryvtt-swse' && key === 'actionEconomy' ? turn(swift) : undefined),
});
const inFight = (a, { whoseTurn = 'self' } = {}) => {
  const me = { id: 'k1', actor: a }; const other = { id: 'k2', actor: { id: 'other' } };
  globalThis.game = { ...(globalThis.game ?? {}), combat: { id: 'c1', started: true, combatants: [me, other], combatant: whoseTurn === 'self' ? me : other } };
};
let fail = 0;
const check = (label, got, want) => { const ok = got === want; if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: allowed=${got} (want ${want})`); };

let a = actor(1); inFight(a);
check('A fresh turn, swift remaining', SecondWindRules.canUseSecondWind(a, {}, {}).allowed, true);
a = actor(0); inFight(a);
const b = SecondWindRules.canUseSecondWind(a, {}, {}); check('B swift spent', b.allowed, false);
a = actor(0); inFight(a);
check('C validateCombat:false bypass', SecondWindRules.canUseSecondWind(a, { validateCombat: false }, {}).allowed, true);
a = actor(1); inFight(a, { whoseTurn: 'other' });
const d = SecondWindRules.canUseSecondWind(a, {}, {}); check('D swift remaining but another combatant\'s turn', d.allowed, false);
a = actor(1); inFight(a, { whoseTurn: 'self' });
check('E own turn, swift remaining', SecondWindRules.canUseSecondWind(a, {}, {}).allowed, true);
a = actor(1); globalThis.game = { ...(globalThis.game ?? {}), combat: null };
check('F no combat', SecondWindRules.canUseSecondWind(a, {}, {}).allowed, true);
process.exit(fail ? 1 : 0);
