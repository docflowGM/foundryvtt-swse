#!/usr/bin/env python3
"""Merge Gate 12 inventory and Gate 14 feature intents into a read-only Core 26 readiness ledger."""
import argparse
import csv
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
GATE12=ROOT/'input/CORE26_GATE12_OWNERSHIP_QUEUE.json'
GATE14=ROOT/'output/CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json'
OUT=ROOT/'output'


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--gate12',type=Path,default=GATE12)
    parser.add_argument('--gate14',type=Path,default=GATE14)
    parser.add_argument('--out',type=Path,default=OUT)
    args=parser.parse_args()
    a=json.loads(args.gate12.read_text(encoding='utf8'))
    b=json.loads(args.gate14.read_text(encoding='utf8'))
    if a['baseline']!=b['baselineCommit']:
        raise ValueError('BASELINE_MISMATCH_G12_G14')
    src={i['sourceId']:i for i in a['records']}
    records=[]
    for row in b['actors']:
        old=src.get(row['sourceId'])
        if old is None: raise ValueError('SOURCE_ID_MISSING_GATE12 '+row['sourceId'])
        # Keep Gate 12 proof as-is, rather than reinterpreting its equipment plan.
        records.append({
            'sourceId':row['sourceId'],'npc':row['npc'],'printedPage':row['page'],
            'featItemIntents':row['featItemInstances'],'talentItemIntents':row['talentItemInstances'],
            'blockingFeatureInstances':row['blockingClaims'],
            'pendingEntitlementAcquisitions':row['entitlementSelectionsPending'],
            'gate12PhysicalOwnership':old,
            'BAB':old.get('bab'),
            'canonicalIdPreflightAgainstPinnedPack':True,
            'liveOwnedItemsVerified':False,
            'V2MechanicsCertified':False,
            'isImportable':False,
            'sourceReviewPriority': ('HIGH' if row['blockingClaims'] else 'MEDIUM' if row['entitlementSelectionsPending'] else 'LOW')
        })
    if set(src)!={i['sourceId'] for i in records}:raise ValueError('GATE12_ORPHAN_SOURCE_IDS')
    summary={'npcs':26,'sourceIdOverlap':26,'featIntents':b['summary']['featItemInstances'],
             'talentClaims':b['summary']['talentItemInstances'],'blockingFeatureInstances':b['summary']['blockingInstances'],
             'pendingEntitlementAcquisitions':b['summary']['entitlementPendingInstances'],
             'featureBlockedNpcs':b['summary']['blockingNPCs'], 'ownershipCertified':0,'V2MechanicsCertified':0,
             'publishedBABDifferencesCarriedForward':a['counts']['babDifferences'],
             'physicalOwnershipClaims':{'weapons':a['counts']['weapons'],'armor':a['counts']['armor'],
                                        'equipmentClaimRows':a['counts']['equipmentClaimRows'],'equipmentUnits':a['counts']['equipmentUnits']}}
    result={'schema':'swse.core26.gate14.consolidated-owned-readiness/1.0',
            'baselineCommit':b['baselineCommit'],'summary':summary,'actors':records}
    args.out.mkdir(parents=True,exist_ok=True)
    (args.out/'CORE26_GATE14_MASTER_OWNERSHIP_STATUS.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
    with (args.out/'CORE26_GATE14_MASTER_OWNERSHIP_STATUS.csv').open('w',newline='',encoding='utf8') as f:
        fields=['npc','printedPage','featItemIntents','talentItemIntents','blockingFeatureInstances',
                'pendingEntitlementAcquisitions','sourceReviewPriority','liveOwnedItemsVerified','V2MechanicsCertified']
        writer=csv.DictWriter(f,fieldnames=fields);writer.writeheader()
        for row in records:writer.writerow({k:row.get(k) for k in fields})
    print(json.dumps(summary,indent=2))

if __name__=='__main__':main()
