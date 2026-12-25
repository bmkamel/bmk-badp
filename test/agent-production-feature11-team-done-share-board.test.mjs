import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature11-team-done-share-board: teamDoneShareBoard behaviour',()=>{
 assert.equal(typeof mod.teamDoneShareBoard,'function','export teamDoneShareBoard must exist');
 const b=mod.teamDoneShareBoard([{status:'done'},{status:'running'}],'en');assert.equal(b.total,2);assert.equal(b.percent,50);
 assert.equal(mod.teamDoneShareBoard(null,'en').percent,null);assert.match(mod.teamDoneShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
