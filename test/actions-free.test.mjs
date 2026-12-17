import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
test('actions free rules documented',()=>{const d=fs.readFileSync('docs/actions-free.md','utf8');assert.match(d,/ubuntu-latest/);assert.match(d,/cancel-in-progress|concurrency/);});
