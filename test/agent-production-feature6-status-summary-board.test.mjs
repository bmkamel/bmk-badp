import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature6-status-summary-board: statusSummaryBoard behaviour',()=>{
 assert.equal(typeof mod.statusSummaryBoard,'function','export statusSummaryBoard must exist');
 const b=mod.statusSummaryBoard(['ready','working','blocked','paused','weird'],'en');assert.equal(b.total,5);assert.equal(b.ready,1);assert.equal(b.blocked,1);assert.equal(b.unverified,1);
 assert.equal(mod.statusSummaryBoard(null,'ar').total,0);assert.match(mod.statusSummaryBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
