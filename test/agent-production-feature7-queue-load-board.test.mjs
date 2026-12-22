import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature7-queue-load-board: queueLoadBoard behaviour',()=>{
 assert.equal(typeof mod.queueLoadBoard,'function','export queueLoadBoard must exist');
 const b=mod.queueLoadBoard([{status:'queued'},{status:'running'},{status:'blocked'}],'en');assert.equal(b.load,2);assert.equal(b.queued,1);
 assert.equal(mod.queueLoadBoard(null,'ar').load,0);assert.match(mod.queueLoadBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
