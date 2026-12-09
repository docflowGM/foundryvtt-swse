// Feat workstream 1 (Skill feats), family: skill rerolls. Failure-first source-fidelity checks, executed through the REAL
// SkillFeatResolver.getSkillRerollOptions (the only reroll-option authority; the final result is decided by skill-check-result.js).
// Printed rules (reference/sourcebooks, verified against the committed text):
//   Conditioning (KOTOR Campaign Guide): "You can reroll any Strength- or Constitution-based skill checks for skills that you are trained
//     in. The result of the reroll must be accepted even if it is worse."  -> trained-only gate; keepSecond.
//   Nikto Survival (Unknown Regions p.28): "when you are operating in an environment advantageous to your native subspecies, you can
//     reroll any Survival check, taking the better result."  -> keepBetter; native environment is declared context (flag).
// Offline calculation evidence only; live Foundry acceptance is separate.
import assert from 'node:assert/strict';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

const actor = (feats, trained = []) => {
  const a = P.makeActor({ feats: feats.map((f) => (typeof f === 'string' ? P.packFeat(f) : f)) });
  a.system.skills = Object.fromEntries(trained.map((k) => [k, { trained: true }]));
  return a;
};
const opts = (a, skill, ctx = {}) => S.getSkillRerollOptions(a, skill, ctx);

// --- Conditioning: only for skills the actor is trained in.
for (const skill of ['climb', 'jump', 'swim', 'endurance']) {
  assert.equal(opts(actor(['Conditioning']), skill).length, 0, `Conditioning: no reroll on untrained ${skill}`);
  assert.deepEqual(opts(actor(['Conditioning'], [skill]), skill).map((o) => o.outcome), ['keepSecond'], `Conditioning: trained ${skill} rerolls and must accept the second result`);
}
assert.equal(opts(actor(['Conditioning'], ['climb']), 'jump').length, 0, 'Conditioning: training in one skill does not unlock another');
assert.equal(opts(actor(['Conditioning'], ['perception']), 'perception').length, 0, 'Conditioning: a trained non-Str/Con skill gets no reroll');

// Conditioning + a Perfect Swimmer upgrade: the trained gate still applies, then keep-better.
assert.equal(opts(actor(['Conditioning', 'Perfect Swimmer']), 'swim').length, 0, 'Conditioning + Perfect Swimmer: untrained Swim still has no reroll to upgrade');
assert.deepEqual(opts(actor(['Conditioning', 'Perfect Swimmer'], ['swim']), 'swim').map((o) => o.outcome), ['keepBetter'], 'Conditioning + Perfect Swimmer (trained): keep better');

// --- Nikto Survival: reroll, taking the better result, only where the native environment is declared.
const nikto = actor(['Nikto Survival']);
assert.equal(opts(nikto, 'survival').length, 0, 'Nikto Survival: no reroll without the declared native environment');
assert.deepEqual(opts(nikto, 'survival', { flags: ['nativeEnvironment'] }).map((o) => o.outcome), ['keepBetter'], 'Nikto Survival: native environment => reroll, taking the better result');
assert.equal(opts(nikto, 'perception', { flags: ['nativeEnvironment'] }).length, 0, 'Nikto Survival: Survival only');

// Declared context (Hybrid Tabletop Adjudication Policy): nothing in character data can verify "native environment", and no UI sets the flag,
// so the posted check offers the reroll as a PLAYER-DECLARED chat option rather than hiding it forever. The engine never claims it verified.
{
  const roll = { total: 7, formula: '1d20+3' };
  const chat = S.buildRerollChatOptions(nikto, 'survival', roll, {});
  assert.equal(chat.length, 1, 'Nikto Survival: the reroll is offered on a Survival check for the player to declare');
  assert.equal(chat[0].outcome, 'keepBetter', 'declared Nikto Survival reroll keeps the better result');
  assert.deepEqual(chat[0].declarationRequired, ['nativeEnvironment'], 'the unmet declaration is recorded on the option');
  assert.match(chat[0].label, /declare/i, 'the button label states that a declaration is required');
  assert.match(chat[0].label, /native subspecies/i, 'the label states the printed condition');
  assert.equal(S.buildRerollChatOptions(nikto, 'perception', roll, {}).length, 0, 'no declared option on another skill');
  const declared = S.buildRerollChatOptions(nikto, 'survival', roll, { flags: ['nativeEnvironment'] });
  assert.equal(declared.length, 1, 'already-declared native environment: one option');
  assert.equal(declared[0].declarationRequired, undefined, 'already-declared native environment: nothing left to declare');
  // Conditioning stays hard-gated by training (a character-data fact, not a declarable circumstance): never offered untrained.
  assert.equal(S.buildRerollChatOptions(actor(['Conditioning']), 'climb', roll, {}).length, 0, 'Conditioning: untrained is not a declarable context');
  // getSkillRerollOptions (immediate-result consumers) still returns only options valid right now.
  assert.equal(S.getSkillRerollOptions(nikto, 'survival', {}).length, 0, 'getSkillRerollOptions: only currently valid options');
}

// Only allowlisted circumstances are declarable: an unapproved context flag stays a hard requirement.
{
  const gated = { name: 'Gated Reroll', system: { abilityMeta: { skillRerolls: [{ id: 'gated', skillKey: 'survival', outcome: 'keepSecond', requiresContextFlags: ['someUnapprovedFlag'] }] } } };
  const roll = { total: 7, formula: '1d20' };
  assert.equal(S.buildRerollChatOptions(actor([gated]), 'survival', roll, {}).length, 0, 'unapproved context flag: no offered reroll');
  assert.equal(S.buildRerollChatOptions(actor([gated]), 'survival', roll, { flags: ['someUnapprovedFlag'] }).length, 1, 'unapproved flag supplied by the caller: reroll offered normally');
  const mixed = { name: 'Mixed Reroll', system: { abilityMeta: { skillRerolls: [{ id: 'mixed', skillKey: 'survival', outcome: 'keepSecond', requiresContextFlags: ['nativeEnvironment', 'someUnapprovedFlag'] }] } } };
  assert.equal(S.buildRerollChatOptions(actor([mixed]), 'survival', roll, {}).length, 0, 'one unapproved flag among declarable ones: still hard-gated');
}

console.log('Skill reroll family source fidelity OK');
