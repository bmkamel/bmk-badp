import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('feature3-role-readiness: roleReadiness behaviour',()=>{
 assert.equal(typeof mod.roleReadiness,'function','export roleReadiness must exist');
 const id=mod.roleProfiles[0].id;const r=mod.roleReadiness(id,[{role:id,status:'blocked'},{role:id,status:'running'}]);assert.equal(r.verdict,'blocked');assert.equal(r.blocked,1);assert.equal(r.active,1);
 assert.equal(mod.roleReadiness('nope',[]).verdict,'unverified');
});
