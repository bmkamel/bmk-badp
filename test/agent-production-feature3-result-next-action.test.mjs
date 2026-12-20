import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature3-result-next-action: resultNextAction behaviour',()=>{
 assert.equal(typeof mod.resultNextAction,'function','export resultNextAction must exist');
 assert.equal(mod.resultNextAction({queued:1,running:1,review:1,blocked:1},'en').action,'unblock');
 assert.equal(mod.resultNextAction(null,'ar').action,'unverified');assert.match(mod.resultNextAction(null,'ar').label,/[\u0600-\u06FF]/u);
 assert.equal(mod.resultNextAction({queued:0,running:0,review:0,blocked:0},'en').action,'idle');
});
