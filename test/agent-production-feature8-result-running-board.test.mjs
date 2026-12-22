import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature8-result-running-board: resultRunningBoard behaviour',()=>{
 assert.equal(typeof mod.resultRunningBoard,'function','export resultRunningBoard must exist');
 const b=mod.resultRunningBoard({running:2,review:1},'en');assert.equal(b.active,3);assert.equal(b.running,2);
 assert.equal(mod.resultRunningBoard(null,'en').active,null);assert.match(mod.resultRunningBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
