import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// AMEND-37 slice 1: pins that the legacy token-geometry flanking in enhanced-combat-system.js (_checkFlanking, getFlankingBonus)
// cannot add a second +2. It is not retired here (owner: no deletion without approval); this test fails if it ever becomes live.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const walk = (d, out = []) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p, out); else if (/\.(m?js|hbs)$/.test(e.name)) out.push(p); } return out; };
const files = walk('scripts');

let step = 0;
const ok = (label) => { step += 1; console.log(`  [${step}] ${label} OK`); };

// 1. The only callers of SWSECombat.rollAttack / rollFullAttack are in the action bar, which nothing imports.
const callers = files.filter((f) => /SWSECombat\.roll(Full)?Attack\(/.test(read(f)));
assert.deepEqual(callers, ['scripts/components/combat-action-bar.js']);
const barImporters = files.filter((f) => f !== 'scripts/components/combat-action-bar.js' && /combat-action-bar/.test(read(f)));
assert.deepEqual(barImporters, [], 'nothing imports the combat action bar');
ok('the only caller of the legacy token flanking path is a module nothing imports');

// 2. The legacy flanking value has no reader: only enhanced-combat-system.js assigns options.flankingBonus / modifiers.flanking.
const code = (f) => read(f).split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
const readers = files.filter((f) => /(options\.flankingBonus|modifiers\??\.flanking)/.test(code(f)) && f !== 'scripts/combat/systems/enhanced-combat-system.js');
assert.deepEqual(readers, [], 'no module reads the legacy flanking value');
ok('no module reads options.flankingBonus or modifiers.flanking');

// 3. The attack engine ignores it: totalAttack is the roll total, whatever flankingBonus is passed.
registerFoundryPathLoader();
installFoundryShimGlobals();
const { installReadinessEnvironment } = await import('./helpers/ready-weapon-fixture.mjs');
await installReadinessEnvironment();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {} };
globalThis.window = globalThis.window ?? globalThis;
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { CombatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js');
const { CombatUIAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/ui/CombatUIAdapter.js');
CombatUIAdapter.handleAttackResult = async (r) => r;
const mk = (n) => ({ id: n, name: n, type: 'character', flags: {}, system: { defenses: { reflex: { total: 15 } } }, items: [], effects: [], getFlag() {} });
const roll = { total: 14, dice: [{ results: [{ result: 12 }] }] };
const run = (flankingBonus) => CombatEngine.resolveAttack({ attacker: mk('a'), target: mk('t'), weapon: { id: 'w', name: 'w', type: 'weapon', system: {} }, attackRoll: roll, options: { flankingBonus, modifiers: { flanking: flankingBonus } } });
const [none, flanked] = [await run(0), await run(2)];
assert.equal(none.context.totalAttack, flanked.context.totalAttack, 'a flankingBonus option does not change the attack total');
assert.equal(none.context.hit, flanked.context.hit);
ok('CombatEngine.resolveAttack ignores a flankingBonus option: the attack total and hit result are identical');
console.log('flanking-legacy-token-path-inert.test.mjs: all assertions passed');
