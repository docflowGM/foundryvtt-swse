// P5C-RATCHET-AMEND-32 DRAFT evidence + retirement contract for the competing CombatEngine.executeCoupDeGrace (protected, dormant). NOT in the rolling suite.
// Run from repo root: node tests/pending-defects/wave20/coup-de-grace/cdg-legacy-twin.mjs
// L1/L2 hold on main (twin is wrong). R1 is the RETIREMENT contract: it is expected to FAIL until the twin is retired AFTER parity (Doc approval),
// and must then PASS: "no two Coup de Grace engines".
import { CombatEngine, SWSEChat, check, finish } from './_harness.mjs';
const { RollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js');
const { DamageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-engine.js');
const { ThresholdEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/threshold-engine.js');
const { ReactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/reactions/reaction-engine.js');
const { CombatUIAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/ui/CombatUIAdapter.js');
RollEngine.safeRoll = async (f) => ({ total: 7, formula: f, dice: [] });
const applied = [];
DamageEngine.applyDamage = async (t, d) => { applied.push(d); return { newHP: 20 - d, damageApplied: d }; };
ThresholdEngine.evaluateThreshold = () => ({ thresholdExceeded: false }); ThresholdEngine.applyResult = async () => {};
ReactionEngine.getAvailableReactions = async () => []; CombatUIAdapter.handleAttackResult = async () => {};
SWSEChat.postHTML = async () => ({ id: 'm' });
const hooks = []; globalThis.Hooks = { callAll: (n, p) => hooks.push([n, p]), on() {}, once() {} };
const weapon = { name: 'Blade', type: 'weapon', system: { schemaVersion: 2, combat: { range: 'melee', damage: { dice: '2d6' } } } };
const attacker = { id: 'a', name: 'A', type: 'character', items: [], system: {} };
const target = { id: 't', name: 'T', type: 'character', system: { defenses: { reflex: { total: 15 } }, hp: { value: 20, max: 20 } } };
await CombatEngine.resolveAttack({ attacker, target, weapon, attackRoll: { total: 99999, dice: [] }, options: { isCoupDeGrace: true, autoCritical: true } });
const payload = hooks.find(([n]) => n === 'swse.coupDeGrace')?.[1];
check('L1 the damage applied is doubled (rolled 7 -> 14) exactly once', applied.length === 1 && applied[0] === 14, `applied=${JSON.stringify(applied)}`);
check('L2 the hook announces doubledDamage:true only if damage really was doubled', !(payload?.doubledDamage === true) || applied[0] === 14, `announced=${payload?.doubledDamage} applied=${applied[0]}`);
check('R1 RETIREMENT: CombatEngine.executeCoupDeGrace no longer exists (single Coup de Grace engine)', typeof CombatEngine.executeCoupDeGrace !== 'function', 'twin still present (expected until parity + approval)');
finish();
