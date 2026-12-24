import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature11-role-unique-share-board: roleUniqueShareBoard behaviour',()=>{
 assert.equal(typeof mod.roleUniqueShareBoard,'function','export roleUniqueShareBoard must exist');
 const b=mod.roleUniqueShareBoard(['product-owner','product-owner'],'en');assert.equal(b.unique,1);assert.equal(b.percent,50);
 assert.equal(mod.roleUniqueShareBoard(null,'en').percent,null);assert.match(mod.roleUniqueShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
