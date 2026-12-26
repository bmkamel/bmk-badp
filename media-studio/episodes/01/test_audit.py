from audit_gate import audit, ROOT, PACK, T
from collections import Counter
from unittest.mock import patch
from unittest import TestCase

case = TestCase()
assert Counter(r['status'] for r in audit()['claims']) == dict(verified=19, provisional=2, unresolved=1)
with case.assertRaises(ValueError):
    audit(release=True)
with case.assertRaises(ValueError):
    audit((ROOT/'claims.json').read_bytes().replace(b'pending', b'approved'))
with patch.dict(PACK, version='old'):
    with case.assertRaises(ValueError):
        audit()
assert 'AG27' in PACK['refs']['PUBPPE']['locator'] and '5.8' in PACK['refs']['P5']['locator']
assert 'بداية الفترة' in T[61]['text'] and 'مبكر' in T[61]['text']
entries = [b['entry'] for b in PACK['boards'] if b['entry']]
assert len(entries) == 3
balances = Counter()
for rows in entries:
    assert sum(d-c for _,d,c in rows) == 0
    for name,d,c in rows:
        balances[name] += d-c
assert dict(balances) == {'معدات':120000,'البنك':-120000,'المورد':0,'مصروف إهلاك':24000,'مجمع الإهلاك':-24000}
cost = balances['معدات']
dep = cost//5
assert dep == balances['مصروف إهلاك'] and cost-dep == 96000
sales = 1200*80
expense = 60000+dep
assert sales-72000 == 24000 and sales-expense == 12000
assert expense/1200 == 70 and round(expense/900,2) == 93.33
assert expense/1000 == 84 and 9/12 == .75 and round(1000/12,1) == 83.3
print('PASS evidence, tampering, gate, entries and ratios')
