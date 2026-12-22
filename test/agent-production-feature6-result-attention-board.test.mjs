import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/chat-result.mjs';

test('feature6-result-attention-board: resultAttentionBoard behaviour',()=>{
 assert.equal(typeof mod.resultAttentionBoard,'function','export resultAttentionBoard must exist');
 assert.equal(mod.resultAttentionBoard({blocked:1,paused:0},'en').attention,true);assert.equal(mod.resultAttentionBoard({blocked:0,paused:0},'en').attention,false);
 assert.equal(mod.resultAttentionBoard(null,'ar').attention,null);assert.match(mod.resultAttentionBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
