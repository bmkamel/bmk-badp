import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature9-role-unknown-board: roleUnknownBoard behaviour',()=>{
 assert.equal(typeof mod.roleUnknownBoard,'function','export roleUnknownBoard must exist');
 const b=mod.roleUnknownBoard(['product-owner','nope'],'en');assert.equal(b.total,2);assert.equal(b.unknown,1);assert.equal(mod.roleUnknownBoard(['product-owner'],'en').unknown,0);
 assert.equal(mod.roleUnknownBoard(null,'ar').total,0);assert.match(mod.roleUnknownBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
