import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature6-roster-summary-board: rosterSummaryBoard behaviour',()=>{
 assert.equal(typeof mod.rosterSummaryBoard,'function','export rosterSummaryBoard must exist');
 const r=mod.officeRoster[0];const b=mod.rosterSummaryBoard([{role:r.id,status:'blocked'},{role:r.id,status:'running'}],'en');assert.equal(b.total,2);assert.equal(b.blocked,1);assert.ok(b.teams>=1);
 assert.equal(mod.rosterSummaryBoard(null,'ar').total,0);assert.match(mod.rosterSummaryBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
