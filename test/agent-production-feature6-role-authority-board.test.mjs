import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature6-role-authority-board: roleAuthorityBoard behaviour',()=>{
 assert.equal(typeof mod.roleAuthorityBoard,'function','export roleAuthorityBoard must exist');
 const b=mod.roleAuthorityBoard(['product-owner','nope'],'en');assert.ok(b[0].depth>=1);assert.equal(b[0].known,true);assert.equal(b[1].depth,0);assert.equal(b[1].known,false);
 assert.deepEqual([...mod.roleAuthorityBoard(null,'en')],[]);assert.match(mod.roleAuthorityBoard(['nope'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
