"""Pinned EP01 evidence coverage. No authority to grant publication."""
import hashlib
import json
from boards import ROOT, PACK, PINS, T

DIGEST = 'aff5a016298d921be03c4b2d98e21c9d04f9f231f1b7b030be51c13102515d68'

def audit(raw=None, release=False):
    if raw is None:
        raw = (ROOT / 'claims.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != DIGEST:
        raise ValueError('changed evidence ledger')
    data = json.loads(raw)
    if (data['pins'] != PINS or data['version'] != PACK['version']
            or data['asOf'] != PACK['asOf'] or PACK['publicationAllowed'] is not False
            or PACK['review'] != 'draft'):
        raise ValueError('episode mismatch')
    covered = []
    for row in data['claims']:
        board = PACK['boards'][int(row['board']) - 1]
        ids = [t['id'] for t in T if t['cue']['boardId'] == board['id']]
        if (board['id'] != row['board'] or not row['claim'] or not row['turns']
                or not set(row['turns']) <= set(ids)
                or not row['evidence'] or not set(row['evidence']) <= set(board['sources'])
                or not set(row['evidence']) <= PACK['refs'].keys()
                or row['status'] not in ('verified','provisional','unresolved')):
            raise ValueError('invalid evidence mapping')
        if row['turns'] == ids and row['evidence'] == board['sources']:
            covered.extend(ids)
    if covered != [t['id'] for t in T]:
        raise ValueError('missing or reordered evidence')
    if release and (any(r['status'] != 'verified' for r in data['claims'])
                    or data['humanApproval'] != 'approved'):
        raise ValueError('open evidence or academic review pending')
    return data
