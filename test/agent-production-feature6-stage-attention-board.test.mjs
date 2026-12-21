import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature6-stage-attention-board: stageAttentionBoard behaviour',()=>{
 assert.equal(typeof mod.stageAttentionBoard,'function','export stageAttentionBoard must exist');
 const b=mod.stageAttentionBoard('preview','en');assert.equal(b.percent,75);assert.equal(b.attention,false);assert.equal(mod.stageAttentionBoard('failed','en').attention,true);
 assert.equal(mod.stageAttentionBoard(null,'en').stage,null);assert.match(mod.stageAttentionBoard('test','ar').label,/[\u0600-\u06FF]/u);
});
