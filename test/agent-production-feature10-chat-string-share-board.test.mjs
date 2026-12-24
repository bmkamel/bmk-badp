import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature10-chat-string-share-board: chatStringShareBoard behaviour',()=>{
 assert.equal(typeof mod.chatStringShareBoard,'function','export chatStringShareBoard must exist');
 const b=mod.chatStringShareBoard(['hi',42],'en');assert.equal(b.strings,1);assert.equal(b.percent,50);
 assert.equal(mod.chatStringShareBoard(null,'en').percent,null);assert.match(mod.chatStringShareBoard([],'ar').label,/[\\u0600-\\u06FF]/u);
});
