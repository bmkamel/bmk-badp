import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature5-chat-usage-board: chatUsageBoard behaviour',()=>{
 assert.equal(typeof mod.chatUsageBoard,'function','export chatUsageBoard must exist');
 const b=mod.chatUsageBoard([1,2,3,4],'en');assert.equal(b.nearLimit,true);assert.equal(b.remaining,0);
 assert.equal(mod.chatUsageBoard(null,'en').remaining,4);assert.match(mod.chatUsageBoard([1],'ar').label,/[؀-ۿ]/u);
});
