import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature7-role-depth-board: roleDepthBoard behaviour',()=>{
 assert.equal(typeof mod.roleDepthBoard,'function','export roleDepthBoard must exist');
 const b=mod.roleDepthBoard(['product-owner','nope'],'en');assert.equal(b.total,2);assert.ok(b.maxDepth>=1);
 assert.equal(mod.roleDepthBoard(null,'ar').maxDepth,0);assert.match(mod.roleDepthBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
