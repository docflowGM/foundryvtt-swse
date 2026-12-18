#!/usr/bin/env node
/**
 * Core Rulebook 26 NPC canonical physical-inventory stager.
 * Does NOT modify input repository. Does NOT evaluate feat/talent runtime mechanics.
 * Replaces legacy attack-variant weapon Items with canonical physical Item instances.
 * Attack variants are NEVER materialized or retained as actor attack-option data.
 * Unarmed is VIRTUAL (not an owned weapon Item); verified species-granted natural
 * weapons are preserved as canonical materialized species Items.
 * Fail closed for missing catalogs, unexpected Git blobs, actor IDs or unsafe output.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
const DIR=path.dirname(fileURLToPath(import.meta.url));
const PLAN=path.resolve(DIR,'../data/CORE26_COMBAT_OWNERSHIP_PLAN.json');
const SHAS=Object.freeze({
  'heroic.db':'6055d2a583d085d83ab93389b59e68fea529e1e6',
  'nonheroic.db':'5b2e9ce0eb4ba494a3e534e83bf8caffdbc35182',
  'weapons.db':'ca57ea50d4e18c69aad78b594df6250fc01dd303',
  'armor.db':'91f6faef6422ba0ae1ac8a1843d22b6b93e51876',
  'equipment.db':'e515f96e5d90b52f0719a37c203bf0cab97cf4a8'
});
const copy=x=>JSON.parse(JSON.stringify(x));
const sha=bytes=>crypto.createHash('sha1').update(Buffer.from(`blob ${bytes.length}\0`)).update(bytes).digest('hex');
const normalize=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
function args(argv){
 const ret={repo:null,output:null,manifest:PLAN,fixture:false,dryRun:false};
 for(let i=0;i<argv.length;i++){
  const arg=argv[i];
  if(['--repo','--output','--manifest'].includes(arg)){ret[arg.slice(2)]=argv[++i];if(!ret[arg.slice(2)])throw Error(`Empty ${arg}`);continue}
  if(arg==='--fixture'){ret.fixture=true;continue}
  if(arg==='--dry-run'){ret.dryRun=true;continue}
  throw Error('Unrecognized argument: '+arg);
 }
 if(!ret.repo)throw Error('Missing --repo');
 if(!ret.dryRun&&!ret.output)throw Error('Missing --output');
 const repo=path.resolve(ret.repo);
 if(ret.output){
  const output=path.resolve(ret.output);
  if(output===repo||output.startsWith(repo+path.sep))throw Error('OUTPUT_MUST_NOT_BE_IN_REPOSITORY');
 }
 return ret;
}
function readPack(root,filename,fixture){
 const bytes=fs.readFileSync(path.resolve(root,'packs',filename));
 if(!fixture&&sha(bytes)!==SHAS[filename])throw Error('UNEXPECTED_REPO_SNAPSHOT '+filename+' '+sha(bytes));
 const records=bytes.toString('utf8').split(/\r?\n/).filter(Boolean).map((line,n)=>{
  try{return JSON.parse(line)}catch(e){throw Error(`BAD_PACK_JSON ${filename}:${n+1} ${e.message}`)}
 });
 return records;
}
function index(pack,filename){
 const names=new Map(),ids=new Set();
 for(const item of pack){
  if(!item._id||ids.has(item._id))throw Error('DUPLICATE_CATALOG_ID '+filename+' '+item._id);
  ids.add(item._id);const key=normalize(item.name);const arr=names.get(key)||[];arr.push(item);names.set(key,arr);
 }
 return {names};
}
function findExact(ix,name,pack,expectedId){
 const items=ix.names.get(normalize(name))||[];
 if(items.length!==1)throw Error(`NONUNIQUE_OR_MISSING_CANONICAL_ITEM ${pack}:${name} (${items.length})`);
 if(items[0]._id!==expectedId)throw Error(`CANONICAL_ID_DRIFT ${pack}:${name} expected=${expectedId} got=${items[0]._id}`);
 return items[0];
}
// The V2 combat engine supplies unarmed as a virtual attack source, never an owned Item.
// Species natural weapons, unlike unarmed, are materialized by the species authority
// and must be retained ONLY when identifiable by the exact canonical grant contract.
function isSpeciesNaturalWeapon(item){
  const swse=item?.flags?.['foundryvtt-swse']||{};
  return item?.type==='weapon' && swse.isNaturalWeapon===true
    && swse.speciesGranted===true && item?.system?.source==='species-natural-weapon';
}
function isLegacyAttackOnlyWeapon(item){
  const swse=item?.flags?.['foundryvtt-swse']||{};
  return item?.type==='weapon' && !isSpeciesNaturalWeapon(item)
    && (swse.placeholder===true || swse.npc?.useFlat===true
      || Boolean(item?.flags?.core?.sourceId));
}
function materialize(spec,indexes,actorId){
 const source=findExact(indexes[spec.catalogPack],spec.catalogName,spec.catalogPack,spec.exactCanonicalItemId);
 const expectedType={weapons:'weapon',armor:'armor',equipment:'equipment'}[spec.catalogPack];
 if(source.type!==expectedType)throw Error(`INVALID_CATALOG_TYPE ${spec.catalogName} ${source.type}`);
 if(source._id===spec.sourceClaimId)throw Error('INVALID_OWNED_ID_COLLIDES_WITH_CATALOG');
 // The canonical launcher itself owns the four printed missiles. No extra
 // missile Item or attack profile is needed; do not silently accept catalog drift.
 if(spec.catalogPack==='weapons'&&spec.catalogName==='Missile Launcher'){
  const ammo=source.system?.ammunition||{};
  if(ammo.type!=='missile-magazine'||ammo.current!==4||ammo.max!==4){
    throw Error('MISSILE_LAUNCHER_CANONICAL_AMMO_DRIFT '+JSON.stringify(ammo));
  }
 }
 const owned=copy(source);owned._id=spec.sourceClaimId;
 owned.flags??={};owned.flags.core??={};
 owned.flags.core.sourceId=`Compendium.foundryvtt-swse.${spec.catalogPack}.${source._id}`;
 owned.flags['foundryvtt-swse']??={};
 owned.flags['foundryvtt-swse'].core26Inventory={
  canonicalId:source._id,sourceClause:spec.sourceClause,sourceClaimId:spec.sourceClaimId,
  sourceActorId:actorId,category:spec.category,annotations:spec.annotations,
  templateSchemaPreserved:true,sourceAuthority:'Core Rulebook + official errata',
  combatEngineOwnsAttackOptions:true
 };
 // Gate 09: printed attached/worn facts are provenance, not an invented
 // installation mutation. Source links are resolved by existing instance IDs.
 if(spec.sourceAttachment){
   owned.flags['foundryvtt-swse'].core26Inventory.sourceAttachment=copy(spec.sourceAttachment);
 }
 if(spec.wornOnImport===true){
   if(spec.catalogPack!=='equipment'||!Object.hasOwn(owned.system||{},'equipped')||
      !owned.system?.equippable||!Object.hasOwn(owned.system.equippable,'equipped'))
     throw Error('WEAR_STATE_SCHEMA_MISSING '+spec.catalogName);
   owned.system.equipped=true;
   owned.system.equippable.equipped=true;
 }
 // Equipment supports a quantity. Weapons have no quantity field in the pinned
 // canonical schema: source multiples are separate physical Item instances.
 if(spec.quantity>1){
  if(spec.catalogPack!=='equipment'||!Object.hasOwn(owned.system||{},'quantity')){
   throw Error('NONCANONICAL_QUANTITY_FIELD '+spec.catalogName);
  }
  owned.system.quantity=spec.quantity;
 }
 if(spec.category==='armor'){
  if(Object.hasOwn(owned.system||{},'equipped'))owned.system.equipped=true;
  if(owned.system?.equippable && Object.hasOwn(owned.system.equippable,'equipped'))
    owned.system.equippable.equipped=true;
  // A source-backed Vader armor override MUST update every stored canonical
  // mirror of the armor value. Otherwise V2 consumers can read 5 or 8.
  if(/^custom armor\b/i.test(spec.sourceClause)){
   if(!Object.hasOwn(owned.system,'reflexBonus')||!Object.hasOwn(owned.system,'defenseBonus') ||
      !owned.system?.defense||!Object.hasOwn(owned.system.defense,'reflexBonus'))
      throw Error('ARMOR_OVERRIDE_SCHEMA_MISSING');
   owned.system.reflexBonus=8;owned.system.defenseBonus=8;
   owned.system.defense.reflexBonus=8;
   owned.flags['foundryvtt-swse'].core26Inventory.printedArmorOverride='CUSTOM_VADER_REFLEX_PLUS_8';
  }
 }
 return owned;
}
function handleActor(actor,spec,indexes){
 const existing=actor.items||[];
 const oldWeapons=existing.filter(x=>x.type==='weapon');
 const previouslyStaged=x=>Boolean(x?.flags?.['foundryvtt-swse']?.core26Inventory);
 const keptBase=existing.filter(x=>x.type!=='weapon'
   && x?.flags?.['foundryvtt-swse']?.core26Inventory===undefined);
 const natural=oldWeapons.filter(isSpeciesNaturalWeapon);
 const legacyRemoved=[];
 for(const old of oldWeapons){
   if(isSpeciesNaturalWeapon(old)||previouslyStaged(old))continue;
   // This tool is only intended for statblock-linked attack variants and
   // placeholders. Unexpected weapons are NOT silently deleted.
   if(!isLegacyAttackOnlyWeapon(old))throw Error(`UNCLASSIFIED_OWNED_WEAPON ${spec.printedName}:${old.name}`);
   legacyRemoved.push({itemId:old._id,reason:'ATTACK_VARIANT_OR_UNARMED_NOT_PHYSICAL_INVENTORY',displayName:old.name});
 }
 const naturalKeys=new Set();
 for(const nw of natural){
   const key=nw.flags?.['foundryvtt-swse']?.speciesGrantKey || nw._id;
   if(naturalKeys.has(key))throw Error(`DUPLICATE_SPECIES_NATURAL_WEAPON ${spec.printedName}:${key}`);
   naturalKeys.add(key);
 }
 const physical=spec.plannedPhysicalInventory.map(rec=>materialize(rec,indexes,actor._id));
 // Source relationship is not the same as a completed installation. Validate
 // both ends by deterministic owned Item ID before carrying the intent.
 const byClaim=new Map(physical.map(x=>[x._id,x]));
 for(const child of physical){
   const attach=child?.flags?.['foundryvtt-swse']?.core26Inventory?.sourceAttachment;
   if(!attach)continue;
   const host=byClaim.get(attach.hostClaimId);
   if(!host||child._id===host._id)throw Error('UNRESOLVED_SOURCE_ATTACHMENT '+spec.printedName+':'+child.name);
   if(attach.relation==='armor-upgrade'&&host.type!=='armor')throw Error('INVALID_ARMOR_ATTACHMENT_HOST');
   if(['weapon-accessory','mounted-weapon'].includes(attach.relation)&&host.type!=='weapon')
      throw Error('INVALID_WEAPON_ATTACHMENT_HOST');
 }
 const newItems=[...keptBase,...natural,...physical];
 const ids=new Set();for(const i of newItems){if(!i._id||ids.has(i._id))throw Error(`DUPLICATE_OWNED_ID ${spec.printedName}:${i._id}`);ids.add(i._id)}
 // Preserve all existing canonical/non-inventory claims exactly: all feats,
 // talents, classes, Force items, and species remain untouched.
 const kinds=new Set(['feat','talent','class','species','force-power','force-secret','force-technique']);
 for(const kind of kinds){
   const before=existing.filter(i=>i.type===kind);
   const after=newItems.filter(i=>i.type===kind);
   if(JSON.stringify(before)!==JSON.stringify(after))throw Error(`NONINVENTORY_ITEM_CHANGED ${spec.printedName}:${kind}`);
 }
 actor.items=newItems;
 actor.flags??={};actor.flags['foundryvtt-swse']??={};
 actor.flags['foundryvtt-swse'].core26InventoryStage={
  policy:'physical-canonical-weapon-only; feat/talent/combat-engine-resolves-attack-options',
  sourceActorId:spec.existingActorId,sourcePage:spec.sourcePage,
  sourceAuthority:'Core Rulebook + official errata',
  removedLegacyAttackItemCount:legacyRemoved.length || actor.flags?.['foundryvtt-swse']?.core26InventoryStage?.removedLegacyAttackItemCount || 0,
  printedAttackLinesRetainedInOriginalSource:!!actor.flags?.['foundryvtt-swse']?.import?.raw,
  review:spec.sourceNotes,notRuntimeCertified:true,
  equipmentOnly:true,featsAndTalentsPreserved:true,
  noStoredAttackVariants:true,noStoredUnarmedPlaceholder:true,
  unmaterializedDroidSystemSourceClaims:spec.installedDroidSystemsSourceClaims?.length||0,
  sourceAttachmentsNotYetInstalled:spec.plannedPhysicalInventory.filter(x=>x.sourceAttachment).length
 };
 return {name:spec.printedName,id:actor._id,pack:spec.actorPack,
  removedLegacyAttackItemCount:legacyRemoved.length || actor.flags?.['foundryvtt-swse']?.core26InventoryStage?.removedLegacyAttackItemCount || 0,
  authenticSpeciesNaturalWeaponsPreserved:natural.length,
  canonicalWeaponItems:physical.filter(x=>x.type==='weapon').length,
  canonicalArmorItems:physical.filter(x=>x.type==='armor').length,
  canonicalEquipmentItems:physical.filter(x=>x.type==='equipment').length,
  removedLegacyAttackItems:legacyRemoved,
  sourceNotes:spec.sourceNotes,blockingIssues:spec.sourceNotes.filter(x=>x.severity==='blocker').length,
  pendingDroidSystemClaims:spec.installedDroidSystemsSourceClaims?.length||0,
  sourceAttachmentIntents:spec.plannedPhysicalInventory.filter(x=>x.sourceAttachment).length};
}
function run(opt){
 const manifest=JSON.parse(fs.readFileSync(opt.manifest,'utf8'));
 if(manifest.pinnedGitCommit!=='aee4ed9d8f36b4bac50b32bc1e876a86a66df44a')throw Error('UNEXPECTED_PINNED_REF');
 if(manifest.actors?.length!==26)throw Error('REQUIRES_EXACT_26_ACTORS');
 const packs=Object.fromEntries(Object.keys(SHAS).map(k=>[k,readPack(opt.repo,k,opt.fixture)]));
 const indexes={weapons:index(packs['weapons.db'],'weapons'),armor:index(packs['armor.db'],'armor'),equipment:index(packs['equipment.db'],'equipment')};
 const seen=new Set(),result=[];
 for(const spec of manifest.actors){
  if(seen.has(spec.existingActorId))throw Error('DUPLICATE_TARGET_ACTOR');seen.add(spec.existingActorId);
  const actor=packs[spec.actorPack+'.db'].find(x=>x._id===spec.existingActorId);
  if(!actor||actor.name!==spec.existingActorName)throw Error(`ACTOR_IDENTITY_MISMATCH ${spec.printedName}`);
  result.push(handleActor(actor,spec,indexes));
 }
 const counts={actors:result.length,weaponItems:result.reduce((v,x)=>v+x.canonicalWeaponItems,0),armorItems:result.reduce((v,x)=>v+x.canonicalArmorItems,0),equipmentItems:result.reduce((v,x)=>v+x.canonicalEquipmentItems,0),
    authenticSpeciesNaturalPreserved:result.reduce((v,x)=>v+x.authenticSpeciesNaturalWeaponsPreserved,0),legacyAttackItemsRemoved:result.reduce((v,x)=>v+x.removedLegacyAttackItemCount,0),blockingIssues:result.reduce((v,x)=>v+x.blockingIssues,0),
   pendingDroidSystemClaims:result.reduce((v,x)=>v+x.pendingDroidSystemClaims,0),
   sourceAttachmentIntents:result.reduce((v,x)=>v+x.sourceAttachmentIntents,0)};
 if(counts.weaponItems!==manifest.counts.weapons||counts.armorItems!==manifest.counts.armor||counts.equipmentItems!==manifest.counts.equipment)throw Error('PLAN_COUNT_DRIFT '+JSON.stringify(counts));
 const report={schema:'swse.core26.inventory-stage-report/2.0',readOnlyInput:true,repositoryEdited:false,pinnedCommit:manifest.pinnedGitCommit,
               incompleteSourceClaims:counts.blockingIssues>0,status:counts.blockingIssues>0?'STAGED_FOR_REVIEW_NOT_APPROVED':'STAGED_FOR_REVIEW',counts,actors:result};
 if(!opt.dryRun){
  fs.mkdirSync(path.join(opt.output,'packs'),{recursive:true});
  for(const k of ['heroic.db','nonheroic.db'])fs.writeFileSync(path.join(opt.output,'packs',k),packs[k].map(x=>JSON.stringify(x)).join('\n')+'\n');
  fs.writeFileSync(path.join(opt.output,'CORE26_INVENTORY_STAGE_REPORT.json'),JSON.stringify(report,null,2)+'\n');
 }
 return report;
}
try{const opt=args(process.argv.slice(2));process.stdout.write(JSON.stringify(run(opt),null,2)+'\n')}catch(e){process.stderr.write('FAIL CLOSED: '+e.message+'\n');process.exitCode=1;}
