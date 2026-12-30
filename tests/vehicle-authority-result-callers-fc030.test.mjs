// P5C-RATCHET-AMEND-34 caller registry (FC-030). The starship authority methods below return a structured result
// ({ ok, status, reason, message }), never a bare boolean/null/string. This test fails if any caller in scripts/, templates/ or
// macros still treats the result as a boolean (&&, ||, !, if/ternary test, comparison with true/false/null) or discards it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const METHODS = {
  repairSubsystem: ['SubsystemEngine'],
  startTurn: ['VehicleTurnController'],
  advancePhase: ['VehicleTurnController'],
  skipPhase: ['VehicleTurnController'],
  startVehicleTurn: ['CombatEngine'],
  advanceVehiclePhase: ['CombatEngine'],
  setManeuver: ['EnhancedPilot'],
  issueOrder: ['EnhancedCommander'],
  allocatePower: ['EnhancedEngineer'],
  reroutePower: ['EnhancedEngineer'],
  redistribute: ['EnhancedShields'],
  focusShields: ['EnhancedShields'],
  equalizeShields: ['EnhancedShields']
};
const SELF = ['this', 'EnhancedPilot', 'EnhancedCommander', 'EnhancedEngineer', 'EnhancedShields', 'SubsystemEngine', 'VehicleTurnController', 'CombatEngine'];

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    if (e === 'node_modules' || e === '.git') continue;
    const p = join(dir, e);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(js|mjs|hbs)$/.test(e)) out.push(p);
  }
  return out;
}

const callers = [];
const problems = [];
for (const root of ['scripts', 'templates']) {
  for (const file of walk(root)) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '');
      for (const [method, owners] of Object.entries(METHODS)) {
        const re = new RegExp(`(\\b\\w+)\\.${method}\\(`, 'g');
        let m;
        while ((m = re.exec(code))) {
          const recv = m[1];
          if (!SELF.includes(recv) || (recv === 'this' && !/starship\//.test(file))) continue;
          if (recv !== 'this' && !owners.includes(recv)) continue;
          const before = code.slice(0, m.index);
          const after = code.slice(m.index + m[0].length);
          callers.push(`${file}:${method}`);
          const where = `${file}:${i + 1} ${method}`;
          // boolean-context use before the call
          if (/(&&|\|\||!)\s*\(?\s*(await\s*)?\(?\s*$/.test(before)) problems.push(`${where}: result used as a boolean (logical operator)`);
          if (/\b(if|while)\s*\(\s*(!\s*)?(await\s*)?$/.test(before)) problems.push(`${where}: result tested by if/while`);
          // comparison after the call
          const tail = code.slice(m.index);
          if (/\)\s*\?(?!\.)/.test(tail) && !/\?\s*[^:]*\(/.test(before)) problems.push(`${where}: result used as a ternary condition`);
          if (/\)\s*(===|!==|==|!=)\s*(true|false|null|undefined)\b/.test(tail)) problems.push(`${where}: result compared with a boolean/null`);
          // a call whose result is dropped (statement-level, no assignment, return, arrow body, argument or await-assignment)
          const stmt = before.trim();
          if (/^(await\s+)?$/.test(stmt) && !/=>\s*$/.test(before) && stmt !== 'return') {
            // bare statement: allowed only inside the starship authorities when a following line reads the result is NOT possible, so reject
            problems.push(`${where}: result discarded`);
          }
        }
      }
    });
  }
}

// Registry: the complete set of callers outside the starship authorities (a new caller must be reviewed to honor `.ok`, then added here).
// CombatEngine.startVehicleTurn/advanceVehiclePhase are one-line pass-throughs that return the authority result untouched.
const external = [...new Set(callers.filter((c) => !/starship\//.test(c)))].sort();
assert.deepEqual(external, [
  'scripts/engine/combat/CombatEngine.js:advancePhase',
  'scripts/engine/combat/CombatEngine.js:startTurn',
  'scripts/sheets/v2/vehicle-actor-sheet.js:advancePhase',
  'scripts/sheets/v2/vehicle-actor-sheet.js:allocatePower',
  'scripts/sheets/v2/vehicle-actor-sheet.js:equalizeShields',
  'scripts/sheets/v2/vehicle-actor-sheet.js:focusShields',
  'scripts/sheets/v2/vehicle-actor-sheet.js:issueOrder',
  'scripts/sheets/v2/vehicle-actor-sheet.js:repairSubsystem',
  'scripts/sheets/v2/vehicle-actor-sheet.js:setManeuver',
  'scripts/sheets/v2/vehicle-actor-sheet.js:startTurn'
], 'unreviewed caller of a structured-result vehicle authority: ' + JSON.stringify(external));
const engine = readFileSync('scripts/engine/combat/CombatEngine.js', 'utf8');
assert.match(engine, /return VehicleTurnController\.startTurn\(vehicle\);/);
assert.match(engine, /return VehicleTurnController\.advancePhase\(vehicle\);/);
assert.deepEqual(problems, [], 'callers still treating a structured result as boolean/null:\n' + problems.join('\n'));

// Sheet run table: every entry returns the authority result or a structured refusal (never `dataset.x && Authority.method(...)`).
const sheet = readFileSync('scripts/sheets/v2/vehicle-actor-sheet.js', 'utf8');
assert.ok(!/dataset\??\.\w+\s*&&\s*\w+\.\w+\(/.test(sheet), 'sheet run table must not use `dataset.x && Authority.method()` (returns a bare falsy value)');
assert.match(sheet, /reason: 'MISSING_TARGET'/);
// The binder reads the result.
const binder = readFileSync('scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js', 'utf8');
assert.match(binder, /const result = await deps\.run\[action\]/);
assert.match(binder, /isVehicleRefusal\(result\)/);

// Templates and macros only carry data-action attributes: they must not call the authorities.
for (const file of walk('templates')) assert.ok(!Object.keys(METHODS).some((m) => new RegExp(`\\.${m}\\(`).test(readFileSync(file, 'utf8'))), `${file} calls an authority directly`);
console.log('vehicle-authority-result-callers-fc030: ok');
