import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature7-team-load-board: teamLoadBoard behaviour',()=>{
 assert.equal(typeof mod.teamLoadBoard,'function','export teamLoadBoard must exist');
 const r=mod.officeRoster[0];const b=mod.teamLoadBoard([{role:r.id,status:'running'}],'en');assert.equal(b[0].team,r.team);assert.equal(b[0].load,'busy');
 assert.ok(mod.teamLoadBoard(null,'ar').every(x=>x.load==='idle'));assert.match(mod.teamLoadBoard(null,'ar')[0].label,/[\u0600-\u06FF]/u);
});
