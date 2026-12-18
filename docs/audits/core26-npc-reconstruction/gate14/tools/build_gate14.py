#!/usr/bin/env python3
"""Core 26 Gate 14: explicit grant-instance/choice ownership projection.

This script is a READ-ONLY offline compiler. It cannot change the repository,
production compendiums, or actors. With --repo it can clone canonical V2 Item
records into a separate output directory after checking pinned Git blob hashes.
A partially blocked preview is NEVER a production-ready Actor package.
"""
from __future__ import annotations
import argparse
import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

PIN = 'aee4ed9d8f36b4bac50b32bc1e876a86a66df44a'
CHOICE_OPTIONS_BLOB = '8637411574a812fba9f8067fa932c002c2d8a0c9'
BLOBS = {'feats.db':'bde912592fb08037543f53d899ea08093f443efe',
         'talents.db':'02df9d0d169076136229f1478ecd0ae673471052'}
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
MANIFEST = DATA / 'CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json'
SOURCE_LEDGER_SHA = '064d1f59e1932181c7e52745eca5b6fb12fa4a6a0dff1f0eabb8419d4877a435'
KNOWN_FIXED_SCOPED = {'Multiattack Proficiency (lightsabers)','Multiattack Proficiency (rifles)'}
PERSISTENT_SCOPE_REQUIRED = {'Weapon Proficiency','Exotic Weapon Proficiency','Skill Focus','Skill Training','Weapon Focus',
                             'Double Attack','Triple Attack','Triple Crit','Weapon Specialization','Greater Weapon Focus'}
DEFERRED_ENTITLEMENT = {'Force Training':'force_power_pick', 'Linguist':'language_pick'}
METADATA_CHOICE_SUSPECT = {'Coordinated Attack','Dodge','Quick Draw','Rapid Shot','Rapid Strike','Extra Rage'}
WEAPON_GROUP_IDS={'simple weapons':'simple','pistols':'pistols','rifles':'rifles','lightsabers':'lightsabers',
                  'heavy weapons':'heavy-weapons','advanced melee weapons':'advanced-melee'}
CANONICAL_KNOWLEDGE={'knowledge [bureaucracy]':'Knowledge (Bureaucracy)',
                     'knowledge [tactics]':'Knowledge (Tactics)'}
CANONICAL_SKILLS={'Acrobatics','Deception','Gather Information','Initiative','Perception','Persuasion',
                  'Pilot','Stealth','Use Computer','Use the Force','Knowledge (Bureaucracy)','Knowledge (Tactics)'}
SPECIAL_TALENT_MAP = {'Minion': 'Attract Minion'}


def identity_key(value):
    text = unicodedata.normalize('NFKD', value).encode('ascii','ignore').decode('ascii').lower()
    return re.sub('[^a-z0-9]+','',text)


def parse_printed_lines(path=DATA/'core26_printed_grant_clauses.tsv'):
    rows=[]
    for n,line in enumerate(path.read_text(encoding='utf8').splitlines(),1):
        parts=line.split('|')
        if len(parts)!=3: raise ValueError(f'BAD_PRINTED_CLAUSE_LINE {n}')
        name,feat,talent=parts
        rows.append({'npc':name,'feats':feat.split(';') if feat else [],'talents':talent.split(';') if talent else []})
    assert len(rows)==26, f'EXPECTED_26_NPCS got {len(rows)}'
    assert sum(len(x['feats']) for x in rows)==198, 'SOURCE_FEAT_CLAUSE_COUNT_DRIFT'
    assert sum(len(x['talents']) for x in rows)==110, 'SOURCE_TALENT_CLAUSE_COUNT_DRIFT'
    return rows


def read_id_registry(path=DATA/'pinned_canonical_feature_ids.tsv'):
    result={}
    for n,line in enumerate(path.read_text(encoding='utf8').splitlines(),1):
        kind,name,cid=line.split('|')
        key=(kind,identity_key(name))
        if key in result: raise ValueError(f'DUPLICATE_PINNED_IDENTITY {n} {key}')
        if not re.fullmatch(r'[a-f0-9]{16}',cid): raise ValueError('BAD_ID '+name)
        result[key]={'catalogName':name,'canonicalId':cid}
    return result


def split_scopes(text):
    """Split comma-separated selected choices but not nested bracket content."""
    out=[]; segment=''; depth=0
    for c in text:
        if c=='[': depth+=1
        if c==']': depth-=1
        if depth<0: raise ValueError('BAD_SKILL_SCOPE_BRACKET')
        if c==',' and depth==0:
            if not segment.strip(): raise ValueError('EMPTY_SCOPE')
            out.append(segment.strip());segment=''
        else: segment+=c
    if depth!=0 or not segment.strip(): raise ValueError('BAD_SCOPE')
    return out+[segment.strip()]


def parse_claim(kind,raw):
    src=raw.strip()
    bonus=src.endswith('*')
    src=src.rstrip('*').strip()
    repeat=1
    scope=[]
    if kind=='T' and re.fullmatch(r'Sneak Attack \+\d+d6',src):
        repeat=int(re.search(r'\+(\d+)d6',src).group(1))
        if repeat<1 or repeat>20: raise ValueError('BAD_SNEAK_ATTACK_RANK '+src)
        name='Sneak Attack'
    elif kind=='T' and re.fullmatch(r'Multiattack Proficiency \(lightsabers x\d+\)',src):
        repeat=int(re.search(r' x(\d+)\)',src).group(1))
        name='Multiattack Proficiency (lightsabers)'
    elif kind=='T' and src in SPECIAL_TALENT_MAP:
        name=SPECIAL_TALENT_MAP[src]
    elif src.startswith('Armor Proficiency (') and src.endswith(')'):
        armor_scopes=split_scopes(src[len('Armor Proficiency ('):-1])
        return [{'raw':raw, 'kind':kind, 'name':f'Armor Proficiency ({val})', 'scope':None,
                 'repeat':1, 'bonusMark':bonus, 'special':'armor_static_variant'} for val in armor_scopes]
    else:
        m=re.fullmatch(r'(.*?) \((.*)\)',src)
        if m and m.group(1) in PERSISTENT_SCOPE_REQUIRED:
            name=m.group(1)
            scope=split_scopes(m.group(2))
        elif src.startswith('Force Training (') and src.endswith(')'):
            name='Force Training'
            repeat=int(src[len('Force Training ('):-1])
        else:
            name=src
    return [{'raw':raw,'kind':kind,'name':name,'scope':val,'repeat':1,'bonusMark':bonus,'special':None}
            for val in scope] if scope else [{'raw':raw,'kind':kind,'name':name,'scope':None,
                                             'repeat':repeat,'bonusMark':bonus,'special':None}]


def canonical_choice(name, source_scope):
    if source_scope is None: return None, None
    key=source_scope.lower()
    if name in ('Skill Focus','Skill Training'):
        value=CANONICAL_KNOWLEDGE.get(key,source_scope)
        if value not in CANONICAL_SKILLS:
            return None, 'UNRECOGNIZED_SKILL_SELECTION'
        return value,None
    if name=='Exotic Weapon Proficiency':
        if key=='flamethrower':
            return {'group':'exotic','category':'ranged','weapon':'Flamethrower'}, 'EXOTIC_NESTED_CHOICE_CONSUMER_REVIEW'
        return None,'UNKNOWN_EXOTIC_WEAPON_SELECTION'
    if name in PERSISTENT_SCOPE_REQUIRED:
        val=WEAPON_GROUP_IDS.get(key)
        if val is None: return None,'UNRECOGNIZED_WEAPON_GROUP_SCOPE'
        return val,None
    return source_scope,None


def read_source_actors():
    data=json.loads(MANIFEST.read_text(encoding='utf8'))
    assert data['pinnedGitCommit']==PIN
    assert len(data['actors'])==26
    return data['actors']


def clone(x): return json.loads(json.dumps(x,ensure_ascii=False))


def git_blob(bytes_): return hashlib.sha1(b'blob '+str(len(bytes_)).encode()+b'\0'+bytes_).hexdigest()


def checked_catalogs(repo):
    option_path=repo/'data'/'feat-choice-options.json'
    if not option_path.is_file(): raise ValueError('MISSING_PINNED_CHOICE_REGISTRY '+str(option_path))
    option_bytes=option_path.read_bytes()
    if git_blob(option_bytes)!=CHOICE_OPTIONS_BLOB:
        raise ValueError('UNEXPECTED_CHOICE_REGISTRY_SHA '+git_blob(option_bytes))
    options=json.loads(option_bytes)
    present={row['id'] for row in options['weaponGroups']}
    if not set(WEAPON_GROUP_IDS.values()).issubset(present):
        raise ValueError('CHOICE_REGISTRY_MISSING_WEAPON_GROUPS')
    if 'Flamethrower' not in options['exoticWeapons']['ranged']:
        raise ValueError('CHOICE_REGISTRY_MISSING_FLAMETHROWER')
    data={}
    for name,sha in BLOBS.items():
        src=repo/'packs'/name
        if not src.is_file(): raise ValueError(f'MISSING_PINNED_CATALOG {src}')
        raw=src.read_bytes()
        got=git_blob(raw)
        if got!=sha: raise ValueError(f'UNEXPECTED_CATALOG_SHA {name} expected={sha} actual={got}')
        items=[json.loads(line) for line in raw.decode('utf8').splitlines() if line.strip()]
        data['F' if name=='feats.db' else 'T']={x['_id']:x for x in items}
    return data


def verify_registry_against_catalog(registry,catalog):
    for (kind,_),ref in registry.items():
        x=catalog[kind].get(ref['canonicalId'])
        if x is None: raise ValueError('MISSING_CANONICAL_ID '+ref['catalogName'])
        if x.get('type')!=('feat' if kind=='F' else 'talent') or identity_key(x['name'])!=identity_key(ref['catalogName']):
            raise ValueError('CANONICAL_ID_NAME_TYPE_DRIFT '+ref['catalogName'])
    return True


def staging_id(source_id, kind, clause_index, sub_index, ordinal):
    return hashlib.sha256(f'{source_id}|{kind}|{clause_index}|{sub_index}|{ordinal}'.encode()).hexdigest()[:16]


def build(registry, source_rows, actors, catalogs=None):
    if catalogs is not None: verify_registry_against_catalog(registry,catalogs)
    idx={identity_key(x['printedName']):x for x in actors}
    output=[];flat=[];problems=[];ids=set()
    for row in source_rows:
        actor=idx.get(identity_key(row['npc']))
        if actor is None: raise ValueError('GATE09_NPC_NAME_NOT_FOUND '+row['npc'])
        receipts=[]
        for kind,claims in [('F',row['feats']),('T',row['talents'])]:
            for ci,raw in enumerate(claims):
                entries=parse_claim(kind,raw)
                for si,e in enumerate(entries):
                    ref=registry.get((kind,identity_key(e['name'])))
                    if ref is None and e['name']!='Wanted Alive':
                        raise ValueError(f'CANONICAL_IDENTITY_UNRESOLVED {row["npc"]}: {e["name"]}')
                    for k in range(e['repeat']):
                        iid=staging_id(actor['sourceId'],kind,ci,si,k)
                        if iid in ids: raise ValueError('STAGED_ID_COLLISION '+iid)
                        ids.add(iid)
                        source_scope=e['scope']
                        stored,choice_issue=canonical_choice(e['name'],source_scope)
                        if e['name']=='Wanted Alive': status='PRINTED_UNDEFINED_RULE'
                        elif e['name'] in PERSISTENT_SCOPE_REQUIRED and source_scope is None: status='PERSISTENT_SCOPE_UNSPECIFIED'
                        elif choice_issue is not None: status=choice_issue
                        elif e['name'] in DEFERRED_ENTITLEMENT: status='GRANT_ENTITLEMENT_SELECTION_PENDING'
                        elif raw=='Minion': status='PRINTED_SHORTHAND_CORROBORATED_NOT_RUNTIME_CERTIFIED'
                        else: status='CANONICAL_ID_AND_ACQUISITION_SCOPE_RESOLVED'
                        receipt={
                            'sourceActorId':actor['sourceId'], 'npc':actor['printedName'],'page':actor['sourcePage'],
                            'claimType':'feat' if kind=='F' else 'talent', 'sourceClause':raw,
                            'sourceClauseOrdinal':ci,'subclaimOrdinal':si,'acquisitionOrdinal':k+1,
                            'canonicalName':ref['catalogName'] if ref else None,
                            'canonicalId':ref['canonicalId'] if ref else None,
                            'ownedItemId':iid,'selectedChoice':stored,'sourceScope':source_scope,'bonusFeatOrTrainedSkillMark':e['bonusMark'],
                            'acquisitionStatus':status,
                            'deferredEntitlement':DEFERRED_ENTITLEMENT.get(e['name']),
                            'printedShorthand':raw if raw=='Minion' else None,
                            'sourceImmutable':True
                        }
                        if status=='PERSISTENT_SCOPE_UNSPECIFIED': receipt['blockingReason']='source lists a scoped feat without its weapon/skill selection'
                        if status=='PRINTED_UNDEFINED_RULE': receipt['blockingReason']='no defined published mechanical talent; do not invent item'
                        if status=='UNRECOGNIZED_WEAPON_GROUP_SCOPE':receipt['blockingReason']='printed weapon scope is not a canonical V2 weapon group; do not silently broaden it'
                        if status=='EXOTIC_NESTED_CHOICE_CONSUMER_REVIEW':receipt['blockingReason']='nested exotic selection has source identity; V2 consumers not yet validated for the structured shape'
                        if status in ('UNRECOGNIZED_SKILL_SELECTION','UNKNOWN_EXOTIC_WEAPON_SELECTION'):receipt['blockingReason']='scope absent from supported pinned choice values'
                        if raw=='Minion': receipt['sourceSupport']='Core p283 names Minion, describes a 6th-level minion; Core p210 defines Attract Minion for mastermind tree'
                        if status in ('PRINTED_UNDEFINED_RULE','PERSISTENT_SCOPE_UNSPECIFIED','UNRECOGNIZED_WEAPON_GROUP_SCOPE','EXOTIC_NESTED_CHOICE_CONSUMER_REVIEW','UNRECOGNIZED_SKILL_SELECTION','UNKNOWN_EXOTIC_WEAPON_SELECTION'):
                            problems.append({'npc':actor['printedName'],'claim':raw,'status':status,'item':iid})
                        if catalogs and ref:
                            pack=catalogs[kind][ref['canonicalId']]
                            owned=clone(pack)
                            owned['_id']=iid
                            owned.setdefault('flags',{}).setdefault('core',{})['sourceId']=f'Compendium.foundryvtt-swse.{"feats" if kind=="F" else "talents"}.{ref["canonicalId"]}'
                            owned['flags'].setdefault('foundryvtt-swse',{})['core26Gate14']={
                                'originalClause':raw,'sourceActorId':actor['sourceId'],'sourcePage':actor['sourcePage'],
                                'canonicalId':ref['canonicalId'],'acquisitionOrdinal':k+1,'grantStatus':status,
                                'reconciled':False
                            }
                            if kind=='T' and e['repeat']>1:
                                owned.setdefault('system',{})['repeatableRank']=k+1
                                owned['flags']['foundryvtt-swse'].setdefault('progression',{})['repeatableRank']=k+1
                            if stored:
                                owned.setdefault('system',{})['selectedChoice']=stored
                                owned['system']['choiceResolved']=True
                            # No invented powers/languages, no fake choices on unscoped feats.
                            receipt['previewOwnedItem']=owned
                        receipts.append(receipt)
                        flat.append(receipt)
        output.append({'sourceId':actor['sourceId'],'npc':actor['printedName'],'page':actor['sourcePage'],
                       'featItemInstances':sum(z['claimType']=='feat' for z in receipts),
                       'talentItemInstances':sum(z['claimType']=='talent' for z in receipts),
                       'blockingClaims':sum(bool(z.get('blockingReason')) for z in receipts),
                       'entitlementSelectionsPending':sum(bool(z['deferredEntitlement']) for z in receipts),
                       'items':receipts,'ownershipCertified':False})
    assert len(output)==26
    return {'schema':'swse.core26.gate14.canonical-feature-ownership-preview/1.0',
            'baselineCommit':PIN,'pinnedCatalogs':BLOBS,'sourceLedgerSha256':SOURCE_LEDGER_SHA,
            'limitations': ['Source-selected-fields printed claims, not all provenance/accessory/Force powers.',
                            'Source text transcribed from validated Core 26 rolling ledger; complete Gate06 file unavailable.',
                            'No executable V2 Actor construction / no runtime test.',
                            'Pending choices and disputed rules remain blocked, no fabricated Items.'],
            'summary':{
                'npcs':len(output),'printedFeatClauses':198,'printedTalentClauses':110,
                'expectedCrosswalkFeatRowsAfterArmorSplit':203,
                'featItemInstances':sum(z['claimType']=='feat' for z in flat),
                'talentItemInstances':sum(z['claimType']=='talent' for z in flat),
                'totalItemInstances':len(flat),'blockingInstances':len(problems),
                'blockingNPCs':len({x['npc'] for x in problems}),
                'entitlementPendingInstances':sum(z['deferredEntitlement'] is not None for z in flat),
                'sourceSpecifiedScopedInstances':sum(z['sourceScope'] is not None for z in flat),
                'structuredScopedInstances':sum(z['selectedChoice'] is not None for z in flat),
                'catalogHydrated':catalogs is not None,'actorsOwnershipCertified':0,
                'findingsByStatus':dict(Counter(x['acquisitionStatus'] for x in flat))
            },'actors':output,'blockers':problems}


def write_outputs(result,out):
    out.mkdir(parents=True,exist_ok=True)
    (out/'CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
    with (out/'CORE26_GATE14_CHOICE_REPEAT_MATRIX.csv').open('w',newline='',encoding='utf8') as f:
        writer=csv.DictWriter(f,fieldnames=['npc','page','claimType','sourceClause','canonicalName','canonicalId',
                                            'selectedChoice','acquisitionOrdinal','acquisitionStatus','deferredEntitlement','ownedItemId'])
        writer.writeheader()
        for x in result['actors']:
            for r in x['items']:
                writer.writerow({k:r.get(k) for k in writer.fieldnames})
    with (out/'CORE26_GATE14_NPC_READINESS.csv').open('w',newline='',encoding='utf8') as f:
        writer=csv.DictWriter(f,fieldnames=['npc','page','featItemInstances','talentItemInstances','blockingClaims','entitlementSelectionsPending','ownershipCertified'])
        writer.writeheader()
        for a in result['actors']: writer.writerow({k:a.get(k) for k in writer.fieldnames})


def main():
    p=argparse.ArgumentParser()
    p.add_argument('--repo',type=Path,help='optional pinned checkout; verifies exact Git blob hashes before canonical Item hydration')
    p.add_argument('--out',type=Path,default=ROOT/'output')
    a=p.parse_args()
    if a.repo and (a.out.resolve()==a.repo.resolve() or a.repo.resolve() in a.out.resolve().parents):
        raise SystemExit('REFUSED: OUTPUT_WITHIN_SOURCE_REPO')
    registry=read_id_registry();src=parse_printed_lines();actors=read_source_actors()
    catalogs=checked_catalogs(a.repo) if a.repo else None
    result=build(registry,src,actors,catalogs)
    write_outputs(result,a.out)
    print(json.dumps(result['summary'],indent=2))
    if result['summary']['blockingInstances'] or result['summary']['entitlementPendingInstances']:
        print('NOT_IMPORTABLE: unresolved ownership/entitlement prerequisites; outputs are read-only previews.')


if __name__=='__main__': main()
