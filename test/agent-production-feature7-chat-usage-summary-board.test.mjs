import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature7-chat-usage-summary-board: chatUsageSummaryBoard behaviour',()=>{
 assert.equal(typeof mod.chatUsageSummaryBoard,'function','export chatUsageSummaryBoard must exist');
 const b=mod.chatUsageSummaryBoard([1,2],'en');assert.equal(b.limit,4);assert.equal(b.percent,50);assert.equal(mod.chatUsageSummaryBoard([1,2,3,4,5],'en').percent,100);
 assert.equal(mod.chatUsageSummaryBoard(null,'ar').percent,0);assert.match(mod.chatUsageSummaryBoard([1],'ar').label,/[\u0600-\u06FF]/u);
});
