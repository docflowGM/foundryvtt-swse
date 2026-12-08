// Skill Engine hard cutover, step 4: immediate-result consumers. A caller that resolves with rollSkill's result (Block, Deflect, a
// talent, a grapple escape...) gets reroll grants offered before it resolves; afterwards the result is locked against later rerolls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.foundry.applications.handlebars = { renderTemplate: async () => '<div>review</div>' };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.CONST = globalThis.CONST ?? {}; globalThis.CONST.CHAT_MESSAGE_STYLES = globalThis.CONST.CHAT_MESSAGE_STYLES ?? { OTHER: 0 };

const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), error: (m) => warnings.push(m), info: () => {} } };

const messages = new Map();
let nextId = 1;
function makeMessage(data) {
  const msg = {
    id: data.id ?? `m${nextId++}`,
    content: data.content ?? '',
    rolls: data.rolls ?? [],
    flags: structuredClone(data.flags ?? {}),
    whisper: data.whisper,
    async update(changes) {
      for (const [path, value] of Object.entries(changes)) {
        if (path === 'content') { this.content = value; continue; }
        const parts = path.split('.');
        let node = this;
        for (let i = 0; i < parts.length - 1; i++) node = node[parts[i]] ??= {};
        node[parts.at(-1)] = value;
      }
      return this;
    }
  };
  messages.set(msg.id, msg);
  return msg;
}
globalThis.game = { user: { id: 'u1', isGM: true }, users: [{ id: 'gm1', isGM: true }], messages, actors: new Map() };
globalThis.ChatMessage = { create: async (d) => makeMessage(d), getSpeaker: () => ({ alias: 'Actor' }) };

const results = await import('../scripts/engine/skills/skill-check-result.js');
const { RollEngine } = await import('../scripts/engine/roll-engine.js');
const { SkillFeatResolver } = await import('../scripts/engine/skills/skill-feat-resolver.js');

let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };

const actor = { id: 'A1', name: 'Defender', getRollData: () => ({}) };
const queue = [];
const rolled = [];
RollEngine.safeRoll = async (formula) => { rolled.push(formula); const total = queue.shift(); return { total, formula, toJSON: () => ({ total, formula }) }; };
const check = () => makeMessage({ rolls: [{ total: 12, formula: '1d20 + 8' }], flags: { 'foundryvtt-swse': { skillRoll: true, skillCheckResult: true, skillKey: 'useTheForce', actorId: 'A1', dc: 18, checkFormula: '1d20 + 8' } } });
const grant = (id, outcome) => ({ id, ruleId: id, sourceId: id, sourceName: id, label: id, skillKey: 'useTheForce', outcome, oncePer: null, formula: '1d20 + 8' });

// 1. Rerolls are offered BEFORE the consumer resolves; accepted grants apply in order against the current result
{
  const message = check();
  const asked = [];
  queue.push(20);
  const applied = await SkillFeatResolver.offerRerollsBeforeResolution(actor, [grant('Feat A', 'keepBetter'), grant('Feat B', 'mustAccept')],
    { message, consumer: 'Block', confirm: async (cfg) => { asked.push(cfg.content); return asked.length === 1; } });
  assert.equal(asked.length, 2, 'each available grant is offered');
  assert.match(asked[0], /Block resolves with this check's result: <strong>12<\/strong>/);
  assert.match(asked[1], /<strong>20<\/strong>/, 'the second offer shows the current (rerolled) result');
  assert.equal(applied.length, 1, 'a declined grant is not applied');
  assert.equal(applied[0].finalTotal, 20);
  assert.equal(results.finalSkillCheckTotal(message), 20);
  ok('immediate consumer: reroll grants are offered and applied before resolution');
}

// 2. Once consumed, a later chat reroll is refused with an explanation, rolls no dice and leaves the result untouched
{
  const message = check();
  await results.markSkillCheckResultConsumed(message, 'Deflect');
  assert.equal(message.flags['foundryvtt-swse'].resultConsumedBy, 'Deflect');
  warnings.length = 0; rolled.length = 0; queue.push(3);
  const late = await results.applySkillCheckReroll({ actor, message, skillKey: 'useTheForce', sourceName: 'Feat C', outcome: 'mustAccept', rerollKey: 'feat:c' });
  assert.equal(late, null);
  assert.equal(rolled.length, 0, 'no dice rolled');
  assert.match(warnings.join(' '), /Deflect already resolved with this result/);
  assert.equal(results.finalSkillCheckTotal(message), 12);
  assert.equal(message.flags['foundryvtt-swse'].superseded, undefined, 'the consumed result is not superseded');
  queue.length = 0;
  ok('consumed result: later rerolls are refused, never silently invalidating the resolved action');
}

// 3. The consumed mark lands on the AUTHORITATIVE message (after a pre-resolution reroll)
{
  const message = check();
  queue.push(15);
  const [r] = await SkillFeatResolver.offerRerollsBeforeResolution(actor, [grant('Feat D', 'mustAccept')], { message, consumer: 'Talent', confirm: async () => true });
  const marked = await results.markSkillCheckResultConsumed(message, 'Talent');
  assert.equal(marked.id, r.newMessage.id);
  assert.equal(r.newMessage.flags['foundryvtt-swse'].resultConsumedBy, 'Talent');
  warnings.length = 0;
  assert.equal(await results.applySkillCheckReroll({ actor, message, skillKey: 'useTheForce', sourceName: 'Feat E', outcome: 'keepBetter', rerollKey: 'feat:e' }), null);
  ok('consumed mark follows the final result');
}

// 4. Source pins: the entry point and every immediate-result consumer
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const roller = read('scripts/rolls/skills.js');
assert.match(roller, /const chatRerollOptions = resultConsumer \? \[\] : rerollOptions;/, 'consumer checks get no chat reroll buttons');
assert.match(roller, /SkillFeatResolver\.offerRerollsBeforeResolution\(actor, rerollOptions, \{ message: checkMessage, consumer: resultConsumer \}\)/);
assert.match(roller, /markSkillCheckResultConsumed\(checkMessage, resultConsumer\)/);
assert.match(roller, /return finalRoll;/, 'callers receive the final result');
const consumers = {
  'scripts/engine/combat/reactions/reaction-registry.js': 5,
  'scripts/engine/talent/lightsaber-talent-actions.js': 4,
  'scripts/engine/talent/consular-talent-actions.js': 7,
  'scripts/engine/talent/sentinel-talent-actions.js': 2,
  'scripts/engine/talent/jedi-prestige-talent-actions.js': 2,
  'scripts/engine/talent/force-adept-talent-actions.js': 1,
  'scripts/engine/talent/sith-talent-actions.js': 1,
  'scripts/engine/combat/sith-lord-temptation-service.js': 1,
  'scripts/engine/combat/fire-state-store.js': 1,
  'scripts/combat/systems/grappling-system.js': 1,
  'scripts/ui/shell/AtlasSurfaceController.js': 1,
  'scripts/engine/customization/modification-v2-runtime/modification-install-service.js': 1,
  'scripts/engine/customization/tech-specialist-modification-service.js': 1,
  'scripts/engine/vehicles/vehicle-mine-service.js': 2,
  'scripts/engine/poison/poison-engine.js': 2,
  'scripts/engine/vehicles/custom-vehicle-construction-service.js': 1,
  'scripts/engine/vehicles/vehicle-installation-service.js': 1,
  'scripts/utils/skill-use-filter.js': 1
};
for (const [file, n] of Object.entries(consumers)) assert.equal((read(file).match(/resultConsumer\s*:/g) ?? []).length, n, `${file} passes resultConsumer`);
ok('source: immediate-result consumers declare themselves to the entry point');

console.log(`skill-engine-cutover-immediate-result OK (${checks})`);
