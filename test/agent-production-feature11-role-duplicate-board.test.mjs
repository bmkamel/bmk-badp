import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature11-role-duplicate-board: roleDuplicateBoard behaviour',()=>{
 assert.equal(typeof mod.roleDuplicateBoard,'function','export roleDuplicateBoard must exist');
 const b=mod.roleDuplicateBoard(['product-owner','product-owner','nope'],'en');assert.equal(b.total,3);assert.equal(b.unique,2);assert.equal(b.duplicates,1);
 assert.equal(mod.roleDuplicateBoard(null,'en').total,0);assert.match(mod.roleDuplicateBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
