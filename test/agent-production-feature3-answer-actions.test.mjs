import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/office-chat.mjs';

test('feature3-answer-actions: answerActions behaviour',()=>{
 assert.equal(typeof mod.answerActions,'function','export answerActions must exist');
 assert.deepEqual(mod.answerActions({text:'hi'},'en').map(a=>a.id),['retry','copy','escalate']);
 assert.deepEqual(mod.answerActions({text:''},'en').map(a=>a.id),['retry','escalate']);assert.match(mod.answerActions(null,'ar')[0].label,/[\u0600-\u06FF]/u);
});
