import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature9-chat-nonstring-board: chatNonstringBoard behaviour',()=>{
 assert.equal(typeof mod.chatNonstringBoard,'function','export chatNonstringBoard must exist');
 const b=mod.chatNonstringBoard(['hi',42,null],'en');assert.equal(b.total,3);assert.equal(b.nonstring,2);
 assert.equal(mod.chatNonstringBoard(null,'ar').total,0);assert.match(mod.chatNonstringBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
