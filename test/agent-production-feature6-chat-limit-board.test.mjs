import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature6-chat-limit-board: chatLimitBoard behaviour',()=>{
 assert.equal(typeof mod.chatLimitBoard,'function','export chatLimitBoard must exist');
 const b=mod.chatLimitBoard([1,2,3,4],'en');assert.equal(b.limit,4);assert.equal(b.verdict,'near-limit');assert.equal(mod.chatLimitBoard([1],'en').verdict,'ok');
 assert.equal(mod.chatLimitBoard(null,'ar').total,0);assert.match(mod.chatLimitBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
