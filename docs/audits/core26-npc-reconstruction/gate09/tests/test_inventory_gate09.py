"""Gate 09 source ownership hardening; synthetic pack only, never Foundry runtime."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
BASE=json.loads((ROOT/'data/CORE26_COMBAT_OWNERSHIP_PLAN.json').read_text())
PLAN=json.loads((ROOT/'data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json').read_text())
STAGER=ROOT/'tools/stage_core26_canonical_inventory.mjs'


def write_pack(path,records):
    path.write_text(''.join(json.dumps(r,separators=(',',':'))+'\n' for r in records))

class Gate09SourceOwnershipContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory(prefix='core26gate09-')
        cls.home=Path(cls.temp.name)
        cls.repo=cls.home/'repo'
        (cls.repo/'packs').mkdir(parents=True)
        cls.output=cls.home/'output'
        catalog={cat:{} for cat in ('weapons','armor','equipment')}
        for a in PLAN['actors']:
            for claim in a['plannedPhysicalInventory']:
                cat=claim['catalogPack'];name=claim['catalogName'];id=claim['exactCanonicalItemId']
                if name in catalog[cat]:
                    assert catalog[cat][name]['_id']==id
                    continue
                catalog[cat][name]={
                    '_id':id,'name':name,'type':{'weapons':'weapon','armor':'armor','equipment':'equipment'}[cat],
                    'system':{'schemaVersion':3,'equipped':False,'equippable':{'equipped':False,'slot':None},
                              'defenseBonus':5,'reflexBonus':5,'fortBonus':2,'fortitudeBonus':2,
                              'defense':{'reflexBonus':5,'fortBonus':2,'willBonus':0},
                              'ammunition':{'type':'none','current':0,'max':0},'description':'canonical'},
                    'flags':{}
                }
                if cat=='equipment':catalog[cat][name]['system']['quantity']=1
                if name=='Missile Launcher':catalog[cat][name]['system']['ammunition']={'type':'missile-magazine','current':4,'max':4}
        for cat,entries in catalog.items():
            write_pack(cls.repo/'packs'/f'{cat}.db',list(entries.values()))
        actors={'heroic':[],'nonheroic':[]}
        for a in PLAN['actors']:
            actors[a['actorPack']].append({'_id':a['existingActorId'],'name':a['existingActorName'],'type':'npc',
                  'system':{'npcMode':'statblock','defenses':{'reflex':30}},
                  'items':[{'_id':'feat-'+a['existingActorId'],'type':'feat','name':'Existing Feat','system':{'choiceMeta':{'required':True}},'flags':{}}],
                  'flags':{}})
        for cat,records in actors.items():write_pack(cls.repo/'packs'/f'{cat}.db',records)
        cls.originals={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (cls.repo/'packs').iterdir()}
        r=cls.stage('--output',str(cls.output))
        if r.returncode:raise AssertionError(r.stderr)
        cls.report=json.loads(r.stdout)
        cls.staged=[json.loads(s) for kind in ('heroic','nonheroic') for s in (cls.output/'packs'/f'{kind}.db').read_text().splitlines()]

    @classmethod
    def tearDownClass(cls):cls.temp.cleanup()

    @classmethod
    def stage(cls,*opts):
        return subprocess.run(['node',str(STAGER),'--repo',str(cls.repo),'--fixture','--manifest',
                               str(ROOT/'data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json'),*opts],
                               capture_output=True,text=True)

    def actor(self,name):return next(a for a in self.staged if a['name']==name)

    def owned(self,actor,name):
        return [i for i in self.actor(actor)['items'] if i['name']==name]

    def test_source_plan_26_64_12_55(self):
        self.assertEqual(len(PLAN['actors']),26)
        self.assertEqual(tuple(PLAN['counts'][k] for k in ('weapons','armor','equipment')),(64,12,55))
        self.assertEqual(PLAN['counts']['equipment'],BASE['counts']['equipment']+1)
        self.assertEqual(self.report['counts']['equipmentItems'],55)

    def test_luke_ordinary_flight_suit_is_owned_equipment(self):
        suit=self.owned('Luke Skywalker','Flight Suit')
        self.assertEqual(len(suit),1)
        self.assertEqual(suit[0]['type'],'equipment')
        self.assertEqual(suit[0]['flags']['core']['sourceId'],
                         'Compendium.foundryvtt-swse.equipment.life-flight-suit')
        self.assertTrue(suit[0]['system']['equipped'])
        self.assertTrue(suit[0]['system']['equippable']['equipped'])
        self.assertEqual(self.owned('Luke Skywalker','Flight Suit, Padded'),[])

    def test_luke_fortitude_metadata_gap_is_explicit(self):
        luke=next(a for a in PLAN['actors'] if a['existingActorName']=='Luke Skywalker')
        self.assertTrue(any(x['classification']=='FLIGHT_SUIT_CANONICAL_FORTITUDE_METADATA_GAP'
                            for x in luke['sourceNotes']))
        self.assertEqual(self.report['status'],'STAGED_FOR_REVIEW_NOT_APPROVED')
        self.assertTrue(self.report['incompleteSourceClaims'])

    def test_grievous_cyborg_system_claims_not_counterfeit_battle_armor(self):
        g=next(a for a in PLAN['actors'] if a['existingActorName']=='General Grievous')
        self.assertEqual(len(g['installedDroidSystemsSourceClaims']),7)
        self.assertEqual(self.report['counts']['pendingDroidSystemClaims'],7)
        self.assertEqual(self.actor('General Grievous')['flags']['foundryvtt-swse']['core26InventoryStage']['unmaterializedDroidSystemSourceClaims'],7)
        self.assertEqual(self.owned('General Grievous','Battle Armor'),[])
        self.assertEqual(len(self.owned('General Grievous','Lightsaber')),4)

    def test_vader_source_armor_override_syncs_all_schema_mirrors(self):
        armor=self.owned('Darth Vader','Flight Suit, Armored')
        self.assertEqual(len(armor),1)
        s=armor[0]['system']
        self.assertEqual((s['defenseBonus'],s['reflexBonus'],s['defense']['reflexBonus']),(8,8,8))
        self.assertTrue(s['equipped'])
        self.assertTrue(s['equippable']['equipped'])
        self.assertEqual(s['fortBonus'],2)

    def test_eight_explicit_mount_relationship_intents(self):
        self.assertEqual(PLAN['counts']['sourceAttachmentLinks'],8)
        self.assertEqual(self.report['counts']['sourceAttachmentIntents'],8)
        for actor in self.staged:
            by_id={it['_id']:it for it in actor['items']}
            for it in actor['items']:
                relation=it['flags'].get('foundryvtt-swse',{}).get('core26Inventory',{}).get('sourceAttachment')
                if relation:self.assertIn(relation['hostClaimId'],by_id)

    def test_missing_source_attachment_host_fails_closed(self):
        modified=copy.deepcopy(PLAN)
        a=next(x for x in modified['actors'] if x['existingActorName']=='Han Solo')
        child=next(x for x in a['plannedPhysicalInventory'] if x['catalogName']=='Targeting Scope, Standard')
        child['sourceAttachment']['hostClaimId']='nonexistent'
        p=self.home/'bad_plan.json';p.write_text(json.dumps(modified))
        r=subprocess.run(['node',str(STAGER),'--repo',str(self.repo),'--fixture','--manifest',str(p),'--dry-run'],capture_output=True,text=True)
        self.assertNotEqual(r.returncode,0)
        self.assertIn('UNRESOLVED_SOURCE_ATTACHMENT',r.stderr)

    def test_input_hashes_unchanged(self):
        self.assertEqual(self.originals,{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (self.repo/'packs').iterdir()})

    def test_gate09_deterministic_builder(self):
        before=(ROOT/'data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json').read_bytes()
        r=subprocess.run(['python',str(ROOT/'tools/build_core26_gate09_plan.py')],capture_output=True,text=True)
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertEqual(before,(ROOT/'data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json').read_bytes())

if __name__=='__main__':unittest.main()
