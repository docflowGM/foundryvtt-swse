// F12 (reactions, attacks of opportunity, on-hit riders) review, 2026-12-11. MEASURED evidence for the 11 F12 feats of
// data/audits/feat-scope/mechanical-family-matrix.json, taken against the real grapple authority and the real declarations.
// Nothing here changes behavior; statements marked KNOWN_GAP pin what executes today so a later correction is a visible, deliberate change.
//   Pincer, Rancor Crush, Grab Back, Grapple Resistance : grapple authority (SWSEGrappling) and its feat helpers
//   Deceptive Drop, Wrruushi Training                  : on-hit riders with no execution surface (ECG-014)
//   Combat Reflexes, Opportunistic Retreat              : manual resolution, no handler reads them (standard 3 / 4)
//   Quick Comeback, Darkness Dweller                    : AUD-RQ-FEA-013 (owner source verification); no change made
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGrappler, SWSEGrappling, GrappleStateEngine } from './helpers/grapple-maneuver-harness.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { GrappleFeatActions } = await import('/systems/foundryvtt-swse/scripts/engine/feats/grapple-feat-actions.js');
const { MetaResourceFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { rulesForFeat } = await import('/systems/foundryvtt-swse/scripts/engine/feats/grapple-feat-normalization-hooks.js');

const catalog = json('data/feat-catalog.json');
const entries = Array.isArray(catalog) ? catalog : (catalog.feats ?? catalog.entries ?? Object.values(catalog));
const catalogFeat = (name) => entries.find((e) => e?.name === name);
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(rel, out); else if (/\.(js|mjs)$/.test(e.name)) out.push(rel);
  }
  return out;
};
const productionSources = walk('scripts').filter((f) => !f.startsWith('scripts/dev/'));
const grep = (re) => productionSources.filter((f) => re.test(fs.readFileSync(path.join(root, f), 'utf8')));

// ---- 1. Rancor Crush (Legacy Era CG p.36): the Crush maneuver adds one CT step through ActorEngine.applyConditionShift ----
{
  const shifts = [];
  const saved = { shift: ActorEngine.applyConditionShift, dmg: SWSEGrappling._rollAndApplyGrappleDamage, msg: SWSEGrappling._createAdvancedManeuverMessage };
  ActorEngine.applyConditionShift = async (actor, steps, source) => { shifts.push({ actor: actor.name, steps, source }); return { applied: steps }; };
  SWSEGrappling._rollAndApplyGrappleDamage = async () => ({ total: 0 });
  SWSEGrappling._createAdvancedManeuverMessage = async () => null;
  try {
    const run = async (feats) => {
      shifts.length = 0;
      const a = makeGrappler('Attacker', feats); const d = makeGrappler('Defender');
      a.effects.push({ id: 'ga', flags: { 'foundryvtt-swse': { grappleState: { state: 'grappled', sourceId: d.id } } } });
      d.effects.push({ id: 'gd', flags: { 'foundryvtt-swse': { grappleState: { state: 'grappled', sourceId: a.id } } } });
      await GrappleStateEngine.advancePair(a, d, 'pinned', { actionId: 'pin' });
      const result = await SWSEGrappling.crushPinnedOpponent(a, d, { skipLegalityConfirm: true });
      return { result, shifts: [...shifts] };
    };
    const withFeat = await run(['Crush', 'Rancor Crush']);
    assert.equal(withFeat.result?.crushed, true, 'Crush resolves against a Pinned target');
    assert.deepEqual(withFeat.shifts, [{ actor: 'Defender', steps: 1, source: 'Rancor Crush' }], 'Rancor Crush: exactly one -1 CT step on the crushed target');
    const without = await run(['Crush']);
    assert.deepEqual(without.shifts, [], 'Crush alone moves nobody on the Condition Track');
  } finally {
    ActorEngine.applyConditionShift = saved.shift; SWSEGrappling._rollAndApplyGrappleDamage = saved.dmg; SWSEGrappling._createAdvancedManeuverMessage = saved.msg;
  }
  // KNOWN_GAP (AUD-RQ-FEA-014 candidate, not decided here): the declaration carries requiresConcurrentFeatUse ['Pin','Crush'] but no code reads it,
  // so the shift applies on every Crush made by the feat holder, including a Crush against a target pinned on an earlier turn.
  const rancor = rulesForFeat('Rancor Crush').find((r) => r.type === 'CONDITION_SHIFT_ON_GRAPPLE_MANEUVER');
  assert.deepEqual(rancor.requiresConcurrentFeatUse, ['Pin', 'Crush']);
  assert.deepEqual(grep(/requiresConcurrentFeatUse/).filter((f) => !/normalization-hooks/.test(f)), [], 'no runtime reads requiresConcurrentFeatUse');
}

// ---- 2. Pincer (Scavenger's Guide to Droids p.24): helper only; delegates to canonical Pin and Crush, swift actions ----
{
  const calls = [];
  const saved = { pin: SWSEGrappling.attemptPin, crush: SWSEGrappling.crushPinnedOpponent };
  SWSEGrappling.attemptPin = async (a, d, o) => { calls.push({ m: 'pin', ...o }); return { pinned: true, attackerWins: true }; };
  SWSEGrappling.crushPinnedOpponent = async (a, d, o) => { calls.push({ m: 'crush', ...o }); return { crushed: true }; };
  try {
    const pincer = makeGrappler('Pincer', ['Pin', 'Crush', 'Pincer']); const target = makeGrappler('Target');
    assert.equal(await GrappleFeatActions.pincer(pincer, target), null, 'refused when the target is not already Pinned');
    assert.equal(calls.length, 0);
    target.effects.push({ id: 'p', flags: { 'foundryvtt-swse': { grappleState: { state: 'pinned', sourceId: pincer.id } } } });
    pincer.effects.push({ id: 'g', flags: { 'foundryvtt-swse': { grappleState: { state: 'grappled', sourceId: target.id } } } });
    const out = await GrappleFeatActions.pincer(pincer, target);
    assert.deepEqual(calls.map((c) => [c.m, c.actionType]), [['pin', 'swift'], ['crush', 'swift']], 'maintain check and Crush are both declared swift actions');
    assert.ok(out.maintain.pinned && out.crush.crushed);
    const noFeat = makeGrappler('Plain', []);
    assert.equal(await GrappleFeatActions.pincer(noFeat, target), null, 'refused without Pincer');
  } finally { SWSEGrappling.attemptPin = saved.pin; SWSEGrappling.crushPinnedOpponent = saved.crush; }
}

// ---- 3. Grab Back (Unknown Regions p.24): helper counter-grab only; no trigger detection exists ----
{
  const calls = [];
  const saved = SWSEGrappling.attemptGrab;
  SWSEGrappling.attemptGrab = async (a, d, o) => { calls.push({ a: a.name, d: d.name, ...o }); return { hit: true }; };
  try {
    const defender = makeGrappler('Defender', ['Grab Back']); const enemy = makeGrappler('Enemy');
    const r = await GrappleFeatActions.grabBack(defender, enemy);
    assert.equal(r.hit, true);
    assert.deepEqual([calls[0].a, calls[0].d, calls[0].actionId], ['Defender', 'Enemy', 'grab-back']);
    assert.equal(await GrappleFeatActions.grabBack(makeGrappler('Plain'), enemy), null, 'refused without Grab Back');
  } finally { SWSEGrappling.attemptGrab = saved; }
  // no_false_automation: nothing in production calls the Grab Back / Pincer helpers or the incoming-grab rider reader
  assert.deepEqual(grep(/\.grabBack\(|\.pincer\(/).filter((f) => f !== 'scripts/engine/feats/grapple-feat-actions.js'), [], 'no production call site for grabBack/pincer');
  const readers = grep(/getGrabGrappleReactionRiders/).filter((f) => f !== 'scripts/engine/feats/unknown-regions-combat-runtime-patches.js');
  assert.deepEqual(readers, [], 'getGrabGrappleReactionRiders is defined and attached but never called');
  // single Reflex +2: only GRAB_GRAPPLE_RESISTANCE feeds the Reflex channel (the GRAB_GRAPPLE_DEFENSE_RIDER declaration has no reader)
  const gb = rulesForFeat('Grab Back');
  assert.deepEqual(gb.map((r) => r.type), ['GRAB_GRAPPLE_RESISTANCE', 'REACTION_GRAB_BACK']);
  const actor = { items: [{ type: 'feat', name: 'Grab Back', system: { abilityMeta: { grappleRules: gb } } }] };
  assert.equal(MetaResourceFeatResolver.getGrappleResistanceBonus(actor, { mode: 'resistGrab' }), 2, 'Grab Back: +2 Reflex vs Grab applied once');
}

// ---- 4. Grapple Resistance (Legacy Era CG p.36): three printed clauses ----
{
  const gr = rulesForFeat('Grapple Resistance')[0];
  const item = { type: 'feat', name: 'Grapple Resistance', system: { abilityMeta: { grappleRules: [gr] } } };
  const holder = makeGrappler('Holder', []); holder.items.push(item);
  assert.equal(MetaResourceFeatResolver.getGrappleResistanceBonus(holder, { mode: 'resistGrab' }), 5, 'clause 1: +5 Reflex vs an incoming Grab');
  const base = await SWSEGrappling._rollGrappleBonus(makeGrappler('Plain', []), { mode: 'resistGrapple' });
  assert.equal(await SWSEGrappling._rollGrappleBonus(holder, { mode: 'resistGrapple' }), base + 5, 'clause 2: +5 when resisting an opposed grapple check');
  // KNOWN_GAP (calculation defect, protected file scripts/combat/systems/grappling-system.js collectContextualGrappleModifiers): the printed
  // text is "+5 bonus to all opposed Grapple checks"; only the resist modes receive it. The holder's own attack/escape/resist-escape checks do not.
  for (const mode of ['attackGrapple', 'escapeGrapple', 'resistEscape']) {
    assert.equal(await SWSEGrappling._rollGrappleBonus(holder, { mode }), await SWSEGrappling._rollGrappleBonus(makeGrappler('Plain', []), { mode }), `KNOWN_GAP: no +5 in mode ${mode}`);
  }
  // clause 3 (held/carried objects +5 Reflex): the declaration carries objectReflexBonus and nothing reads it
  assert.equal(gr.objectReflexBonus, 5);
  assert.deepEqual(grep(/objectReflexBonus/).filter((f) => f !== 'scripts/engine/feats/grapple-feat-normalization-hooks.js'), [], 'no consumer of objectReflexBonus');
}

// ---- 5. Deceptive Drop (Scum and Villainy p.21) and Wrruushi Training (Galaxy at War p.28): on-hit riders with no execution surface ----
{
  const dd = catalogFeat('Deceptive Drop');
  const text = String(dd.system?.description ?? dd.description ?? '');
  for (const [size, mod] of [['Colossal', 50], ['Gargantuan', 20], ['Huge', 10], ['Large', 5]]) assert.match(text, new RegExp(`${size}, \\+${mod}`), `${size} +${mod}`);
  assert.match(text, /Medium and smaller, \+0/);
  assert.deepEqual(grep(/deceptive ?drop/i).filter((f) => !/feat-icon-resolver|feat-prerequisite-authority/.test(f)), [], 'no runtime script references Deceptive Drop (only icon and prerequisite tables): nothing applies Prone on its behalf');
  const wr = catalogFeat('Wrruushi Training');
  const rules = wr.system?.abilityMeta ?? {};
  assert.ok(JSON.stringify(rules).length > 2);
  // the Bonus Hit Points rider is declared by the unarmed-style hook; unarmed-attack-helper only sorts it into categories.onHitRiders,
  // which no production code reads (the combat-feature trigger-service ON_HIT_RIDER group is a display label group, not an executor)
  assert.deepEqual(grep(/\.onHitRiders\b/).filter((f) => f !== 'scripts/engine/combat/unarmed-attack-helper.js'), [], 'categories.onHitRiders is never read outside the collector');
  assert.deepEqual(grep(/bonusHitPointsFormula/).filter((f) => f !== 'scripts/engine/feats/unarmed-style-feat-normalization-hooks.js'), [], 'bonusHitPointsFormula has no reader');
}

// ---- 6. Combat Reflexes (Core p.83), Opportunistic Retreat (Scum and Villainy p.23): manual resolution, no handler counts AoOs ----
{
  const callers = grep(/getAttacksOfOpportunityPerRound|canMakeOpportunityAttackWhileFlatFooted/).filter((f) => f !== 'scripts/engine/feats/core-combat-reaction-runtime-patches.js');
  assert.deepEqual(callers, [], 'the AoO capacity helpers have no call site, so the table count is never overridden');
  assert.deepEqual(grep(/TRADE_AOO_FOR_MOVEMENT|ATTACK_OF_OPPORTUNITY_REPLACEMENT_RIDER/).filter((f) => !/normalization-hooks/.test(f)), [], 'no handler reads the Opportunistic Retreat declaration');
}

// ---- 7. Convergence ledger agrees with the evidence: no F12 feat is marked complete ----
{
  const review = json('data/audits/phase-5c-ratchet/feat-convergence-review.json');
  const byName = Array.isArray(review.feats) ? Object.fromEntries(review.feats.map((f) => [f.name, f])) : Object.fromEntries(Object.entries(review.feats).map(([k, f]) => [f.name ?? k, f]));
  const F12 = ['Pincer', 'Grapple Resistance', 'Wrruushi Training', 'Quick Comeback', 'Opportunistic Retreat', 'Combat Reflexes', 'Deceptive Drop', 'Frightening Cleave', 'Rancor Crush', 'Grab Back', 'Darkness Dweller'];
  // after the Wave 1-3 convergence reconciliation every F12 feat has a review entry; none may carry a completion status
  // Frightening Cleave remains UNREVIEWED (no ledger entry yet)
  const UNREVIEWED = ['Frightening Cleave'];
  for (const n of F12) assert.equal(Boolean(byName[n]), !UNREVIEWED.includes(n), `${n}: convergence entry presence`);
  for (const n of F12.filter((x) => byName[x])) for (const [k, e] of Object.entries(byName[n].effects ?? {})) assert.ok(!/^(OFFLINE_VERIFIED|AUTOMATED|COMPLETE)/.test(e.status), `${n}.${k}: review input never carries a completion status`);
  for (const n of ['Quick Comeback', 'Darkness Dweller']) assert.equal(byName[n].effects.riderRules.status, 'RULES_DECISION_REQUIRED', `${n} stays blocked on AUD-RQ-FEA-013`);
}
console.log('feat-f12-reactions-riders-evidence: OK');
