import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature8-prompt-empty-board: promptEmptyBoard behaviour',()=>{
 assert.equal(typeof mod.promptEmptyBoard,'function','export promptEmptyBoard must exist');
 const b=mod.promptEmptyBoard(['hi','  ',42],'en');assert.equal(b.total,2);assert.equal(b.empty,1);
 assert.equal(mod.promptEmptyBoard(null,'ar').total,0);assert.match(mod.promptEmptyBoard([],'ar').label,/[\u0600-\u06FF]/u);
});
