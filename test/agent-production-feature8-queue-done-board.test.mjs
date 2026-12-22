import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature8-queue-done-board: queueDoneBoard behaviour',()=>{
 assert.equal(typeof mod.queueDoneBoard,'function','export queueDoneBoard must exist');
 const b=mod.queueDoneBoard([{status:'done'},{status:'running'}],'en');assert.equal(b.done,1);assert.equal(b.percent,50);
 assert.equal(mod.queueDoneBoard(null,'ar').percent,null);assert.match(mod.queueDoneBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
