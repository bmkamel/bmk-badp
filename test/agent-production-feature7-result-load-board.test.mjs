import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature7-result-load-board: resultLoadBoard behaviour',()=>{
 assert.equal(typeof mod.resultLoadBoard,'function','export resultLoadBoard must exist');
 const b=mod.resultLoadBoard({queued:2,review:3},'en');assert.equal(b.load,5);assert.equal(b.queued,2);
 assert.equal(mod.resultLoadBoard(null,'en').load,null);assert.match(mod.resultLoadBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
