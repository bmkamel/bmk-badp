import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat.mjs';

test('feature11-prompt-question-board: promptQuestionBoard behaviour',()=>{
 assert.equal(typeof mod.promptQuestionBoard,'function','export promptQuestionBoard must exist');
 const b=mod.promptQuestionBoard(['ready?','go'],'en');assert.equal(b.questions,1);assert.equal(b.percent,50);
 assert.equal(mod.promptQuestionBoard(null,'en').percent,null);assert.match(mod.promptQuestionBoard([],'ar').label,/[\\u0600-\\u06FF]/u);
});
