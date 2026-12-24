import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature10-team-active-share-board: teamActiveShareBoard behaviour',()=>{
 assert.equal(typeof mod.teamActiveShareBoard,'function','export teamActiveShareBoard must exist');
 const r=mod.officeRoster[0];const b=mod.teamActiveShareBoard([{role:r.id,status:'blocked'},{role:r.id,status:'running'}],'en');assert.equal(b.total,2);assert.equal(b.percent,50);
 assert.equal(mod.teamActiveShareBoard(null,'en').percent,null);assert.match(mod.teamActiveShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
