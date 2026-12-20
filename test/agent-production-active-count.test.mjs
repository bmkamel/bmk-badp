import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('active-count: activeRosterCount behaviour',()=>{
 assert.equal(typeof mod.activeRosterCount,'function','export activeRosterCount must exist');
 assert.equal(mod.activeRosterCount(),mod.activeOfficeRoster.length);assert.ok(mod.activeRosterCount()>0);
});
