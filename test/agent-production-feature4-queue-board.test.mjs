import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature4-queue-board: queueBoard behaviour',()=>{
 assert.equal(typeof mod.queueBoard,'function','export queueBoard must exist');
 const b=mod.queueBoard([{status:'queued'},{status:'queued'},{status:'blocked'}],'en');assert.deepEqual(b.map(x=>x.status),['queued','running','blocked','verified']);assert.equal(b[0].count,2);assert.equal(b[2].count,1);
 assert.ok(mod.queueBoard(null,'en').every(x=>x.count===0));assert.match(mod.queueBoard([],'ar')[0].label,/[؀-ۿ]/u);
});
