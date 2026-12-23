import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature9-team-total-board: teamTotalBoard behaviour',()=>{
 assert.equal(typeof mod.teamTotalBoard,'function','export teamTotalBoard must exist');
 const r=mod.officeRoster[0];const b=mod.teamTotalBoard([{role:r.id,status:'running'}],'en');assert.equal(b[0].team,r.team);assert.equal(b[0].total,1);
 assert.ok(mod.teamTotalBoard(null,'ar').every(x=>x.total===0));assert.match(mod.teamTotalBoard(null,'ar')[0].label,/[\u0600-\u06FF]/u);
});
