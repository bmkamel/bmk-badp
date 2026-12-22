import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature8-team-blocked-board: teamBlockedBoard behaviour',()=>{
 assert.equal(typeof mod.teamBlockedBoard,'function','export teamBlockedBoard must exist');
 const r=mod.officeRoster[0];const b=mod.teamBlockedBoard([{role:r.id,status:'blocked'}],'en');assert.equal(b[0].team,r.team);assert.equal(b[0].blocked,1);
 assert.ok(mod.teamBlockedBoard(null,'ar').every(x=>x.blocked===0));assert.match(mod.teamBlockedBoard(null,'ar')[0].label,/[\u0600-\u06FF]/u);
});
