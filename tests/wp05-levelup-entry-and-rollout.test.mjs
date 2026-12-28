import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/session-harness.mjs';

// WP-05 (FC-072, FC-004). LevelupShell.open must construct a LevelupShell (not a bare ProgressionShell with no
// step descriptors), and the retired rollout modes must read as the canonical default.
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});

const { LevelupShell } = await import('../scripts/apps/progression-framework/levelup-shell.js');
const { ProgressionShell } = await import('../scripts/apps/progression-framework/shell/progression-shell.js');
const { RolloutSettings } = await import('../scripts/engine/progression/rollout-settings.js');

const stored = {};
function installSettings(user = { isGM: true }) {
  globalThis.game.user = user;
  globalThis.game.settings = {
    settings: new Map([['foundryvtt-swse.progression-rollout-mode', {}]]),
    get: (_s, k) => stored[k],
    set: async (_s, k, v) => { stored[k] = v; return v; }
  };
}

const completeActor = {
  id: 'a1', type: 'npc', name: 'Done', flags: {},
  items: [{ type: 'class', name: 'Noble', system: { level: 1 } }],
  system: { level: 1, progression: { chargenComplete: true } }
};

test('FC-072: LevelupShell.open dispatches with this = LevelupShell', async () => {
  installSettings();
  const realOpen = ProgressionShell.open;
  let seen;
  ProgressionShell.open = async function (actor, mode, options) { seen = { ctor: this, mode }; return seen; };
  try {
    stored['progression-rollout-mode'] = 'beta';
    await LevelupShell.open(completeActor, {});
  } finally { ProgressionShell.open = realOpen; }
  assert.ok(seen, 'open was reached');
  assert.equal(seen.ctor, LevelupShell);
  assert.equal(seen.mode, 'levelup');
});

test('FC-004: retired modes read as the canonical default and unified stays enabled', () => {
  installSettings();
  for (const retired of ['gm-opt-in', 'legacy-fallback', 'bogus']) {
    stored['progression-rollout-mode'] = retired;
    assert.equal(RolloutSettings.getRolloutMode(), 'beta', retired);
    assert.equal(RolloutSettings.shouldUseUnifiedProgressionByDefault(), true, retired);
  }
  for (const live of ['internal', 'beta', 'default']) {
    stored['progression-rollout-mode'] = live;
    assert.equal(RolloutSettings.getRolloutMode(), live);
  }
});

test('FC-004: stored retired mode is migrated once, by a GM only', async () => {
  installSettings({ isGM: false });
  stored['progression-rollout-mode'] = 'legacy-fallback';
  assert.equal(await RolloutSettings.migrateRetiredRolloutMode(), false);
  assert.equal(stored['progression-rollout-mode'], 'legacy-fallback');
  installSettings({ isGM: true });
  assert.equal(await RolloutSettings.migrateRetiredRolloutMode(), true);
  assert.equal(stored['progression-rollout-mode'], 'beta');
  assert.equal(await RolloutSettings.migrateRetiredRolloutMode(), false);
  stored['progression-rollout-mode'] = 'default';
  assert.equal(await RolloutSettings.migrateRetiredRolloutMode(), false);
  assert.equal(stored['progression-rollout-mode'], 'default');
});

test('FC-004: registered choices no longer offer retired modes', async () => {
  installSettings();
  let cfg;
  const prev = globalThis.game.settings;
  globalThis.game.settings = { ...prev, register: (_s, k, c) => { if (k === 'progression-rollout-mode') cfg = c; } };
  await RolloutSettings.registerSettings();
  assert.deepEqual(Object.keys(cfg.choices), ['internal', 'beta', 'default']);
});
