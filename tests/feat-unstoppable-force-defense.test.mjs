// Unstoppable Force (Clone Wars Campaign Guide p.31): "+5 insight bonus to Fortitude Defense and Will Defense against any attack or effect
// requiring a Use the Force check." Every Force power is activated with a Use the Force check, so the bonus joins the single conditional
// defense authority (conditionalDefenseBonuses) that the Force executor already uses to compare the check against the target's defense.
// Before this change ForcePointFeatRules.getUseTheForceDefenseBonus computed the +5 and nothing read it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const { conditionalDefenseBonuses } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-power-maintenance.js');
const { resolveForceCheck } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-check-resolver.js');
const { installForceDefinitions } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-definition-registry.js');

let n = 0; const check = (m) => console.log(`PASS ${++n}: ${m}`);
const feat = (name) => ({ type: 'feat', name, system: {} });
const target = (items = [], effects = []) => ({ id: 't', name: 'Target', type: 'character', items, effects, system: {} });

// 1. The holder gains +5 insight to Fortitude and Will (never Reflex) against a Force power; a non-holder gains nothing.
const uf = conditionalDefenseBonuses(target([feat('Unstoppable Force')]), { descriptors: [] });
assert.deepEqual(uf.map(b => [b.defense, b.amount, b.bonusType]).sort(), [['fortitude', 5, 'insight'], ['will', 5, 'insight']]);
assert.deepEqual(conditionalDefenseBonuses(target([feat('Weapon Focus')]), { descriptors: [] }), []);
check('Unstoppable Force: +5 insight Fortitude and Will against a Force power; none for others; never Reflex');

// 2. Not repeatable: duplicate records still give one +5 per defense.
const dup = conditionalDefenseBonuses(target([feat('Unstoppable Force'), feat('Unstoppable Force')]), { descriptors: [] });
assert.equal(dup.filter(b => b.defense === 'will').reduce((s, b) => s + b.amount, 0), 5);
check('duplicate feat records do not double the bonus');

// 3. It stacks with an untyped Valor bonus (different types) in the executor's comparison input.
const valor = { disabled: false, label: 'Valor', flags: { 'foundryvtt-swse': { effectIntent: { filterType: 'custom', category: 'defense', target: 'will', amount: 2, filterValue: 'against-mind-affecting-and-fear' } } } };
const both = conditionalDefenseBonuses(target([feat('Unstoppable Force')], [valor]), { descriptors: ['mind-affecting'] }).filter(b => b.defense === 'will').map(b => b.amount);
assert.deepEqual(both.sort(), [2, 5]);
check('stacks with an untyped Valor bonus against a mind-affecting power');

// 4. The certified Will-targeting definition receives the +5 through the same comparison the executor performs.
installForceDefinitions(JSON.parse(readFileSync('data/force-v2/definitions.json', 'utf8')));
const defs = JSON.parse(readFileSync('data/force-v2/definitions.json', 'utf8'));
const willPower = (Array.isArray(defs) ? defs : defs.definitions ?? Object.values(defs)).find(d => d?.activation?.check?.defense === 'will');
const matching = uf.filter(b => b.defense === 'will').map(b => b.amount);
const res = resolveForceCheck(willPower, { total: 20, defenseValue: 15, defenseBonuses: matching });
assert.equal(res.effectiveDefense, 20, `${willPower.printedName}: Will 15 + 5 insight`);
check(`a Will-targeting Force power (${willPower.printedName}) compares against Will + 5`);

console.log(`ALL ${n} PASSED`);
