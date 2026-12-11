// Read-only, dependency-free gate for the 99-NPC local identity and evidence crosswalk.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const ledger = JSON.parse(fs.readFileSync(new URL('./Threats_99_Historical_Reconciliation_20261211.json', import.meta.url), 'utf8'));
const records = ledger.records;
assert.equal(records.length,99);
assert.equal(new Set(records.map(x=>x.name+'|'+x.printedPage)).size,99);
assert.equal(records.filter(x=>x.historicalDec08).length,44);
assert.equal(records.filter(x=>x.newDec11).length,48);
assert.equal(records.filter(x=>x.historicalDec08&&x.newDec11).length,25);
assert.equal(records.filter(x=>x.historicalDec08||x.newDec11).length,67);
assert.equal(records.filter(x=>!x.historicalDec08&&!x.newDec11).length,32);
assert.equal(records.filter(x=>x.currentTemplatePreflightStatus?.startsWith('UNIQUE_NAME_AND_LEVEL_CANDIDATE')).length,79);
assert.equal(records.filter(x=>x.currentTemplatePreflightStatus==='SAME_NAME_BUT_LEVEL_MISMATCH__DO_NOT_AUTO_BIND').length,6);
assert.equal(records.filter(x=>!x.currentTemplatePreflightStatus?.startsWith('UNIQUE_NAME_AND_LEVEL_CANDIDATE')&&x.currentTemplatePreflightStatus!=='SAME_NAME_BUT_LEVEL_MISMATCH__DO_NOT_AUTO_BIND').length,14);
assert(records.every(x=>x.v2ActorCertified===false&&x.v2GrantInstancesCertified===false));
console.log('Threats 99 reconciliation: 11 offline evidence assertions passed; zero V2 actor certifications');
