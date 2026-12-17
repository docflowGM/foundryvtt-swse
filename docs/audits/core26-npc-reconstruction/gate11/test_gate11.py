import json,pathlib
p=pathlib.Path(__file__).parent
j=json.loads((p/'CORE26_GATE11_BAB_OWNERSHIP_MATRIX.json').read_text())
a=j['actors'];s=j['summary']
assert len(a)==26 and len({r['sourceId'] for r in a})==26
assert sum(r['delta']==0 for r in a)==24
assert {r['npc'] for r in a if r['delta']}=={'Darth Vader (Episode IV)','General Grievous'}
assert s['inventoryClaimRows']=={'weapons':64,'armor':12,'equipment':55}
assert s['inventoryPlannedTotals']=={'weapons':64,'armor':12,'equipment':60}
assert all(not r['v2DerivedStatsExecuted'] and r['ownershipStatus']=='NOT_CERTIFIED' for r in a)
assert all(r['independentClassBAB']==sum(c['bab'] for c in r['classHistory']) for r in a)
print('Gate 11 offline invariants: PASS (7 assertions)')
