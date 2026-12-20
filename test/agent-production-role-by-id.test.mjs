import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('role-by-id: roleById behaviour',()=>{
 assert.equal(typeof mod.roleById,'function','export roleById must exist');
 assert.equal(mod.roleById(mod.roleProfiles[0].id).id,mod.roleProfiles[0].id);
 assert.equal(mod.roleById('nope'),null);
});
