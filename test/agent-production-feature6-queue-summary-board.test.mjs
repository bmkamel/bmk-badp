import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature6-queue-summary-board: queueSummaryBoard behaviour',()=>{
 assert.equal(typeof mod.queueSummaryBoard,'function','export queueSummaryBoard must exist');
 const b=mod.queueSummaryBoard([{status:'blocked'},{status:'running'}],'en');assert.equal(b.total,2);assert.equal(b.blocked,1);assert.equal(b.percentBlocked,50);
 assert.equal(mod.queueSummaryBoard(null,'ar').percentBlocked,null);assert.match(mod.queueSummaryBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
