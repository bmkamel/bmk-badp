import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('team-count: officeTeamCount behaviour',()=>{
 assert.equal(typeof mod.officeTeamCount,'function','export officeTeamCount must exist');
 assert.equal(mod.officeTeamCount(),mod.officeTeams.length);assert.ok(mod.officeTeamCount()>0);
});
