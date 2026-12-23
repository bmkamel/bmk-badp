import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature9-queue-running-board: queueRunningBoard behaviour',()=>{
 assert.equal(typeof mod.queueRunningBoard,'function','export queueRunningBoard must exist');
 const b=mod.queueRunningBoard([{status:'running'},{status:'done'}],'en');assert.equal(b.running,1);assert.equal(b.percent,50);
 assert.equal(mod.queueRunningBoard(null,'en').percent,null);assert.match(mod.queueRunningBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
