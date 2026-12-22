import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature8-role-deep-board: roleDeepBoard behaviour',()=>{
 assert.equal(typeof mod.roleDeepBoard,'function','export roleDeepBoard must exist');
 const b=mod.roleDeepBoard(['product-owner','nope'],'en');assert.ok(b[0].depth>=1);assert.equal(b[1].depth,0);assert.equal(b[1].deep,false);
 assert.deepEqual([...mod.roleDeepBoard(null,'en')],[]);assert.match(mod.roleDeepBoard(['nope'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
