#!/usr/bin/env python3
"""Rebuild the source-assertion Gate 15 offline entitlement crosswalk.

Never writes a Foundry repo/Actor/compendium. Does not use synthetic data as
proof that a live canonical Item was hydrated. Gate 14 input is immutable.
"""
import argparse
import csv
import hashlib
import json
import subprocess
from collections import Counter
from pathlib import Path

EXPECTED_GATE14_SHA = 'fccad8ba3950690bd3eed91510fca62f759063579af6e0db28bd78b656d87f41'
GATE14_REF = 'aee4ed9d8f36b4bac50b32bc1e876a86a66df44a'
MAIN_REF = 'b7b3d6c67510a9553a8d292256fcce7be1406f07'


def sha256(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def identity(*parts):
    return hashlib.sha256('|'.join(str(x) for x in parts).encode()).hexdigest()[:16]


def write_json(path, obj):
    Path(path).write_text(json.dumps(obj, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def write_csv(path, rows, columns):
    with open(path, 'w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=columns, extrasaction='ignore')
        writer.writeheader()
        writer.writerows(rows)


def feat_items(actor, label):
    return sorted((i for i in actor['items'] if i.get('claimType') == 'feat' and i.get('canonicalName') == label), key=lambda i: (i['sourceClauseOrdinal'], i['acquisitionOrdinal']))


def build(gate14, catalog, assertions):
    assert len(gate14['actors']) == 26 and len({a['npc'] for a in gate14['actors']}) == 26
    assert gate14['baselineCommit'] == GATE14_REF
    assert catalog['verifiedMainHead'] == MAIN_REF
    assert catalog['packBlobs']['packs/forcepowers.db']['main'] == catalog['packBlobs']['packs/forcepowers.db']['historical'], 'Force catalog drifted; require new live snapshot'
    assert catalog['packBlobs']['packs/languages.db']['main'] == catalog['packBlobs']['packs/languages.db']['historical'], 'Language catalog drifted; require new live snapshot'
    actors = {a['npc']: a for a in gate14['actors']}
    force_sources = {a['npc']: a for a in assertions['forceSuites']}
    language_sources = {a['npc']: a for a in assertions['languages']}
    assert len(force_sources) == len(assertions['forceSuites']) == 6
    assert len(language_sources) == len(assertions['languages']) == 5
    for a in [*assertions['forceSuites'], *assertions['languages']]:
        assert a['npc'] in actors and a['printedPage'] == actors[a['npc']]['page'], (a['npc'], 'Gate14 printed page mismatch')
    for a in gate14['actors']:
        assert bool(feat_items(a, 'Force Training')) == (a['npc'] in force_sources), (a['npc'], 'Force Training/printed suite divergence')
        assert bool(feat_items(a, 'Linguist')) == (a['npc'] in language_sources), (a['npc'], 'Linguist/printed language divergence')

    power_actors = []
    power_instances = []
    language_actors = []
    language_instances = []
    master = []
    blockers = []
    for old in gate14['actors']:
        name = old['npc']
        source_id, printed_page = old['sourceId'], old['page']
        fs = force_sources.get(name)
        ls = language_sources.get(name)
        this_power = []
        this_language = []
        fts = feat_items(old, 'Force Training')
        lgs = feat_items(old, 'Linguist')
        force_slots = 0
        language_slots = 0
        if fs:
            wis_mod = (fs['wisdom'] - 10) // 2
            per_feat = max(1, 1 + wis_mod)
            force_slots = per_feat * len(fts)
            written = sum(int(count) for _, count in fs['powers'])
            assert written == force_slots, (name, 'published suite and Force Training rule disagree', written, force_slots)
            per_power_counts = Counter()
            for power_name, count in fs['powers']:
                count = int(count)
                assert count > 0 and power_name in catalog['forceItems'], (name, power_name)
                canonical_id = catalog['forceItems'][power_name]
                for copy_number in range(1, count + 1):
                    per_power_counts[power_name] += 1
                    slot = len(this_power)
                    grant_number = slot // per_feat
                    feat = fts[grant_number]
                    status = 'CANONICAL_ID_SOURCE_MATCHED_PENDING_EMBEDDED_ITEM'
                    if len(canonical_id) != 16:
                        status = 'CATALOG_ID_SHAPE_REQUIRES_LIVE_HYDRATION_REVIEW'
                        blockers.append({'npc': name, 'domain': 'force', 'printedPage': printed_page, 'printedValue': power_name, 'reason': 'Dark Rage canonical pack _id is not a conventional 16-character document ID; do not claim live embedded hydration.'})
                    this_power.append({
                        'sourceId': source_id, 'npc': name, 'printedPage': printed_page,
                        'pdfPageOneBased': printed_page + 1,
                        'locator': 'Force Powers Known', 'printedClause': fs['printedClause'],
                        'printedPower': power_name, 'printedRepeatCount': count, 'powerOccurrenceNumber': copy_number,
                        'powerAcquisitionOrdinal': slot + 1,
                        'canonicalName': power_name, 'canonicalId': canonical_id,
                        'canonicalUuid': f'Compendium.foundryvtt-swse.forcepowers.{canonical_id}',
                        'proposedOwnedItemId': identity(source_id, 'power', power_name, per_power_counts[power_name]),
                        'sourceFeatItemIds': [f['ownedItemId'] for f in fts],
                        'bookkeepingAssignedFeatOwnedId': feat['ownedItemId'],
                        'bookkeepingAssignedFeatOrdinal': grant_number + 1,
                        'bookkeepingGrantAttribution': 'DETERMINISTIC_STAGING_ALLOCATION__NOT_EXPLICITLY_PRINTED',
                        'selectionEvidence': 'PRINTED_FORCE_POWER_SUITE',
                        'itemHydrationStatus': status, 'installedInActor': False,
                        'initialSpent': False
                    })
            assert len(this_power) == force_slots
            for i, feat in enumerate(fts):
                assert sum(x['bookkeepingAssignedFeatOwnedId'] == feat['ownedItemId'] for x in this_power) == per_feat
            power_actors.append({
                'npc': name, 'sourceId': source_id, 'printedPage': printed_page,
                'wisdom': fs['wisdom'], 'wisdomModifier': wis_mod,
                'forceTrainingAcquisitions': len(fts), 'forceTrainingFeatOwnedIds': [f['ownedItemId'] for f in fts],
                'grantedPowerSlotsPerFeat': per_feat, 'expectedSuiteInstances': force_slots,
                'printedSuiteInstances': len(this_power), 'distinctNamedPowers': len(fs['powers']),
                'printedClause': fs['printedClause'], 'powers': fs['powers'],
                'countReconciliation': 'MATCH',
                'powerCatalogIdShapeReview': sum(len(x['canonicalId']) != 16 for x in this_power),
                'status': 'SOURCE_AND_COUNT_RECONCILED__REAL_V2_ITEMS_NOT_HYDRATED'
            })
        if ls:
            int_mod = (ls['intelligence'] - 10) // 2
            int_slots = max(0, int_mod)
            per_lg = max(1, 1 + int_mod)
            language_slots = per_lg * len(lgs)
            total_expected = 1 + int_slots + language_slots
            actual = len(ls['named']) + ls['unnamedCount']
            assert ls['species'] == 'Human' and ls['named'].count('Basic') == 1
            assert actual == total_expected, (name, 'published language total mismatch', actual, total_expected)
            known_named = []
            for position, printed in enumerate(ls['named'], 1):
                status = 'PRINTED_NAME_EXACT_CATALOG_MATCH'
                canonical = printed
                if printed not in catalog['languageItems']:
                    canonical = catalog['unadjudicatedPrintedAliases'].get(printed)
                    if canonical not in catalog['languageItems']:
                        raise AssertionError((name, printed, 'missing catalog mapping'))
                    status = 'PRINTED_ALIAS_CANDIDATE_REQUIRES_ADJUDICATION'
                    blockers.append({'npc': name, 'domain': 'language', 'printedPage': printed_page, 'printedValue': printed, 'candidate': canonical, 'reason': 'Printed name differs from canonical language identity. Preserve printed label until alias reviewed.'})
                known_named.append(printed)
                this_language.append({
                    'sourceId': source_id, 'npc': name, 'printedPage': printed_page,
                    'pdfPageOneBased': printed_page + 1,
                    'locator': 'Languages', 'printedClause': ls['printedClause'],
                    'printedLanguage': printed,
                    'printedLanguagePosition': position,
                    'candidateCanonicalName': canonical,
                    'candidateCanonicalId': catalog['languageItems'][canonical],
                    'candidateCanonicalUuid': f'Compendium.foundryvtt-swse.languages.{catalog["languageItems"][canonical]}',
                    'identityStatus': status, 'grantProvenance': 'SPECIES_AUTOMATIC' if printed == 'Basic' else 'INT_OR_LINGUIST_UNATTRIBUTED_SELECTION_POOL',
                    'persistenceModel': 'system.languages + system.languageIds (NO embedded language Item)',
                    'selectedForActor': False
                })
            for i in range(1, ls['unnamedCount'] + 1):
                this_language.append({
                    'sourceId': source_id, 'npc': name, 'printedPage': printed_page,
                    'pdfPageOneBased': printed_page + 1,
                    'locator': 'Languages', 'printedClause': ls['printedClause'],
                    'printedLanguage': f'UNNAMED_PRINTED_SLOT_{i}', 'printedLanguagePosition': len(ls['named']) + i,
                    'candidateCanonicalName': None, 'candidateCanonicalId': None, 'candidateCanonicalUuid': None,
                    'identityStatus': 'PRINTED_UNNAMED_LANGUAGE_SELECTION_PENDING',
                    'grantProvenance': 'INT_OR_LINGUIST_UNATTRIBUTED_SELECTION_POOL',
                    'persistenceModel': 'system.languages + system.languageIds (NO embedded language Item)',
                    'selectedForActor': False
                })
                blockers.append({'npc': name, 'domain': 'language', 'printedPage': printed_page, 'printedValue': f'plus 5 other languages: unknown pick {i}', 'reason': 'Five unnamed printed language choices; do not invent or choose them.'})
            assert len(this_language) == actual
            language_actors.append({
                'npc': name, 'sourceId': source_id, 'printedPage': printed_page,
                'species': ls['species'], 'intelligence': ls['intelligence'], 'intelligenceModifier': int_mod,
                'linguistAcquisitions': len(lgs), 'linguistFeatOwnedIds': [f['ownedItemId'] for f in lgs],
                'automaticBasic': 1, 'intelligenceBonusLanguageSlots': int_slots,
                'linguistBonusSlotsPerFeat': per_lg, 'linguistTotalGrantedSlots': language_slots,
                'totalExpectedKnown': total_expected, 'totalPrinted': actual,
                'printedNamed': ls['named'], 'printedUnnamed': ls['unnamedCount'],
                'printedClause': ls['printedClause'],
                'identityAliasCandidates': sum(x['identityStatus'] == 'PRINTED_ALIAS_CANDIDATE_REQUIRES_ADJUDICATION' for x in this_language),
                'exactPrintedCatalogMatches': sum(x['identityStatus'] == 'PRINTED_NAME_EXACT_CATALOG_MATCH' for x in this_language),
                'countReconciliation': 'MATCH',
                'status': 'SOURCE_AND_COUNT_RECONCILED__PER_LANGUAGE_GRANT_ATTRIBUTION_UNPRINTED__ACTOR_PERSISTENCE_PENDING'
            })
        power_instances += this_power
        language_instances += this_language
        master.append({
            'sourceId': source_id, 'npc': name, 'printedPage': printed_page,
            'gate14FeatureItemIntents': old['featItemInstances'] + old['talentItemInstances'],
            'gate14FeatureBlockers': old['blockingClaims'],
            'gate14SourceSelectedChoicesPending': old['entitlementSelectionsPending'],
            'gate15': {
                'forceTrainingAcquisitions': len(fts),
                'forcePowerInstancesPrinted': len(this_power),
                'forcePowerSlotsExpected': force_slots,
                'forcePowerNameCatalogMatched': len(this_power),
                'forcePowerCatalogIdShapeReview': sum(len(x['canonicalId']) != 16 for x in this_power),
                'linguistAcquisitions': len(lgs),
                'linguistLanguageSlotsExpected': language_slots,
                'printedLanguageTotal': len(this_language),
                'printedLanguageAliasesPending': sum(x['identityStatus'] == 'PRINTED_ALIAS_CANDIDATE_REQUIRES_ADJUDICATION' for x in this_language),
                'printedUnnamedLanguagesPending': sum(x['identityStatus'] == 'PRINTED_UNNAMED_LANGUAGE_SELECTION_PENDING' for x in this_language),
                'entitlementsNumericallyReconciled': (not fs or len(this_power) == force_slots) and (not ls or len(this_language) == 1 + max(0, (ls['intelligence'] - 10) // 2) + language_slots),
                'embeddedV2OwnershipCertified': False,
                'actorReadyForImport': False,
                'foundryRuntimeCertified': False
            }
        })
    summary = {
        'npcs': len(master), 'gate14FeatureItemIntents': sum(a['gate14FeatureItemIntents'] for a in master),
        'gate14ImmediateBlockers': len(gate14['blockers']),
        'forceTrainingFeatAcquisitions': sum(x['forceTrainingAcquisitions'] for x in power_actors),
        'forceActors': len(power_actors), 'printedForcePowerInstances': len(power_instances),
        'namedForcePowerInstancesMappedToCatalog': len(power_instances),
        'forcePowerLiveIdReviewInstances': sum(len(x['canonicalId']) != 16 for x in power_instances),
        'linguistFeatAcquisitions': sum(x['linguistAcquisitions'] for x in language_actors),
        'linguistActors': len(language_actors), 'linguistLanguageSlots': sum(x['linguistTotalGrantedSlots'] for x in language_actors),
        'intelligenceBonusLanguageSlots': sum(x['intelligenceBonusLanguageSlots'] for x in language_actors),
        'printedLanguageTotal': len(language_instances),
        'printedNamedLanguages': sum(x['printedLanguage'][:21] != 'UNNAMED_PRINTED_SLOT_' for x in language_instances),
        'printedAliasCandidateInstances': sum(x['identityStatus'] == 'PRINTED_ALIAS_CANDIDATE_REQUIRES_ADJUDICATION' for x in language_instances),
        'printedUnnamedLanguageSlots': sum(x['identityStatus'] == 'PRINTED_UNNAMED_LANGUAGE_SELECTION_PENDING' for x in language_instances),
        'actorPayloadsHydrated': 0, 'foundryRuntimeCertified': 0,
        'scope': 'source-count/canonical-name reconciliation only; no constructed real V2 Actors'
    }
    assert summary['forceTrainingFeatAcquisitions'] == 14
    assert summary['printedForcePowerInstances'] == 60
    assert summary['linguistFeatAcquisitions'] == 5
    assert summary['linguistLanguageSlots'] == 17
    assert summary['printedLanguageTotal'] == 34
    assert summary['gate14FeatureItemIntents'] == 387
    return {
        'summary': summary, 'forceActors': power_actors, 'forceInstances': power_instances,
        'languageActors': language_actors, 'languageInstances': language_instances,
        'master': master, 'blockers': blockers,
    }


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--gate14-root', required=True, type=Path, help='Unzipped original Gate14 package root; read-only')
    p.add_argument('--source-pdf', type=Path, help='If supplied, verify complete Core PDF SHA-256')
    p.add_argument('--source-txt', type=Path, help='If supplied, verify exact OCR text corpus SHA-256')
    p.add_argument('--repo', type=Path, help='Optional full local Git checkout to verify HEAD and pack Git blobs, never to mutate')
    p.add_argument('--out', default=Path(__file__).resolve().parent.parent / 'output', type=Path)
    args = p.parse_args()
    root = Path(__file__).resolve().parent.parent
    gate14_path = args.gate14_root / 'output' / 'CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json'
    if sha256(gate14_path) != EXPECTED_GATE14_SHA:
        raise SystemExit(f'Fail closed: Gate 14 manifest hash drift at {gate14_path}')
    original = json.loads(gate14_path.read_text('utf-8'))
    cat_path = root / 'data' / 'core26_gate15_verified_catalog_index.json'
    src_path = root / 'data' / 'core26_gate15_source_assertions.json'
    catalog = json.loads(cat_path.read_text('utf-8'))
    assertions = json.loads(src_path.read_text('utf-8'))
    for path, expected in ((args.source_pdf, assertions['source']['pdfSha256']), (args.source_txt, assertions['source']['ocrTextSha256'])):
        if path is not None and sha256(path) != expected:
            raise SystemExit(f'Fail closed: source input hash mismatch at {path}')
    if args.repo is not None:
        def git(*argv):
            return subprocess.run(['git', '-C', str(args.repo), *argv], check=True, text=True, capture_output=True).stdout.strip()
        if git('rev-parse', 'HEAD') != MAIN_REF:
            raise SystemExit('Fail closed: checked-out repository HEAD is not the verified Gate15 current-main snapshot')
        for path in ('packs/forcepowers.db', 'packs/languages.db', 'packs/feats.db', 'packs/talents.db', 'data/force-powers.json', 'data/languages.json'):
            current_blob = git('hash-object', str(args.repo / path))
            if current_blob != catalog['packBlobs'][path]['main']:
                raise SystemExit(f'Fail closed: repository pack drift at {path}')
    result = build(original, catalog, assertions)
    args.out.mkdir(parents=True, exist_ok=True)
    wrapper = lambda domain, records: {
        'schema': f'swse.core26.gate15.{domain}/1.0', 'historicalGitCommit': GATE14_REF,
        'currentVerifiedMainHead': MAIN_REF, 'gate14SourceManifestSha256': EXPECTED_GATE14_SHA,
        'sourcePDFSha256': assertions['source']['pdfSha256'],
        'catalogEvidence': catalog['packBlobs'], 'summary': result['summary'],
        'records': records, 'productionItemsWritten': 0
    }
    write_json(args.out / 'CORE26_GATE15_FORCE_ENTITLEMENTS.json', wrapper('force-entitlements', result['forceActors']))
    write_json(args.out / 'CORE26_GATE15_LANGUAGE_ENTITLEMENTS.json', wrapper('language-entitlements', result['languageActors']))
    write_json(args.out / 'CORE26_GATE15_MASTER_QUEUE.json', wrapper('master-ownership-queue', result['master']))
    write_json(args.out / 'CORE26_GATE15_BLOCKER_LEDGER.json', wrapper('source-and-catalog-review-blockers', result['blockers']))
    write_json(args.out / 'CORE26_GATE15_FORCE_INSTANCES.json', wrapper('force-source-item-instances', result['forceInstances']))
    write_csv(args.out / 'CORE26_GATE15_FORCE_INSTANCES.csv', result['forceInstances'], [
        'npc','printedPage','powerAcquisitionOrdinal','printedPower','printedRepeatCount','powerOccurrenceNumber','canonicalName','canonicalId','canonicalUuid','proposedOwnedItemId','bookkeepingAssignedFeatOwnedId','bookkeepingAssignedFeatOrdinal','bookkeepingGrantAttribution','itemHydrationStatus','installedInActor'])
    write_csv(args.out / 'CORE26_GATE15_LANGUAGE_ENTRIES.csv', result['languageInstances'], [
        'npc','printedPage','printedLanguagePosition','printedLanguage','candidateCanonicalName','candidateCanonicalId','identityStatus','grantProvenance','persistenceModel','selectedForActor'])
    rows = [{**{'npc':a['npc'],'printedPage':a['printedPage'],'gate14FeatureItemIntents':a['gate14FeatureItemIntents'],'gate14FeatureBlockers':a['gate14FeatureBlockers']},**a['gate15']} for a in result['master']]
    write_csv(args.out / 'CORE26_GATE15_MASTER_QUEUE.csv', rows, list(rows[0]))
    write_json(args.out / 'CORE26_GATE15_REPO_DRIFT.json', {
        'schema': 'swse.core26.gate15.github-pinned-drift/1.0',
        'historicalBaseline': GATE14_REF, 'currentMain': MAIN_REF,
        'comparison': 'main ahead 236 commits, behind 0 at 2026-12-17 verification; compare response capped file list at 300',
        'blobComparisons': catalog['packBlobs'],
        'conclusion': 'Force and language catalog packs are byte-identical by Git blob SHA between historical and current main. Feat/talent packs have changed. This is NOT whole-codebase or embedded-Item runtime equivalence.',
        'sourceFileHashes': {'gate14ManifestSha256': EXPECTED_GATE14_SHA, 'gate15SourceAssertionSha256': sha256(src_path), 'gate15CatalogEvidenceSha256': sha256(cat_path)},
        'repoWrites': 0
    })
    print(json.dumps(result['summary'], indent=2))


if __name__ == '__main__':
    main()
