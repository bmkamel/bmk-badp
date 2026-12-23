import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature9-result-queued-board: resultQueuedBoard behaviour',()=>{
 assert.equal(typeof mod.resultQueuedBoard,'function','export resultQueuedBoard must exist');
 const b=mod.resultQueuedBoard({queued:2,review:1},'en');assert.equal(b.waiting,3);assert.equal(b.queued,2);
 assert.equal(mod.resultQueuedBoard(null,'en').waiting,null);assert.match(mod.resultQueuedBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
