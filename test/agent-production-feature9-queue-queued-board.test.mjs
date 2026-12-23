import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature9-queue-queued-board: queueQueuedBoard behaviour',()=>{
 assert.equal(typeof mod.queueQueuedBoard,'function','export queueQueuedBoard must exist');
 const b=mod.queueQueuedBoard([{status:'queued'},{status:'blocked'},{status:'done'}],'en');assert.equal(b.total,3);assert.equal(b.queued,1);assert.equal(b.waiting,2);
 assert.equal(mod.queueQueuedBoard(null,'ar').total,0);assert.match(mod.queueQueuedBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
