import importlib.util
import json
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GATE14 = ROOT.parent / 'gate14' / 'output' / 'CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json'
MOD = ROOT / 'tools' / 'build_gate15.py'
spec = importlib.util.spec_from_file_location('gate15builder', MOD)
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class Gate15SourceAndManifestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original = json.loads(GATE14.read_text(encoding='utf-8'))
        cls.catalog = json.loads((ROOT / 'data' / 'core26_gate15_verified_catalog_index.json').read_text(encoding='utf-8'))
        cls.sources = json.loads((ROOT / 'data' / 'core26_gate15_source_assertions.json').read_text(encoding='utf-8'))
        cls.result = builder.build(cls.original, cls.catalog, cls.sources)
        cls.summary = cls.result['summary']

    def test_01_gate14_hash_guard(self):
        self.assertEqual(builder.sha256(GATE14), builder.EXPECTED_GATE14_SHA)

    def test_02_26_identities_preserved(self):
        self.assertEqual({a['sourceId'] for a in self.result['master']}, {a['sourceId'] for a in self.original['actors']})

    def test_03_387_prior_intents_preserved(self):
        self.assertEqual(self.summary['gate14FeatureItemIntents'], 387)

    def test_04_prior_blockers_not_falsely_resolved(self):
        self.assertEqual(self.summary['gate14ImmediateBlockers'], 10)

    def test_05_14_force_training_instances(self):
        self.assertEqual(self.summary['forceTrainingFeatAcquisitions'], 14)
        self.assertEqual(sum(x['forceTrainingAcquisitions'] for x in self.result['forceActors']), 14)

    def test_06_six_force_npcs(self):
        self.assertEqual(self.summary['forceActors'], 6)

    def test_07_force_60_source_instances(self):
        self.assertEqual(self.summary['printedForcePowerInstances'], 60)
        self.assertEqual(len(self.result['forceInstances']), 60)

    def test_08_each_force_npc_matches_wisdom_formula(self):
        for a in self.result['forceActors']:
            with self.subTest(a=a['npc']):
                self.assertEqual(a['printedSuiteInstances'], a['forceTrainingAcquisitions'] * max(1, 1 + a['wisdomModifier']))
                self.assertEqual(a['countReconciliation'], 'MATCH')

    def test_09_per_feat_allocation_fills_quota(self):
        for actor in self.result['forceActors']:
            local = [x for x in self.result['forceInstances'] if x['npc'] == actor['npc']]
            counts = Counter(x['bookkeepingAssignedFeatOwnedId'] for x in local)
            self.assertEqual(set(counts), set(actor['forceTrainingFeatOwnedIds']))
            self.assertEqual(set(counts.values()), {actor['grantedPowerSlotsPerFeat']})

    def test_10_power_duplicate_instances_are_distinct(self):
        ids = [x['proposedOwnedItemId'] for x in self.result['forceInstances']]
        self.assertEqual(len(set(ids)), 60)
        palpatine_lightning = [x for x in self.result['forceInstances'] if x['npc'].startswith('Emperor') and x['printedPower'] == 'Force Lightning']
        self.assertEqual(len(palpatine_lightning), 4)
        self.assertEqual(len({x['proposedOwnedItemId'] for x in palpatine_lightning}), 4)

    def test_11_yoda_rebuke_three_separate_uses(self):
        group = [x for x in self.result['forceInstances'] if x['npc'].startswith('Yoda') and x['printedPower'] == 'Rebuke']
        self.assertEqual(len(group), 3)

    def test_12_force_every_name_mapped(self):
        self.assertTrue(all(x['canonicalId'] == self.catalog['forceItems'][x['printedPower']] for x in self.result['forceInstances']))

    def test_13_dark_rage_id_shape_kept_blocking(self):
        flagged = [x for x in self.result['forceInstances'] if x['itemHydrationStatus'] == 'CATALOG_ID_SHAPE_REQUIRES_LIVE_HYDRATION_REVIEW']
        self.assertEqual(len(flagged), 3)
        self.assertTrue(all(x['canonicalId'] == 'fp_darkrage' for x in flagged))

    def test_14_no_power_installed_claims(self):
        self.assertTrue(all(not x['installedInActor'] for x in self.result['forceInstances']))

    def test_15_five_linguist_acquisitions(self):
        self.assertEqual(self.summary['linguistFeatAcquisitions'], 5)
        self.assertEqual(self.summary['linguistActors'], 5)

    def test_16_language_slots_17(self):
        self.assertEqual(self.summary['linguistLanguageSlots'], 17)
        self.assertEqual(self.summary['intelligenceBonusLanguageSlots'], 12)

    def test_17_printed_language_totals_match_34(self):
        self.assertEqual(self.summary['printedLanguageTotal'], 34)
        self.assertEqual(sum(a['totalPrinted'] for a in self.result['languageActors']), 34)
        self.assertTrue(all(a['countReconciliation'] == 'MATCH' for a in self.result['languageActors']))

    def test_18_basic_automatic_not_assigned_to_linguist(self):
        for actor in self.result['languageActors']:
            basic = [x for x in self.result['languageInstances'] if x['npc'] == actor['npc'] and x['printedLanguage'] == 'Basic']
            self.assertEqual(len(basic), 1)
            self.assertEqual(basic[0]['grantProvenance'], 'SPECIES_AUTOMATIC')

    def test_19_printed_aliases_remain_unadjudicated(self):
        rows = [x for x in self.result['languageInstances'] if x['identityStatus'] == 'PRINTED_ALIAS_CANDIDATE_REQUIRES_ADJUDICATION']
        self.assertEqual(len(rows), 3)
        self.assertEqual(Counter(x['printedLanguage'] for x in rows), {'Bothan': 2, 'Gungan': 1})

    def test_20_unnamed_crime_lord_language_slots_preserved(self):
        rows = [x for x in self.result['languageInstances'] if x['identityStatus'] == 'PRINTED_UNNAMED_LANGUAGE_SELECTION_PENDING']
        self.assertEqual(len(rows), 5)
        self.assertTrue(all(x['npc'] == 'Crime Lord' and x['candidateCanonicalId'] is None for x in rows))

    def test_21_language_is_not_item_inventory(self):
        self.assertTrue(all('NO embedded language Item' in x['persistenceModel'] for x in self.result['languageInstances']))

    def test_22_per_language_feat_source_unassigned(self):
        self.assertTrue(all(x['grantProvenance'] in {'SPECIES_AUTOMATIC', 'INT_OR_LINGUIST_UNATTRIBUTED_SELECTION_POOL'} for x in self.result['languageInstances']))

    def test_23_no_premature_actor_certification(self):
        self.assertTrue(all(not x['gate15']['actorReadyForImport'] and not x['gate15']['embeddedV2OwnershipCertified'] for x in self.result['master']))
        self.assertEqual(self.summary['actorPayloadsHydrated'], 0)

    def test_24_manifest_determinism(self):
        second = builder.build(self.original, self.catalog, self.sources)
        self.assertEqual(second['forceInstances'], self.result['forceInstances'])
        self.assertEqual(second['master'], self.result['master'])

    def test_25_guard_against_source_count_tampering(self):
        copy = json.loads(json.dumps(self.sources))
        copy['forceSuites'][0]['powers'][0][1] += 1
        with self.assertRaises(AssertionError):
            builder.build(self.original, self.catalog, copy)

    def test_26_guard_against_language_fabrication(self):
        copy = json.loads(json.dumps(self.sources))
        copy['languages'][-1]['unnamedCount'] -= 1
        with self.assertRaises(AssertionError):
            builder.build(self.original, self.catalog, copy)

    def test_27_guard_against_unverified_power_catalog(self):
        copy = json.loads(json.dumps(self.catalog))
        copy['forceItems'].pop('Surge')
        with self.assertRaises(AssertionError):
            builder.build(self.original, copy, self.sources)

    def test_28_force_and_language_pack_blob_unchanged(self):
        for path in ('packs/forcepowers.db','packs/languages.db'):
            self.assertEqual(self.catalog['packBlobs'][path]['historical'], self.catalog['packBlobs'][path]['main'])

    def test_29_feat_pack_has_drift(self):
        self.assertNotEqual(self.catalog['packBlobs']['packs/feats.db']['historical'], self.catalog['packBlobs']['packs/feats.db']['main'])

    def test_30_source_pdf_page_one_based_offset(self):
        self.assertTrue(all(x['pdfPageOneBased'] == x['printedPage'] + 1 for x in self.result['forceInstances']))
        self.assertTrue(all(x['pdfPageOneBased'] == x['printedPage'] + 1 for x in self.result['languageInstances']))


if __name__ == '__main__':
    unittest.main()
