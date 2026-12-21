import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature6-chat-history-board: chatHistoryBoard behaviour',()=>{
 assert.equal(typeof mod.chatHistoryBoard,'function','export chatHistoryBoard must exist');
 const b=mod.chatHistoryBoard([1,2,3,4],'en');assert.equal(b.total,4);assert.equal(b.nearLimit,true);assert.equal(b.remaining,0);
 assert.equal(mod.chatHistoryBoard(null,'ar').remaining,4);assert.match(mod.chatHistoryBoard([1],'ar').label,/[\u0600-\u06FF]/u);
});
