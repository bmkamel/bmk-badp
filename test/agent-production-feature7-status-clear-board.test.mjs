import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-page.mjs';

test('feature7-status-clear-board: statusClearBoard behaviour',()=>{
 assert.equal(typeof mod.statusClearBoard,'function','export statusClearBoard must exist');
 assert.equal(mod.statusClearBoard(['ready'],'en').clear,true);assert.equal(mod.statusClearBoard(['paused'],'en').clear,false);
 assert.equal(mod.statusClearBoard(null,'ar').clear,null);assert.match(mod.statusClearBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
