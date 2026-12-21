import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature5-team-board: teamBoard behaviour',()=>{
 assert.equal(typeof mod.teamBoard,'function','export teamBoard must exist');
 const r=mod.officeRoster[0];const b=mod.teamBoard([{role:r.id,status:'blocked'}],'en');assert.equal(b[0].team,r.team);assert.equal(b[0].blocked,1);assert.match(b[0].label,/1/u);
 assert.ok(mod.teamBoard(null,'en').every(x=>x.total===0));assert.match(mod.teamBoard(null,'ar')[0].label,/[؀-ۿ]/u);
});
