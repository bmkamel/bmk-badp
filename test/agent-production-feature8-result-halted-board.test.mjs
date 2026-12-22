import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature8-result-halted-board: resultHaltedBoard behaviour',()=>{
 assert.equal(typeof mod.resultHaltedBoard,'function','export resultHaltedBoard must exist');
 const b=mod.resultHaltedBoard({paused:1,blocked:2},'en');assert.equal(b.halted,3);assert.equal(b.blocked,2);
 assert.equal(mod.resultHaltedBoard(null,'en').halted,null);assert.match(mod.resultHaltedBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
