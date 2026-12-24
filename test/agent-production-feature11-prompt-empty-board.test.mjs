import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature11-prompt-empty-board: promptEmptyCountBoard behaviour',()=>{
 assert.equal(typeof mod.promptEmptyCountBoard,'function','export promptEmptyCountBoard must exist');
 const b=mod.promptEmptyCountBoard(['','hi',42],'en');assert.equal(b.total,2);assert.equal(b.empty,1);
 assert.equal(mod.promptEmptyCountBoard(null,'en').total,0);assert.match(mod.promptEmptyCountBoard([],'ar').label,/[\\u0600-\\u06FF]/u);
});
