import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature7-result-clear-board: resultClearBoard behaviour',()=>{
 assert.equal(typeof mod.resultClearBoard,'function','export resultClearBoard must exist');
 assert.equal(mod.resultClearBoard({blocked:0,running:1},'en').clear,true);assert.equal(mod.resultClearBoard({blocked:1,running:0},'en').clear,false);
 assert.equal(mod.resultClearBoard(null,'ar').clear,null);assert.match(mod.resultClearBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
