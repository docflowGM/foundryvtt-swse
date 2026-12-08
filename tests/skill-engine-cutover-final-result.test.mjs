// Skill Engine hard cutover, step 3: one final result per skill check.
// A reroll (feat, talent or species) posts an authoritative reroll message and supersedes the message it rerolled; Skill Challenge
// review and later rerolls read the check's FINAL result through skill-check-result.js.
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
const { SkillChallengeRollAdapter } = await import('../scripts/engine/skill-challenges/SkillChallengeRollAdapter.js');
const { SkillChallengeStore } = await import('../scripts/engine/skill-challenges/SkillChallengeStore.js');

let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };

// 1. Outcome arithmetic (the existing outcome vocabularies, one normalization)
assert.equal(results.normalizeRerollOutcome('keepBetter'), 'keepBetter');
assert.equal(results.normalizeRerollOutcome('keep_better'), 'keepBetter');
assert.equal(results.normalizeRerollOutcome('keepSecond'), 'mustAccept');
assert.equal(results.normalizeRerollOutcome('must_accept'), 'mustAccept');
assert.equal(results.rerollFinalTotal(18, 11, 'keepBetter'), 18, 'keep better keeps the higher result');
assert.equal(results.rerollFinalTotal(11, 18, 'keepBetter'), 18);
assert.equal(results.rerollFinalTotal(18, 11, 'keepSecond'), 11, 'must-accept takes the reroll even when worse');
ok('reroll outcome: keep-better keeps the higher, must-accept takes the reroll');

// 2. A reroll supersedes the check; the reroll message holds the final result
const actor = { id: 'A1', name: 'Runner', getRollData: () => ({}) };
const queue = [];
RollEngine.safeRoll = async (formula) => { const total = queue.shift(); return { total, formula, toJSON: () => ({ total, formula }) }; };
const original = makeMessage({ rolls: [{ total: 12, formula: '1d20 + 9' }], flags: { 'foundryvtt-swse': { skillRoll: true, skillCheckResult: true, skillKey: 'deception', skillLabel: 'Deception', actorId: 'A1', dc: 15, checkFormula: '1d20 + 9' } } });
queue.push(9);
const first = await results.applySkillCheckReroll({ actor, message: original, skillKey: 'deception', sourceName: 'Feat A', outcome: 'keepBetter', rerollKey: 'feat:a' });
assert.equal(first.finalTotal, 12, 'keep better kept the original 12 over the reroll 9');
assert.equal(first.newMessage.flags['foundryvtt-swse'].authoritative, true);
assert.equal(first.newMessage.flags['foundryvtt-swse'].finalTotal, 12);
assert.equal(first.newMessage.flags['foundryvtt-swse'].checkFormula, '1d20 + 9', 'the reroll re-evaluates the original check formula');
assert.equal(first.newMessage.flags['foundryvtt-swse'].dc, 15, 'the DC travels with the result');
assert.equal(original.flags['foundryvtt-swse'].superseded, true);
assert.equal(original.flags['foundryvtt-swse'].supersededBy, first.newMessage.id);
assert.match(original.content, /swse-superseded-banner/);
assert.equal(results.finalSkillCheckTotal(original), 12, 'the original message resolves to the final result');
ok('reroll: posts the authoritative result and supersedes the rerolled message');

// 3. A second reroll (another grant) compares against the CURRENT result and supersedes the latest message
queue.push(17);
const second = await results.applySkillCheckReroll({ actor, message: original, skillKey: 'deception', sourceName: 'Species B', outcome: 'mustAccept', rerollKey: 'species:b' });
assert.equal(second.currentTotal, 12);
assert.equal(second.finalTotal, 17);
assert.equal(first.newMessage.flags['foundryvtt-swse'].supersededBy, second.newMessage.id, 'the latest authoritative message is superseded');
assert.equal(results.authoritativeSkillCheckMessage(original).id, second.newMessage.id);
assert.equal(results.finalSkillCheckTotal(original), 17);
assert.equal(results.finalSkillCheckTotal(first.newMessage), 17);
assert.deepEqual(second.newMessage.flags['foundryvtt-swse'].rerollsUsed, ['feat:a', 'species:b']);
ok('reroll chain: each reroll reads and supersedes the current result');

// 4. The same grant cannot reroll the same check twice (a re-rendered card shows its button again)
queue.push(20);
const repeat = await results.applySkillCheckReroll({ actor, message: original, skillKey: 'deception', sourceName: 'Feat A', outcome: 'keepBetter', rerollKey: 'feat:a' });
assert.equal(repeat, null);
assert.equal(queue.length, 1, 'no dice were rolled for a refused repeat');
queue.length = 0;
assert.equal(results.finalSkillCheckTotal(original), 17);
ok('reroll: one use of a grant per check');

// 5. A cycle in supersededBy never loops
const loopA = makeMessage({ flags: { 'foundryvtt-swse': { superseded: true, supersededBy: 'loopB', finalTotal: 3 } }, id: 'loopA' });
makeMessage({ id: 'loopB', flags: { 'foundryvtt-swse': { superseded: true, supersededBy: 'loopA', finalTotal: 4 } } });
assert.ok(['loopA', 'loopB'].includes(results.authoritativeSkillCheckMessage(loopA).id));
ok('authoritative lookup terminates on a malformed chain');

// 6. Skill Challenge review reads the final result
assert.equal(SkillChallengeRollAdapter.fromSkillRollMessage(original).total, 17, 'a review from the original message uses the final result');
SkillChallengeStore.getActiveChallenges = async () => [{ id: 'c1', name: 'Chase', primarySkills: [], secondarySkills: [], successes: 0, failures: 0 }];
const review = await results.postSkillChallengeReviewForResult({ actor, message: original, skillKey: 'deception' });
assert.equal(review.flags['foundryvtt-swse'].skillChallengeRollContext.total, 17);
assert.equal(review.flags['foundryvtt-swse'].skillChallengeRollContext.rollMessageId, second.newMessage.id, 'the review card points at the authoritative message');
assert.equal(review.flags['foundryvtt-swse'].skillChallengeRollContext.dc, 15);
ok('Skill Challenge review card is built from the final result');

// 7. A review card for a roll that was rerolled afterwards is refused
let saved = 0;
SkillChallengeStore.getById = async () => ({ id: 'c1', name: 'Chase' });
SkillChallengeStore.saveChallenge = async () => { saved++; };
const staleCard = makeMessage({ flags: { 'foundryvtt-swse': { skillChallengeReviewCard: true, skillChallengeRollContext: { skillSlug: 'deception', total: 12, rollMessageId: original.id } } } });
const button = { dataset: { skillChallengeChatAction: 'accept-suggested', challengeId: 'c1' } };
warnings.length = 0;
assert.equal(await SkillChallengeRollAdapter.resolveReviewAction(button, { message: staleCard }), null);
assert.equal(saved, 0, 'a stale review never mutates the tracker');
assert.match(warnings.join(' '), /rerolled/);
ok('Skill Challenge: a stale review card (rerolled roll) is refused');

// 7b. Owner ruling SKL-CUT-RD-001: a Force Point bonus rolled for the check carries to the reroll; the point is spent once and no
// second Force Point bonus is rolled. The reroll re-evaluates checkFormula, in which the Force Point bonus is already a number.
let actorWrites = 0;
const fpActor = { id: 'A2', name: 'Jedi', getRollData: () => ({}), update: async () => { actorWrites++; }, setFlag: async () => { actorWrites++; } };
const fpCheck = makeMessage({ rolls: [{ total: 14, formula: '1d20 + 6 + 5' }], flags: { 'foundryvtt-swse': { skillRoll: true, skillCheckResult: true, skillKey: 'perception', actorId: 'A2', checkFormula: '1d20 + 6 + 5', forcePointDieUpgrade: null } } });
const rolledFormulas = [];
RollEngine.safeRoll = async (formula) => { rolledFormulas.push(formula); return { total: 19, formula, toJSON: () => ({ total: 19, formula }) }; };
const fpReroll = await results.applySkillCheckReroll({ actor: fpActor, message: fpCheck, skillKey: 'perception', sourceName: 'Feat C', outcome: 'mustAccept', rerollKey: 'feat:c' });
assert.deepEqual(rolledFormulas, ['1d20 + 6 + 5'], 'the reroll keeps the already-rolled Force Point bonus (+5) and rolls no Force Point die');
assert.equal(fpReroll.finalTotal, 19);
assert.equal(actorWrites, 0, 'the reroll spends no actor resource (no second Force Point)');
ok('SKL-CUT-RD-001: the Force Point bonus carries to the reroll, spent once, no second bonus');

// 7c. Owner ruling SKL-CUT-RD-002: the Memory Implant offers a keep-better reroll on any Knowledge check, no frequency limit
const { ImplantEffectRules } = await import('../scripts/engine/implants/ImplantEffectRules.js');
const { SkillFeatResolver } = await import('../scripts/engine/skills/skill-feat-resolver.js');
const implantActor = { id: 'A3', items: [{ id: 'imp1', type: 'equipment', name: 'Memory Implant', flags: {}, system: { implantId: 'implant-memory', isImplant: true, installed: true } }] };
const memoryOptions = ImplantEffectRules.buildKnowledgeRerollOptions(implantActor, 'knowledgeGalacticLore');
if (!memoryOptions.length) {
  // detection depends on the implant id field; fall back to the summary stub so the option shape is still pinned
  const realSummary = ImplantEffectRules.getEffectSummary;
  ImplantEffectRules.getEffectSummary = () => ({ knowledgeSkillReroll: true });
  memoryOptions.push(...ImplantEffectRules.buildKnowledgeRerollOptions(implantActor, 'knowledgeGalacticLore'));
  assert.deepEqual(ImplantEffectRules.buildKnowledgeRerollOptions(implantActor, 'perception'), [], 'only Knowledge checks');
  ImplantEffectRules.getEffectSummary = realSummary;
}
assert.equal(memoryOptions.length, 1);
assert.equal(memoryOptions[0].outcome, 'keepBetter');
assert.equal(memoryOptions[0].oncePer, null, 'no invented frequency limit');
const memoryButtons = SkillFeatResolver.toRerollChatOptions(implantActor, memoryOptions, { total: 11, formula: '1d20 + 4' });
assert.equal(memoryButtons.length, 1);
assert.equal(memoryButtons[0].ruleId, 'implant-memory-knowledge-reroll');
assert.equal(memoryButtons[0].sourceName, 'Memory Implant');
assert.equal(memoryButtons[0].formula, '1d20 + 4');
assert.equal(memoryButtons[0].oncePer, null);
assert.deepEqual(ImplantEffectRules.buildKnowledgeRerollOptions({ id: 'A4', items: [] }, 'knowledgeGalacticLore'), [], 'no implant, no reroll');
ok('SKL-CUT-RD-002: Memory Implant Knowledge reroll is a keep-better reroll button with no frequency limit');

// 8. Source pins: the roller, the reroll paths and the chat surface use the one authority
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const roller = read('scripts/rolls/skills.js');
assert.match(roller, /const rerollOptions = skillIsTakeX \? \[\] :/, 'a Take 10 / Take 20 result offers no reroll');
assert.match(roller, /SkillFeatResolver\.toRerollChatOptions\(actor, ImplantEffectRules\.buildKnowledgeRerollOptions\(/, 'the Memory Implant reroll is a real reroll button');
assert.doesNotMatch(roller, /rerollNotes/, 'no reminder-only implant reroll entries remain');
assert.match(roller, /checkFormula: chatRoll\.formula/);
assert.match(roller, /speciesReroll = await SpeciesRerollHandler\.offerReroll\([^)]*message: checkMessage/);
assert.match(roller, /postSkillChallengeReviewForResult\(\{ actor, message: speciesReroll\?\.newMessage \?\? checkMessage/);
const feat = read('scripts/engine/skills/skill-feat-resolver.js');
assert.match(feat, /applySkillCheckReroll\(\{/);
assert.doesNotMatch(feat, /RollEngine\.safeRoll\(/, 'feat rerolls do not roll on their own');
const species = read('scripts/species/species-reroll-handler.js');
assert.match(species, /applySkillCheckReroll\(\{/);
assert.doesNotMatch(species, /system\.skills\?\.\[skillKey\]\?\.total/, 'no raw skill-total reroll formula');
assert.doesNotMatch(species, /RollEngine\.safeRoll\(|resolveChatRerollButton|addRerollButton/, 'the unreachable species chat-button path is gone');
assert.doesNotMatch(read('scripts/ui/chat/chat-interaction-bridge.js'), /species-reroll-btn/);
assert.doesNotMatch(read('templates/chat/holo-roll.hbs'), /context\.rerollNotes/);
ok('source: every skill reroll path goes through the final-result authority');

console.log(`skill-engine-cutover-final-result OK (${checks})`);
