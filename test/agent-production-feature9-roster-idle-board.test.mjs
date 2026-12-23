import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature9-roster-idle-board: rosterIdleBoard behaviour',()=>{
 assert.equal(typeof mod.rosterIdleBoard,'function','export rosterIdleBoard must exist');
 const r=mod.officeRoster[0];const b=mod.rosterIdleBoard([{role:r.id,status:'running'}],'en');assert.equal(b.idle,b.teams-1);assert.ok(b.teams>=1);
 const m=mod.rosterIdleBoard(null,'ar');assert.equal(m.idle,m.teams);assert.match(m.label,/[\u0600-\u06FF]/u);
});
