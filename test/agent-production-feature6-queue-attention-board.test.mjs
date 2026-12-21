import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/engineering.mjs';

test('feature6-queue-attention-board: queueAttentionBoard behaviour',()=>{
 assert.equal(typeof mod.queueAttentionBoard,'function','export queueAttentionBoard must exist');
 const b=mod.queueAttentionBoard([{status:'blocked'},{status:'queued'},{status:'running'}],'en');assert.equal(b.blocked,1);assert.equal(b.queued,1);assert.equal(b.running,1);assert.equal(b.attention,true);
 assert.equal(mod.queueAttentionBoard(null,'ar').attention,false);assert.match(mod.queueAttentionBoard(null,'ar').label,/[\u0600-\u06FF]/u);
});
