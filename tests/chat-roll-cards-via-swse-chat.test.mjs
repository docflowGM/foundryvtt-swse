import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.CONST = globalThis.CONST ?? {}; globalThis.CONST.CHAT_MESSAGE_STYLES = globalThis.CONST.CHAT_MESSAGE_STYLES ?? { OTHER: 0 };
globalThis.game = { user: { id: 'u1' } };
// F-CMB-009 / F-CHT-001: roll cards post through SWSEChat.postHTML (rolls, flavor and flags are carried), not the document-api createChatMessage wrapper.
const created = [];
globalThis.ChatMessage = { create: async (d) => { created.push(d); return d; }, getSpeaker: ({ actor } = {}) => ({ alias: actor?.name ?? 'none' }) };
const { SWSEChat } = await import('../scripts/chat/swse-chat.js');
await SWSEChat.postHTML({ actor: { name: 'Ana' }, content: '<p>x</p>', rolls: [{ total: 9 }], flavor: 'Species Reroll: Stealth', flags: { 'foundryvtt-swse': { skillReroll: true } } });
const m = created[0];
assert.equal(m.flavor, 'Species Reroll: Stealth'); assert.deepEqual(m.rolls, [{ total: 9 }]); assert.equal(m.flags['foundryvtt-swse'].skillReroll, true); assert.equal(m.speaker.alias, 'Ana'); assert.equal(m.user, 'u1');
for (const f of ['scripts/combat/systems/grappling-system.js', 'scripts/combat/systems/enhanced-combat-system.js', 'scripts/engine/combat/ui/CombatUIAdapter.js', 'scripts/rolls/roll-config.js', 'scripts/combat/rolls/enhanced-rolls.js', 'scripts/engine/skills/skill-check-result.js', 'scripts/engine/feats/grapple-feat-actions.js']) {
  const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\bcreateChatMessage\s*\(/, `${f} no longer calls the createChatMessage wrapper`);
  assert.match(src, /SWSEChat\.postHTML\(/, `${f} posts through SWSEChat`);
}
// Skill Engine hard cutover step 3: feat and species skill rerolls post through the one final-result authority
// (skill-check-result.js) and no longer post cards of their own (failure ledger: incorrect legacy expectation).
for (const f of ['scripts/engine/skills/skill-feat-resolver.js', 'scripts/species/species-reroll-handler.js']) {
  const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\bcreateChatMessage\s*\(/, `${f} does not call the createChatMessage wrapper`);
  assert.match(src, /applySkillCheckReroll\(/, `${f} rerolls through the final-result authority`);
}
console.log('chat-roll-cards-via-swse-chat OK');
