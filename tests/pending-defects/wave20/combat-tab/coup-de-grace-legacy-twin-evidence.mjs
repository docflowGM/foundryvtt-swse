// Evidence contract for the DORMANT legacy twin CombatEngine.executeCoupDeGrace / resolveAttack(isCoupDeGrace) (protected; reachable only by the
// stale key "combat:9", which no catalog record or sheet row issues). NOT a rolling-suite test. Run from repo root:
//   node tests/pending-defects/wave20/combat-tab/coup-de-grace-legacy-twin-evidence.mjs
// Core Rulebook, Full-Round Actions, "Coup de Grace": automatic critical hit, double damage; 0 HP -> dies / droid destroyed.
// The twin announces autoCritical + doubledDamage:true to the swse.coupDeGrace hook but applies the damage it rolled ONCE.
import { CombatEngine, SWSEChat, check, finish } from './_sheet-harness.mjs';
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
const hooks = [];
globalThis.Hooks = { callAll: (n, p) => hooks.push([n, p]), on() {}, once() {} };
const weapon = { name: 'Blade', type: 'weapon', system: { schemaVersion: 2, combat: { range: 'melee', damage: { dice: '2d6' } } } };
const attacker = { id: 'a', name: 'A', type: 'character', items: [], system: {} };
const target = { id: 't', name: 'T', type: 'character', system: { defenses: { reflex: { total: 15 } }, hp: { value: 20, max: 20 } } };
await CombatEngine.resolveAttack({ attacker, target, weapon, attackRoll: { total: 99999, dice: [] }, options: { isCoupDeGrace: true, autoCritical: true } });
const payload = hooks.find(([n]) => n === 'swse.coupDeGrace')?.[1];
check('L1 the damage applied is doubled (rolled 7 -> 14)', applied[0] === 14, `applied=${JSON.stringify(applied)}`);
check('L2 a hook that announces doubledDamage:true is only emitted if the damage was doubled', !(payload?.doubledDamage === true) || applied[0] === 14, `announced doubledDamage=${payload?.doubledDamage} applied=${applied[0]}`);
finish();
