import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature10-role-known-share-board: roleKnownShareBoard behaviour',()=>{
 assert.equal(typeof mod.roleKnownShareBoard,'function','export roleKnownShareBoard must exist');
 const b=mod.roleKnownShareBoard(['product-owner','nope'],'en');assert.equal(b.known,1);assert.equal(b.percent,50);
 assert.equal(mod.roleKnownShareBoard(null,'en').percent,null);assert.match(mod.roleKnownShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
