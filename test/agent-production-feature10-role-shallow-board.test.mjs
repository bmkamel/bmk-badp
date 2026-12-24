import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature10-role-shallow-board: roleShallowBoard behaviour',()=>{
 assert.equal(typeof mod.roleShallowBoard,'function','export roleShallowBoard must exist');
 const b=mod.roleShallowBoard(['nope'],'en');assert.equal(b.total,1);assert.equal(b.shallow,0);
 assert.equal(mod.roleShallowBoard(null,'en').total,0);assert.match(mod.roleShallowBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
