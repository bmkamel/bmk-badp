import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature8-roster-busy-board: rosterBusyBoard behaviour',()=>{
 assert.equal(typeof mod.rosterBusyBoard,'function','export rosterBusyBoard must exist');
 const r=mod.officeRoster[0];const b=mod.rosterBusyBoard([{role:r.id,status:'running'}],'en');assert.equal(b.busy,1);assert.ok(b.teams>=1);
 assert.equal(mod.rosterBusyBoard(null,'ar').busy,0);assert.match(mod.rosterBusyBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
