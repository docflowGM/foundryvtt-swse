"""Purely offline Core 26 inventory and canonical-schema staging contracts."""
import copy
import hashlib
import json
import pathlib
import subprocess
import tempfile
import unittest

ROOT=pathlib.Path(__file__).resolve().parents[1]
PLAN=json.loads((ROOT/'data/CORE26_COMBAT_OWNERSHIP_PLAN.json').read_text())
TOOL=ROOT/'tools/stage_core26_canonical_inventory.mjs'
BUILDER=ROOT/'tools/build_core26_inventory_plan.py'

def pack_content(rows):return ''.join(json.dumps(x,separators=(',',':'))+'\n' for x in rows)

class CombatOwnershipContracts(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.td=tempfile.TemporaryDirectory(prefix='core26gate07-')
  cls.base=pathlib.Path(cls.td.name)
  cls.repo=cls.base/'repo';(cls.repo/'packs').mkdir(parents=True)
  cls.out=cls.base/'stage'
  catalogs={name:[] for name in ('weapons','armor','equipment')}
  catalog_names={k:sorted({i['catalogName'] for a in PLAN['actors'] for i in a['plannedPhysicalInventory'] if i['catalogPack']==k}) for k in catalogs}
  canonical_ids={(i['catalogPack'],i['catalogName']):i['exactCanonicalItemId'] for a in PLAN['actors'] for i in a['plannedPhysicalInventory']}
  for cat,names in catalog_names.items():
   for idx,name in enumerate(names):
    itm={'_id':canonical_ids[(cat,name)],'name':name,'type':{'weapons':'weapon','armor':'armor','equipment':'equipment'}[cat],
         'system':{'schemaVersion':2,'description':{'value':'canonical'},'equipped':False,'damage':'1d6',
                   'ammunition':{'type':'none','current':0,'max':0},'reflexBonus':5,'defenseBonus':5,
                   'defense':{'reflexBonus':5,'fortBonus':0},'equippable':{'equipped':False}}}
    if cat=='equipment':itm['system']['quantity']=1
    if name=='Missile Launcher':itm['system']['ammunition']={'type':'missile-magazine','current':4,'max':4}
    catalogs[cat].append(itm)
   (cls.repo/'packs'/f'{cat}.db').write_text(pack_content(catalogs[cat]))
  actors={'heroic':[],'nonheroic':[]}
  cls.original_system={}
  for p in PLAN['actors']:
   name=p['existingActorName'];actor={'_id':p['existingActorId'],'name':name,'type':'npc',
    'system':{'level':10,'hp':{'max':25},'npcProfile':{'sourceAuthority':'statblock'}},
    'items':[{'_id':f'feat-{p["existingActorId"]}','name':'KEEP EXISTING FEAT','type':'feat','system':{'choiceMeta':{'required':True}},'flags':{}},
             {'_id':f'talent-{p["existingActorId"]}','name':'KEEP EXISTING TALENT','type':'talent','system':{'benefit':'canonical-authority-not-this-audit'},'flags':{}}],
    'flags':{'foundryvtt-swse':{'source':'book'}}}
   cls.original_system[actor['_id']]=copy.deepcopy(actor['system'])
   if name=='Darth Vader':
    actor['items'].append({'_id':'vader-double-attack','name':'Double Attack','type':'feat','system':{'choiceMeta':{'required':True},'selectedChoice':'lightsabers'},'flags':{'core':{'sourceId':'Compendium.foundryvtt-swse.feats.357807a5ceb77203'}}})
    for n in range(4):
     actor['items'].append({'_id':f'darth-saber-{n}','name':'Lightsaber (with Rapid Strike)' if n%2 else 'Lightsaber',
      'type':'weapon','system':{'damage':'2d8+17'},'flags':{'core':{'sourceId':'Compendium.foundryvtt-swse.weapons.weapon-lightsaber'},'foundryvtt-swse':{'npc':{'useFlat':True,'flatAttackBonus':23-n,'flatDamageFormula':'2d8+17'}}}})
   if name=='Chewbacca':
    for n in range(2):
     actor['items'].append({'_id':f'chewie-unarmed-{n}','name':'Unarmed (with Powerful Charge)' if n else 'Unarmed',
      'type':'weapon','system':{'damage':'1d6+9'},'flags':{'foundryvtt-swse':{'placeholder':True,'npc':{'flatAttackBonus':11+n}}}})
   if name=='General Grievous':
    actor['items'].append({'_id':'grievous-test-species-natural','name':'Talons','type':'weapon',
      'system':{'source':'species-natural-weapon','damage':'1d4'},
      'flags':{'foundryvtt-swse':{'isNaturalWeapon':True,'speciesGranted':True,'speciesGrantKey':'grievous-talons'}}})
   actors[p['actorPack']].append(actor)
  for cat,records in actors.items():(cls.repo/'packs'/f'{cat}.db').write_text(pack_content(records))
  cls.input_hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (cls.repo/'packs').iterdir()}
  cls.actors=actors

 @classmethod
 def tearDownClass(cls):cls.td.cleanup()

 def run_script(self,*args,ok=True):
  r=subprocess.run(['node',str(TOOL),'--repo',str(self.repo),*args],capture_output=True,text=True)
  if ok:self.assertEqual(r.returncode,0,r.stderr)
  else:self.assertNotEqual(r.returncode,0,r.stdout)
  return r

 def test_01_26_actors_unique(self):
  self.assertEqual(len(PLAN['actors']),26)
  self.assertEqual(len({a['existingActorId'] for a in PLAN['actors']}),26)

 def test_02_core_plan_has_no_unnamed_canonical_weapon(self):
  for a in PLAN['actors']:
   for item in a['plannedPhysicalInventory']:
    self.assertIn(item['catalogPack'],('weapons','armor','equipment'))
    self.assertTrue(item['catalogName'])

 def test_03_vader_one_physical_saber(self):
  a=next(x for x in PLAN['actors'] if x['existingActorName']=='Darth Vader')
  self.assertEqual(sum(i['catalogName']=='Lightsaber' for i in a['plannedPhysicalInventory']),1)

 def test_04_grievous_four_lightsabers(self):
  a=next(x for x in PLAN['actors'] if x['existingActorName']=='General Grievous')
  self.assertEqual(sum(i['catalogName']=='Lightsaber' for i in a['plannedPhysicalInventory']),4)
  self.assertTrue(any('UNIQUE_ARMOR_SCHEMA_REVIEW'==x['classification'] for x in a['sourceNotes']))

 def test_05_boba_five_shots_one_flamethrower_four_grenades(self):
  a=next(x for x in PLAN['actors'] if x['existingActorName']=='Boba Fett')
  n=lambda name:sum(i['catalogName']==name for i in a['plannedPhysicalInventory'])
  self.assertEqual(n('Flamethrower'),1)
  self.assertEqual(n('Grenade, Stun'),4)
  self.assertEqual(n('Grenade Launcher'),1)
  self.assertEqual(n('Jet Pack'),1)

 def test_06_nested_medpac_materialized(self):
  a=next(x for x in PLAN['actors'] if x['existingActorName']=='Darth Vader')
  self.assertEqual(sum(i['catalogName']=='Medpac' for i in a['plannedPhysicalInventory']),1)
  self.assertEqual(sum(i['catalogName']=='Utility Belt' for i in a['plannedPhysicalInventory']),1)

 def test_07_han_scope_as_equipment_not_weapon(self):
  a=next(x for x in PLAN['actors'] if x['existingActorName']=='Han Solo')
  self.assertEqual(sum(i['catalogName']=='Targeting Scope, Standard' and i['category']=='equipment' for i in a['plannedPhysicalInventory']),1)

 def test_08_test_fixture_stage_succeeds(self):
  r=self.run_script('--fixture','--output',str(self.out))
  o=json.loads(r.stdout)
  self.assertEqual(o['counts']['actors'],26)
  self.assertEqual(o['counts']['weaponItems'],PLAN['counts']['weapons'])
  self.assertTrue(o['incompleteSourceClaims'])
  self.assertEqual(o['status'],'STAGED_FOR_REVIEW_NOT_APPROVED')

 def test_09_nonweapon_items_unchanged(self):
  for cat in ('heroic','nonheroic'):
   staged=[json.loads(x) for x in (self.out/'packs'/f'{cat}.db').read_text().splitlines()]
   before={x['_id']:x for x in self.actors[cat]}
   for actor in staged:
    original=before[actor['_id']]
    self.assertEqual(actor['system'],original['system'])
    for kind in ('feat','talent'):
     self.assertEqual([x for x in actor['items'] if x['type']==kind],[x for x in original['items'] if x['type']==kind])

 def test_10_canonical_weapon_items_have_catalog_source(self):
  for cat in ('heroic','nonheroic'):
   staged=[json.loads(x) for x in (self.out/'packs'/f'{cat}.db').read_text().splitlines()]
   for actor in staged:
    for itm in actor['items']:
     if itm['flags'].get('foundryvtt-swse',{}).get('core26Inventory',{}).get('category')=='weapon':
      self.assertEqual(itm['type'],'weapon')
      self.assertIn('schemaVersion',itm['system'])
      self.assertTrue(itm['flags']['core']['sourceId'].startswith('Compendium.foundryvtt-swse.weapons.'))

 def test_11_natural_synthetic_not_cloned(self):
  xs=[json.loads(x) for x in (self.out/'packs'/'heroic.db').read_text().splitlines()]
  c=next(x for x in xs if x['name']=='Chewbacca')
  naturals=[i for i in c['items'] if i['name'].lower().startswith('unarmed')]
  self.assertEqual(len(naturals),0, 'Unarmed is virtual and must not be owned')
  self.assertNotIn('originalAttackProfiles',c['flags']['foundryvtt-swse']['core26InventoryStage'])

 def test_12_variant_item_removed_and_no_attack_profiles_embedded(self):
  xs=[json.loads(x) for x in (self.out/'packs'/'heroic.db').read_text().splitlines()]
  d=next(x for x in xs if x['name']=='Darth Vader')
  self.assertEqual(sum(i['name']=='Lightsaber' for i in d['items']),1)
  metadata=d['flags']['foundryvtt-swse']['core26InventoryStage']
  self.assertEqual(metadata['removedLegacyAttackItemCount'],4)
  self.assertTrue(metadata['noStoredAttackVariants'])
  self.assertNotIn('originalAttackProfiles',metadata)

 def test_12b_canonical_weapons_have_no_printed_override(self):
  for cat in ('heroic','nonheroic'):
   staged=[json.loads(x) for x in (self.out/'packs'/f'{cat}.db').read_text().splitlines()]
   for actor in staged:
    for i in actor['items']:
     if not i.get('flags',{}).get('foundryvtt-swse',{}).get('core26Inventory',{}):continue
     if i['type']!='weapon':continue
     self.assertNotIn('npc',i.get('flags',{}).get('foundryvtt-swse',{}))
     self.assertFalse(i.get('flags',{}).get('foundryvtt-swse',{}).get('placeholder',False))
     self.assertIn('ammunition',i['system'])

 def test_12c_genuine_species_natural_weapon_preserved(self):
  xs=[json.loads(x) for x in (self.out/'packs'/'heroic.db').read_text().splitlines()]
  a=next(x for x in xs if x['name']=='General Grievous')
  naturals=[i for i in a['items'] if i['flags'].get('foundryvtt-swse',{}).get('isNaturalWeapon')]
  self.assertEqual([i['_id'] for i in naturals],['grievous-test-species-natural'])

 def test_12d_staged_packs_idempotent(self):
  first={f: (self.out/'packs'/f).read_bytes() for f in ('heroic.db','nonheroic.db')}
  # Use a detached copy of staged output and trusted fixture catalog bytes.
  repo=self.base/'second-repo';(repo/'packs').mkdir(parents=True,exist_ok=True)
  for f in ('weapons.db','armor.db','equipment.db'):
   (repo/'packs'/f).write_bytes((self.repo/'packs'/f).read_bytes())
  for f,bs in first.items():
   (repo/'packs'/f).write_bytes(bs)
  target=self.base/'second-stage'
  r=subprocess.run(['node',str(TOOL),'--repo',str(repo),'--fixture','--output',str(target)],capture_output=True,text=True)
  self.assertEqual(r.returncode,0,r.stderr)
  for f,bs in first.items():
   self.assertEqual(bs,(target/'packs'/f).read_bytes(),f+' must be idempotent')

 def test_12e_no_stored_attack_actions(self):
  for cat in ('heroic','nonheroic'):
   staged=[json.loads(x) for x in (self.out/'packs'/f'{cat}.db').read_text().splitlines()]
   for actor in staged:
    meta=actor['flags']['foundryvtt-swse']['core26InventoryStage']
    self.assertTrue(meta['noStoredAttackVariants'])
    self.assertNotIn('originalAttackProfiles',meta)
    for i in actor['items']:
     if i['type']!='weapon':continue
     self.assertNotIn('with Double Attack',i['name'])
     self.assertNotIn('with Rapid Strike',i['name'])
     self.assertNotIn('with Triple Attack',i['name'])
     self.assertNotIn('with Rapid Shot',i['name'])

 def test_12f_double_attack_feat_is_kept_but_not_a_separate_weapon(self):
  xs=[json.loads(x) for x in (self.out/'packs'/'heroic.db').read_text().splitlines()]
  v=next(x for x in xs if x['name']=='Darth Vader')
  self.assertEqual(len([i for i in v['items'] if i['name']=='Double Attack' and i['type']=='feat']),1)
  self.assertEqual(len([i for i in v['items'] if i['name']=='Lightsaber' and i['type']=='weapon']),1)
  self.assertFalse(any(i['type']=='weapon' and 'Double Attack' in i['name'] for i in v['items']))

 def test_12g_missile_ammo_canonical_not_duplicate_item(self):
  for name in ('Boba Fett','ARC Trooper'):
   cat='heroic' if name=='Boba Fett' else 'nonheroic'
   staged=[json.loads(x) for x in (self.out/'packs'/f'{cat}.db').read_text().splitlines()]
   actor=next(a for a in staged if a['name']==name)
   launcher=[i for i in actor['items'] if i['type']=='weapon' and i['name']=='Missile Launcher']
   self.assertEqual(len(launcher),1)
   self.assertEqual(launcher[0]['system']['ammunition'],{'type':'missile-magazine','current':4,'max':4})
   self.assertEqual(len([i for i in actor['items'] if i['name']=='Missile']),0)

 def test_12h_missing_missile_ammo_schema_fail_closed(self):
  p=self.repo/'packs'/'weapons.db';old=p.read_bytes()
  try:
   records=[json.loads(x) for x in p.read_text().splitlines()]
   for i in records:
    if i['name']=='Missile Launcher':i['system']['ammunition']={'type':'none','current':0,'max':0}
   p.write_text(pack_content(records))
   r=self.run_script('--fixture','--dry-run',ok=False)
   self.assertIn('MISSILE_LAUNCHER_CANONICAL_AMMO_DRIFT',r.stderr)
  finally:p.write_bytes(old)

 def test_13_repo_snapshot_unchanged(self):
  for p in (self.repo/'packs').iterdir():
   self.assertEqual(self.input_hashes[p.name],hashlib.sha256(p.read_bytes()).hexdigest())

 def test_14_output_inside_source_blocked(self):
  r=self.run_script('--fixture','--output',str(self.repo/'staged'),ok=False)
  self.assertIn('OUTPUT_MUST_NOT_BE_IN_REPOSITORY',r.stderr)

 def test_15_real_pin_is_required(self):
  r=self.run_script('--dry-run',ok=False)
  self.assertIn('UNEXPECTED_REPO_SNAPSHOT',r.stderr)

 def test_16_catalog_missing_fail_closed(self):
  p=self.repo/'packs'/'weapons.db';old=p.read_bytes()
  try:
   lines=p.read_text().splitlines();rows=[json.loads(s) for s in lines];rows=[i for i in rows if i['name']!='Blaster Pistol'];p.write_text(pack_content(rows))
   r=self.run_script('--fixture','--dry-run',ok=False)
   self.assertIn('NONUNIQUE_OR_MISSING_CANONICAL_ITEM',r.stderr)
  finally:p.write_bytes(old)

 def test_17_determinism(self):
  r=self.run_script('--fixture','--dry-run');one=json.loads(r.stdout)
  s=self.run_script('--fixture','--dry-run');two=json.loads(s.stdout)
  self.assertEqual(one,two)

if __name__=='__main__':unittest.main(verbosity=2)
