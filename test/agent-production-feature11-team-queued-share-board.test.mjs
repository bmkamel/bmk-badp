import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-roster.mjs';

test('feature11-team-queued-share-board: teamQueuedShareBoard behaviour',()=>{
 assert.equal(typeof mod.teamQueuedShareBoard,'function','export teamQueuedShareBoard must exist');
 const b=mod.teamQueuedShareBoard([{status:'queued'},{status:'running'}],'en');assert.equal(b.queued,1);assert.equal(b.percent,50);
 assert.equal(mod.teamQueuedShareBoard(null,'en').percent,null);assert.match(mod.teamQueuedShareBoard(null,'ar').label,/[\\u0600-\\u06FF]/u);
});
