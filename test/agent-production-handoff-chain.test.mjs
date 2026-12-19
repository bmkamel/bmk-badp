import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('handoff-chain: handoffChain behaviour',()=>{
 assert.equal(typeof mod.handoffChain,'function','export handoffChain must exist');
 const c=mod.handoffChain('product-owner');assert.ok(c.length>=1);assert.equal(new Set(c).size,c.length);assert.ok(!c.includes('owner'));
 assert.deepEqual([...mod.handoffChain('nope')],[]);
});
