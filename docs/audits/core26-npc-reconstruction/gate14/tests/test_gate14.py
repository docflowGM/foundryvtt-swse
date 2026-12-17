import copy
import json
import sys
import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import build_gate14 as g

class Gate14ContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records=g.parse_printed_lines()
        cls.ids=g.read_id_registry()
        cls.source=g.read_source_actors()
        cls.result=g.build(cls.ids,cls.records,cls.source)
        cls.by={a['npc']:a for a in cls.result['actors']}

    def test_all_historical_source_identities(self):
        self.assertEqual(len(self.by),26)
        self.assertEqual(set(a['sourceId'] for a in self.result['actors']),set(x['sourceId'] for x in self.source))

    def test_each_npc_printed_clause_counts_match_source_rollup(self):
        expected=[(10,11),(9,8),(8,5),(10,6),(9,5),(8,7),(12,5),(9,4),
                  (12,10),(11,10),(9,9),(10,8),(4,0),(5,0),(5,0),(7,3),
                  (4,0),(5,0),(6,0),(7,2),(7,4),(6,2),(6,4),(10,5),(6,2),(3,0)]
        actual=[(len(row['feats']),len(row['talents'])) for row in self.records]
        self.assertEqual(actual,expected)

    def test_source_ledger_clause_counts_not_materialized_counts(self):
        self.assertEqual(sum(len(x['feats']) for x in self.records),198)
        self.assertEqual(sum(len(x['talents']) for x in self.records),110)
        self.assertEqual(self.result['summary']['expectedCrosswalkFeatRowsAfterArmorSplit'],203)
        self.assertEqual(self.result['summary']['featItemInstances'],274)
        self.assertEqual(self.result['summary']['talentItemInstances'],113)

    def test_no_unresolved_identity_becomes_synthetic(self):
        wanted=[r for a in self.result['actors'] for r in a['items'] if r['sourceClause']=='Wanted Alive']
        self.assertEqual(len(wanted),1)
        self.assertIsNone(wanted[0]['canonicalId'])
        self.assertEqual(wanted[0]['acquisitionStatus'],'PRINTED_UNDEFINED_RULE')

    def test_source_choice_is_not_interchangeable_with_roleplaying_guess(self):
        for npc in ['Leia Organa (Episode VI)','Lando Calrissian (Episode VI)','Yoda (Episode III)',
                    'Emperor Palpatine (Episode III)','Boba Fett (Episode IV)']:
            values=[r for r in self.by[npc]['items'] if r['canonicalName']=='Double Attack']
            self.assertEqual(len(values),1)
            self.assertIsNone(values[0]['selectedChoice'])
            self.assertEqual(values[0]['acquisitionStatus'],'PERSISTENT_SCOPE_UNSPECIFIED')

    def test_scoped_weapon_proficiency_expands_distinct_owned_grants(self):
        vader=[r for r in self.by['Darth Vader (Episode IV)']['items'] if r['canonicalName']=='Weapon Proficiency']
        self.assertEqual([x['selectedChoice'] for x in vader],['lightsabers','simple'])
        gr=[r for r in self.by['General Grievous']['items'] if r['canonicalName']=='Weapon Proficiency']
        self.assertEqual([x['selectedChoice'] for x in gr],['lightsabers','pistols','rifles','simple'])
        self.assertEqual(len({x['ownedItemId'] for x in gr}),4)
        self.assertTrue(all(x['canonicalId']=='ecc2471ac96ec2d4' for x in gr))

    def test_armor_multi_scope_expands_exact_static_items(self):
        boba=[r for r in self.by['Boba Fett (Episode IV)']['items'] if r['canonicalName'] and r['canonicalName'].startswith('Armor Proficiency')]
        self.assertEqual(len(boba),2)
        self.assertNotEqual(boba[0]['canonicalId'],boba[1]['canonicalId'])
        self.assertEqual({x['canonicalName'] for x in boba},{'Armor Proficiency (light)','Armor Proficiency (medium)'})

    def test_multichoice_skill_focus_and_training(self):
        padme=[r['selectedChoice'] for r in self.by[next(n for n in self.by if 'Amidala' in n)]['items'] if r['canonicalName']=='Skill Focus']
        self.assertEqual(len(padme),5)
        self.assertIn('Knowledge (Bureaucracy)',padme)
        self.assertEqual(len([x for x in self.by['Imperial Officer']['items'] if x['canonicalName']=='Skill Training']),2)

    def test_repeats_are_distinct_canonical_item_instances(self):
        for npc in ['Yoda (Episode III)','Emperor Palpatine (Episode III)']:
            copies=[r for r in self.by[npc]['items'] if r['canonicalName']=='Multiattack Proficiency (lightsabers)']
            self.assertEqual(len(copies),2)
            self.assertEqual({x['canonicalId'] for x in copies},{'317400e9ea2b66c7'})
            self.assertEqual(len({x['ownedItemId'] for x in copies}),2)
        assassin=[r for r in self.by['Assassin']['items'] if r['canonicalName']=='Sneak Attack']
        self.assertEqual(len(assassin),2)

    def test_force_training_entitlements_not_fabricated(self):
        vader=[r for r in self.by['Darth Vader (Episode IV)']['items'] if r['canonicalName']=='Force Training']
        self.assertEqual(len(vader),3)
        self.assertTrue(all(r['deferredEntitlement']=='force_power_pick' and r['selectedChoice'] is None for r in vader))

    def test_source_alias_requires_review(self):
        storm=[r for r in self.by['Stormtrooper']['items'] if r['canonicalName']=='Weapon Focus']
        self.assertEqual(len(storm),1)
        self.assertIsNone(storm[0]['selectedChoice'])
        self.assertEqual(storm[0]['sourceScope'],'blaster rifles')
        self.assertEqual(storm[0]['acquisitionStatus'],'UNRECOGNIZED_WEAPON_GROUP_SCOPE')

    def test_source_not_name_overrides_duplicate_name_talents(self):
        han=[r for r in self.by['Han Solo (Episode VI)']['items'] if r['canonicalName']=='Keep It Together']
        self.assertEqual(han[0]['canonicalId'],'b7d5a1bc3d40b964')
        boba=[r for r in self.by['Boba Fett (Episode IV)']['items'] if r['canonicalName']=='Notorious']
        self.assertEqual(boba[0]['canonicalId'],'c67cbd59abd1cc53')

    def test_proposed_minion_preserves_printed_shorthand(self):
        it=[r for r in self.by['Crime Lord']['items'] if r['sourceClause']=='Minion']
        self.assertEqual(len(it),1)
        self.assertEqual(it[0]['canonicalName'],'Attract Minion')
        self.assertEqual(it[0]['acquisitionStatus'],'PRINTED_SHORTHAND_CORROBORATED_NOT_RUNTIME_CERTIFIED')

    def test_uuid_determinism_and_no_collisions(self):
        again=g.build(self.ids,self.records,self.source)
        x=[r['ownedItemId'] for a in self.result['actors'] for r in a['items']]
        y=[r['ownedItemId'] for a in again['actors'] for r in a['items']]
        self.assertEqual(x,y)
        self.assertEqual(len(x),len(set(x)))

    def test_does_not_mutate_readonly_sources(self):
        before=json.dumps(self.source,sort_keys=True)
        g.build(self.ids,self.records,self.source)
        self.assertEqual(json.dumps(self.source,sort_keys=True),before)

    def test_canonical_clone_keeps_full_schema(self):
        cats={'F':{},'T':{}}
        for (kind,_),ref in self.ids.items():
            cats[kind][ref['canonicalId']]={'_id':ref['canonicalId'],'name':ref['catalogName'],
                'type':'feat' if kind=='F' else 'talent',
                'system':{'abilityMeta':{'sentinel':True},'description':{'value':'KEEP'},'choiceMeta':{'required':True}},
                'effects':[{'label':'Keep this real effect'}], 'flags':{'core':{'old':'KEEP'}}}
        before=json.dumps(cats,sort_keys=True)
        result=g.build(self.ids,self.records,self.source,cats)
        self.assertEqual(json.dumps(cats,sort_keys=True),before)
        self.assertTrue(result['summary']['catalogHydrated'])
        vader=next(a for a in result['actors'] if a['npc']=='Darth Vader (Episode IV)')
        focus=next(x for x in vader['items'] if x['canonicalName']=='Skill Focus')
        owned=focus['previewOwnedItem']
        self.assertEqual(owned['effects'][0]['label'],'Keep this real effect')
        self.assertEqual(owned['system']['selectedChoice'],'Use the Force')
        self.assertEqual(owned['system']['choiceResolved'],True)
        self.assertEqual(owned['system']['abilityMeta']['sentinel'],True)
        self.assertTrue(owned['flags']['core']['sourceId'].startswith('Compendium.foundryvtt-swse.feats.'))
        yoda=next(a for a in result['actors'] if a['npc']=='Yoda (Episode III)')
        m=[r['previewOwnedItem'] for r in yoda['items'] if r['canonicalName']=='Multiattack Proficiency (lightsabers)']
        self.assertEqual(len(m),2)
        self.assertFalse(any('selectedChoice' in item['system'] for item in m))
        self.assertEqual([item['system']['repeatableRank'] for item in m],[1,2])
        self.assertTrue(all(item['flags']['foundryvtt-swse']['progression']['repeatableRank']==i+1 for i,item in enumerate(m)))

    def test_nested_exotic_choice_is_source_backed_and_not_auto_certified(self):
        boba=next(r for r in self.by['Boba Fett (Episode IV)']['items'] if r['canonicalName']=='Exotic Weapon Proficiency')
        self.assertEqual(boba['sourceScope'],'flamethrower')
        self.assertEqual(boba['selectedChoice'],{'group':'exotic','category':'ranged','weapon':'Flamethrower'})
        self.assertEqual(boba['acquisitionStatus'],'EXOTIC_NESTED_CHOICE_CONSUMER_REVIEW')

    def test_pinned_checkout_required_for_catalog_hydration(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaisesRegex(ValueError,'MISSING_PINNED_CHOICE_REGISTRY'):
                g.checked_catalogs(Path(d))

    def test_canonical_id_drift_fails_closed(self):
        cats={'F':{},'T':{}}
        for (kind,_),ref in self.ids.items():
            cats[kind][ref['canonicalId']]={'_id':ref['canonicalId'],'name':ref['catalogName'],
                'type':'feat' if kind=='F' else 'talent','system':{}}
        cats['F']['1592aaedf4b6e40a']['name']='Totally Different Feat'
        with self.assertRaisesRegex(ValueError,'CANONICAL_ID_NAME_TYPE_DRIFT'):
            g.build(self.ids,self.records,self.source,cats)

    def test_consolidated_gate12_gate14_join(self):
        a=json.loads((ROOT/'output/CORE26_GATE14_MASTER_OWNERSHIP_STATUS.json').read_text(encoding='utf8'))
        self.assertEqual(len(a['actors']),26)
        self.assertEqual(a['summary']['featIntents'],274)
        self.assertEqual(a['summary']['talentClaims'],113)
        self.assertEqual(a['summary']['blockingFeatureInstances'],10)
        self.assertEqual(a['summary']['physicalOwnershipClaims']['weapons'],64)
        self.assertEqual(a['summary']['publishedBABDifferencesCarriedForward'],2)
        self.assertTrue(all(r['isImportable'] is False for r in a['actors']))

    def test_bad_scopes_do_not_pass_through(self):
        for bad in ['', 'Rifles,', '[broken', 'Skill], Other']:
            with self.assertRaises(ValueError):g.split_scopes(bad)

    def test_blocked_preview_never_labels_owned_certified(self):
        self.assertEqual(self.result['summary']['actorsOwnershipCertified'],0)
        self.assertEqual(self.result['summary']['blockingInstances'],10)
        self.assertEqual(self.result['summary']['blockingNPCs'],7)
        self.assertEqual(self.result['summary']['entitlementPendingInstances'],19)
        self.assertTrue(all(a['ownershipCertified'] is False for a in self.result['actors']))

if __name__=='__main__':unittest.main(verbosity=2)
