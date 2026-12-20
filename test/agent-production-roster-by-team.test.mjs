import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('roster-by-team: rosterByTeam behaviour',()=>{
 assert.equal(typeof mod.rosterByTeam,'function','export rosterByTeam must exist');
 const ids=mod.rosterByTeam(mod.officeRoster[0].team);assert.ok(ids.length>=1);assert.ok(ids.every(id=>mod.officeRoster.some(r=>r.id===id)));
 assert.deepEqual([...mod.rosterByTeam('nope')],[]);
});
