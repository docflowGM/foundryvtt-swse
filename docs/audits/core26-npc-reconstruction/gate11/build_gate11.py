import json,csv,re,math,pathlib,collections
ROOT=pathlib.Path('/mnt/data/core26_gate11')
plan=json.load(open('/mnt/data/core26_gate09/data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json'))
# Printed BAB and class histories transcribed from the Core 26 source rolling JSON,
# independently checked against the 26 plan identities; not taken from actor values.
rows=[
(261,17,'Jedi 7/Jedi Knight 5/Ace Pilot 2/Sith Apprentice 2/Sith Lord 3'),
(262,14,'Jedi 7/Jedi Knight 5/Jedi Master 2'),
(263,7,'Noble 10'),
(264,9,'Scout 1/Jedi 7/Ace Pilot 2/Jedi Knight 1'),
(264,8,'Noble 8/Soldier 2'),
(265,9,'Scoundrel 5/Soldier 2/Ace Pilot 3/Gunslinger 2'),
(266,7,'Scout 6/Scoundrel 4'),
(267,6,'Scoundrel 8'),
(268,20,'Jedi 8/Jedi Knight 7/Jedi Master 5'),
(269,18,'Noble 6/Jedi 1/Sith Apprentice 8/Sith Lord 5'),
(270,14,'Scout 3/Soldier 5/Bounty Hunter 5/Elite Trooper 2'),
(271,13,'Soldier 8/Elite Trooper 3/Officer 3'),
(279,3,'Nonheroic 4'),
(279,4,'Nonheroic 6'),
(279,6,'Nonheroic 8'),
(280,6,'Nonheroic 4/Noble 3/Officer 1'),
(280,2,'Nonheroic 3'),
(281,4,'Nonheroic 6'),
(281,4,'Nonheroic 6'),
(282,7,'Nonheroic 6/Soldier 2/Officer 1'),
(282,10,'Nonheroic 6/Soldier 3/Elite Trooper 3'),
(282,3,'Scoundrel 5'),
(283,8,'Nonheroic 4/Scout 3/Bounty Hunter 3'),
(283,5,'Scoundrel 4/Noble 3/Crime Lord 1'),
(284,4,'Soldier 4'),
(284,1,'Nonheroic 2')]
medium={'Noble','Scoundrel','Scout','Ace Pilot','Crime Lord'}
fast={'Jedi','Jedi Knight','Jedi Master','Sith Apprentice','Sith Lord','Soldier','Gunslinger','Bounty Hunter','Elite Trooper','Officer'}
# BAB is the SUM of each class's level-specific BAB, NOT 3/4 of total character level.
# Nonheroic exact values are from scripts/actors/derived/bab-calculator.js at pinned ref.
nonheroic=[0,1,2,3,3,4,5,6,6,7,8,9,9,10,11,12,12,13,14,15]
assert len(plan['actors'])==len(rows)==26
output=[]
for a,(page,printed,history) in zip(plan['actors'],rows):
    assert a['sourcePage']==page,(a['printedName'],a['sourcePage'],page)
    components=[]
    for part in history.split('/'):
        m=re.fullmatch(r'(.+?)\s+(\d+)',part)
        assert m,part
        klass,level=m.group(1),int(m.group(2))
        if klass in fast: bab=level
        elif klass in medium: bab=math.floor(level*3/4)
        elif klass=='Nonheroic': bab=nonheroic[level-1]
        else: raise ValueError(klass)
        components.append({'class':klass,'levels':level,'bab':bab})
    calculated=sum(c['bab'] for c in components)
    inv=a['plannedPhysicalInventory']
    counts={k:sum(int(x.get('quantity',1)) for x in inv if x.get('category')==v) for k,v in [('weapons','weapon'),('armor','armor'),('equipment','equipment')]}
    record={'sourceId':a['sourceId'],'npc':a['printedName'],'page':page,'printedBAB':printed,'classHistory':components,'independentClassBAB':calculated,'delta':calculated-printed,'babDisposition':'PRINTED_MATCHES_CLASS_BAB' if calculated==printed else 'BAB_DIFFERENCE_NEEDS_RULE_REVIEW','inventoryPlan':counts,'inventoryClaimCount':len(inv),'inventoryNotApplied':True,'classItemsVerified':False,'featTalentItemsVerified':False,'forceItemsVerified':False,'v2DerivedStatsExecuted':False,'statisticComparisonScope':'BAB_ONLY','issues':a.get('issues',[]),'ownershipStatus':'NOT_CERTIFIED'}
    output.append(record)
assert len({r['sourceId'] for r in output})==26
summary={'schema':'swse.core26.gate11.offline-bab-preflight/1.0','baseline':'aee4ed9d8f36b4bac50b32bc1e876a86a66df44a','scope':'26 source identities; class BAB arithmetic and Gate09 inventory plan; no actual actor construction','sourceOfPrintedBAB':'Core 26 rolling mechanical JSON, inspected in current conversation','sourceOfClassRates':'Pinned packs/classes.db class progression, confirmed fast/medium rates','sourceOfNonheroicBAB':'Pinned scripts/actors/derived/bab-calculator.js exact table','total':26,'babMatches':sum(r['delta']==0 for r in output),'babDifferences':sum(r['delta']!=0 for r in output),'babDiscrepancies':[{'npc':r['npc'],'printed':r['printedBAB'],'calculated':r['independentClassBAB'],'delta':r['delta']} for r in output if r['delta']!=0],'inventoryPlannedTotals':{k:sum(r['inventoryPlan'][k] for r in output) for k in ('weapons','armor','equipment')},'inventoryClaimRows':{k:sum(sum(x.get('category')==v for x in a['plannedPhysicalInventory']) for a in plan['actors']) for k,v in [('weapons','weapon'),('armor','armor'),('equipment','equipment')]} ,'certifiedOwnedActors':0,'runtimeCertifiedActors':0}
assert summary['inventoryClaimRows']=={'weapons':64,'armor':12,'equipment':55},summary['inventoryClaimRows']
(ROOT/'CORE26_GATE11_BAB_OWNERSHIP_MATRIX.json').write_text(json.dumps({'summary':summary,'actors':output},indent=2,ensure_ascii=False)+'\n')
with (ROOT/'CORE26_GATE11_MATRIX.csv').open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=['npc','page','printedBAB','independentClassBAB','delta','babDisposition','weapons','armor','equipment','ownershipStatus']);w.writeheader()
 for r in output:w.writerow({k:(r['inventoryPlan'].get(k) if k in ('weapons','armor','equipment') else r.get(k)) for k in w.fieldnames})
report=['# Core 26 — Gate 11: Ownership-versus-calculation diagnostic preflight','',f"**Pinned source:** `{summary['baseline']}`. **26/26** source identities examined. No repository or Actor mutations.",'', '## Results','',f"- Class BAB arithmetic agrees with printed BAB for **{summary['babMatches']}/26** NPCs.",f"- **{summary['babDifferences']}** BAB differences require source/rule adjudication; these are **not yet proven V2 engine defects**.",'- Planned physical ownership: **64 weapon claims, 12 armor claims, 55 equipment claim rows** (not applied). Equipment quantity sums to 60 physical units; claim-row counts and unit counts must not be conflated.','- Full V2 Item ownership verified: **0/26**. V2 Actor-derived calculations executed: **0/26**.','- The 26-row matrix is a **preflight**, not full mechanical certification.','', '## Per-NPC BAB comparison','', '| NPC | Printed BAB | Class BAB | Difference |','|---|---:|---:|---:|']
for r in output:report.append(f"| {r['npc']} | +{r['printedBAB']} | +{r['independentClassBAB']} | {r['delta']:+d} |")
report+=['','## Interpretation','','Class BAB was recomputed from the printed multiclass line using class-by-class fast/medium progression and the pinned Nonheroic BAB table. The calculation is independent of the stored NPC Actor values, but it is **not an execution of the Foundry V2 BAB engine**. Differences may indicate a source exception, class-record error, transcription issue, or actual rules conflict; none should be patched by adding arbitrary modifiers.','','## Ownership gate','','The Gate 09 inventory is a source-backed plan, not verified embedded V2 Items. Gate 06 class/feat/talent/Force ownership data is not present in the uploaded Gate 08–10 changed-files packages. Therefore, no NPC passes the complete ownership gate. The remaining canonical Flight Suit Fortitude bonus, Grievous cyborg systems, and attachment installation relationships also remain unresolved.','','## Next verification','','Reconstruct 26 complete Actors using actual pinned canonical Items, class-level Items, scoped feat/talent choices, Force suite, and the Gate 09 physical plan. For each Actor: (1) certify ownership; (2) run the existing V2 BAB/defense/skill/attack authorities offline; (3) compare printed, V2, and independently established RAW values; (4) classify every difference. Preserve published HP as the initial resource and keep printed totals in audit-only data.','','**No Foundry runtime certification or production compendium mutation was performed.**']
(ROOT/'CORE26_GATE11_REPORT.md').write_text('\n'.join(report)+'\n')
print(json.dumps(summary,indent=2))
