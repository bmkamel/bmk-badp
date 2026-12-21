import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature6-result-summary-board: resultSummaryBoard behaviour',()=>{
 assert.equal(typeof mod.resultSummaryBoard,'function','export resultSummaryBoard must exist');
 const b=mod.resultSummaryBoard({queued:1,running:2,paused:0,review:1,blocked:0},'en');assert.equal(b.total,4);assert.equal(b.active,3);assert.equal(b.verdict,'busy');
 assert.equal(mod.resultSummaryBoard(null,'en').total,null);assert.equal(mod.resultSummaryBoard(null,'en').verdict,'unverified');assert.match(mod.resultSummaryBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
