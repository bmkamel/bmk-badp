import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature8-chat-full-board: chatFullBoard behaviour',()=>{
 assert.equal(typeof mod.chatFullBoard,'function','export chatFullBoard must exist');
 const b=mod.chatFullBoard([1,2,3,4],'en');assert.equal(b.full,true);assert.equal(b.remaining,0);assert.equal(mod.chatFullBoard([1],'en').full,false);
 assert.equal(mod.chatFullBoard(null,'ar').remaining,4);assert.match(mod.chatFullBoard([1],'ar').label,/[\u0600-\u06FF]/u);
});
