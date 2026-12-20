import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('essential-count: essentialRoleCount behaviour',()=>{
 assert.equal(typeof mod.essentialRoleCount,'function','export essentialRoleCount must exist');
 const n=mod.essentialRoleCount();assert.ok(Number.isInteger(n)&&n>0&&n<=mod.roleProfiles.length);
});
