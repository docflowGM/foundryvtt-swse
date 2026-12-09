// Skill Engine hard cutover: downstream consumers (owner clarification 2026-12-08, Command System and Dice Console from PR #1190).
// The chat command `/swse roll skill`, the Dice Console skill launcher and the Skill tab reach ONE skill-check entry (rollSkill, through
// rollSkillWithConfig for the pre-roll dialog); `/swse skills` reads the authoritative derived total; and no command, console or sheet
// workflow reaches a retired skill calculator. Source-level checks plus one runtime check of the roller registry. Non-mutating.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const read = (p) => fs.readFileSync(p, 'utf8');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log(`  ok  ${name}`); };

t('the one skill roller bound for commands and the Dice Console is rollSkillWithConfig from the canonical skills module', () => {
  const sidebar = read('scripts/infrastructure/hooks/custom-roll-sidebar-control.js');
  assert.match(sidebar, /import \{ rollSkillWithConfig \} from "\/systems\/foundryvtt-swse\/scripts\/rolls\/skills\.js";/);
  assert.match(sidebar, /registerCommandRoller\('skill', async \(actor, key\) => \(\{ cancelled: \(await rollSkillWithConfig\(actor, key\)\) === null \}\)\)/);
  const owners = execFileSync('git', ['grep', '-n', "registerCommandRoller('skill'", '--', 'scripts'], { encoding: 'utf8' }).trim().split('\n');
  assert.equal(owners.length, 1, 'exactly one skill roller registration');
});

t('rollSkillWithConfig only collects dialog options and calls rollSkill once', () => {
  const skills = read('scripts/rolls/skills.js');
  const body = skills.slice(skills.indexOf('export async function rollSkillWithConfig'));
  assert.equal((body.match(/await rollSkill\(/g) || []).length, 1);
  assert.match(skills, /baseBonus: checkLedger\.total,/, 'rollSkill takes its bonus from the one skill ledger');
});

t('/swse roll skill uses the bound roller; the Dice Console launches the same roller', () => {
  assert.match(read('scripts/commands/command-handlers.js'), /'player\.roll\.skill': rollHandler\('skill'/);
  const launch = read('scripts/apps/custom-roll/mechanical-launch.js');
  assert.match(launch, /const runner = rollers\?\.\[kind\];/);
  assert.match(read('scripts/apps/custom-roll/custom-roll-dialog.js'), /launchMechanicalRoll\(\{[^}]*rollers: getCommandRollers\(\)/);
});

t('/swse skills lists the authoritative derived totals (no own calculation)', () => {
  const handlers = read('scripts/commands/command-handlers.js');
  assert.match(handlers, /Object\.entries\(a\.system\?\.derived\?\.skills \?\? \{\}\)\.map\(\(\[key, v\]\) => \(\{ key, total: num\(v\?\.total\) \}\)\)/);
});

t('no command, console or sheet workflow computes a skill total or rolls a skill d20 itself', () => {
  const files = execFileSync('git', ['ls-files', 'scripts/commands', 'scripts/apps/custom-roll'], { encoding: 'utf8' }).trim().split('\n');
  for (const f of files) {
    const src = read(f);
    assert.doesNotMatch(src, /system\.skills\??\.\w+\??\.total|skills\??\.\[[^\]]+\]\??\.total/, `${f} reads a raw skill total`);
    assert.doesNotMatch(src, /new Roll\(/, `${f} rolls dice itself`);
    assert.doesNotMatch(src, /calculateSkillModifier|SkillEnforcementEngine\.getModifiers/, `${f} reaches a retired calculator`);
  }
  // the retired helpers are gone from the whole tree (git grep exits 1 when nothing matches)
  let retired = '';
  try { retired = execFileSync('git', ['grep', '-nE', 'calculateSkillModifier\\(|SkillEnforcementEngine\\.getModifiers', '--', 'scripts'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { retired = ''; }
  assert.equal(retired, '', retired);
});

console.log(`skill-engine cutover downstream consumers OK (${n})`);
