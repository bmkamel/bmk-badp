import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature7-queue-clear-board: queueClearBoard behaviour',()=>{
 assert.equal(typeof mod.queueClearBoard,'function','export queueClearBoard must exist');
 assert.equal(mod.queueClearBoard([{status:'running'}],'en').clear,true);assert.equal(mod.queueClearBoard([{status:'blocked'}],'en').clear,false);
 assert.equal(mod.queueClearBoard(null,'ar').clear,null);assert.match(mod.queueClearBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
