import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roles.mjs';

test('authority-counts: authorityCounts behaviour',()=>{
 assert.equal(typeof mod.authorityCounts,'function','export authorityCounts must exist');
 const c=mod.authorityCounts();assert.equal(Object.values(c).reduce((a,b)=>a+b,0),mod.roleProfiles.length);
 assert.ok(Object.values(c).every(n=>Number.isInteger(n)&&n>0));
 assert.ok(Object.isFrozen(c));
});
