import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature9-role-depth-share-board: roleDepthShareBoard behaviour',()=>{
 assert.equal(typeof mod.roleDepthShareBoard,'function','export roleDepthShareBoard must exist');
 const b=mod.roleDepthShareBoard(['nope'],'en');assert.equal(b.deep,0);assert.equal(b.percent,0);
 assert.equal(mod.roleDepthShareBoard(null,'en').percent,null);assert.match(mod.roleDepthShareBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
