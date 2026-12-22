import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature8-chat-strings-board: chatStringsBoard behaviour',()=>{
 assert.equal(typeof mod.chatStringsBoard,'function','export chatStringsBoard must exist');
 const b=mod.chatStringsBoard(['hi',42,'yo'],'en');assert.equal(b.total,3);assert.equal(b.strings,2);
 assert.equal(mod.chatStringsBoard(null,'ar').total,0);assert.match(mod.chatStringsBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
