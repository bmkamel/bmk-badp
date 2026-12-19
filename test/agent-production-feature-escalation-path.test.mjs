import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature-escalation-path: escalationPath behaviour',()=>{
 assert.equal(typeof mod.escalationPath,'function','export escalationPath must exist');
 const p=mod.escalationPath('product-owner');assert.ok(p.length>=2);assert.equal(p[0].id,'product-owner');assert.ok(p.every(x=>x.authorityKind));
 assert.equal(new Set(p.map(x=>x.id)).size,p.length);assert.ok(!p.some(x=>x.id==='owner'));
 assert.deepEqual([...mod.escalationPath('nope')],[]);
});
