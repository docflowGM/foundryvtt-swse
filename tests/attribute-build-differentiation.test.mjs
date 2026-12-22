// The Attributes step offers three suggested builds (Focused / Lean Into Species, Balanced Starter, Safety Net / Patch Weaknesses). They used to
// be planned independently and could land on one identical spread: a Human got the same six scores under all three names. Real classes and species.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
const { ClassesRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/registries/classes-registry.js');
const P = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/attribute-planner.js');
const pack = (n) => fs.readFileSync(new URL(`../packs/${n}.db`, import.meta.url), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const classes = pack('classes').map((r) => ({ id: r._id, name: r.name, classSkills: r.system.class_skills ?? [] }));
ClassesRegistry.getById = (id) => classes.find((c) => c.id === id) ?? null; ClassesRegistry.getByName = (n) => classes.find((c) => c.name === n) ?? null;

const KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const BASE = ['Jedi', 'Noble', 'Scout', 'Scoundrel', 'Soldier'];
const COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 6, 15: 8, 16: 10, 17: 13, 18: 16 };
const spread = (b) => KEYS.map((k) => b.baseScores[k]).join(',');
const input = (className, abilityScores = {}) => ({ selectedClass: { name: className }, species: { name: 'x', abilityScores } });
const SPREADS = [{}, { dex: 2, con: -2 }, { cha: 2, wis: -2 }, { str: 4, con: 2, dex: -2, wis: -2, cha: -2 }, { dex: 2, int: -2 }, { wis: 2 }, { con: -2 }, { str: 2, dex: -2, wis: -2, cha: 2 }];

test('a Human of any base class is offered three different spreads, by point buy and by array', () => {
  for (const c of BASE) for (const opts of [{ method: 'point-buy', pool: 21 }, { method: 'point-buy', pool: 25 }, { method: 'point-buy', pool: 32 }, { method: 'standard', values: [15, 14, 13, 12, 10, 8] }]) {
    const builds = P.buildSuggestedAttributeBuilds({ pendingData: input(c), ...opts });
    assert.deepEqual(builds.map((b) => b.title), ['Focused Build', 'Balanced Starter', 'Safety Net Build']);
    assert.equal(new Set(builds.map(spread)).size, 3, `${c} ${opts.method} ${opts.pool ?? ''}: ${builds.map(spread).join(' | ')}`);
  }
});

test('no two cards ever show the same spread, every point buy is legal, and arrays use each value once', () => {
  const array = [15, 14, 13, 12, 10, 8];
  for (const c of BASE) for (const mods of SPREADS) {
    for (const pool of [21, 25, 28, 32]) {
      const builds = P.buildSuggestedAttributeBuilds({ pendingData: input(c, mods), method: 'point-buy', pool });
      assert.equal(new Set(builds.map(spread)).size, builds.length); assert.ok(builds.length >= 2);
      for (const b of builds) { const spent = KEYS.reduce((n, k) => n + COST[b.baseScores[k]], 0); assert.ok(spent <= pool, `${spent} > ${pool}`); assert.equal(b.pointBuySpent, spent); }
    }
    const builds = P.buildSuggestedAttributeBuilds({ pendingData: input(c, mods), method: 'standard', values: array });
    assert.equal(new Set(builds.map(spread)).size, builds.length);
    for (const b of builds) assert.deepEqual(KEYS.map((k) => b.baseScores[k]).sort((x, y) => y - x), array);
  }
});

test('the names mean something: Focused peaks at least as high as Safety Net, whose weakest score is at least as high', () => {
  for (const c of BASE) {
    const [focused, , safety] = P.buildSuggestedAttributeBuilds({ pendingData: input(c), method: 'point-buy', pool: 25 });
    const v = (b) => KEYS.map((k) => b.baseScores[k]); const total = (b) => v(b).sort((x, y) => x - y).slice(0, 3).reduce((a, x) => a + x, 0);
    assert.ok(Math.max(...v(focused)) >= Math.max(...v(safety)), `${c}: ${v(focused)} vs ${v(safety)}`);
    assert.ok(total(safety) >= total(focused), `${c}: ${v(focused)} vs ${v(safety)}`);
  }
});

test('the recommended card is exactly what Auto-Assign applies', () => {
  for (const c of BASE) for (const mods of SPREADS) {
    const pendingData = input(c, mods); const profile = P.buildAttributePlanningProfile({ pendingData });
    const card = P.buildSuggestedAttributeBuilds({ pendingData, method: 'point-buy', pool: 25 }).find((b) => b.recommended);
    assert.deepEqual(card.baseScores, P.planPointBuyAllocation(profile, 25, { style: profile.recommendedStyle }));
  }
});
