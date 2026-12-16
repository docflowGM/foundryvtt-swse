// Gearhead (Knights of the Old Republic Campaign Guide p.33) through the Skill Engine V2 acceleration reader and the action-economy spender.
// Failure-first: before scripts/engine/skills/rules/skill-use-acceleration.js existed nothing read the ACCELERATE_SKILL_ACTION declaration.
// Real pack records (Gearhead, extra skill uses), the real planner/executor and the real SkillUseFilter planning seam. Declared-context policy:
// the player declares the use; the engine computes the reduced cost and penalty. Offline only (OFFLINE_VERIFIED); live Foundry: LIVE_TEST_PENDING.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { collectAccelerationRules, classifySkillUseBaseCost, planSkillUseAcceleration, executeAcceleratedSkillUse } =
  await import('/systems/foundryvtt-swse/scripts/engine/skills/rules/skill-use-acceleration.js');
const { SkillUseFilter } = await import('/systems/foundryvtt-swse/scripts/utils/skill-use-filter.js');

const USES = fs.readFileSync('packs/extraskilluses.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const use = (skill, raw) => USES.find((u) => u.system.skill === skill && u.system.actionTypeRaw === raw);
const gearhead = () => { const a = P.makeActor({ feats: [P.packFeat('Gearhead')] }); a.flags = {}; return a; };
const plain = () => P.makeActor({ feats: [] });

// ---- the declaration (printed rule, structured) ----
const rule = P.packFeat('Gearhead').system.abilityMeta.skillUseRules[0];
assert.equal(rule.type, 'ACCELERATE_SKILL_ACTION');
assert.deepEqual(rule.skills, ['mechanics', 'useComputer']);
assert.equal(rule.oncePer, 'encounter');
assert.deepEqual(rule.actionStep, { fullRound: 'standard', standard: 'move', move: 'swift' });
assert.equal(rule.multiSwiftReduction, 1);
assert.equal(rule.longTaskTimeMultiplier, 0.5);
assert.equal(rule.longTaskCheckPenalty, -10);
assert.equal(rule.automation, 'declaredContext', 'declared context, not full automation');
assert.equal(collectAccelerationRules(gearhead()).length, 1);
{ // regression: a disabled Gearhead grants nothing
  const dis = gearhead(); for (const it of dis.items) it.system.disabled = true;
  assert.equal(collectAccelerationRules(dis).length, 0);
}
assert.equal(collectAccelerationRules(plain()).length, 0);

// ---- base cost comes from the real skill-use records ----
const cls = (skill, raw) => { const u = use(skill, raw); assert.ok(u, `${skill}/${raw} exists`); return classifySkillUseBaseCost(u); };
assert.equal(cls('mechanics', 'full-round').kind, 'fullRound');
assert.equal(cls('useComputer', 'move action').kind, 'move');
assert.equal(cls('useComputer', 'swift action').kind, 'swift');
assert.deepEqual(cls('mechanics', '3 swift actions'), { kind: 'multiSwift', count: 3, raw: '3 swift actions' });
assert.equal(cls('useComputer', 'standard action').kind, 'standard');
assert.equal(cls('mechanics', 'standard while grabbed').kind, 'standard');
for (const [skill, raw] of [['mechanics', '1 hour'], ['mechanics', '10 minutes'], ['mechanics', '1 day'], ['useComputer', '1 day (8 hours)'], ['useComputer', '1 minute (10 rounds)'], ['useComputer', 'each minute while transmitting']]) assert.equal(cls(skill, raw).kind, 'longer', `${skill}/${raw}`);
for (const [skill, raw] of [['useComputer', 'GM-adjudicated action'], ['useComputer', 'reaction'], ['mechanics', 'variable'], ['useComputer', 'full-round action or more'], ['useComputer', 'varies'], ['useComputer', 'pre-declared']]) {
  assert.equal(cls(skill, raw).kind, 'unknown', `${raw}: not identified, so never accelerated (fail closed)`);
}

// ---- planning: the printed steps ----
const g = gearhead();
const plan = (skill, raw) => planSkillUseAcceleration(g, use(skill, raw), skill);
assert.deepEqual(plan('mechanics', 'full-round').spend, [{ type: 'standard', count: 1 }]);
assert.deepEqual(plan('mechanics', 'standard while grabbed').spend, [{ type: 'move', count: 1 }]);
assert.deepEqual(plan('useComputer', 'move action').spend, [{ type: 'swift', count: 1 }]);
assert.equal(plan('useComputer', 'swift action'), null, 'a swift-action check has no faster printed step');
assert.deepEqual(plan('mechanics', '3 swift actions').spend, [{ type: 'swift', count: 2 }], 'several swift actions: one fewer');
const long = plan('mechanics', '1 hour');
assert.equal(long.halfTime, true); assert.equal(long.checkPenalty, -10); assert.deepEqual(long.spend, []);
assert.equal(plan('useComputer', 'GM-adjudicated action'), null);
assert.equal(planSkillUseAcceleration(g, use('mechanics', 'full-round'), 'deception'), null, 'only Mechanics and Use Computer');
assert.equal(planSkillUseAcceleration(plain(), use('mechanics', 'full-round'), 'mechanics'), null, 'no feat, no acceleration');
assert.equal(planSkillUseAcceleration(g, use('mechanics', 'full-round'), 'mechanics', { encounterUsed: true }), null, 'once per encounter');

// ---- the SkillUseFilter planning seam honors the encounter tracker only inside an active combat ----
const withFlag = (a, value) => { a.getFlag = () => value; return a; };
const fr = use('mechanics', 'full-round');
globalThis.game = { combat: { started: true, id: 'c1' } };
assert.ok(SkillUseFilter._planAcceleration(withFlag(gearhead(), {}), fr, 'mechanics'), 'available in a fresh encounter');
const key = planSkillUseAcceleration(gearhead(), fr, 'mechanics').featureKey;
assert.equal(SkillUseFilter._planAcceleration(withFlag(gearhead(), { [key]: 'c1' }), fr, 'mechanics'), null, 'already used in this encounter');
assert.ok(SkillUseFilter._planAcceleration(withFlag(gearhead(), { [key]: 'c0' }), fr, 'mechanics'), 'a use from an earlier encounter does not count');
globalThis.game = { combat: null };
assert.ok(SkillUseFilter._planAcceleration(withFlag(gearhead(), { [key]: null }), fr, 'mechanics'), 'outside an encounter the table tracks the limit (nothing blocks)');

// declared context: explicit false never accelerates; explicit true is honored without a prompt
assert.equal((await SkillUseFilter._collectDeclaredAcceleration(gearhead(), fr, 'mechanics', { accelerateSkillUse: false })).accelerateSkillUse, false);
assert.equal((await SkillUseFilter._collectDeclaredAcceleration(gearhead(), fr, 'mechanics', { accelerateSkillUse: true })).accelerateSkillUse, true);
assert.equal((await SkillUseFilter._collectDeclaredAcceleration(gearhead(), fr, 'mechanics', { promptDeclaredContext: false })).accelerateSkillUse, undefined);
let asked = 0;
const yes = await SkillUseFilter._collectDeclaredAcceleration(gearhead(), fr, 'mechanics', { confirmDeclaredContext: async () => { asked++; return true; } });
assert.equal(asked, 1); assert.equal(yes.accelerateSkillUse, true);
const no = await SkillUseFilter._collectDeclaredAcceleration(gearhead(), fr, 'mechanics', { confirmDeclaredContext: async () => false });
assert.equal(no.accelerateSkillUse, false);
asked = 0;
await SkillUseFilter._collectDeclaredAcceleration(plain(), fr, 'mechanics', { confirmDeclaredContext: async () => { asked++; return true; } });
assert.equal(asked, 0, 'no prompt when no accelerating feat applies');

// ---- execution: spend the reduced action, roll, record the use; refund on failure ----
const mkSpend = (log, failAt = null) => async (_a, type, meta) => {
  const n = log.filter((x) => x.startsWith('spend')).length + 1;
  log.push(`spend:${type}`);
  if (failAt === n) return { committed: false };
  return { committed: true, rollback: async () => { log.push(`refund:${type}`); return true; } };
};
const tracker = (log) => ({ markUsed: async (_a, k, m) => { log.push(`mark:${m.oncePer}`); return true; }, clearUse: async () => { log.push('clear'); return true; } });
{
  const log = [];
  const result = await executeAcceleratedSkillUse({ actor: g, plan: plan('mechanics', '3 swift actions'), spend: mkSpend(log), perform: async () => { log.push('roll'); return { total: 20 }; }, tracker: tracker(log), inCombat: true });
  assert.deepEqual(log, ['spend:swift', 'spend:swift', 'mark:encounter', 'roll']); assert.equal(result.total, 20);
}
{
  const log = [];
  await assert.rejects(executeAcceleratedSkillUse({ actor: g, plan: plan('mechanics', '3 swift actions'), spend: mkSpend(log, 2), perform: async () => { log.push('roll'); return {}; }, tracker: tracker(log), inCombat: true }), /not committed/);
  assert.deepEqual(log, ['spend:swift', 'spend:swift', 'refund:swift'], 'a refused second spend refunds the first and rolls nothing');
}
{
  const log = [];
  await assert.rejects(executeAcceleratedSkillUse({ actor: g, plan: plan('mechanics', 'full-round'), spend: mkSpend(log), perform: async () => null, tracker: tracker(log), inCombat: true }), /did not complete/);
  assert.deepEqual(log, ['spend:standard', 'mark:encounter', 'clear', 'refund:standard'], 'an incomplete check clears the recorded use and refunds the action');
}
{
  const log = [];
  await executeAcceleratedSkillUse({ actor: g, plan: long, spend: mkSpend(log), perform: async () => { log.push('roll'); return { total: 9 }; }, tracker: tracker(log), inCombat: true });
  assert.deepEqual(log, ['mark:encounter', 'roll'], 'a half-time use spends no action and applies only the check penalty');
}
{
  const log = [];
  await executeAcceleratedSkillUse({ actor: g, plan: plan('mechanics', 'full-round'), spend: async () => ({ noOp: true, reason: 'out-of-combat' }), perform: async () => { log.push('roll'); return { total: 5 }; }, tracker: tracker(log), inCombat: false });
  assert.deepEqual(log, ['roll'], 'out of combat: no spend, no recorded use');
}

// ---- wiring: one reader, no second skill-check path, no feat-name branch ----
const filter = fs.readFileSync('scripts/utils/skill-use-filter.js', 'utf8');
assert.match(filter, /planSkillUseAcceleration\(actor, skillUse, skillKey\)/);
assert.match(filter, /executeAcceleratedSkillUse\(/);
assert.match(filter, /ActionEconomyConsumption\.spend\(owner, type, metadata\)/);
assert.match(filter, /customModifier: Number\(options\?\.customModifier \|\| 0\) \+ acceleration\.checkPenalty/);
assert.ok(filter.indexOf('executeAcceleratedSkillUse(') > filter.indexOf('const perform = async'));
const mod = fs.readFileSync('scripts/engine/skills/rules/skill-use-acceleration.js', 'utf8');
assert.ok(!/Gearhead/.test(mod.replace(/\/\*[\s\S]*?\*\//, '')), 'no feat-name branch outside the documentation comment');
const readers = (needle) => { const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|mjs)$/.test(e.name) ? [`${d}/${e.name}`] : [])); return walk('scripts').filter((f) => fs.readFileSync(f, 'utf8').includes(needle)); };
assert.deepEqual(readers('ACCELERATE_SKILL_ACTION'), ['scripts/engine/skills/rules/skill-use-acceleration.js'], 'one reader for the declaration');
console.log('skill-use-acceleration-gearhead OK');

// regression: the encounter use must be recorded, or the accelerated check is not performed/reported
{
  for (const bad of [async () => false, async () => { throw new Error('write refused'); }]) {
    const log = [];
    const tr = { markUsed: bad, clearUse: async () => { log.push('clear'); return true; } };
    await assert.rejects(executeAcceleratedSkillUse({ actor: g, plan: plan('mechanics', '3 swift actions'), spend: mkSpend(log), perform: async () => { log.push('roll'); return { total: 20 }; }, tracker: tr, inCombat: true }), /could not be recorded/);
    assert.ok(!log.includes('roll'), 'no roll when the use cannot be recorded');
    assert.deepEqual(log.filter((e) => e.startsWith('refund')).length, 2, 'spent actions refunded');
  }
  const log = [];
  const tr = { markUsed: async () => true, clearUse: async () => { log.push('clear'); return true; } };
  await assert.rejects(executeAcceleratedSkillUse({ actor: g, plan: plan('mechanics', 'full-round'), spend: mkSpend(log), perform: async () => null, tracker: tr, inCombat: true }), /did not complete/);
  assert.ok(log.includes('clear') && log.some((e) => e.startsWith('refund')), 'failed roll clears the recorded use and refunds');
}
console.log('gearhead fixes ok');
