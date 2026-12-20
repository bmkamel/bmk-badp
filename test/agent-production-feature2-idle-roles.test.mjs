import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature2-idle-roles: idleRoles behaviour',()=>{
 assert.equal(typeof mod.idleRoles,'function','export idleRoles must exist');
 const r=mod.activeOfficeRoster[0];assert.ok(!mod.idleRoles([{role:r.id,status:'running'}]).includes(r.id));
 assert.equal(mod.idleRoles(null).length,mod.activeOfficeRoster.length);
});
