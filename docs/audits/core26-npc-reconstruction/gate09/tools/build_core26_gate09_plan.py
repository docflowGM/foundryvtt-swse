#!/usr/bin/env python3
"""Core 26 Gate 09: source-verified ownership correction over immutable Gate 08.

Does not modify the Gate 08 plan, repository, or Foundry Actors.  This is a
reproducible source-to-ownership projection, not an executable droid installation.
"""
import copy
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORIGINAL = ROOT/'data/CORE26_COMBAT_OWNERSHIP_PLAN.json'
TARGET = ROOT/'data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json'


def deterministic_id(actor_id, claim):
    return hashlib.sha256(('swse-core26-g09:'+actor_id+':'+claim).encode()).hexdigest()[:16]


def main():
    p = copy.deepcopy(json.loads(ORIGINAL.read_text()))
    p['schema'] = 'swse.core26.source-verified-ownership-gate09/1.0'
    p['gate'] = '09-source-verified-gear-and-mounted-ownership'
    p['derivedFrom'] = 'data/CORE26_COMBAT_OWNERSHIP_PLAN.json'
    p['printedSourceReview'] = {
        'flightSuit': 'Core Rulebook printed p137, ordinary Flight Suit: +1 equipment bonus to Fortitude; unlike Padded Flight Suit this is equipment, not armor.',
        'grievous': 'Core Rulebook printed p271, systems: walking locomotion, climbing claws, jump servos, six hand appendages, unique armor (+8 armor), improved sensor package, darkvision. Possessions: four lightsabers, heavy blaster pistol, cloak.',
        'luke': 'Core Rulebook printed p264: Flight Suit in Possessions.'
    }
    byname = {a['existingActorName']:a for a in p['actors']}
    luke = byname['Luke Skywalker']
    assert luke['printedName']=='Luke Skywalker (Episode VI)'
    assert not any(x['catalogName']=='Flight Suit' for x in luke['plannedPhysicalInventory'])
    luke['plannedPhysicalInventory'].append({
        'sourceClause':'flight suit (ordinary, worn; +1 equipment Fortitude bonus under Core p137)',
        'category':'equipment', 'catalogPack':'equipment', 'catalogName':'Flight Suit',
        'exactCanonicalItemId':'life-flight-suit','quantity':1,
        'sourceClaimId':deterministic_id(luke['existingActorId'],'ordinary-flight-suit'),
        'annotations':['This is ordinary Core p137 equipment, not Padded Flight Suit armor.',
                       'Pinned life-flight-suit Item does not yet encode printed +1 equipment Fortitude bonus; catalog repair required.'],
        'review':[{'code':'FLIGHT_SUIT_CANONICAL_FORTITUDE_METADATA_GAP','severity':'blocker'}],
        'status':'MATCH_CANONICAL_CATALOG_BUT_MECHANICAL_METADATA_GAP',
        'wornOnImport': True
    })
    # Drop repeated flight suit review; retain only the unidentified robes.
    luke['sourceNotes'] = [x for x in luke['sourceNotes'] if 'flight suit' not in x['sourceClause'].lower()]
    luke['sourceNotes'].append({
        'sourceClause':'ordinary Flight Suit +1 Fortitude',
        'classification':'FLIGHT_SUIT_CANONICAL_FORTITUDE_METADATA_GAP',
        'severity':'blocker',
        'reason':'Owned canonical equipment exists; its pinned Item lacks printed +1 Fortitude metadata. Do not create counterfeit padded armor or post-hoc actor total bonus.'
    })

    grievous=byname['General Grievous']
    removed=[x for x in grievous['sourceNotes'] if x['classification']=='UNIQUE_ARMOR_SCHEMA_REVIEW']
    assert len(removed)==1
    grievous['sourceNotes']=[x for x in grievous['sourceNotes'] if x['classification']!='UNIQUE_ARMOR_SCHEMA_REVIEW']
    grievous['installedDroidSystemsSourceClaims']=[
        {'printedName':'walking locomotion','category':'structural-locomotion','quantity':1,'authority':'droid-system-blueprint'},
        {'printedName':'climbing claws','category':'appendage-enhancement','quantity':1,'authority':'droid-part'},
        {'printedName':'jump servos','category':'locomotion-enhancement','quantity':1,'authority':'droid-part'},
        {'printedName':'hand appendages','category':'appendage','quantity':6,'authority':'droid-system-blueprint',
         'note':'Printed: legs may be used as hands; do not blindly count six independent extra attacks.'},
        {'printedName':'unique armor (+8 armor)','category':'installed-droid-armor','quantity':1,'authority':'droid-part',
         'note':'Printed under Systems, not Possessions. Do not clone generic Battle Armor with +2 Fort.'},
        {'printedName':'improved sensor package','category':'sensor','quantity':1,'authority':'droid-part'},
        {'printedName':'darkvision','category':'sensor','quantity':1,'authority':'droid-part'}
    ]
    grievous['sourceNotes'].append({
        'sourceClause':'Grievous cyborg Systems (including unique armor +8)',
        'classification':'CYBORG_INTEGRATED_SYSTEMS_NOT_MATERIALIZED',
        'severity':'blocker',
        'reason':'Core p271 lists hardware in Systems; physical-only Gear/Armor stager cannot install canonical droid-part Items and installedSystems ledger. Must use canonical droid-part authorities.'
    })

    # These attachment associations are printed, not inferred by a name match.
    links={
        'Darth Vader':[('Helmet Package','Flight Suit, Armored','armor-upgrade')],
        'Han Solo':[('Targeting Scope, Standard','Blaster Pistol, Heavy','weapon-accessory')],
        'Boba Fett':[('Helmet Package','Battle Armor','armor-upgrade'),('Grenade Launcher','Blaster Carbine','mounted-weapon')],
        'Scout Trooper':[('Helmet Package','Combat Jumpsuit','armor-upgrade'),('Targeting Scope, Standard','Blaster Rifle','weapon-accessory')],
        'Assassin':[('Targeting Scope, Enhanced Low-Light','Blaster Rifle','weapon-accessory')],
        'Bounty Hunter':[('Helmet Package','Corellian Powersuit','armor-upgrade')]
    }
    for name, pairs in links.items():
        a=byname[name]
        for child,host,relation in pairs:
            children=[x for x in a['plannedPhysicalInventory'] if x['catalogName']==child]
            hosts=[x for x in a['plannedPhysicalInventory'] if x['catalogName']==host]
            assert len(children)==1 and len(hosts)==1,(name,child,host)
            children[0]['sourceAttachment']={
                'hostClaimId':hosts[0]['sourceClaimId'],
                'relation':relation,
                'authority':'printed Core statblock',
                'status':'RELATIONSHIP_INTENT_REQUIRES_V2_INSTALLATION_AUTHORITY'
            }
    for a in p['actors']:
        a['physicalWeapons']=sum(x['category']=='weapon' for x in a['plannedPhysicalInventory'])
        a['armors']=sum(x['category']=='armor' for x in a['plannedPhysicalInventory'])
        a['otherEquipment']=sum(x['category']=='equipment' for x in a['plannedPhysicalInventory'])
        a['issues']=sum(x['severity']=='blocker' for x in a['sourceNotes'])
    p['counts']={
        'weapons':sum(a['physicalWeapons'] for a in p['actors']),
        'armor':sum(a['armors'] for a in p['actors']),
        'equipment':sum(a['otherEquipment'] for a in p['actors']),
        'blockedNPCs':sum(any(x['severity']=='blocker' for x in a['sourceNotes']) for a in p['actors']),
        'issues':sum(len(a['sourceNotes']) for a in p['actors']),
        'unmaterializedDroidSystemSourceClaims':len(grievous['installedDroidSystemsSourceClaims']),
        'sourceAttachmentLinks':sum('sourceAttachment' in x for a in p['actors'] for x in a['plannedPhysicalInventory'])
    }
    assert (p['counts']['weapons'],p['counts']['armor'],p['counts']['equipment'])==(64,12,55)
    assert p['counts']['sourceAttachmentLinks']==8
    assert p['counts']['blockedNPCs']==2
    TARGET.write_text(json.dumps(p,indent=2,ensure_ascii=False)+'\n')
    print(json.dumps({'output':str(TARGET),'counts':p['counts']},indent=2))

if __name__=='__main__':main()
