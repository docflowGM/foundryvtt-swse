// SPD-RD-001 (owner ruling 2026-12-22; Core Rulebook pp. 131-132, 140, 159): armor and heavy load reduce movement to three-quarters
// (rounded down, squares), once; heavy armor and heavy load limit running to 3x; Juggernaut (proficient) negates armor only; overloaded
// is a separate mode; carrying thresholds (Str/2)^2, Str^2 x 0.5, Str^2 kg; heavy load -10 on seven skills, Dexterity loss only overloaded.
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { EncumbranceEngine, HEAVY_LOAD_SKILLS } = await import('/systems/foundryvtt-swse/scripts/engine/encumbrance/EncumbranceEngine.js');
const { resolveMovement } = await import('/systems/foundryvtt-swse/scripts/engine/encumbrance/EncumbranceEngine.js');
const { calculateCarryingCapacity } = await import('/systems/foundryvtt-swse/scripts/utils/math-utils.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const M = await import('/systems/foundryvtt-swse/scripts/sheets/v2/context/misc-column.js');
const { computeCharacterDerived } = await import('/systems/foundryvtt-swse/scripts/actors/v2/character-actor.js');
const { formatSpeedLine } = await import('/systems/foundryvtt-swse/scripts/species/species-movement.js');

let uid = 0;
const armorItem = (name, armorType, speedPenalty, id) => ({ id: `ar${++uid}`, type: 'armor', name, flags: id ? { core: { sourceId: `Compendium.foundryvtt-swse.armor-${armorType}.Item.${id}` } } : {},
  system: { equipped: true, armorType, speedPenalty, reflexBonus: 2 } });
const gear = (kg) => ({ id: `g${++uid}`, type: 'equipment', name: `Load ${kg}`, system: { weight: kg, quantity: 1 } });
const mk = ({ speed = 6, str = 12, items = [], profs = ['light', 'medium', 'heavy'], talents = [] } = {}) => ({
  id: `spd${++uid}`, type: 'character', name: 'T', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 1, isNonheroic: false } }, ...items, ...talents.map((n) => ({ type: 'talent', name: n, id: `t${++uid}`, system: {} }))],
  system: { level: 1, size: 'medium', speed: { base: speed }, hp: { max: 20, value: 20 }, progression: {}, conditionTrack: { current: 0 },
    armorProficiency: Object.fromEntries(profs.map((p) => [p, true])),
    attributes: { str: { base: str }, dex: { base: 14 }, con: { base: 10 }, int: { base: 10 }, wis: { base: 10 }, cha: { base: 10 } }, skills: {} } });
const derive = async (a) => DerivedCalculator.computeAll(a);
const speedOf = async (a) => (await derive(a))['system.derived.speed'];

test('capacity: Strength 12 -> heavy load AT 36 kg (>=), normal lift 72 kg, strained 144 kg; both sides of each boundary', () => {
  const c = calculateCarryingCapacity(12, 'medium');
  assert.deepEqual([c.heavyThreshold, c.normalLift, c.strainedLift], [36, 72, 144]);
  const st = (kg) => EncumbranceEngine.calculateEncumbrance(mk({ items: [gear(kg)] })).state;
  assert.equal(st(35.99), 'light'); assert.equal(st(36), 'heavy', 'exactly the threshold is a heavy load');
  assert.equal(st(72), 'heavy'); assert.equal(st(72.01), 'overloaded'); assert.equal(st(144), 'overloaded'); assert.equal(st(144.01), 'beyond');
});

test('SPD-RD-002: printed size multipliers apply to all three thresholds', () => {
  const expected = { fine: 0.01, diminutive: 0.25, tiny: 0.5, small: 0.75, medium: 1, large: 2, huge: 5, gargantuan: 10, colossal: 20 };
  for (const [size, mult] of Object.entries(expected)) {
    const c = calculateCarryingCapacity(12, size);
    assert.deepEqual([c.heavyThreshold, c.normalLift, c.strainedLift].map((v) => Math.round(v * 1e6) / 1e6), [36 * mult, 72 * mult, 144 * mult].map((v) => Math.round(v * 1e6) / 1e6), size);
  }
});

test('armor: medium and heavy both three-quarters (6->4, 4->3, 8->6); a stored 2 is not applied flat; heavy limits running', async () => {
  for (const [type, base, expected] of [['medium', 6, 4], ['heavy', 6, 4], ['medium', 4, 3], ['heavy', 8, 6]]) {
    const s = await speedOf(mk({ speed: base, items: [armorItem(`${type} plate`, type, 2)] }));
    assert.equal(s.total, expected, `${type} at ${base}`); assert.equal(s.walk, expected);
  }
  assert.equal((await speedOf(mk({ items: [armorItem('m', 'medium', 2)] }))).runMultiplier, 4, 'medium armor alone: normal running');
  assert.equal((await speedOf(mk({ items: [armorItem('h', 'heavy', 2)] }))).runMultiplier, 3, 'heavy armor: 3x reduced speed');
  assert.equal((await speedOf(mk({ items: [armorItem('l', 'light', 0)] }))).total, 6, 'light armor: no restriction');
});

test('certified item rules: pressure suits -1 additional, magnetic-boot light armor flat -2, Cortosis Gauntlet exempt', async () => {
  assert.equal((await speedOf(mk({ items: [armorItem('Medium Pressure Suit', 'medium', 3, 'armor-medium-pressure-suit')] }))).total, 3);
  assert.equal((await speedOf(mk({ speed: 4, items: [armorItem('Heavy Pressure Suit', 'heavy', 3, 'armor-heavy-pressure-suit')] }))).total, 2);
  assert.equal((await speedOf(mk({ items: [armorItem('Marine Armor', 'light', 2, 'armor-marine-armor')] }))).total, 4);
  assert.equal((await speedOf(mk({ items: [armorItem('Cortosis Gauntlet', 'medium', 0, 'armor-cortosis-gauntlet')] }))).total, 6);
});

test('Juggernaut: negates the armor restriction only while proficient; never a heavy load', async () => {
  assert.equal((await speedOf(mk({ items: [armorItem('h', 'heavy', 2)], talents: ['Juggernaut'] }))).total, 6, 'proficient');
  assert.equal((await speedOf(mk({ items: [armorItem('h', 'heavy', 2)], talents: ['Juggernaut'], profs: ['light'] }))).total, 4, 'not proficient');
  assert.equal((await speedOf(mk({ items: [armorItem('Marine Armor', 'light', 2, 'armor-marine-armor')], talents: ['Juggernaut'] }))).total, 6, 'any armor: light armor printed reduction negated');
  assert.equal((await speedOf(mk({ items: [armorItem('Marine Armor', 'light', 2, 'armor-marine-armor')], talents: ['Juggernaut'], profs: [] }))).total, 4, 'not proficient with light armor');
  const both = await speedOf(mk({ items: [armorItem('h', 'heavy', 2), gear(50)], talents: ['Juggernaut'] }));
  assert.equal(both.total, 4, 'heavy load still restricts'); assert.equal(both.runMultiplier, 3);
});

test('stacking: armor + heavy load restrict once (6->4, not 6->3); provenance lists the non-stacking restriction', async () => {
  const a = mk({ items: [armorItem('Battle Armor', 'medium', 2), gear(50)] });
  const u = await derive(a);
  assert.equal(u['system.derived.speed'].total, 4);
  const misc = M.buildSpeedMiscColumn({ base: 6, total: 4, contributions: u['system.derived.speedContributions'] });
  assert.equal(misc.reconciled, true); assert.equal(misc.value, -2);
  assert.equal(misc.entries.filter((e) => e.applied === false).length, 1, 'the second restriction is shown as not stacking');
});

test('heavy load: -10 to the seven skills, no Dexterity loss, no flight, running 3x; overloaded: 1 square/round mode and Dex loss', async () => {
  const heavy = mk({ items: [gear(50)] });
  const enc = EncumbranceEngine.calculateEncumbrance(heavy);
  assert.deepEqual(enc.affectedSkills.sort(), [...HEAVY_LOAD_SKILLS].sort()); assert.equal(enc.skillPenalty, -10);
  assert.equal(enc.removeDexToReflex, false); assert.equal(enc.canFly, false); assert.equal(enc.runMultiplier, 3);
  const mods = await ModifierEngine.getAllModifiers(heavy);
  const skillMods = mods.filter((m) => String(m.sourceId).startsWith('encumbrance.') && String(m.target).startsWith('skill.'));
  assert.deepEqual(skillMods.map((m) => m.target.slice(6)).sort(), [...HEAVY_LOAD_SKILLS].sort()); assert.ok(skillMods.every((m) => m.value === -10));
  assert.ok(!mods.some((m) => String(m.sourceId).startsWith('encumbrance.') && m.type === 'dexterityLoss'), 'no Dex loss for an ordinary heavy load');
  assert.ok(!mods.some((m) => m.target === 'speed.base'), 'no duplicate speed modifier');
  const over = mk({ items: [gear(100)] });
  const s = await speedOf(over);
  assert.equal(s.overloaded, true); assert.deepEqual([s.restriction.maxSquaresPerRound, s.restriction.action], [1, 'full-round']);
  assert.equal(s.canRun, false, 'no ordinary Run while overloaded'); assert.equal(s.runMultiplier, 0); assert.equal(s.restriction.canMoveAction, false);
  const overMods = await ModifierEngine.getAllModifiers(over);
  assert.ok(overMods.some((m) => m.type === 'dexterityLoss'), 'overloaded loses Dex');
  assert.equal(overMods.filter((m) => String(m.sourceId).startsWith('encumbrance.') && m.value === -10).length, 7, 'SPD-RD-003: -10 kept while overloaded');
  const beyond = await speedOf(mk({ items: [gear(200)] }));
  assert.equal(beyond.exceedsCapacity, true); assert.equal(beyond.overloaded, false, 'over the strained limit is not a valid overloaded carry');
  assert.equal(beyond.restriction.key, 'exceeds-capacity'); assert.equal(beyond.canRun, false);
});

test('zero floor; unequipping armor restores movement; speed overrides add to the restricted total', async () => {
  assert.equal(resolveMovement(mk(), { baseSpeed: 1, encumbrance: { movementRestricted: true } }).total, 0, 'floor(0.75) = 0, no invented minimum');
  const a = mk({ items: [armorItem('h', 'heavy', 2)] });
  assert.equal((await speedOf(a)).total, 4);
  a.items.find((i) => i.type === 'armor').system.equipped = false; a._stats = { modifiedTime: ++uid }; a.id = `spd${uid}`;
  assert.equal((await speedOf(a)).total, 6);
  const fast = mk({ items: [armorItem('h', 'heavy', 2), { type: 'talent', name: 'Fleet', id: 'fl', system: { executionModel: 'PASSIVE', subType: 'DERIVED_OVERRIDE', abilityMeta: { overrides: [{ target: 'speed.base', operation: 'ADD', value: { type: 'STATIC', amount: 2 }, sourceName: 'Fleet' }] } } }] });
  const u = await derive(fast);
  assert.equal(u['system.derived.speed'].total, 6, '4 (armor) + 2 (override), not 2'); assert.equal(u['system.derived.speed'].walk, 6);
});

test('other movement modes: the same restriction applies; heavy load blocks flying; no land speed invented', async () => {
  const withModes = (extra) => { const a = mk(extra); a.system.speciesMovement = { walk: 6, swim: 8, fly: 12, climb: 4 }; return a; };
  const armored = await speedOf(withModes({ items: [armorItem('m', 'medium', 2)] }));
  assert.deepEqual(armored.altModes, { swim: 6, fly: 9, climb: 3 }); assert.deepEqual(armored.altModesBase, { swim: 8, fly: 12, climb: 4 });
  const loaded = await speedOf(withModes({ items: [gear(50)] }));
  assert.equal(loaded.altModes.fly, undefined); assert.match(loaded.blockedModes.fly, /cannot fly/); assert.equal(loaded.altModes.swim, 6);
  const both = await speedOf(withModes({ items: [armorItem('m', 'medium', 2), gear(50)] }));
  assert.equal(both.altModes.swim, 6, 'applied once, not 8 -> 6 -> 4');
  assert.deepEqual(resolveMovement(mk(), { baseSpeed: 6, encumbrance: {}, modes: {} }).modes, {});
  const noLand = mk(); noLand.system.speciesLandSpeedUnspecified = true; noLand.system.speciesMovement = { fly: 6 };
  assert.equal((await derive(noLand))['system.derived.speed'], undefined, 'species with no printed land speed: walk speed not invented');
});

test('SPD-LIM-001: species with no printed land speed get the same reductions on their printed modes (synchronous mirror)', () => {
  const noLand = (extra) => { const a = mk(extra); a.system.speciesLandSpeedUnspecified = true; a.system.speciesMovement = { fly: 6, swim: 10 }; a.system.derived = {}; return a; };
  const mirror = (a) => { computeCharacterDerived(a, a.system); return a.system.derived.speed; };
  const plain = mirror(noLand());
  assert.deepEqual(plain.modes, { fly: 6, swim: 10 }); assert.equal(plain.walk, null, 'no land speed invented'); assert.equal(plain.mode, 'fly');
  const armored = mirror(noLand({ items: [armorItem('m', 'medium', 2)] }));
  assert.deepEqual(armored.modes, { fly: 4, swim: 7 }); assert.deepEqual(armored.modesBase, { fly: 6, swim: 10 });
  assert.equal(formatSpeedLine(armored), 'Fly 4 sq (from 6), Swim 7 sq (from 10)');
  const loaded = mirror(noLand({ items: [gear(50)] }));
  assert.equal(loaded.modes.fly, undefined); assert.equal(loaded.modes.swim, 7); assert.equal(loaded.mode, 'swim', 'primary mode moves off the blocked fly mode');
  assert.match(formatSpeedLine(loaded), /Fly blocked \(heavy load: cannot fly\)/);
  assert.equal(mirror(noLand({ items: [armorItem('m', 'medium', 2), gear(50)] })).modes.swim, 7, 'armor + load applied once, not 10 -> 7 -> 5');
  assert.deepEqual(mirror(noLand({ items: [armorItem('h', 'heavy', 2)], talents: ['Juggernaut'] })).modes, { fly: 6, swim: 10 }, 'Juggernaut (proficient)');
  const over = mirror(noLand({ items: [gear(100)] }));
  assert.equal(over.canRun, false); assert.equal(over.restriction.key, 'overloaded');
  // DerivedCalculator still leaves these species alone (the mirror is the single writer).
});

test('SPD-RD-004: Fly (hover) is flight; independent hover is not; Jump-based gliding keeps -10; overloaded blocks every mode', async () => {
  const withModes = (movement, extra) => { const a = mk(extra); a.system.speciesMovement = movement; return a; };
  // "Fly 6 squares (hover)" (Celegian / Toydarian record shape): hover alongside fly is the fly speed's flight type.
  const celegian = await speedOf(withModes({ walk: 6, swim: 10, fly: 6, hover: 6 }, { items: [gear(50)] }));
  assert.equal(celegian.altModes.fly, undefined); assert.equal(celegian.altModes.hover, undefined, 'the duplicate hover entry cannot bypass the prohibition');
  assert.match(celegian.blockedModes.hover, /flight type/); assert.equal(celegian.altModes.swim, 7); assert.equal(celegian.canFly, false);
  // Independent hovering locomotion (no fly speed): reduced to three-quarters, still usable while flight is prohibited.
  const hover = await speedOf(withModes({ walk: 6, hover: 6 }, { items: [gear(50)] }));
  assert.equal(hover.altModes.hover, 4); assert.equal(hover.blockedModes.hover, undefined); assert.equal(hover.canFly, false);
  // A glide speed alongside fly uses the fly speed (blocked); a glide speed on its own is reduced, not blocked.
  assert.equal((await speedOf(withModes({ walk: 6, fly: 8, glide: 8 }, { items: [gear(50)] }))).altModes.glide, undefined);
  assert.equal((await speedOf(withModes({ walk: 6, glide: 8 }, { items: [gear(50)] }))).altModes.glide, 6);
  // Unloaded, every mode is available (no false blocking).
  assert.deepEqual((await speedOf(withModes({ walk: 6, fly: 6, hover: 6 }))).altModes, { fly: 6, hover: 6 });
  // Jump-based gliding (e.g. the Strill) is a Jump check: the heavy-load -10 Jump penalty reaches it through the skill modifiers.
  const jumpMods = (await ModifierEngine.getAllModifiers(mk({ items: [gear(50)] }))).filter((m) => m.target === 'skill.jump' && String(m.sourceId).startsWith('encumbrance.'));
  assert.deepEqual(jumpMods.map((m) => m.value), [-10]);
  // Overloaded / over capacity: no ordinary move in any mode, independent hover included.
  const over = await speedOf(withModes({ walk: 6, hover: 6, swim: 8 }, { items: [gear(100)] }));
  assert.deepEqual(over.altModes, {}); assert.match(over.blockedModes.hover, /overloaded/); assert.match(over.blockedModes.swim, /overloaded/);
  const beyond = await speedOf(withModes({ walk: 6, hover: 6 }, { items: [gear(200)] }));
  assert.match(beyond.blockedModes.hover, /exceeds carrying capacity/);
});

test('SPD-RD-004 data contract: every shipped species hover/glide speed is recorded alongside a fly speed (its flight type)', async () => {
  const fs = await import('node:fs');
  const rows = [];
  for (const [name, rec] of Object.entries(JSON.parse(fs.readFileSync('data/species-canonical-stats.json', 'utf8')))) rows.push([`canonical-stats ${name}`, rec?.movement]);
  for (const line of fs.readFileSync('packs/species.db', 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(line); rows.push([`pack ${r.name}`, r.system?.movement]); }
  const independent = rows.filter(([, mv]) => mv && ['hover', 'glide'].some((k) => typeof mv[k] === 'number') && typeof mv.fly !== 'number');
  assert.deepEqual(independent.map(([n]) => n), [], 'a species hover/glide without fly would be read as independent locomotion: confirm its published classification first');
  assert.ok(rows.some(([, mv]) => typeof mv?.hover === 'number'), 'the Fly (hover) records exist and are covered by the rule');
});
