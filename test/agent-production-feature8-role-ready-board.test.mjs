import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature8-role-ready-board: roleReadyBoard behaviour',()=>{
 assert.equal(typeof mod.roleReadyBoard,'function','export roleReadyBoard must exist');
 const b=mod.roleReadyBoard(['product-owner','nope'],'en');assert.equal(b.total,2);assert.ok(b.ready>=1);assert.equal(mod.roleReadyBoard(['nope'],'en').ready,0);
 assert.equal(mod.roleReadyBoard(null,'ar').total,0);assert.match(mod.roleReadyBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
