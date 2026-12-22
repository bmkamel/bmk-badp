import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature8-queue-failed-board: queueFailedBoard behaviour',()=>{
 assert.equal(typeof mod.queueFailedBoard,'function','export queueFailedBoard must exist');
 assert.equal(mod.queueFailedBoard([{status:'failed'}],'en').attention,true);assert.equal(mod.queueFailedBoard([{status:'running'}],'en').attention,false);
 assert.equal(mod.queueFailedBoard(null,'ar').attention,null);assert.match(mod.queueFailedBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
