import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {
  planQuickSabotage, executeQuickSabotage,
} from '../scripts/engine/progression/utils/saboteur-quick-sabotage.js';
import {
  canMasterSaboteurReroll, rollMasterSaboteurMechanicsCheck,
  masterSaboteurRerollSummary,
} from '../scripts/engine/combat/class-master-saboteur-reroll.js';
import {ActionEngine} from '../scripts/engine/combat/action/action-engine-v2.js';

// Skill Engine cutover stage 6: the unimported scripts/skills/skill-uses.js these tests used to read is retired (every application is accounted
// for in docs/audits/skill-engine-skill-data-ledger.md). The production contracts are asserted on the live dispatcher and the RollCore check.
const source=fs.readFileSync(new URL('../scripts/utils/skill-use-filter.js',import.meta.url),'utf8');
const rollSource=fs.readFileSync(new URL('../scripts/rolls/skills.js',import.meta.url),'utf8');
const owner=level=>({
  name:'Saboteur test actor',
  items:[{id:'class',type:'class',name:'Saboteur',system:{level}}],
  system:{skills:{mechanics:{total:8}}},
});

function integratedCheck({level=10,complexity='complex',dice=[4,18],spendFailure=0}={}){
  const actor=owner(level),plan=planQuickSabotage(actor,complexity),history=[];
  let index=0;
  const perform=async()=>{
    history.push('check-start');
    const rolled=await rollMasterSaboteurMechanicsCheck({
      actor,application:'disable-device',
      rollD20:async()=>{history.push('d20');return {total:dice[index++]};},
    });
    const dc={simple:15,tricky:20,complex:25}[complexity];
    const total=rolled.roll.total+8;
    return {
      total,success:total>=dc,springsOrFails:dc-total>=5,
      masterSaboteur:masterSaboteurRerollSummary(rolled),
      action:plan.actionLabel,
    };
  };
  return {
    actor,plan,history,
    execute:()=>executeQuickSabotage({
      actor,plan,
      spend:async(_a,type,metadata)=>{
        history.push('spend-'+type+'-'+metadata.swiftIndex);
        if(spendFailure===metadata.swiftIndex)return {committed:false,permitted:false};
        return {committed:true,rollback:async()=>{history.push('rollback-'+metadata.swiftIndex);return true;}};
      },
      perform,
    }),
  };
}

test('Saboteur 10 complex device: two swift actions, then two dice, keep better, then consequences',async()=>{
  const x=integratedCheck();
  const result=await x.execute();
  assert.deepEqual(x.history,['spend-swift-1','spend-swift-2','check-start','d20','d20']);
  assert.deepEqual(result,{
    total:26,success:true,springsOrFails:false,
    masterSaboteur:{
      source:'Saboteur — Master Saboteur',
      original:4,reroll:18,kept:'reroll',selected:18,
    },
    action:'Two Swift Actions',
  });
});

test('Saboteur 10 simple device: one swift and a Master Saboteur reroll',async()=>{
  const x=integratedCheck({complexity:'simple',dice:[19,2]});
  const result=await x.execute();
  assert.deepEqual(x.history,['spend-swift-1','check-start','d20','d20']);
  assert.equal(result.masterSaboteur.kept,'original');
  assert.equal(result.total,27);
  assert.equal(result.action,'Swift Action');
});

test('Saboteur level 8 complex device: two swift, no Master Saboteur reroll',async()=>{
  const x=integratedCheck({level:8,dice:[1,19]});
  const result=await x.execute();
  assert.deepEqual(x.history,['spend-swift-1','spend-swift-2','check-start','d20']);
  assert.equal(result.masterSaboteur,null);
  assert.equal(result.springsOrFails,true);
});

test('Saboteur level 3 normal device: no swift, no reroll',async()=>{
  const x=integratedCheck({level:3,complexity:'tricky',dice:[12,20]});
  const result=await x.execute();
  assert.deepEqual(x.history,['check-start','d20']);
  assert.equal(result.action,'Full-Round Action');
  assert.equal(result.masterSaboteur,null);
});

test('second swift expenditure refused: no die is rolled, first swift is refunded',async()=>{
  const x=integratedCheck({spendFailure:2});
  await assert.rejects(x.execute(),/not committed/);
  assert.deepEqual(x.history,['spend-swift-1','spend-swift-2','rollback-1']);
});

test('real V2 ActionEngine permits the two swift payments through ordinary conversion',()=>{
  const first=ActionEngine.consume(ActionEngine.startTurn(),{swift:1});
  assert.equal(first.allowed,true);
  assert.equal(first.consumed.swift,1);
  const second=ActionEngine.consume(first.turnState,{swift:1});
  assert.equal(second.allowed,true);
  assert.equal(second.consumed.move,1);
  assert.equal(second.turnState.remaining.standard,1);
  assert.equal(second.turnState.remaining.move,0);
  assert.equal(second.turnState.remaining.swift,0);
  // Spending two swift actions is not a free special action: the second
  // consumes the move action, preserving canonical downgrade semantics.
  const strict={remaining:{standard:0,move:0,swift:1},degraded:{standard:0,move:0,swift:0},fullRoundUsed:false};
  const spent=ActionEngine.consume(strict,{swift:1});
  assert.equal(spent.allowed,true);
  const denied=ActionEngine.consume(spent.turnState,{swift:1});
  assert.equal(denied.allowed,false);
});

test('Master Saboteur applies to explosives; Quick Sabotage does not',()=>{
  const a=owner(10);
  assert.equal(canMasterSaboteurReroll(a,'handle-explosives'),true);
  assert.equal(fs.existsSync(new URL('../scripts/skills/skill-uses.js',import.meta.url)),false,'legacy skill-uses.js retired');
  // Master Saboteur keys off the identified application in the one RollCore check (handle-explosives included) ...
  assert.match(rollSource,/canMasterSaboteurReroll\(actor, saboteurUse\.application\)/);
  assert.match(rollSource,/baseDice: masterSaboteurDice \? '2d20kh1' : '1d20'/);
  // ... while Quick Sabotage is planned only for disable-device.
  assert.match(source,/saboteurApplication\?\.application === 'disable-device'\s*\?\s*planQuickSabotage/);
});

test('production Disable Device cost and reroll live in one callback with auditable order',()=>{
  const start=source.indexOf('static async rollSkillUseApplication(');
  const end=source.indexOf('static async _dispatchRestoreShieldRating(',start);
  assert.ok(start>=0&&end>start);
  const code=source.slice(start,end);
  for(const fragment of [
    'planQuickSabotage(actor, saboteurApplication.complexity)',
    'const perform = async () => {',
    'const roll = await rollSkillCheck(actor, skillKey, {',
    "actionType: quickSabotage?.quick ? 'swift'",
    'return executeQuickSabotage({',
    'spend: (owner, type, metadata) => ActionEconomyConsumption.spend(owner, type, metadata),',
    'perform,',
  ])assert.ok(code.includes(fragment),'Missing production convergence: '+fragment);
  assert.ok(code.indexOf('return executeQuickSabotage({')>code.indexOf('const perform = async () => {'));
  // The callback is handed to the cost owner, not invoked before spending.
  assert.ok(code.indexOf('return perform();')>code.indexOf('return executeQuickSabotage({'),'perform runs directly only when not quick');
  assert.match(code,/if \(quickSabotage\?\.quick\) \{\s*return executeQuickSabotage/);
  // Master Saboteur is part of the same RollCore check (one d20 expression), never a second roller.
  assert.match(rollSource,/masterSaboteur: masterSaboteurEvidence/);
});

test('both source-branch regression test suites remain available in combined branch',()=>{
  const dir=fileURLToPath(new URL('./',import.meta.url));
  assert.ok(fs.existsSync(dir+'class-phase-6f8-master-saboteur-reroll.test.mjs'));
  assert.ok(fs.existsSync(dir+'class-phase-6f10-quick-sabotage.test.mjs'));
});
