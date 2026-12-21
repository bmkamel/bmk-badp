import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature5-escalation-board: escalationBoard behaviour',()=>{
 assert.equal(typeof mod.escalationBoard,'function','export escalationBoard must exist');
 const b=mod.escalationBoard(['product-owner','nope'],'en');assert.ok(b[0].depth>=2);assert.equal(b[0].verdict,'ready');assert.equal(b[1].verdict,'unverified');
 assert.deepEqual([...mod.escalationBoard(null,'en')],[]);assert.match(mod.escalationBoard(['nope'],'ar')[0].label,/[؀-ۿ]/u);
});
