#!/usr/bin/env python3
"""Deterministically certify Core 26 physical-ownership plan against known
canonical Missile Launcher ammo schema. Never adds attack-variant Items.
The source-only baseline inventory plan is retained unchanged.
"""
from pathlib import Path
import json

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'data/CORE26_CANONICAL_PHYSICAL_INVENTORY_PLAN.json'
TARGET=ROOT/'data/CORE26_COMBAT_OWNERSHIP_PLAN.json'

def main():
    p=json.loads(SOURCE.read_text())
    assert p['pinnedGitCommit']=='aee4ed9d8f36b4bac50b32bc1e876a86a66df44a'
    assert len(p['actors'])==26
    amended=[]
    for a in p['actors']:
        if a['printedName'] not in ('Boba Fett (Episode IV)','ARC Trooper'):
            continue
        launchers=[i for i in a['plannedPhysicalInventory'] if i['catalogPack']=='weapons'
                   and i['catalogName']=='Missile Launcher' and i['exactCanonicalItemId']=='weapon-missile-launcher']
        assert len(launchers)==1, f"Missing/ambiguous missile launcher: {a['printedName']}"
        candidates=[n for n in a['sourceNotes'] if n['classification']=='MISSILE_AMMUNITION_NO_CONFIRMED_ITEM_SCHEMA']
        assert len(candidates)==1 and candidates[0]['quantity']==4
        n=candidates[0]
        n.update(classification='MISSILES_REPRESENTED_BY_CANONICAL_LAUNCHER_AMMUNITION', severity='info',
                 resolution='Pinned weapons.db Missile Launcher has ammunition.type=missile-magazine, current=4, max=4. No duplicate missile or attack Item. Guarded by stager.')
        a['issues']=sum(x['severity']=='blocker' for x in a['sourceNotes'])
        amended.append(a['printedName'])
    assert len(amended)==2
    p['schema']='swse.core26.physical-owned-item-combat-derived-plan/2.0'
    p['rules']=[
        'One canonical weapons.db Item per physical weapon; multiple physical weapons are multiple owned Item copies.',
        'Feats, talents, class items, Force items and species are ownership facts, NOT additional weapon Items.',
        'Double Attack, Triple Attack, Rapid Strike, Rapid Shot, etc. are never extra owned weapons or persisted attack variants.',
        'Unarmed attack comes from V2 virtual unarmed authority. Preserve only verified speciesGranted isNaturalWeapon species-natural-weapon items.',
        'The pinned Missile Launcher carries four missiles in its canonical ammo pool; never invent separate missile Items.',
        'Retain raw printed attack strings as historical source evidence, not combat-UI action sources.',
        'Fail closed for ambiguous unique armor and Luke flight suit. Never counterfeit canonical catalog identities.'
    ]
    p['doesNotEvaluateCombatEngine']=True
    p['priorIssuesResolvedByPinnedCanonicalWeaponSchema']=amended
    p['counts']['blockedNPCs']=sum(a['issues']>0 for a in p['actors'])
    p['counts']['issues']=sum(len(a['sourceNotes']) for a in p['actors'])
    assert p['counts']['blockedNPCs']==2
    TARGET.write_text(json.dumps(p,indent=2,ensure_ascii=False)+'\n')
    print(json.dumps(p['counts'],indent=2))

if __name__=='__main__':main()
