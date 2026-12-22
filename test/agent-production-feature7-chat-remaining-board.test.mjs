import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature7-chat-remaining-board: chatRemainingBoard behaviour',()=>{
 assert.equal(typeof mod.chatRemainingBoard,'function','export chatRemainingBoard must exist');
 const b=mod.chatRemainingBoard([1,2,3,4],'en');assert.equal(b.full,true);assert.equal(b.remaining,0);assert.equal(mod.chatRemainingBoard([1],'en').remaining,3);
 assert.equal(mod.chatRemainingBoard(null,'ar').remaining,4);assert.match(mod.chatRemainingBoard([1],'ar').label,/[\u0600-\u06FF]/u);
});
