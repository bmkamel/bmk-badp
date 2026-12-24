import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature9-chat-empty-board: chatEmptyBoard behaviour',()=>{
 assert.equal(typeof mod.chatEmptyBoard,'function','export chatEmptyBoard must exist');
 const b=mod.chatEmptyBoard(['  ','hi'],'en');assert.equal(b.empty,1);assert.equal(b.percent,50);
 assert.equal(mod.chatEmptyBoard(null,'en').percent,null);assert.match(mod.chatEmptyBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
