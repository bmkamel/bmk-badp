"""Metadata checks only. No generated media or model inference."""
from wangp import bank,validate,plan
from unittest import TestCase
from pathlib import Path
import tempfile,subprocess,json,sys

cli=[sys.executable,str(Path(__file__).with_name('assemble.py')),'wangp']
m=json.loads(subprocess.check_output(cli+['template']))
assert m==bank() and len(m['shots'])==66
validate(m)
case=TestCase()
for field in ('id','speakerId','seed','camera','board'):
    bad=bank()
    bad['shots'][0][field]=bad['shots'][1][field] if field!='board' else '99'
    with case.assertRaises(ValueError):validate(bad)
with tempfile.TemporaryDirectory() as directory:
    f=Path(directory)/'bank.json'
    f.write_text(json.dumps(m))
    with case.assertRaisesRegex(ValueError,'rights pending'):plan(f,f.parent/'out')
    assert not (f.parent/'out').exists()
print('PASS 66 pinned turn slots, identity, camera, board, uniqueness, pending rights')
