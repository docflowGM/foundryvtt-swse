// Feat workstream 1: Channel Rage (Force Unleashed CG p.33 area): "Once per day, instead of entering a Rage, you gain a +5 bonus to your Will Defense
// until the end of the encounter." RageEngine sets rageChannelActive; the +5 must reach the authoritative Will Defense (DefenseCalculator) once.
// Same real V2 path as tests/feat-m1c-passive-defense-family.test.mjs: PassiveAdapter -> ModifierEngine.aggregateAll -> DefenseCalculator.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const PROBE = `
const P = await import('${new URL('./helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/defense-feat-runtime-patches.js')).registerDefenseFeatRuntimePatches();
const names = JSON.parse(process.argv[1]); const flags = JSON.parse(process.argv[2] || '{}');
const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) });
a.flags = { 'foundryvtt-swse': flags }; a.getFlag = (s, k) => a.flags[s]?.[k];
a.system.attributes.dex = { base: 20, racial: 0, enhancement: 0, temp: 0 }; a.system.defenses = {}; a.system.conditionTrack = { current: 0 };
a._passiveModifiers = {}; for (const it of a.items) PassiveAdapter.register(a, it);
const map = await ModifierEngine.aggregateAll(a, {});
const r = await DefenseCalculator.calculate(a, [], { adjustments: { fort: map['defense.fortitude'] || 0, ref: map['defense.reflex'] || 0, will: map['defense.will'] || 0 } }, {});
process.stdout.write('\\n@@' + JSON.stringify({ ref: r.reflex.total, fort: r.fortitude.total, will: r.will.total }));
`;
const probe = (names, flags = {}) => {
  const res = spawnSync(process.execPath, ['--import', new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(names), JSON.stringify(flags)], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${res.stderr.slice(0, 800)}`);
  return JSON.parse(line);
};
const base = probe([]);
const chan = probe(['Channel Rage'], { rageChannelActive: true });
assert.equal(chan.will - base.will, 5, 'Channel Rage: +5 Will Defense while channeling');
assert.equal(chan.ref, base.ref); assert.equal(chan.fort, base.fort);
assert.equal(probe(['Channel Rage'], {}).will, base.will, 'Channel Rage: nothing when not channeling');
assert.equal(probe([], { rageChannelActive: true }).will, base.will, 'the flag alone (no feat) gives nothing');
console.log('channel-rage-will-defense OK');

// Activation + expiry (RageEngine): requires the feat, spends the day's Rage use, sets the flag, and ends with the encounter.
{
  const { registerFoundryPathLoader } = await import('./helpers/foundry-shim/register.mjs');
  const { installFoundryShimGlobals } = await import('./helpers/foundry-shim/globals.mjs');
  globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const { RageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js');
  const mk = (feat) => {
    const a = { id: 'r1', update() {}, items: feat ? [{ type: 'feat', name: 'Channel Rage', system: {} }] : [], system: { attributes: { con: { base: 12 } }, details: { species: 'Wookiee' } }, flags: { 'foundryvtt-swse': {} } };
    a.getFlag = (s, k) => a.flags[s]?.[k];
    return a;
  };
  const apply = (a) => async (_x, upd) => { for (const [k, v] of Object.entries(upd)) if (k.startsWith('flags.foundryvtt-swse.')) a.flags['foundryvtt-swse'][k.slice(22)] = v; };
  const noFeat = mk(false); ActorEngine.updateActor = apply(noFeat);
  const blocked = await RageEngine.startRage(noFeat, { mode: 'channelRage' });
  assert.equal(blocked.blocked, true, 'cannot channel without the Channel Rage feat');
  assert.equal(noFeat.flags['foundryvtt-swse'].rageChannelActive, undefined);
  const a = mk(true); ActorEngine.updateActor = apply(a);
  const r = await RageEngine.startRage(a, { mode: 'channelRage' });
  assert.equal(r.mode, 'channelRage'); assert.equal(r.usesSpent, 1, 'counts as the day\'s Rage use');
  assert.equal(a.flags['foundryvtt-swse'].rageChannelActive, true);
  assert.notEqual(a.flags['foundryvtt-swse'].rageActive, true, 'not a normal Rage');
  assert.equal((await RageEngine.startRage(a, { mode: 'channelRage' })).blocked, true, 'already active');
  await RageEngine.endRage(a);
  assert.equal(a.flags['foundryvtt-swse'].rageChannelActive, false, 'ends cleanly');
  assert.equal(a.flags['foundryvtt-swse'].rageAftereffectActive, undefined, 'channeling carries no Rage aftereffect');
  const src = (await import('node:fs')).readFileSync('scripts/infrastructure/hooks/combat-hooks.js', 'utf8');
  assert.match(src, /isChannelingRage\(actor\)\) await RageEngine\.endRage/, 'combat end ends Channel Rage');
}
