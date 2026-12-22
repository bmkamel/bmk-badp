import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature7-role-known-board: roleKnownBoard behaviour',()=>{
 assert.equal(typeof mod.roleKnownBoard,'function','export roleKnownBoard must exist');
 const b=mod.roleKnownBoard(['product-owner','nope'],'en');assert.equal(b[0].known,true);assert.equal(b[1].known,false);
 assert.deepEqual([...mod.roleKnownBoard(null,'en')],[]);assert.match(mod.roleKnownBoard(['nope'],'ar')[0].label,/[\u0600-\u06FF]/u);
});
