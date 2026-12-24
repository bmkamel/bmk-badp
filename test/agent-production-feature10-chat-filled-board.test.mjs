import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature10-chat-filled-board: chatFilledBoard behaviour',()=>{
 assert.equal(typeof mod.chatFilledBoard,'function','export chatFilledBoard must exist');
 const b=mod.chatFilledBoard(['hi','  ',42],'en');assert.equal(b.total,3);assert.equal(b.filled,1);
 assert.equal(mod.chatFilledBoard(null,'en').total,0);assert.match(mod.chatFilledBoard([],'ar').label,/[\\u0600-\\u06FF]/u);
});
